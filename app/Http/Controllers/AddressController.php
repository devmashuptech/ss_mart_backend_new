<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Services\DeliveryService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class AddressController extends Controller
{
    /**
     * Get available delivery pincodes
     */
    public function getDeliveryPincodes()
    {
        $pincodes = DB::table('delivery_pincodes')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->select(
                'pincode',
                'area_name',
                'delivery_charge'
            )
            ->orderBy('pincode')
            ->get()
            ->map(function ($item) {
                return [
                    'pincode' => $item->pincode,
                    'label' => "{$item->pincode} - {$item->area_name} (₹{$item->delivery_charge})",
                    'area_name' => $item->area_name,
                    'delivery_charge' => floatval($item->delivery_charge),
                ];
            });

        return response()->json([
            'pincodes' => $pincodes,
        ]);
    }

    /**
     * Get available delivery states
     */
    public function getDeliveryStates()
    {
        $states = DB::table('delivery_states')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->select('state_name', 'delivery_charge')
            ->orderBy('state_name')
            ->get()
            ->map(function ($item) {
                return [
                    'state_name'      => $item->state_name,
                    'label'           => "{$item->state_name} (₹{$item->delivery_charge})",
                    'delivery_charge' => floatval($item->delivery_charge),
                ];
            });

        return response()->json([
            'states' => $states,
        ]);
    }

    /**
     * Store a new address
     */
    public function store(Request $request)
    {
        if (!Auth::check()) {
            return response()->json([
                'type' => 'error',
                'message' => 'Unauthorized',
            ], 401);
        }

        $isPincodeMode = DeliveryService::getMode() === 'pincode';
        $validated = $request->validate([
            'full_address' => 'required|string',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'pincode' => ($isPincodeMode ? 'required' : 'nullable') . '|string|max:10',
            'landmark' => 'nullable|string|max:150',
            'address_type' => 'required|in:home,work,other',
            'is_default' => 'boolean',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        try {
            DB::beginTransaction();

            // Check deliverability based on current delivery mode
            $tempAddress = (object) array_merge([
                'pincode' => $validated['pincode'] ?? null,
                'state' => $validated['state'],
            ], array_filter([
                'latitude' => $validated['latitude'] ?? null,
                'longitude' => $validated['longitude'] ?? null,
            ], fn ($value) => $value !== null));
            $deliveryInfo = DeliveryService::getDeliveryInfo($tempAddress);

            if (!$deliveryInfo) {
                return response()->json([
                    'type' => 'error',
                    'message' => DeliveryService::getNotDeliverableMessage(),
                ], 400);
            }

            // If this is set as default, unset all other defaults
            if ($validated['is_default'] ?? false) {
                Address::where('user_id', Auth::id())
                    ->update(['is_default' => 0]);
            }

            // If user has no addresses, make this default
            $hasAddresses = Address::where('user_id', Auth::id())->exists();
            if (!$hasAddresses) {
                $validated['is_default'] = 1;
            }

            $address = Address::create([
                'user_id' => Auth::id(),
                'full_address' => $validated['full_address'],
                'city' => $validated['city'],
                'state' => $validated['state'] ?? null,
                'pincode' => $validated['pincode'] ?? '',
                'landmark' => $validated['landmark'] ?? '',
                'latitude' => $validated['latitude'] ?? null,
                'longitude' => $validated['longitude'] ?? null,
                'address_type' => $validated['address_type'],
                'is_default' => $validated['is_default'] ?? 0,
                'created_at' => now(),
            ]);

            DB::commit();

            // Return address with delivery info
            return response()->json([
                'type' => 'success',
                'message' => 'Address added successfully!',
                'address' => [
                    'id' => $address->id,
                    'full_address' => $address->full_address,
                    'city' => $address->city,
                    'state' => $address->state,
                    'pincode' => $address->pincode,
                    'landmark' => $address->landmark,
                    'address_type' => $address->address_type,
                    'is_default' => $address->is_default,
                    'is_deliverable' => true,
                    'delivery_charge' => floatval($deliveryInfo->delivery_charge),
                    'delivery_area_id' => null,
                    'delivery_area_name' => $deliveryInfo->area_name,
                ],
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'type' => 'error',
                'message' => 'Failed to add address: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update an existing address
     */
    public function update(Request $request, $id)
    {
        if (!Auth::check()) {
            return response()->json([
                'type' => 'error',
                'message' => 'Unauthorized',
            ], 401);
        }

        $address = Address::where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (!$address) {
            return response()->json([
                'type' => 'error',
                'message' => 'Address not found',
            ], 404);
        }

        $isPincodeMode = DeliveryService::getMode() === 'pincode';
        $validated = $request->validate([
            'full_address' => 'required|string',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'pincode' => ($isPincodeMode ? 'required' : 'nullable') . '|string|max:10',
            'landmark' => 'nullable|string|max:150',
            'address_type' => 'required|in:home,work,other',
            'is_default' => 'boolean',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        try {
            DB::beginTransaction();

            // Check deliverability (informational — address is always saved)
            $tempAddress = (object) array_merge([
                'pincode' => $validated['pincode'] ?? null,
                'state' => $validated['state'] ?? null,
            ], array_filter([
                'latitude' => $validated['latitude'] ?? null,
                'longitude' => $validated['longitude'] ?? null,
            ], fn ($value) => $value !== null));
            $deliveryInfo = DeliveryService::getDeliveryInfo($tempAddress);
            $isDeliverable = $deliveryInfo !== null;

            // If this is set as default, unset all other defaults
            if ($validated['is_default'] ?? false) {
                Address::where('user_id', Auth::id())
                    ->where('id', '!=', $id)
                    ->update(['is_default' => 0]);
            }

            $address->update([
                'full_address' => $validated['full_address'],
                'city' => $validated['city'],
                'state' => $validated['state'] ?? null,
                'pincode' => $validated['pincode'] ?? '',
                'landmark' => $validated['landmark'] ?? '',
                'latitude' => $validated['latitude'] ?? null,
                'longitude' => $validated['longitude'] ?? null,
                'address_type' => $validated['address_type'],
                'is_default' => $validated['is_default'] ?? $address->is_default,
                'updated_at' => now(),
            ]);

            DB::commit();

            $type = $isDeliverable ? 'success' : 'warning';
            $message = $isDeliverable
                ? 'Address updated successfully!'
                : 'Address saved, but we do not deliver to this area yet.';

            // Return address with updated delivery info
            return response()->json([
                'type' => $type,
                'message' => $message,
                'address' => [
                    'id' => $address->id,
                    'full_address' => $address->full_address,
                    'city' => $address->city,
                    'state' => $address->state,
                    'pincode' => $address->pincode,
                    'landmark' => $address->landmark,
                    'address_type' => $address->address_type,
                    'is_default' => $address->is_default,
                    'is_deliverable' => $isDeliverable,
                    'delivery_charge' => $isDeliverable ? floatval($deliveryInfo->delivery_charge) : 0.0,
                    'delivery_area_id' => $deliveryInfo->id ?? null,
                    'delivery_area_name' => $deliveryInfo->area_name ?? null,
                ],
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'type' => 'error',
                'message' => 'Failed to update address: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Set an address as default
     */
    public function setDefault($id)
    {
        if (!Auth::check()) {
            return response()->json([
                'type' => 'error',
                'message' => 'Unauthorized',
            ], 401);
        }

        $address = Address::where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (!$address) {
            return response()->json([
                'type' => 'error',
                'message' => 'Address not found',
            ], 404);
        }

        try {
            DB::beginTransaction();

            // Unset all other defaults
            Address::where('user_id', Auth::id())
                ->update(['is_default' => 0]);

            // Set this as default
            $address->update(['is_default' => 1]);

            DB::commit();

            return response()->json([
                'type' => 'success',
                'message' => 'Default address updated successfully!',
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'type' => 'error',
                'message' => 'Failed to update default address: '.$e->getMessage(),
            ], 500);
        }
    }
}
