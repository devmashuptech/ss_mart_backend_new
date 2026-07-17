<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WeightDeliveryRateController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $storeId = $this->storeId();
        $validated = $request->validate([
            'state_name'  => 'nullable|string|max:100|unique:weight_delivery_rates,state_name',
            'rate_per_kg' => 'required|numeric|min:0|max:99999.99',
            'is_default'  => 'required|integer|in:0,1',
            'status'      => 'required|integer|in:0,1',
        ]);

        // Only one default row allowed
        if ($validated['is_default']) {
            $existing = DB::table('weight_delivery_rates')->where('store_id', $storeId)->where('is_default', 1)->first();
            if ($existing) {
                return response()->json([
                    'type'    => 'error',
                    'message' => 'A default "All Other States" rate already exists. Please edit or delete it first.',
                ], 422);
            }
            $validated['state_name'] = null;
        }

        $id   = DB::table('weight_delivery_rates')->insertGetId(array_merge($validated, [
            'store_id'   => $storeId,
            'created_at' => now(),
            'updated_at' => now(),
        ]));
        $rate = DB::table('weight_delivery_rates')->where('id', $id)->first();

        return response()->json([
            'type'    => 'success',
            'message' => 'Weight delivery rate created successfully',
            'data'    => $this->cast($rate),
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $storeId = $this->storeId();
        $validated = $request->validate([
            'state_name'  => 'nullable|string|max:100|unique:weight_delivery_rates,state_name,' . $id,
            'rate_per_kg' => 'required|numeric|min:0|max:99999.99',
            'is_default'  => 'required|integer|in:0,1',
            'status'      => 'required|integer|in:0,1',
        ]);

        // Only one default row allowed
        if ($validated['is_default']) {
            $existing = DB::table('weight_delivery_rates')
                ->where('store_id', $storeId)
                ->where('is_default', 1)
                ->where('id', '!=', $id)
                ->first();
            if ($existing) {
                return response()->json([
                    'type'    => 'error',
                    'message' => 'A default "All Other States" rate already exists. Please edit or delete it first.',
                ], 422);
            }
            $validated['state_name'] = null;
        }

        DB::table('weight_delivery_rates')->where('store_id', $storeId)->where('id', $id)->update(array_merge($validated, [
            'updated_at' => now(),
        ]));
        $rate = DB::table('weight_delivery_rates')->where('id', $id)->first();

        return response()->json([
            'type'    => 'success',
            'message' => 'Weight delivery rate updated successfully',
            'data'    => $this->cast($rate),
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        DB::table('weight_delivery_rates')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return response()->json([
            'type'    => 'success',
            'message' => 'Weight delivery rate deleted successfully',
        ]);
    }

    private function cast(object $rate): object
    {
        $rate->rate_per_kg  = (float) $rate->rate_per_kg;
        $rate->is_default   = (int) $rate->is_default;
        $rate->status       = (int) $rate->status;
        return $rate;
    }
}
