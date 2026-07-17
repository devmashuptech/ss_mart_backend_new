<?php

namespace App\Services;

use App\Models\DeliveryProfile;
use App\Models\OnlineOrder;
use App\Models\OrderAssignment;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Throwable;

class DeliveryAutoAssignService
{
    public function __construct(
        protected DeliveryAssignmentService $assignments,
        protected DeliveryOrderBatchService $batches,
        protected DeliveryDispatchSettingsService $dispatchSettings,
    ) {}

    public function maxOrdersPerRider(?int $storeId = null): int
    {
        return $this->dispatchSettings->maxOrdersPerRider($storeId);
    }

    public function isEnabled(): bool
    {
        return (bool) config('delivery.auto_assign_enabled', false);
    }

    /**
     * Broadcast the order offer to all eligible online riders at once.
     * Used by cron when auto-assign is enabled.
     *
     * @return int Number of riders who received the offer
     */
    public function autoAssignOrder(int $orderId, ?int $assignedBy = null): int
    {
        if (! $this->isEnabled()) {
            return 0;
        }

        return $this->broadcastToAvailableRiders($orderId, $assignedBy);
    }

    /**
     * Broadcast to all eligible online riders when admin sets order to PROCESSING.
     * Always runs (not gated by DELIVERY_AUTO_ASSIGN).
     *
     * @return int Number of riders who received the offer
     */
    public function broadcastToAvailableRiders(
        int $orderId,
        ?int $assignedBy = null,
        bool $skipAddonAttach = false,
        array $excludeRiderIds = [],
    ): int {
        $this->assignments->expireStaleOffers();

        $excludeRiderIds = array_values(array_unique(array_map('intval', $excludeRiderIds)));

        $order = OnlineOrder::find($orderId);
        if (! $order) {
            return 0;
        }

        $eligibleStatuses = config('delivery.auto_assign_on_statuses', ['PROCESSING']);
        if (! in_array($order->status, $eligibleStatuses, true)) {
            return 0;
        }

        if (! DeliveryService::orderUsesRiderDelivery($order)) {
            Log::info('Broadcast skipped: courier fulfillment order', ['order_id' => $orderId]);

            return 0;
        }

        if (! $skipAddonAttach && $this->tryOfferAddonBatch($order, $assignedBy, $excludeRiderIds)) {
            return 1;
        }

        if ($this->hasActiveAssignment($orderId)) {
            Log::info('Broadcast skipped: order already has active assignment or pending offer', [
                'order_id' => $orderId,
            ]);

            return 0;
        }

        $riders = $this->findEligibleRiders($order, 1, $excludeRiderIds);
        if ($riders->isEmpty()) {
            Log::info('Broadcast: no eligible riders found', [
                'order_id' => $orderId,
                'store_id' => $order->store_id,
            ]);

            return 0;
        }

        Log::info('Broadcast: sending solo order offer to online riders', [
            'order_id' => $orderId,
            'rider_count' => $riders->count(),
            'rider_ids' => $riders->pluck('id')->all(),
        ]);

        return $this->assignments->broadcastOffers($order, $riders, $assignedBy);
    }

    /**
     * Attempt addon batch attach for a waiting rider. Returns true when offered.
     */
    private function tryOfferAddonBatch(
        OnlineOrder $order,
        ?int $assignedBy,
        array $excludeRiderIds,
    ): bool {
        $storeId = (int) ($order->store_id ?? 0);
        if (! $this->dispatchSettings->isAddonBatchEnabled($storeId)) {
            return false;
        }

        $attach = $this->batches->tryAttachToWaitingRider((int) $order->id);
        if (! is_array($attach)) {
            return false;
        }

        $attachRiderId = (int) ($attach['rider_id'] ?? 0);
        $existingOrderId = (int) ($attach['existing_order_id'] ?? 0);
        if ($attachRiderId <= 0 || $existingOrderId <= 0) {
            return false;
        }

        if (in_array($attachRiderId, $excludeRiderIds, true)) {
            return false;
        }

        $rider = User::find($attachRiderId);
        if (! $rider) {
            return false;
        }

        try {
            $this->assignments->offerAddonToWaitingRider(
                $order,
                $rider,
                $existingOrderId,
                $assignedBy,
            );
        } catch (Throwable $e) {
            Log::warning('Addon batch offer failed; falling back to broadcast', [
                'order_id' => $order->id,
                'rider_id' => $attachRiderId,
                'error' => $e->getMessage(),
            ]);

            return false;
        }

        Log::info('Addon batch offer sent to waiting rider', [
            'order_id' => $order->id,
            'rider_id' => $attachRiderId,
            'existing_order_id' => $existingOrderId,
            'detour_km' => $attach['detour_km'] ?? null,
            'match_method' => $attach['match_method'] ?? null,
        ]);

        return true;
    }

    /**
     * @return Collection<int, OnlineOrder>
     */
    public function pendingOrders(): Collection
    {
        $statuses = config('delivery.auto_assign_on_statuses', ['PROCESSING']);

        return OnlineOrder::query()
            ->whereIn('status', $statuses)
            ->orderBy('id')
            ->get()
            ->filter(fn (OnlineOrder $order) => ! $this->hasActiveAssignment($order->id)
                && ! $this->orderHadBroadcastAttempt($order->id));
    }

    public function processPendingOrders(): int
    {
        if (! $this->isEnabled()) {
            return 0;
        }

        $assigned = 0;

        foreach ($this->pendingOrders() as $order) {
            if ($this->autoAssignOrder($order->id) > 0) {
                $assigned++;
            }
        }

        return $assigned;
    }

    public function hasActiveAssignment(int $orderId): bool
    {
        return OrderAssignment::where('order_id', $orderId)
            ->where(function ($query) {
                $query->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
                    ->orWhere(function ($offered) {
                        $offered->where('status', 'offered')
                            ->where('expires_at', '>', now());
                    });
            })
            ->exists();
    }

    public function orderHasPendingOffers(int $orderId): bool
    {
        return OrderAssignment::where('order_id', $orderId)
            ->where('status', 'offered')
            ->where('expires_at', '>', now())
            ->exists();
    }

    public function maybeRebroadcastOrder(int $orderId): int
    {
        if ($this->hasActiveAssignment($orderId)) {
            return 0;
        }

        if ($this->orderHadBroadcastAttempt($orderId)) {
            return 0;
        }

        return $this->autoAssignOrder($orderId);
    }

    public function orderHadBroadcastAttempt(int $orderId): bool
    {
        return OrderAssignment::where('order_id', $orderId)->exists();
    }

    public function riderActiveDeliveryCount(int $riderId): int
    {
        return OrderAssignment::where('rider_id', $riderId)
            ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
            ->count();
    }

    /**
     * Rider may accept one offer unit: a single order or one batch (2 orders together).
     * They must have no active deliveries and must not be out for delivery.
     */
    public function riderCanAcceptMoreOrders(int $riderId, int $incomingCount = 1): bool
    {
        unset($incomingCount);

        return ! $this->riderBlocksNewAssignments($riderId);
    }

    /**
     * @return Collection<int, User>
     */
    public function findEligibleRiders(OnlineOrder $order, int $batchSize = 1, array $excludeRiderIds = []): Collection
    {
        $excludeRiderIds = array_values(array_unique(array_map('intval', $excludeRiderIds)));

        $profiles = DeliveryProfile::query()
            ->join('users', 'delivery_profiles.user_id', '=', 'users.id')
            ->where('delivery_profiles.store_id', $order->store_id)
            ->where('delivery_profiles.is_online', true)
            ->where('users.role', 'deliver_boy')
            ->whereNull('users.deleted_at')
            ->select(
                'users.id as rider_user_id',
                'users.name',
                'users.phone',
            )
            ->get();

        $eligible = collect();

        foreach ($profiles as $profile) {
            $riderId = (int) $profile->rider_user_id;

            if (in_array($riderId, $excludeRiderIds, true)) {
                continue;
            }

            if (! $this->riderCanAcceptMoreOrders($riderId, $batchSize)) {
                continue;
            }

            $user = User::find($riderId);
            if ($user) {
                $eligible->push($user);
            }
        }

        return $eligible->unique('id')->values();
    }

    /**
     * Rider waiting at the store with one accepted order can receive a nearby add-on offer.
     */
    public function riderCanReceiveAddonOffer(int $riderId): bool
    {
        if (OrderAssignment::where('rider_id', $riderId)->where('status', 'out_for_delivery')->exists()) {
            return false;
        }

        $active = OrderAssignment::where('rider_id', $riderId)
            ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
            ->get();

        if ($active->count() !== 1) {
            return false;
        }

        $first = $active->first();

        return $first !== null && $first->status === 'accepted';
    }

    /**
     * Block new offers while the rider is carrying any active delivery,
     * or while any order is out for delivery (until all are delivered).
     */
    public function riderBlocksNewAssignments(int $riderId): bool
    {
        if (OrderAssignment::where('rider_id', $riderId)->where('status', 'out_for_delivery')->exists()) {
            return true;
        }

        return $this->riderActiveDeliveryCount($riderId) > 0;
    }

    public function updateRiderLocation(int $riderId, float $latitude, float $longitude): void
    {
        DeliveryProfile::where('user_id', $riderId)->update([
            'last_latitude' => $latitude,
            'last_longitude' => $longitude,
            'last_location_at' => now(),
        ]);
    }
}
