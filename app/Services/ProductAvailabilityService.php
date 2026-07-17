<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class ProductAvailabilityService
{
    /**
     * Check if a product is available for delivery to the given address
     *
     * @param  int  $productId
     * @param  object  $address  Address record with pincode/state
     * @return array ['available' => bool, 'message' => string|null]
     */
    public static function checkProductAvailability(int $productId, object $address): array
    {
        // Get product
        $product = DB::table('product')->where('id', $productId)->first();

        if (! $product) {
            return ['available' => false, 'message' => 'Product not found'];
        }

        // If product has no delivery restrictions, it's available everywhere
        if (! $product->has_delivery_restrictions) {
            return ['available' => true, 'message' => null];
        }

        // Get delivery mode to know which location type to check
        $storeId = $product->store_id;
        $deliveryMode = DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'delivery_mode')
            ->value('value') ?? 'pincode';

        // Get product restrictions
        $restrictions = DB::table('product_delivery_restrictions')
            ->where('product_id', $productId)
            ->where('store_id', $storeId)
            ->get();

        if ($restrictions->isEmpty()) {
            // Has restrictions flag but no actual restrictions - treat as available
            return ['available' => true, 'message' => null];
        }

        // All restrictions should have same type - get the first one
        $restrictionType = $restrictions->first()->restriction_type; // 'allow' or 'deny'

        // Check based on delivery mode
        if ($deliveryMode === 'pincode') {
            return self::checkPincodeAvailability($productId, $address->pincode, $restrictionType, $restrictions, $product->pname);
        } elseif ($deliveryMode === 'state') {
            return self::checkStateAvailability($productId, $address->state, $restrictionType, $restrictions, $product->pname);
        }

        // Unknown delivery mode - default to available
        return ['available' => true, 'message' => null];
    }

    /**
     * Check availability based on pincode
     */
    private static function checkPincodeAvailability(int $productId, string $pincode, string $restrictionType, $restrictions, string $productName): array
    {
        // Find the pincode ID
        $pincodeRecord = DB::table('delivery_pincodes')
            ->where('pincode', $pincode)
            ->first();

        if (! $pincodeRecord) {
            // Pincode not in system - not serviceable
            return ['available' => false, 'message' => "{$productName} is not available for delivery to pincode {$pincode}"];
        }

        // Get pincode restrictions for this product
        $pincodeRestrictions = $restrictions->where('location_type', 'pincode');
        $isRestricted = $pincodeRestrictions->contains('location_id', $pincodeRecord->id);

        if ($restrictionType === 'allow') {
            // Allow mode: Product available ONLY if pincode is in list
            if ($isRestricted) {
                return ['available' => true, 'message' => null];
            } else {
                return ['available' => false, 'message' => "{$productName} is not available for delivery to your location"];
            }
        } else {
            // Deny mode: Product available everywhere EXCEPT if pincode is in list
            if ($isRestricted) {
                return ['available' => false, 'message' => "{$productName} cannot be delivered to your location"];
            } else {
                return ['available' => true, 'message' => null];
            }
        }
    }

    /**
     * Check availability based on state
     */
    private static function checkStateAvailability(int $productId, ?string $state, string $restrictionType, $restrictions, string $productName): array
    {
        if (empty($state)) {
            return ['available' => false, 'message' => "{$productName} is not available for delivery (state not specified)"];
        }

        // Find the state ID
        $stateRecord = DB::table('delivery_states')
            ->where('state_name', $state)
            ->first();

        if (! $stateRecord) {
            // State not in system - not serviceable
            return ['available' => false, 'message' => "{$productName} is not available for delivery to {$state}"];
        }

        // Get state restrictions for this product
        $stateRestrictions = $restrictions->where('location_type', 'state');
        $isRestricted = $stateRestrictions->contains('location_id', $stateRecord->id);

        if ($restrictionType === 'allow') {
            // Allow mode: Product available ONLY if state is in list
            if ($isRestricted) {
                return ['available' => true, 'message' => null];
            } else {
                return ['available' => false, 'message' => "{$productName} is not available for delivery to your state"];
            }
        } else {
            // Deny mode: Product available everywhere EXCEPT if state is in list
            if ($isRestricted) {
                return ['available' => false, 'message' => "{$productName} cannot be delivered to your state"];
            } else {
                return ['available' => true, 'message' => null];
            }
        }
    }

    /**
     * Check multiple products at once
     *
     * @param  array  $productIds
     * @param  object  $address
     * @return array ['available' => bool, 'unavailable_products' => array]
     */
    public static function checkMultipleProducts(array $productIds, object $address): array
    {
        $unavailableProducts = [];

        foreach ($productIds as $productId) {
            $result = self::checkProductAvailability($productId, $address);
            if (! $result['available']) {
                $unavailableProducts[] = [
                    'product_id' => $productId,
                    'message' => $result['message'],
                ];
            }
        }

        return [
            'available' => empty($unavailableProducts),
            'unavailable_products' => $unavailableProducts,
        ];
    }

    /**
     * Get courier service for a location
     */
    public static function getCourierForLocation(object $address): ?object
    {
        $storeId = Setting::get('store_id', 1);
        $deliveryMode = DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'delivery_mode')
            ->value('value') ?? 'pincode';

        if ($deliveryMode === 'pincode') {
            $deliveryLocation = DB::table('delivery_pincodes')
                ->leftJoin('courier_services', 'delivery_pincodes.courier_service_id', '=', 'courier_services.id')
                ->where('delivery_pincodes.pincode', $address->pincode)
                ->select(
                    'courier_services.id',
                    'courier_services.name',
                    'courier_services.tracking_url',
                    'courier_services.contact_number'
                )
                ->first();
        } else {
            $deliveryLocation = DB::table('delivery_states')
                ->leftJoin('courier_services', 'delivery_states.courier_service_id', '=', 'courier_services.id')
                ->where('delivery_states.state_name', $address->state)
                ->select(
                    'courier_services.id',
                    'courier_services.name',
                    'courier_services.tracking_url',
                    'courier_services.contact_number'
                )
                ->first();
        }

        return $deliveryLocation ?? null;
    }
}
