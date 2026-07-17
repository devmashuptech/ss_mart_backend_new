<?php

namespace App\Services;

use App\Events\RiderDashboardUpdated;
use App\Support\DeliveryBroadcastConfig;
use Illuminate\Support\Facades\Log;

class RiderBroadcastService
{
    public function notify(int $riderId, string $type = 'orders_refresh', ?int $assignmentId = null): void
    {
        if (! DeliveryBroadcastConfig::isEnabled()) {
            return;
        }

        try {
            RiderDashboardUpdated::dispatch($riderId, $type, $assignmentId);
        } catch (\Throwable $e) {
            Log::warning('Rider broadcast failed (non-fatal)', [
                'rider_id' => $riderId,
                'type' => $type,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
