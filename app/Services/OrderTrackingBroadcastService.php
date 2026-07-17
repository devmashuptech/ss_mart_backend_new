<?php

namespace App\Services;

use App\Events\OrderTrackingUpdated;
use App\Support\DeliveryBroadcastConfig;
use App\Support\OrderStatus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class OrderTrackingBroadcastService
{
    /**
     * @var array<int, string>
     */
    private const BROADCASTABLE_STATUSES = [
        ...OrderStatus::TRACKABLE,
        'DELIVERED',
        'CANCELLED',
    ];

    public function broadcastStatusChange(int $orderId, string $status): void
    {
        if (! in_array($status, self::BROADCASTABLE_STATUSES, true)) {
            return;
        }

        if (! DeliveryBroadcastConfig::isEnabled()) {
            return;
        }

        try {
            OrderTrackingUpdated::dispatch(
                $orderId,
                $status,
                OrderStatus::label($status),
                $this->resolveRouteMode($orderId, $status),
            );
        } catch (\Throwable $e) {
            Log::warning('Order tracking broadcast failed (non-fatal)', [
                'order_id' => $orderId,
                'status' => $status,
                'error' => $e->getMessage(),
            ]);
        }
    }

    private function resolveRouteMode(int $orderId, string $orderStatus): string
    {
        $assignment = DB::table('order_assignments')
            ->where('order_id', $orderId)
            ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
            ->orderByDesc('id')
            ->first();

        return app(DeliveryAssignmentService::class)->resolveTrackingRouteMode(
            $assignment?->status,
            $orderStatus,
        );
    }

    public function broadcastForOrderRow(int $orderId): void
    {
        $status = DB::table('online_orders')->where('id', $orderId)->value('status');

        if (! is_string($status)) {
            return;
        }

        $this->broadcastStatusChange($orderId, $status);
    }
}
