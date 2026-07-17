<?php

namespace App\Jobs;

use App\Http\Controllers\Admin\WhatsAppTemplateController;
use App\Models\User;
use App\Models\WhatsappCampaign;
use App\Models\WhatsappCampaignContact;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ProcessWhatsAppCampaignJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * Maximum seconds this job may run (10 minutes for large campaigns).
     */
    public int $timeout = 600;

    public function __construct(public readonly int $campaignId) {}

    public function handle(): void
    {
        $campaign = WhatsappCampaign::find($this->campaignId);

        if (! $campaign || ! in_array($campaign->status, ['queued', 'running'])) {
            return;
        }

        $campaign->update(['status' => 'running']);

        // Resolve MSG91 credentials (per-user personal creds, or ENV fallback)
        $user = User::find($campaign->user_id);
        if ($user && ! $user->is_super_admin) {
            $creds = WhatsAppTemplateController::resolveUserCredentials($user->id);
            if (empty($creds['auth_key']) || empty($creds['integrated_number'])) {
                $creds = WhatsAppTemplateController::resolveCredentials();
            }
        } else {
            $creds = WhatsAppTemplateController::resolveCredentials();
        }

        if (empty($creds['auth_key']) || empty($creds['integrated_number'])) {
            Log::error('Campaign failed: no MSG91 credentials', ['campaign_id' => $campaign->id]);
            $campaign->update(['status' => 'failed']);
            return;
        }

        // Build static body components from variable_values
        // variable_values = {"1": "Hello", "2": "World"} → body_1, body_2
        $components = [];
        foreach ($campaign->variable_values ?? [] as $pos => $val) {
            if ($val !== null && $val !== '') {
                $components['body_' . $pos] = ['type' => 'text', 'value' => (string) $val];
            }
        }

        // Process pending contacts in batches of 50
        $campaign->contacts()
            ->where('status', 'pending')
            ->orderBy('id')
            ->chunkById(50, function ($batch) use ($campaign, $creds, $components) {
                $phones = $batch->pluck('phone')
                    ->map(fn ($p) => ltrim((string) $p, '+'))
                    ->filter(fn ($p) => preg_match('/^\d{10,15}$/', $p))
                    ->values()
                    ->toArray();

                if (empty($phones)) {
                    // Mark as failed — bad phone numbers
                    WhatsappCampaignContact::whereIn('id', $batch->pluck('id'))
                        ->update(['status' => 'failed', 'error' => 'Invalid phone number format']);
                    $campaign->increment('failed_count', $batch->count());
                    return;
                }

                $payload = [
                    'integrated_number' => $creds['integrated_number'],
                    'content_type'      => 'template',
                    'payload'           => [
                        'messaging_product' => 'whatsapp',
                        'type'              => 'template',
                        'template'          => [
                            'name'      => $campaign->template_name,
                            'language'  => ['code' => $campaign->language, 'policy' => 'deterministic'],
                            'namespace' => $creds['namespace'] ?? '',
                            'to_and_components' => [[
                                'to'         => $phones,
                                'components' => empty($components) ? (object) [] : (object) $components,
                            ]],
                        ],
                    ],
                ];

                try {
                    $response = Http::withHeaders([
                        'Content-Type' => 'application/json',
                        'authkey'      => $creds['auth_key'],
                    ])->timeout(30)->post(
                        'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/',
                        $payload
                    );

                    $body  = $response->json();
                    $isOk  = $response->successful()
                        && (($body['status'] ?? '') === 'success' || ($body['hasError'] ?? true) === false);

                    if ($isOk) {
                        WhatsappCampaignContact::whereIn('id', $batch->pluck('id'))
                            ->update(['status' => 'sent', 'sent_at' => now()]);
                        $campaign->increment('sent_count', count($phones));
                    } else {
                        $error = substr(
                            $body['message'] ?? $body['error'] ?? 'MSG91 returned an error',
                            0, 490
                        );
                        WhatsappCampaignContact::whereIn('id', $batch->pluck('id'))
                            ->update(['status' => 'failed', 'error' => $error]);
                        $campaign->increment('failed_count', count($phones));
                    }
                } catch (\Exception $e) {
                    Log::error('Campaign batch send exception', [
                        'campaign_id' => $campaign->id,
                        'error'       => $e->getMessage(),
                    ]);
                    WhatsappCampaignContact::whereIn('id', $batch->pluck('id'))
                        ->update(['status' => 'failed', 'error' => substr($e->getMessage(), 0, 490)]);
                    $campaign->increment('failed_count', $batch->count());
                }
            });

        $campaign->refresh();
        $finalStatus = ($campaign->sent_count === 0 && $campaign->failed_count > 0) ? 'failed' : 'completed';
        $campaign->update(['status' => $finalStatus]);
    }
}
