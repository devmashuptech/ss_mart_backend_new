<?php

namespace App\Services;

use App\Models\Setting;
use Illuminate\Support\Facades\DB;

class DeliveryService
{
    public static function getMode(?int $storeId = null): string
    {
        $storeId ??= StoreService::currentId();

        return DB::table('settings')->where('store_id', $storeId)->where('key', 'delivery_mode')->value('value') ?? 'pincode';
    }

    public static function isCustomChargeMode(?int $storeId = null): bool
    {
        $storeId ??= StoreService::currentId();

        return (bool) (DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'custom_delivery_charge_mode')
            ->value('value') ?? '0');
    }

    /** Rider delivery requires subscription module + store toggle. */
    public static function isRiderDeliveryActive(?int $storeId = null): bool
    {
        $storeId ??= StoreService::currentId();

        return SubscriptionModuleService::isDeliveryPartnerEnabled($storeId)
            && self::isCustomChargeMode($storeId);
    }

    public static function disableCustomChargeMode(?int $storeId = null): void
    {
        SubscriptionModuleService::disableCustomChargeMode($storeId);
    }

    public static function getRiderZoneMethod(?int $storeId = null): string
    {
        $storeId ??= StoreService::currentId();

        return DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'rider_zone_method')
            ->value('value')
            ?? DB::table('settings')
                ->where('store_id', $storeId)
                ->where('key', 'custom_rider_zone_type')
                ->value('value')
            ?? 'radius';
    }

    /** @deprecated Use getRiderZoneMethod */
    public static function getRiderZoneType(?int $storeId = null): string
    {
        return self::getRiderZoneMethod($storeId);
    }

    public static function getRiderZoneRadiusKm(?int $storeId = null): float
    {
        $storeId ??= StoreService::currentId();

        return (float) (DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'custom_rider_zone_radius_km')
            ->value('value') ?? 10);
    }

    public static function resolveFulfillmentType(object $address, ?int $storeId = null): string
    {
        $storeId ??= StoreService::currentId();

        if (! self::isRiderDeliveryActive($storeId)) {
            return 'courier';
        }

        return self::isWithinRiderZone($address, $storeId) ? 'rider' : 'courier';
    }

    public static function isWithinRiderZone(object $address, ?int $storeId = null): bool
    {
        if (! self::isRiderDeliveryActive($storeId)) {
            return false;
        }

        $storeId ??= StoreService::currentId();

        return match (self::getMode($storeId)) {
            'pincode' => self::isPincodeRiderZone($address, $storeId),
            'state' => self::isStateRiderZone($address, $storeId),
            'weight' => self::isWeightModeRiderZone($address, $storeId),
            default => false,
        };
    }

    public static function orderUsesRiderDelivery(?object $order): bool
    {
        return self::orderShowsLiveTracking($order);
    }

    public static function orderShowsLiveTracking(?object $order): bool
    {
        if (! $order) {
            return false;
        }

        $storeId = (int) ($order->store_id ?? StoreService::currentId());

        if (! self::isRiderDeliveryActive($storeId)) {
            return false;
        }

        return ($order->fulfillment_type ?? 'courier') === 'rider';
    }

    private static function isPincodeRiderZone(object $address, int $storeId): bool
    {
        if (self::getRiderZoneMethod($storeId) === 'radius') {
            return self::isAddressWithinRadius($address, $storeId);
        }

        $pincode = $address->pincode ?? null;
        if (! $pincode) {
            return false;
        }

        return DB::table('delivery_pincodes')
            ->where('store_id', $storeId)
            ->where('pincode', $pincode)
            ->where('status', 1)
            ->where('is_rider_zone', 1)
            ->exists();
    }

    private static function isStateRiderZone(object $address, int $storeId): bool
    {
        if (self::getRiderZoneMethod($storeId) === 'radius') {
            return self::isAddressWithinRadius($address, $storeId);
        }

        $state = $address->state ?? null;
        $pincode = $address->pincode ?? null;
        if (! $state) {
            return false;
        }

        $row = DB::table('delivery_states')
            ->where('store_id', $storeId)
            ->where('state_name', $state)
            ->where('status', 1)
            ->first();

        if (! $row) {
            return false;
        }

        $coverage = $row->rider_coverage ?? 'none';

        if ($coverage === 'full') {
            return true;
        }

        if ($coverage === 'partial' && $pincode) {
            return DB::table('rider_zone_pincodes')
                ->where('store_id', $storeId)
                ->where('state_name', $state)
                ->where('pincode', $pincode)
                ->where('status', 1)
                ->exists();
        }

        return false;
    }

    private static function isWeightModeRiderZone(object $address, int $storeId): bool
    {
        return match (self::getRiderZoneMethod($storeId)) {
            'state' => self::isWeightStateRiderZone($address, $storeId),
            'pincode' => self::isOverlayPincodeRiderZone($address, $storeId),
            'radius' => self::isAddressWithinRadius($address, $storeId),
            default => false,
        };
    }

    private static function isWeightStateRiderZone(object $address, int $storeId): bool
    {
        $state = $address->state ?? null;
        if (! $state) {
            return false;
        }

        return DB::table('weight_delivery_rates')
            ->where('store_id', $storeId)
            ->where('state_name', $state)
            ->where('status', 1)
            ->where('is_default', 0)
            ->where('is_rider_zone', 1)
            ->exists();
    }

    private static function isOverlayPincodeRiderZone(object $address, int $storeId): bool
    {
        $pincode = $address->pincode ?? null;
        if (! $pincode) {
            return false;
        }

        return DB::table('rider_zone_pincodes')
            ->where('store_id', $storeId)
            ->where('pincode', $pincode)
            ->where('status', 1)
            ->exists();
    }

    private static function isAddressWithinRadius(object $address, int $storeId): bool
    {
        $radiusKm = self::getRiderZoneRadiusKm($storeId);
        if ($radiusKm <= 0) {
            return false;
        }

        $distanceKm = self::calculateDistanceKm($address, $storeId);

        if ($distanceKm === null) {
            $store = DB::table('stores')->where('id', $storeId)->first();
            [$storeLat, $storeLng] = app(DeliveryAssignmentService::class)->resolveStoreCoordinates($storeId, $store);

            $addrLat = $address->latitude ?? null;
            $addrLng = $address->longitude ?? null;

            if ($addrLat === null || $addrLng === null || $addrLat === '' || $addrLng === '') {
                return false;
            }

            $distanceKm = self::haversineKm(
                (float) $storeLat,
                (float) $storeLng,
                (float) $addrLat,
                (float) $addrLng,
            );
        }

        return $distanceKm <= $radiusKm;
    }

    public static function getPerKmFee(?int $storeId = null): float
    {
        $storeId ??= StoreService::currentId();

        return (float) (DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'delivery_fee_per_km')
            ->value('value') ?? 0);
    }

    public static function getPartnerFeePercent(?int $storeId = null): float
    {
        $storeId ??= StoreService::currentId();

        return (float) (DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'delivery_partner_fee_percent')
            ->value('value') ?? 100);
    }

    public static function resolveRiderEarning(
        float $deliveryCharge,
        bool $isPending,
        ?int $storeId = null,
    ): array {
        $percent = self::getPartnerFeePercent($storeId);
        $earning = 0.0;

        if (! $isPending && $deliveryCharge > 0 && $percent > 0) {
            $earning = round($deliveryCharge * ($percent / 100), 2);
        }

        return [
            'delivery_charge' => round($deliveryCharge, 2),
            'partner_fee_percent' => $percent,
            'rider_earning' => $earning,
            'is_pending' => $isPending,
        ];
    }

    /**
     * Serviceability + Delivery Criteria charge only (never per-km).
     */
    public static function getDeliveryInfo(object $address, int $totalWeightGrams = 0, ?int $storeId = null): ?object
    {
        return self::getCriteriaDeliveryInfo($address, $totalWeightGrams, $storeId);
    }

    private static function getCriteriaDeliveryInfo(object $address, int $totalWeightGrams = 0, ?int $storeId = null): ?object
    {
        $storeId ??= StoreService::currentId();
        $mode = self::getMode($storeId);

        if ($mode === 'weight') {
            return self::getWeightDeliveryInfo($address, $totalWeightGrams, $storeId);
        }

        if ($mode === 'state') {
            return self::getStateDeliveryInfo($address, $storeId);
        }

        return self::getPincodeDeliveryInfo($address, $storeId);
    }

    /**
     * @return array{
     *     charge: float,
     *     pending: bool,
     *     fulfillment_type: string,
     *     info: ?object,
     *     distance_km: ?float,
     *     per_km_fee: ?float
     * }
     */
    public static function resolveCheckoutDeliveryCharge(object $address, float $orderSubtotal, int $totalWeightGrams = 0, ?int $storeId = null): array
    {
        $storeId ??= StoreService::currentId();
        $info = self::getCriteriaDeliveryInfo($address, $totalWeightGrams, $storeId);

        if (! $info) {
            return [
                'charge' => 0.0,
                'pending' => false,
                'fulfillment_type' => 'courier',
                'info' => null,
                'distance_km' => null,
                'per_km_fee' => null,
            ];
        }

        $fulfillmentType = self::resolveFulfillmentType($address, $storeId);
        $distanceKm = null;
        $perKmFee = null;

        if ($fulfillmentType === 'rider' && self::isRiderDeliveryActive($storeId)) {
            $perKmFee = self::getPerKmFee($storeId);
            $distanceKm = self::calculateDistanceKm($address, $storeId);

            if ($distanceKm === null || $perKmFee <= 0) {
                return [
                    'charge' => 0.0,
                    'pending' => true,
                    'fulfillment_type' => 'rider',
                    'info' => $info,
                    'distance_km' => null,
                    'per_km_fee' => $perKmFee > 0 ? $perKmFee : null,
                ];
            }

            $charge = round($distanceKm * $perKmFee, 2);

            return [
                'charge' => $charge,
                'pending' => false,
                'fulfillment_type' => 'rider',
                'info' => $info,
                'distance_km' => round($distanceKm, 2),
                'per_km_fee' => $perKmFee,
            ];
        }

        // Courier (or custom mode off): Delivery Criteria flat / weight charge
        $charge = (float) $info->delivery_charge;
        $pending = false;

        if (! self::isCustomChargeMode($storeId)) {
            $freeAbove = (float) Setting::get('free_delivery_above', 0);
            if ($freeAbove > 0 && $orderSubtotal >= $freeAbove) {
                $charge = 0.0;
            }
        }

        return [
            'charge' => round($charge, 2),
            'pending' => $pending,
            'fulfillment_type' => 'courier',
            'info' => $info,
            'distance_km' => null,
            'per_km_fee' => null,
        ];
    }

    public static function calculateDistanceKm(object $address, ?int $storeId = null): ?float
    {
        $storeId ??= StoreService::currentId();
        $store = DB::table('stores')->where('id', $storeId)->first();
        [$storeLat, $storeLng] = app(DeliveryAssignmentService::class)->resolveStoreCoordinates($storeId, $store);

        $addrLat = $address->latitude ?? null;
        $addrLng = $address->longitude ?? null;

        if ($addrLat === null || $addrLng === null || $addrLat === '' || $addrLng === '') {
            return null;
        }

        return app(GoogleMapsService::class)->drivingDistanceKm(
            (float) $storeLat,
            (float) $storeLng,
            (float) $addrLat,
            (float) $addrLng,
        );
    }

    private static function getPincodeDeliveryInfo(object $address, int $storeId): ?object
    {
        $pincode = $address->pincode ?? null;
        if (! $pincode) {
            return null;
        }

        $row = DB::table('delivery_pincodes')
            ->where('store_id', $storeId)
            ->where('pincode', $pincode)
            ->where('status', 1)
            ->first();

        if (! $row) {
            return null;
        }

        return (object) [
            'id' => $row->id,
            'delivery_charge' => (float) $row->delivery_charge,
            'area_name' => $row->area_name,
        ];
    }

    private static function getStateDeliveryInfo(object $address, int $storeId): ?object
    {
        $state = $address->state ?? null;
        if (! $state) {
            return null;
        }

        $row = DB::table('delivery_states')
            ->where('store_id', $storeId)
            ->where('state_name', $state)
            ->where('status', 1)
            ->first();

        if (! $row) {
            return null;
        }

        return (object) [
            'id' => $row->id,
            'delivery_charge' => (float) $row->delivery_charge,
            'area_name' => $row->state_name,
        ];
    }

    private static function getWeightDeliveryInfo(object $address, int $totalWeightGrams, int $storeId): ?object
    {
        $state = $address->state ?? null;
        $usedDefault = false;

        $rate = null;
        if ($state) {
            $rate = DB::table('weight_delivery_rates')
                ->where('store_id', $storeId)
                ->where('state_name', $state)
                ->where('status', 1)
                ->first();
        }

        if (! $rate) {
            $rate = DB::table('weight_delivery_rates')
                ->where('store_id', $storeId)
                ->where('is_default', 1)
                ->where('status', 1)
                ->first();
            $usedDefault = (bool) $rate;
        }

        if (! $rate) {
            return null;
        }

        $chargedKg = $totalWeightGrams > 0 ? (int) ceil($totalWeightGrams / 1000) : 0;
        $deliveryCharge = $chargedKg * (float) $rate->rate_per_kg;

        return (object) [
            'id' => $rate->id,
            'delivery_charge' => $deliveryCharge,
            'area_name' => $rate->state_name ?? 'All Other States',
            'rate_per_kg' => (float) $rate->rate_per_kg,
            'charged_kg' => $chargedKg,
            'used_default_rate' => $usedDefault,
        ];
    }

    private static function haversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        return app(GoogleMapsService::class)->haversineKm($lat1, $lng1, $lat2, $lng2);
    }

    public static function getNotDeliverableMessage(?int $storeId = null): string
    {
        $mode = self::getMode($storeId);
        if ($mode === 'weight') {
            return 'Sorry, we do not have a delivery rate configured for your state yet.';
        }

        return $mode === 'state'
            ? 'Sorry, we do not deliver to your state yet.'
            : 'Sorry, we do not deliver to your pincode yet.';
    }

    public static function fulfillmentLabel(string $fulfillmentType): string
    {
        return $fulfillmentType === 'rider' ? 'Delivery partner' : 'Courier delivery';
    }
}
