<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProductDeliveryController extends Controller
{
    /**
     * Get product delivery restrictions
     */
    public function getRestrictions(int $productId): JsonResponse
    {
        $storeId = $this->storeId();

        $product = DB::table('product')
            ->where('id', $productId)
            ->where('store_id', $storeId)
            ->first(['id', 'pname', 'has_delivery_restrictions']);

        if (! $product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found',
            ], 404);
        }

        if (! $product->has_delivery_restrictions) {
            return response()->json([
                'success' => true,
                'data' => [
                    'has_restrictions' => false,
                    'restriction_type' => null,
                    'restrictions' => [],
                ],
            ]);
        }

        // Get restrictions
        $restrictions = DB::table('product_delivery_restrictions')
            ->where('product_id', $productId)
            ->where('store_id', $storeId)
            ->get();

        // Get the restriction type (should be same for all)
        $restrictionType = $restrictions->first()->restriction_type ?? 'allow';

        // Group by location type and fetch details
        $formatted = [
            'pincodes' => [],
            'states' => [],
        ];

        foreach ($restrictions as $r) {
            if ($r->location_type === 'pincode') {
                $pincode = DB::table('delivery_pincodes as dp')
                    ->leftJoin('courier_services as cs', 'dp.courier_service_id', '=', 'cs.id')
                    ->where('dp.id', $r->location_id)
                    ->select('dp.*', 'cs.name as courier_name')
                    ->first();
                
                if ($pincode) {
                    $formatted['pincodes'][] = $pincode;
                }
            } elseif ($r->location_type === 'state') {
                $state = DB::table('delivery_states as ds')
                    ->leftJoin('courier_services as cs', 'ds.courier_service_id', '=', 'cs.id')
                    ->where('ds.id', $r->location_id)
                    ->select('ds.*', 'cs.name as courier_name')
                    ->first();
                
                if ($state) {
                    $formatted['states'][] = $state;
                }
            }
        }

        return response()->json([
            'success' => true,
            'data' => [
                'has_restrictions' => true,
                'restriction_type' => $restrictionType,
                'restrictions' => $formatted,
            ],
        ]);
    }

    /**
     * Update product delivery restrictions
     */
    public function updateRestrictions(Request $request, int $productId): JsonResponse
    {
        $validated = $request->validate([
            'has_restrictions' => 'required|boolean',
            'restriction_type' => 'required_if:has_restrictions,true|in:allow,deny',
            'pincodes' => 'nullable|array',
            'pincodes.*' => 'integer|exists:delivery_pincodes,id',
            'states' => 'nullable|array',
            'states.*' => 'integer|exists:delivery_states,id',
        ]);

        $storeId = $this->storeId();

        $product = DB::table('product')
            ->where('id', $productId)
            ->where('store_id', $storeId)
            ->first();

        if (! $product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found',
            ], 404);
        }

        DB::beginTransaction();

        try {
            // Update product flag
            DB::table('product')
                ->where('id', $productId)
                ->update([
                    'has_delivery_restrictions' => $validated['has_restrictions'],
                    'updated_at' => now(),
                ]);

            // Delete existing restrictions
            DB::table('product_delivery_restrictions')
                ->where('product_id', $productId)
                ->where('store_id', $storeId)
                ->delete();

            // If restrictions are enabled, insert new ones
            if ($validated['has_restrictions']) {
                $restrictionType = $validated['restriction_type'];
                $insertData = [];

                // Add pincode restrictions
                if (! empty($validated['pincodes'])) {
                    foreach ($validated['pincodes'] as $pincodeId) {
                        $insertData[] = [
                            'product_id' => $productId,
                            'store_id' => $storeId,
                            'restriction_type' => $restrictionType,
                            'location_type' => 'pincode',
                            'location_id' => $pincodeId,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ];
                    }
                }

                // Add state restrictions
                if (! empty($validated['states'])) {
                    foreach ($validated['states'] as $stateId) {
                        $insertData[] = [
                            'product_id' => $productId,
                            'store_id' => $storeId,
                            'restriction_type' => $restrictionType,
                            'location_type' => 'state',
                            'location_id' => $stateId,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ];
                    }
                }

                if (! empty($insertData)) {
                    DB::table('product_delivery_restrictions')->insert($insertData);
                }
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Delivery restrictions updated successfully',
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to update restrictions: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get available delivery locations (for dropdown/selection)
     */
    public function getAvailableLocations(): JsonResponse
    {
        $storeId = $this->storeId();

        // Get current delivery mode
        $deliveryMode = DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'delivery_mode')
            ->value('value') ?? 'pincode';

        $locations = [];

        if ($deliveryMode === 'pincode') {
            $locations['pincodes'] = DB::table('delivery_pincodes as dp')
                ->leftJoin('courier_services as cs', 'dp.courier_service_id', '=', 'cs.id')
                ->where('dp.store_id', $storeId)
                ->where('dp.status', 1)
                ->orderBy('dp.area_name')
                ->orderBy('dp.pincode')
                ->select(
                    'dp.id',
                    'dp.pincode',
                    'dp.area_name',
                    'dp.delivery_charge',
                    'dp.courier_service_id',
                    'cs.name as courier_name'
                )
                ->get();
        } else {
            $locations['states'] = DB::table('delivery_states as ds')
                ->leftJoin('courier_services as cs', 'ds.courier_service_id', '=', 'cs.id')
                ->where('ds.store_id', $storeId)
                ->where('ds.status', 1)
                ->orderBy('ds.state_name')
                ->select(
                    'ds.id',
                    'ds.state_name',
                    'ds.delivery_charge',
                    'ds.courier_service_id',
                    'cs.name as courier_name'
                )
                ->get();
        }

        return response()->json([
            'success' => true,
            'data' => [
                'delivery_mode' => $deliveryMode,
                'locations' => $locations,
            ],
        ]);
    }
}
