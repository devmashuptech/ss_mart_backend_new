<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class DeliveryProximityService
{
    public function __construct(
        protected GoogleMapsService $maps,
    ) {}

    public function nearbyRadiusMeters(): int
    {
        return (int) config('delivery.rider_nearby_radius_meters', 100);
    }

    public function distanceToDestinationMeters(float $riderLat, float $riderLng, float $destLat, float $destLng): float
    {
        return $this->maps->haversineKm($riderLat, $riderLng, $destLat, $destLng) * 1000;
    }

    public function isWithinNearbyRadius(float $riderLat, float $riderLng, float $destLat, float $destLng): bool
    {
        return $this->distanceToDestinationMeters($riderLat, $riderLng, $destLat, $destLng)
            <= $this->nearbyRadiusMeters();
    }

    public function maybeNotifyCustomerRiderNearby(
        int $orderId,
        int $assignmentId,
        float $riderLat,
        float $riderLng,
    ): void {
        $row = DB::table('online_orders')
            ->join('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->where('online_orders.id', $orderId)
            ->select(
                'online_orders.user_id',
                'online_orders.order_no',
                'addresses.latitude',
                'addresses.longitude',
            )
            ->first();

        if (! $row || $row->latitude === null || $row->longitude === null) {
            return;
        }

        if (! $this->isWithinNearbyRadius(
            $riderLat,
            $riderLng,
            (float) $row->latitude,
            (float) $row->longitude,
        )) {
            return;
        }

        $updated = DB::table('order_assignments')
            ->where('id', $assignmentId)
            ->whereNull('rider_nearby_notified_at')
            ->whereIn('status', ['picked_up', 'out_for_delivery'])
            ->update([
                'rider_nearby_notified_at' => now(),
                'updated_at' => now(),
            ]);

        if (! $updated) {
            return;
        }

        try {
            app(FirebaseService::class)->sendRiderNearbyNotification(
                (int) $row->user_id,
                (string) $row->order_no,
                $orderId,
            );
        } catch (\Throwable $e) {
            Log::warning('Rider nearby FCM failed (non-fatal)', [
                'order_id' => $orderId,
                'assignment_id' => $assignmentId,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
