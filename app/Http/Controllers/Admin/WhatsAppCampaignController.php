<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessWhatsAppCampaignJob;
use App\Models\WacampaignTemplate;
use App\Models\WhatsappCampaign;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Inertia;

class WhatsAppCampaignController extends Controller
{
    public function index()
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();

        $campaigns = WhatsappCampaign::where('store_id', $this->storeId())->where('user_id', $user->id)
            ->latest()
            ->paginate(20)
            ->through(fn ($c) => [
                'id' => $c->id,
                'name' => $c->name,
                'template_name' => $c->template_name,
                'language' => $c->language,
                'status' => $c->status,
                'total_count' => $c->total_count,
                'sent_count' => $c->sent_count,
                'failed_count' => $c->failed_count,
                'created_at' => $c->created_at?->toDateTimeString(),
            ]);

        $stats = WhatsappCampaign::where('store_id', $this->storeId())->where('user_id', $user->id)
            ->selectRaw('
                COUNT(*)                                AS total,
                SUM(status = "draft")                   AS drafts,
                SUM(status IN ("queued","running"))      AS running,
                SUM(status = "completed")               AS completed,
                SUM(status = "failed")                  AS failed
            ')
            ->first();

        $waTemplates = WacampaignTemplate::where('user_id', $user->id)
            ->latest()
            ->get()
            ->map(fn ($t) => [
                'id' => $t->id,
                'name' => $t->name,
                'template_name' => $t->template_name,
                'language' => $t->language,
                'namespace' => $t->namespace,
                'category' => $t->category,
                'body_text' => $t->body_text,
                'header_image_url' => $t->header_image_url,
                'variable_samples' => $t->variable_samples,
                'variable_count' => $t->variable_count,
                'approval_status' => $t->approval_status,
                'status_synced_at' => $t->status_synced_at?->toDateTimeString(),
                'rejection_reason' => $t->rejection_reason,
                'created_at' => $t->created_at?->toDateTimeString(),
            ]);

        return Inertia::render('Admin/WhatsappCampaign/Index', [
            'campaigns' => $campaigns,
            'stats' => [
                'total' => (int) ($stats->total ?? 0),
                'drafts' => (int) ($stats->drafts ?? 0),
                'running' => (int) ($stats->running ?? 0),
                'completed' => (int) ($stats->completed ?? 0),
                'failed' => (int) ($stats->failed ?? 0),
            ],
            'waTemplates' => $waTemplates,
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:200',
            'template_name' => 'required|string|max:100',
            'language' => 'required|string|max:20',
            'namespace' => 'nullable|string|max:500',
            'variable_values' => 'nullable|array',
            'variable_values.*' => 'nullable|string|max:1000',
            'phones' => 'required|array|min:1|max:10000',
            'phones.*' => 'required|string|max:25',
        ]);

        /** @var \App\Models\User $user */
        $user = auth()->user();

        $campaign = DB::transaction(function () use ($data, $user) {
            $campaign = WhatsappCampaign::create([
                'store_id' => $this->storeId(),
                'user_id' => $user->id,
                'name' => $data['name'],
                'template_name' => $data['template_name'],
                'language' => $data['language'],
                'namespace' => $data['namespace'] ?? null,
                'variable_values' => $data['variable_values'] ?? [],
                'status' => 'draft',
                'total_count' => count($data['phones']),
            ]);

            // Batch insert contacts (500 rows per query for performance)
            foreach (array_chunk($data['phones'], 500) as $chunk) {
                $rows = array_map(fn ($p) => [
                    'campaign_id' => $campaign->id,
                    'phone' => $p,
                    'status' => 'pending',
                ], $chunk);
                DB::table('whatsapp_campaign_contacts')->insert($rows);
            }

            return $campaign;
        });

        return response()->json([
            'type' => 'success',
            'message' => "Campaign \"{$campaign->name}\" saved as draft.",
            'id' => $campaign->id,
        ]);
    }

    public function launch(int $id)
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();

        $campaign = WhatsappCampaign::where('store_id', $this->storeId())
            ->where('user_id', $user->id)
            ->whereIn('status', ['draft', 'failed'])
            ->findOrFail($id);

        $campaign->update([
            'status' => 'queued',
            'sent_count' => 0,
            'failed_count' => 0,
        ]);

        // Reset previously-failed contacts back to pending so they are retried
        $campaign->contacts()->update(['status' => 'pending', 'error' => null, 'sent_at' => null]);

        // Run synchronously if queue is set to 'sync', otherwise dispatch to queue
        if (config('queue.default') === 'sync') {
            ProcessWhatsAppCampaignJob::dispatchSync($campaign->id);
        } else {
            ProcessWhatsAppCampaignJob::dispatch($campaign->id);
        }

        return response()->json([
            'type' => 'success',
            'message' => "Campaign \"{$campaign->name}\" has been queued for sending.",
        ]);
    }

    public function resend(int $id)
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();

        $campaign = WhatsappCampaign::where('store_id', $this->storeId())
            ->where('user_id', $user->id)
            ->where('status', 'completed')
            ->findOrFail($id);

        $campaign->update([
            'status' => 'queued',
            'sent_count' => 0,
            'failed_count' => 0,
        ]);

        // Reset all contacts back to pending for a full resend
        $campaign->contacts()->update(['status' => 'pending', 'error' => null, 'sent_at' => null]);

        if (config('queue.default') === 'sync') {
            ProcessWhatsAppCampaignJob::dispatchSync($campaign->id);
        } else {
            ProcessWhatsAppCampaignJob::dispatch($campaign->id);
        }

        return response()->json([
            'type' => 'success',
            'message' => "Campaign \"{$campaign->name}\" is being resent to all {$campaign->total_count} recipients.",
        ]);
    }

    public function destroy(int $id)
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();

        $campaign = WhatsappCampaign::where('store_id', $this->storeId())
            ->where('user_id', $user->id)
            ->whereIn('status', ['draft', 'failed', 'completed'])
            ->findOrFail($id);

        $campaign->delete(); // contacts are cascaded

        return response()->json(['type' => 'success', 'message' => 'Campaign deleted.']);
    }

    // ── Campaign Templates ──────────────────────────────────────────────────

    public function storeTemplate(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:200',
            'template_name' => ['required', 'string', 'regex:/^[a-z0-9_]+$/', 'max:100'],
            'language' => 'required|string|max:20',
            'namespace' => 'nullable|string|max:500',
            'category' => 'required|in:MARKETING,UTILITY,AUTHENTICATION',
            'body_text' => 'required|string|max:4096',
            'header_image_url' => 'nullable|url|max:2048',
            'variable_samples' => 'nullable|array',
            'variable_samples.*' => 'nullable|string|max:500',
        ]);

        /** @var \App\Models\User $user */
        $user = auth()->user();

        // Derive variable count from {{n}} placeholders in body_text
        preg_match_all('/\{\{(\d+)\}\}/', $data['body_text'], $matches);
        $variableCount = count(array_unique($matches[1] ?? []));

        // Save locally first so it's always tracked
        $template = WacampaignTemplate::create([
            'user_id' => $user->id,
            'name' => $data['name'],
            'template_name' => $data['template_name'],
            'language' => $data['language'],
            'namespace' => $data['namespace'] ?? null,
            'category' => $data['category'],
            'body_text' => $data['body_text'],
            'header_image_url' => $data['header_image_url'] ?? null,
            'variable_samples' => $data['variable_samples'] ?? null,
            'variable_count' => $variableCount,
        ]);

        // ── Submit to MSG91 for Meta approval (same as WhatsApp Templates page) ──

        // Resolve MSG91 credentials: per-user → ENV fallback
        if ($user->is_super_admin) {
            $creds = WhatsAppTemplateController::resolveCredentials();
        } else {
            $userCreds = WhatsAppTemplateController::resolveUserCredentials($user->id);
            $creds = (! empty($userCreds['auth_key']) && ! empty($userCreds['integrated_number']))
                ? $userCreds
                : WhatsAppTemplateController::resolveCredentials();
        }

        $msg91Warning = null;

        if (empty($creds['auth_key']) || empty($creds['integrated_number'])) {
            $msg91Warning = 'Template saved locally. MSG91 credentials are not configured — template was not submitted to Meta for approval. Configure credentials in WhatsApp Templates settings.';
        } else {
            // Build components array in the format MSG91 expects
            $components = [];

            // HEADER: IMAGE — MSG91 requires a header_handle (opaque token), not a plain URL.
            // We must first upload the image to MSG91's sample-media-upload API to obtain the handle.
            if (! empty($data['header_image_url'])) {
                $headerHandle = null;

                try {
                    $imageResponse = Http::timeout(20)->get($data['header_image_url']);

                    if ($imageResponse->successful()) {
                        $contentType = $imageResponse->header('Content-Type') ?? 'image/jpeg';
                        $ext = match (strtolower(explode(';', $contentType)[0])) {
                            'image/jpeg', 'image/jpg' => 'jpg',
                            'image/png' => 'png',
                            'image/gif' => 'gif',
                            'image/webp' => 'webp',
                            default => pathinfo(parse_url($data['header_image_url'], PHP_URL_PATH), PATHINFO_EXTENSION) ?: 'jpg',
                        };

                        $uploadResponse = Http::withHeaders(['authkey' => $creds['auth_key']])
                            ->attach('media', $imageResponse->body(), 'header_image.'.$ext)
                            ->post('https://api.msg91.com/api/v5/whatsapp/sample-media-upload/', [
                                'whatsapp_number' => $creds['integrated_number'],
                            ]);

                        if ($uploadResponse->successful() && ($uploadResponse->json('hasError') ?? true) === false) {
                            $headerHandle = $uploadResponse->json('data.url');
                        } else {
                            $uploadErr = $uploadResponse->json('message') ?? $uploadResponse->json('data.message') ?? 'Upload failed';
                            $msg91Warning = "Template saved locally but image header upload to MSG91 failed: {$uploadErr}. Ensure the image URL is publicly accessible.";
                        }
                    } else {
                        $msg91Warning = "Template saved locally but could not download the header image from the provided URL (HTTP {$imageResponse->status()}). Ensure the URL is publicly accessible.";
                    }
                } catch (\Exception $e) {
                    $msg91Warning = 'Template saved locally but header image could not be fetched: '.$e->getMessage();
                }

                if ($headerHandle) {
                    $components[] = [
                        'type' => 'HEADER',
                        'format' => 'IMAGE',
                        'example' => ['header_handle' => [$headerHandle]],
                    ];
                }
            }

            // Abort MSG91 template submission if we encountered a header image problem
            if (! $msg91Warning) {
                // BODY with optional variable examples for approval
                $body = ['type' => 'BODY', 'text' => $data['body_text']];
                if ($variableCount > 0 && ! empty($data['variable_samples'])) {
                    $samples = $data['variable_samples'];
                    ksort($samples);
                    $orderedSamples = array_values(array_filter($samples, fn ($v) => is_string($v) && $v !== ''));
                    if (! empty($orderedSamples)) {
                        $body['example'] = ['body_text' => [$orderedSamples]];
                    }
                }
                $components[] = $body;

                $payload = [
                    'integrated_number' => $creds['integrated_number'],
                    'template_name' => $data['template_name'],
                    'language' => $data['language'],
                    'category' => $data['category'],
                    'button_url' => 'false',
                    'components' => $components,
                ];

                $response = Http::withHeaders([
                    'authkey' => $creds['auth_key'],
                    'content-type' => 'application/json',
                ])->post('https://api.msg91.com/api/v5/whatsapp/client-panel-template/', $payload);

                $responseData = $response->json();

                $submitted = $response->successful()
                    && ($responseData['hasError'] ?? true) === false;

                if ($submitted) {
                    $template->update([
                        'approval_status' => 'PENDING',
                        'status_synced_at' => now(),
                    ]);
                } else {
                    $errorDetail = $responseData['data']['message']
                        ?? $responseData['message']
                        ?? $responseData['error']
                        ?? 'MSG91 returned an error.';
                    $msg91Warning = "Template saved locally but MSG91 submission failed: {$errorDetail}";
                }
            }
        }

        return response()->json([
            'type' => $msg91Warning ? 'warning' : 'success',
            'message' => $msg91Warning ?? "Template \"{$template->name}\" saved and submitted to Meta for approval.",
            'id' => $template->id,
        ]);
    }

    public function destroyTemplate(int $id)
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();

        $template = WacampaignTemplate::where('user_id', $user->id)->findOrFail($id);
        $template->delete();

        return response()->json(['type' => 'success', 'message' => 'Template deleted.']);
    }

    public function syncTemplateStatus(int $id)
    {
        /** @var \App\Models\User $user */
        $user = auth()->user();

        $template = WacampaignTemplate::where('user_id', $user->id)->findOrFail($id);

        // Resolve MSG91 credentials (per-user → ENV fallback)
        if ($user->is_super_admin) {
            $creds = WhatsAppTemplateController::resolveCredentials();
        } else {
            $userCreds = WhatsAppTemplateController::resolveUserCredentials($user->id);
            $creds = (! empty($userCreds['auth_key']) && ! empty($userCreds['integrated_number']))
                ? $userCreds
                : WhatsAppTemplateController::resolveCredentials();
        }

        if (empty($creds['auth_key']) || empty($creds['integrated_number'])) {
            return response()->json([
                'type' => 'error',
                'message' => 'MSG91 credentials are not configured. Please set them in WhatsApp Templates settings.',
            ], 422);
        }

        // Call the same MSG91 endpoint used by the Templates manager
        $response = Http::withHeaders([
            'authkey' => $creds['auth_key'],
            'accept' => 'application/json',
        ])->get("https://control.msg91.com/api/v5/whatsapp/get-template-client/{$creds['integrated_number']}", [
            'template_name' => $template->template_name,
        ]);

        if (! $response->successful()) {
            return response()->json([
                'type' => 'error',
                'message' => 'MSG91 API request failed: '.($response->json('message') ?? $response->status()),
            ], 502);
        }

        $data = $response->json('data') ?? [];

        // Find the language variant matching our stored language
        $approvalStatus = null;
        $rejectionReason = null;

        foreach ($data as $tpl) {
            foreach ($tpl['languages'] ?? [] as $lang) {
                if (strtolower($lang['language'] ?? '') === strtolower($template->language)) {
                    $approvalStatus = strtoupper($lang['status'] ?? '');
                    $rejectionReason = $lang['rejection_reason'] ?? null;
                    break 2;
                }
            }
        }

        if ($approvalStatus === null) {
            return response()->json([
                'type' => 'warning',
                'message' => "Template '{$template->template_name}' not found in MSG91 for language '{$template->language}'. It may still be processing or the name may not match.",
                'approval_status' => null,
            ]);
        }

        $template->update([
            'approval_status' => $approvalStatus,
            'status_synced_at' => now(),
            'rejection_reason' => $rejectionReason ?: null,
        ]);

        return response()->json([
            'type' => 'success',
            'message' => "Status synced: {$approvalStatus}.",
            'approval_status' => $approvalStatus,
            'rejection_reason' => $rejectionReason,
            'status_synced_at' => now()->toDateTimeString(),
        ]);
    }

    public function testTemplate(int $id, Request $request)
    {
        $data = $request->validate([
            'phone' => ['required', 'string', 'regex:/^\d{10,15}$/'],
        ]);

        /** @var \App\Models\User $user */
        $user = auth()->user();

        $template = WacampaignTemplate::where('user_id', $user->id)->findOrFail($id);

        // Resolve credentials
        if ($user->is_super_admin) {
            $creds = WhatsAppTemplateController::resolveCredentials();
        } else {
            $userCreds = WhatsAppTemplateController::resolveUserCredentials($user->id);
            $creds = (! empty($userCreds['auth_key']) && ! empty($userCreds['integrated_number']))
                ? $userCreds
                : WhatsAppTemplateController::resolveCredentials();
        }

        if (empty($creds['auth_key']) || empty($creds['integrated_number'])) {
            return response()->json([
                'type' => 'error',
                'message' => 'MSG91 credentials are not configured.',
            ], 422);
        }

        // Build components using variable_samples as variable values
        $components = [];

        if ($template->header_image_url) {
            $components['header_1'] = ['type' => 'image', 'value' => $template->header_image_url];
        }

        if (! empty($template->variable_samples)) {
            $samples = $template->variable_samples;
            ksort($samples);
            foreach (array_values($samples) as $idx => $val) {
                $pos = $idx + 1;
                $components['body_'.$pos] = ['type' => 'text', 'value' => (string) $val];
            }
        }

        $payload = [
            'integrated_number' => $creds['integrated_number'],
            'content_type' => 'template',
            'payload' => [
                'messaging_product' => 'whatsapp',
                'type' => 'template',
                'template' => [
                    'name' => $template->template_name,
                    'language' => ['code' => $template->language, 'policy' => 'deterministic'],
                    'namespace' => $template->namespace ?? '',
                    'to_and_components' => [[
                        'to' => [$data['phone']],
                        'components' => empty($components) ? (object) [] : (object) $components,
                    ]],
                ],
            ],
        ];

        $response = Http::withHeaders([
            'Content-Type' => 'application/json',
            'authkey' => $creds['auth_key'],
        ])->timeout(20)->post(
            'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/',
            $payload
        );

        $body = $response->json();
        $isOk = $response->successful()
            && (($body['status'] ?? '') === 'success' || ($body['hasError'] ?? true) === false);

        if ($isOk) {
            return response()->json([
                'type' => 'success',
                'message' => "Test message sent to +{$data['phone']}.",
            ]);
        }

        $errMsg = $body['message'] ?? $body['error'] ?? 'MSG91 returned an error.';

        return response()->json([
            'type' => 'error',
            'message' => "Send failed: {$errMsg}",
        ], 422);
    }
}
