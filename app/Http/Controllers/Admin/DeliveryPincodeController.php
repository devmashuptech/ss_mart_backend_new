<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryPincodeController extends Controller
{
    public function index(): Response
    {
        $storeId = $this->storeId();
        $query = DB::table('delivery_pincodes as dp')
            ->leftJoin('courier_services as cs', 'dp.courier_service_id', '=', 'cs.id')
            ->where('dp.store_id', $storeId)
            ->select('dp.*', 'cs.name as courier_name');

        if (request('search')) {
            $query->where(function ($q) {
                $q->where('dp.pincode', 'like', '%'.request('search').'%')
                    ->orWhere('dp.area_name', 'like', '%'.request('search').'%')
                    ->orWhere('cs.name', 'like', '%'.request('search').'%');
            });
        }

        $query->orderBy(request('sort', 'dp.id'), request('order', 'desc'));
        $pincodes = $query->paginate(request('per_page', 10));

        $pincodes->getCollection()->transform(function ($pincode) {
            $pincode->delivery_charge = (float) $pincode->delivery_charge;
            $pincode->status = (int) $pincode->status;

            return $pincode;
        });

        // Get active couriers for dropdown
        $couriers = DB::table('courier_services')
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('Admin/DeliveryPincodes/Index', [
            'pincodes' => $pincodes,
            'couriers' => $couriers,
            'delivery_mode' => DB::table('settings')->where('store_id', $storeId)->where('key', 'delivery_mode')->value('value') ?? 'pincode',
            'stats' => [
                'total' => DB::table('delivery_pincodes')->where('store_id', $storeId)->count(),
                'active' => DB::table('delivery_pincodes')->where('store_id', $storeId)->where('status', 1)->count(),
                'inactive' => DB::table('delivery_pincodes')->where('store_id', $storeId)->where('status', 0)->count(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pincode' => 'required|string|max:10|unique:delivery_pincodes,pincode',
            'area_name' => 'required|string|max:100',
            'delivery_charge' => 'required|numeric|min:0|max:9999.99',
            'courier_service_id' => 'nullable|integer|exists:courier_services,id',
            'status' => 'required|integer|in:0,1',
        ]);

        $id = DB::table('delivery_pincodes')->insertGetId(array_merge($validated, ['store_id' => $this->storeId()]));
        $pincode = DB::table('delivery_pincodes')->where('id', $id)->first();

        $pincode->delivery_charge = (float) $pincode->delivery_charge;
        $pincode->status = (int) $pincode->status;

        return response()->json(['type' => 'success', 'message' => 'Delivery pincode created successfully', 'data' => $pincode]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'pincode' => 'required|string|max:10|unique:delivery_pincodes,pincode,'.$id,
            'area_name' => 'required|string|max:100',
            'delivery_charge' => 'required|numeric|min:0|max:9999.99',
            'courier_service_id' => 'nullable|integer|exists:courier_services,id',
            'status' => 'required|integer|in:0,1',
        ]);

        DB::table('delivery_pincodes')->where('store_id', $this->storeId())->where('id', $id)->update($validated);
        $pincode = DB::table('delivery_pincodes')->where('id', $id)->first();

        $pincode->delivery_charge = (float) $pincode->delivery_charge;
        $pincode->status = (int) $pincode->status;

        return response()->json(['type' => 'success', 'message' => 'Delivery pincode updated successfully', 'data' => $pincode]);
    }

    public function destroy(int $id): JsonResponse
    {
        DB::table('delivery_pincodes')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return response()->json(['type' => 'success', 'message' => 'Delivery pincode deleted successfully']);
    }

    public function updateMode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'mode' => 'required|in:pincode,state,weight',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'delivery_mode'],
            ['value' => $validated['mode']]
        );

        return response()->json(['type' => 'success', 'message' => 'Delivery mode updated successfully', 'mode' => $validated['mode']]);
    }

    public function updateCustomChargeMode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enabled' => 'required|boolean',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'custom_delivery_charge_mode'],
            ['value' => $validated['enabled'] ? '1' : '0']
        );

        return response()->json([
            'type' => 'success',
            'message' => $validated['enabled']
                ? 'Custom delivery charge mode enabled.'
                : 'Custom delivery charge mode disabled.',
            'enabled' => (bool) $validated['enabled'],
        ]);
    }

    public function updatePerKmFee(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'delivery_fee_per_km' => 'required|numeric|min:0|max:9999.99',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'delivery_fee_per_km'],
            ['value' => (string) $validated['delivery_fee_per_km']]
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Per km delivery fee updated.',
            'delivery_fee_per_km' => (float) $validated['delivery_fee_per_km'],
        ]);
    }

    public function updatePartnerFeePercent(Request $request): JsonResponse
    {
        $storeId = $this->storeId();
        $customMode = (bool) (DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', 'custom_delivery_charge_mode')
            ->value('value') ?? '0');

        if (! $customMode) {
            return response()->json([
                'type' => 'error',
                'message' => 'Enable custom delivery charge mode before setting partner fee percentage.',
            ], 422);
        }

        $validated = $request->validate([
            'delivery_partner_fee_percent' => 'required|numeric|min:0|max:100',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'delivery_partner_fee_percent'],
            ['value' => (string) $validated['delivery_partner_fee_percent']]
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Delivery partner fee percentage updated.',
            'delivery_partner_fee_percent' => (float) $validated['delivery_partner_fee_percent'],
        ]);
    }

    public function updateRiderZoneType(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'zone_type' => 'required|in:pincode,state,radius',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'custom_rider_zone_type'],
            ['value' => $validated['zone_type']]
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Rider delivery zone type updated.',
            'zone_type' => $validated['zone_type'],
        ]);
    }

    public function updateRiderZoneRadius(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'custom_rider_zone_radius_km' => 'required|numeric|min:0|max:9999.99',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'custom_rider_zone_radius_km'],
            ['value' => (string) $validated['custom_rider_zone_radius_km']]
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Rider delivery radius updated.',
            'custom_rider_zone_radius_km' => (float) $validated['custom_rider_zone_radius_km'],
        ]);
    }

    public function updateTimeslotRequired(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'required' => 'required|boolean',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'timeslot_required'],
            ['value' => $validated['required'] ? '1' : '0']
        );

        return response()->json([
            'type' => 'success',
            'message' => $validated['required']
                ? 'Time slot selection is now required at checkout.'
                : 'Time slot selection is now optional at checkout.',
            'required' => (bool) $validated['required'],
        ]);
    }
}
