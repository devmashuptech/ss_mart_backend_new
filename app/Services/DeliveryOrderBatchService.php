<?php

namespace App\Services;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class DeliveryOrderBatchService
{
    public function __construct(
        protected GoogleMapsService $maps,
    ) {}

    /**
     * Try to attach a new PROCESSING order to a rider waiting at the store (1 accepted order, not picked up).
     *
     * @return array{rider_id: int, existing_order_id: int, existing_assignment_id: int, detour_km: float, match_method: string}|null
     */
    public function tryAttachToWaitingRider(int $newOrderId): ?array
    {
        $newOrder = $this->loadOrderWithAddress($newOrderId);
        if (! $newOrder) {
            Log::info('Addon attach skipped: order not found', ['order_id' => $newOrderId]);

            return null;
        }

        if (! app(DeliveryDispatchSettingsService::class)
            ->isAddonBatchEnabled((int) ($newOrder->store_id ?? 0))) {
            Log::info('Addon attach skipped: grouped/batch disabled for store', [
                'order_id' => $newOrderId,
                'store_id' => $newOrder->store_id,
            ]);

            return null;
        }

        if ($newOrder->status !== 'PROCESSING') {
            Log::info('Addon attach skipped: order not PROCESSING', [
                'order_id' => $newOrderId,
                'status' => $newOrder->status,
            ]);

            return null;
        }

        if ($this->orderHasBlockingAssignment($newOrderId)) {
            Log::info('Addon attach skipped: order already has assignment', ['order_id' => $newOrderId]);

            return null;
        }

        $candidates = $this->findWaitingRiderCandidates($newOrder);
        if ($candidates->isEmpty()) {
            Log::info('Addon attach skipped: no waiting riders', [
                'order_id' => $newOrderId,
                'store_id' => $newOrder->store_id,
            ]);

            return null;
        }

        [$storeLat, $storeLng] = $this->resolveStoreCoordinates((int) $newOrder->store_id);
        $bestMatch = null;
        $bestScore = PHP_FLOAT_MAX;

        foreach ($candidates->groupBy('rider_id') as $riderId => $assignments) {
            $riderId = (int) $riderId;

            if (! app(DeliveryAutoAssignService::class)->riderCanReceiveAddonOffer($riderId)) {
                continue;
            }

            if ($assignments->count() !== 1) {
                continue;
            }

            $existing = $assignments->first();
            $match = $this->evaluatePairForAddon(
                $newOrder,
                $existing,
                $storeLat,
                $storeLng,
            );

            if ($match === null || $match['score'] >= $bestScore) {
                continue;
            }

            $bestScore = $match['score'];
            $bestMatch = [
                'rider_id' => $riderId,
                'existing_order_id' => (int) $existing->order_id,
                'existing_assignment_id' => (int) $existing->assignment_id,
                'detour_km' => $match['detour_km'],
                'match_method' => $match['method'],
            ];
        }

        if ($bestMatch === null) {
            Log::info('Addon attach skipped: no on-the-way match', [
                'order_id' => $newOrderId,
                'candidate_riders' => $candidates->pluck('rider_id')->unique()->count(),
            ]);
        }

        return $bestMatch;
    }

    public function linkAddonBatch(int $existingOrderId, int $newOrderId): string
    {
        $batchId = (string) Str::uuid();

        DB::table('online_orders')
            ->whereIn('id', [$existingOrderId, $newOrderId])
            ->update(['delivery_batch_id' => $batchId]);

        return $batchId;
    }

    public function unlinkAddonBatch(?string $batchId): void
    {
        if (! $batchId) {
            return;
        }

        DB::table('online_orders')
            ->where('delivery_batch_id', $batchId)
            ->update(['delivery_batch_id' => null]);
    }

    /**
     * @return array{score: float, detour_km: float, method: string}|null
     */
    private function evaluatePairForAddon(
        object $newOrder,
        object $existing,
        float $storeLat,
        float $storeLng,
    ): ?array {
        $newAddressId = (int) ($newOrder->address_id ?? 0);
        $existingAddressId = (int) ($existing->address_id ?? 0);

        if ($newAddressId > 0 && $newAddressId === $existingAddressId) {
            return [
                'score' => 0,
                'detour_km' => 0,
                'method' => 'same_address',
            ];
        }

        $newLat = $newOrder->latitude !== null ? (float) $newOrder->latitude : null;
        $newLng = $newOrder->longitude !== null ? (float) $newOrder->longitude : null;
        $existingLat = $existing->latitude !== null ? (float) $existing->latitude : null;
        $existingLng = $existing->longitude !== null ? (float) $existing->longitude : null;

        if ($newLat === null || $newLng === null) {
            if ($existingLat !== null && $existingLng !== null) {
                $newLat = $existingLat;
                $newLng = $existingLng;
            } else {
                return null;
            }
        }

        if ($existingLat === null || $existingLng === null) {
            return null;
        }

        if ($this->maps->haversineKm($newLat, $newLng, $existingLat, $existingLng) < 0.05) {
            return [
                'score' => 0,
                'detour_km' => 0,
                'method' => 'same_coordinates',
            ];
        }

        return $this->evaluateOnTheWayPair(
            $storeLat,
            $storeLng,
            $existingLat,
            $existingLng,
            $newLat,
            $newLng,
            (int) ($newOrder->store_id ?? 0),
        );
    }

    /**
     * @return array{score: float, detour_km: float, method: string}|null
     */
    private function evaluateOnTheWayPair(
        float $storeLat,
        float $storeLng,
        float $aLat,
        float $aLng,
        float $bLat,
        float $bLng,
        ?int $storeId = null,
    ): ?array {
        $settings = app(DeliveryDispatchSettingsService::class);
        $maxDetour = $settings->batchMaxDetourKm($storeId);
        $maxAddress = $settings->batchMaxAddressDistanceKm($storeId);

        $detour = $this->maps->batchDetourKm($storeLat, $storeLng, $aLat, $aLng, $bLat, $bLng);

        if ($detour <= $maxDetour) {
            return [
                'score' => $detour,
                'detour_km' => $detour,
                'method' => 'route',
            ];
        }

        $addressKm = $this->maps->haversineKm($aLat, $aLng, $bLat, $bLng);
        if ($addressKm <= $maxAddress) {
            return [
                'score' => $addressKm,
                'detour_km' => $detour,
                'method' => 'address_fallback',
            ];
        }

        return null;
    }

    /**
     * @return Collection<int, object>
     */
    private function findWaitingRiderCandidates(object $newOrder): Collection
    {
        // Any online rider with an accepted (not yet picked up) order at this store.
        return DB::table('order_assignments')
            ->join('online_orders', 'order_assignments.order_id', '=', 'online_orders.id')
            ->join('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->join('delivery_profiles', 'delivery_profiles.user_id', '=', 'order_assignments.rider_id')
            ->where('order_assignments.status', 'accepted')
            ->where('order_assignments.store_id', $newOrder->store_id)
            ->whereIn('online_orders.status', ['PROCESSING', 'RIDER_ASSIGNED'])
            ->where('online_orders.store_id', $newOrder->store_id)
            ->where('online_orders.id', '!=', $newOrder->id)
            ->where('delivery_profiles.is_online', true)
            ->select(
                'order_assignments.id as assignment_id',
                'order_assignments.rider_id',
                'order_assignments.order_id',
                'order_assignments.responded_at',
                'online_orders.address_id',
                'addresses.latitude',
                'addresses.longitude',
            )
            ->get();
    }

    /**
     * @return array{0: float, 1: float}
     */
    private function resolveStoreCoordinates(int $storeId): array
    {
        $store = DB::table('stores')->where('id', $storeId)->first();

        if ($store?->latitude && $store?->longitude) {
            return [(float) $store->latitude, (float) $store->longitude];
        }

        return [
            (float) config('delivery.default_store_latitude'),
            (float) config('delivery.default_store_longitude'),
        ];
    }

    private function loadOrderWithAddress(int $orderId): ?object
    {
        return DB::table('online_orders')
            ->join('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->where('online_orders.id', $orderId)
            ->select(
                'online_orders.id',
                'online_orders.store_id',
                'online_orders.status',
                'online_orders.order_no',
                'online_orders.address_id',
                'online_orders.delivery_batch_id',
                'addresses.latitude',
                'addresses.longitude',
            )
            ->first();
    }

    private function orderHasBlockingAssignment(int $orderId): bool
    {
        return DB::table('order_assignments')
            ->where('order_id', $orderId)
            ->where(function ($query) {
                $query->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
                    ->orWhere(function ($offered) {
                        $offered->where('status', 'offered')
                            ->where('expires_at', '>', now());
                    });
            })
            ->exists();
    }
}
