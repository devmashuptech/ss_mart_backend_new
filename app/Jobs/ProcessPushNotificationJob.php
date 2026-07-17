<?php

namespace App\Jobs;

use App\Models\PushNotificationCampaign;
use App\Services\FirebaseService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProcessPushNotificationJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /** Maximum seconds this job may run (10 minutes for large audiences). */
    public int $timeout = 600;

    public function __construct(public readonly int $campaignId) {}

    public function handle(FirebaseService $firebase): void
    {
        $campaign = PushNotificationCampaign::find($this->campaignId);

        if (! $campaign || ! in_array($campaign->status, ['queued', 'running'])) {
            return;
        }

        $campaign->update(['status' => 'running']);

        // Build token query filtered by device_type when not 'all'
        $query = DB::table('fcm_tokens')->where('is_active', 1);
        if ($campaign->target !== 'all') {
            $query->where('device_type', $campaign->target);
        }

        $tokens = $query->pluck('token')->toArray();
        $total  = count($tokens);

        if ($total === 0) {
            Log::info('Push campaign: no active tokens found', ['campaign_id' => $campaign->id, 'target' => $campaign->target]);
            $campaign->update(['status' => 'completed', 'total_count' => 0]);
            return;
        }

        $campaign->update(['total_count' => $total]);

        $sentCount   = 0;
        $failedCount = 0;

        foreach (array_chunk($tokens, 500) as $chunk) {
            $ok = $firebase->sendToMultipleDevices(
                $chunk,
                $campaign->title,
                $campaign->body,
                ['type' => 'campaign', 'campaign_id' => (string) $campaign->id],
                $campaign->image_url
            );

            if ($ok) {
                $sentCount += count($chunk);
            } else {
                $failedCount += count($chunk);
            }

            $campaign->update(['sent_count' => $sentCount, 'failed_count' => $failedCount]);
        }

        $campaign->update(['status' => 'completed']);

        Log::info('Push campaign completed', [
            'campaign_id' => $campaign->id,
            'sent'        => $sentCount,
            'failed'      => $failedCount,
        ]);
    }

    public function failed(\Throwable $exception): void
    {
        Log::error('Push campaign job failed', [
            'campaign_id' => $this->campaignId,
            'error'       => $exception->getMessage(),
        ]);

        PushNotificationCampaign::where('id', $this->campaignId)
            ->whereIn('status', ['queued', 'running'])
            ->update(['status' => 'failed']);
    }
}
