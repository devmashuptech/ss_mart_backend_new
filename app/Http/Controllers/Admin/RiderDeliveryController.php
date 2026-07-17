<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\DeliveryDispatchSettingsService;
use App\Services\DeliveryService;
use App\Services\DeliveryTipService;
use App\Services\RiderIncentiveService;
use App\Services\RiderIncentiveSettlementService;
use App\Services\RiderSettlementSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class RiderDeliveryController extends Controller
{
    public function index(): Response
    {
        $storeId = $this->storeId();
        $deliveryMode = DeliveryService::getMode($storeId);

        $pincodes = DB::table('delivery_pincodes')
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->orderBy('pincode')
            ->get(['id', 'pincode', 'area_name', 'delivery_charge', 'is_rider_zone']);

        $states = DB::table('delivery_states')
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->orderBy('state_name')
            ->get(['id', 'state_name', 'delivery_charge', 'rider_coverage']);

        $weightRates = DB::table('weight_delivery_rates')
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->where('is_default', 0)
            ->orderBy('state_name')
            ->get(['id', 'state_name', 'rate_per_kg', 'is_rider_zone']);

        $riderZonePincodes = DB::table('rider_zone_pincodes')
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->orderBy('pincode')
            ->get();

        $riderZoneMethod = DeliveryService::getRiderZoneMethod($storeId);
        if ($deliveryMode === 'pincode' && ! in_array($riderZoneMethod, ['pincode', 'radius'], true)) {
            $riderZoneMethod = 'pincode';
        }
        if ($deliveryMode === 'state' && ! in_array($riderZoneMethod, ['state', 'radius'], true)) {
            $riderZoneMethod = 'state';
        }

        return Inertia::render('Admin/Delivery/RiderDelivery/Index', [
            'delivery_mode' => $deliveryMode,
            'custom_delivery_charge_mode' => DeliveryService::isCustomChargeMode($storeId),
            'delivery_fee_per_km' => DeliveryService::getPerKmFee($storeId),
            'delivery_partner_fee_percent' => DeliveryService::getPartnerFeePercent($storeId),
            'rider_zone_method' => $riderZoneMethod,
            'rider_zone_radius_km' => DeliveryService::getRiderZoneRadiusKm($storeId),
            'serviceable_pincodes' => $pincodes->map(fn ($p) => [
                'id' => $p->id,
                'pincode' => $p->pincode,
                'area_name' => $p->area_name,
                'delivery_charge' => (float) $p->delivery_charge,
                'is_rider_zone' => (bool) $p->is_rider_zone,
            ]),
            'serviceable_states' => $states->map(fn ($s) => [
                'id' => $s->id,
                'state_name' => $s->state_name,
                'delivery_charge' => (float) $s->delivery_charge,
                'rider_coverage' => $s->rider_coverage ?? 'none',
            ]),
            'weight_rates' => $weightRates->map(fn ($r) => [
                'id' => $r->id,
                'state_name' => $r->state_name,
                'rate_per_kg' => (float) $r->rate_per_kg,
                'is_rider_zone' => (bool) $r->is_rider_zone,
            ]),
            'rider_zone_pincodes' => $riderZonePincodes,
            'stats' => [
                'rider_pincodes' => $pincodes->where('is_rider_zone', 1)->count(),
                'rider_states_full' => $states->where('rider_coverage', 'full')->count(),
                'rider_states_partial' => $states->where('rider_coverage', 'partial')->count(),
                'rider_weight_states' => $weightRates->where('is_rider_zone', 1)->count(),
                'overlay_pincodes' => $riderZonePincodes->count(),
            ],
            'delivery_tip_settings' => app(DeliveryTipService::class)->settingsForFrontend(),
            'delivery_dispatch_settings' => app(DeliveryDispatchSettingsService::class)->settingsForFrontend($storeId),
            'rider_weekly_incentive_settings' => app(RiderIncentiveService::class)->settingsForFrontend($storeId),
            'rider_settlement_settings' => app(RiderSettlementSettingsService::class)->settingsForFrontend($storeId),
        ]);
    }

    public function updateCustomChargeMode(Request $request): JsonResponse
    {
        $validated = $request->validate(['enabled' => 'required|boolean']);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'custom_delivery_charge_mode'],
            ['value' => $validated['enabled'] ? '1' : '0']
        );

        return response()->json([
            'type' => 'success',
            'message' => $validated['enabled']
                ? 'Rider delivery enabled with custom per-km pricing.'
                : 'Rider delivery disabled. Orders use Delivery Criteria charges as courier.',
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
        if (! DeliveryService::isCustomChargeMode($storeId)) {
            return response()->json([
                'type' => 'error',
                'message' => 'Enable rider delivery (custom charge) first.',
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

    public function updateRiderZoneMethod(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'method' => 'required|in:state,pincode,radius',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'rider_zone_method'],
            ['value' => $validated['method']]
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Rider zone method updated.',
            'method' => $validated['method'],
        ]);
    }

    public function updateRiderZoneRadius(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'rider_zone_radius_km' => 'required|numeric|min:0|max:9999.99',
        ]);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $this->storeId(), 'key' => 'custom_rider_zone_radius_km'],
            ['value' => (string) $validated['rider_zone_radius_km']]
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Rider zone radius updated.',
            'rider_zone_radius_km' => (float) $validated['rider_zone_radius_km'],
        ]);
    }

    public function updatePincodeRiderZones(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'zones' => 'required|array',
            'zones.*.id' => 'required|integer',
            'zones.*.is_rider_zone' => 'required|boolean',
        ]);

        $storeId = $this->storeId();
        foreach ($validated['zones'] as $row) {
            DB::table('delivery_pincodes')
                ->where('store_id', $storeId)
                ->where('id', $row['id'])
                ->where('status', 1)
                ->update(['is_rider_zone' => $row['is_rider_zone'] ? 1 : 0]);
        }

        return response()->json(['type' => 'success', 'message' => 'Rider pincodes updated.']);
    }

    public function updateStateRiderZones(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'zones' => 'required|array',
            'zones.*.id' => 'required|integer',
            'zones.*.rider_coverage' => 'required|in:none,full,partial',
        ]);

        $storeId = $this->storeId();
        foreach ($validated['zones'] as $row) {
            DB::table('delivery_states')
                ->where('store_id', $storeId)
                ->where('id', $row['id'])
                ->where('status', 1)
                ->update(['rider_coverage' => $row['rider_coverage']]);

            if ($row['rider_coverage'] !== 'partial') {
                $stateName = DB::table('delivery_states')->where('id', $row['id'])->value('state_name');
                if ($stateName) {
                    DB::table('rider_zone_pincodes')
                        ->where('store_id', $storeId)
                        ->where('state_name', $stateName)
                        ->delete();
                }
            }
        }

        return response()->json(['type' => 'success', 'message' => 'Rider states updated.']);
    }

    public function updateWeightRateRiderZones(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'zones' => 'required|array',
            'zones.*.id' => 'required|integer',
            'zones.*.is_rider_zone' => 'required|boolean',
        ]);

        $storeId = $this->storeId();
        foreach ($validated['zones'] as $row) {
            DB::table('weight_delivery_rates')
                ->where('store_id', $storeId)
                ->where('id', $row['id'])
                ->where('is_default', 0)
                ->where('status', 1)
                ->update(['is_rider_zone' => $row['is_rider_zone'] ? 1 : 0]);
        }

        return response()->json(['type' => 'success', 'message' => 'Rider weight states updated.']);
    }

    public function storeRiderZonePincode(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pincode' => 'required|string|max:10',
            'state_name' => 'nullable|string|max:100',
            'area_name' => 'nullable|string|max:100',
        ]);

        $storeId = $this->storeId();
        $pincode = $validated['pincode'];

        $existing = DB::table('rider_zone_pincodes')
            ->where('store_id', $storeId)
            ->where('pincode', $pincode)
            ->first();

        if ($existing) {
            DB::table('rider_zone_pincodes')
                ->where('id', $existing->id)
                ->update([
                    'state_name' => $validated['state_name'] ?? null,
                    'area_name' => $validated['area_name'] ?? null,
                    'status' => 1,
                    'updated_at' => now(),
                ]);
            $row = DB::table('rider_zone_pincodes')->where('id', $existing->id)->first();
        } else {
            $id = DB::table('rider_zone_pincodes')->insertGetId([
                'store_id' => $storeId,
                'pincode' => $pincode,
                'state_name' => $validated['state_name'] ?? null,
                'area_name' => $validated['area_name'] ?? null,
                'status' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $row = DB::table('rider_zone_pincodes')->where('id', $id)->first();
        }

        return response()->json([
            'type' => 'success',
            'message' => 'Rider zone pincode saved.',
            'data' => $row,
        ]);
    }

    public function destroyRiderZonePincode(int $id): JsonResponse
    {
        DB::table('rider_zone_pincodes')
            ->where('store_id', $this->storeId())
            ->where('id', $id)
            ->delete();

        return response()->json(['type' => 'success', 'message' => 'Rider zone pincode removed.']);
    }

    public function updateWeeklyIncentiveSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enabled' => 'required|boolean',
            'rating_bonus_enabled' => 'required|boolean',
            'tiers' => 'required|string|max:500',
            'min_rating' => 'required|numeric|min:1|max:5',
            'min_ratings' => 'required|integer|min:0|max:999',
        ]);

        $storeId = $this->storeId();

        try {
            app(RiderIncentiveSettlementService::class)->settleOpenCompletedWeeksForStore($storeId, 4);
        } catch (\Throwable $e) {
            report($e);
        }

        $tiers = collect(explode(',', $validated['tiers']))
            ->map(function (string $chunk) {
                $parts = array_map('trim', explode(':', $chunk));

                if (count($parts) < 2) {
                    return null;
                }

                $deliveries = (int) $parts[0];
                $baseBonus = round((float) $parts[1], 2);
                $ratingExtra = round((float) ($parts[2] ?? 0), 2);

                if ($deliveries <= 0 || $baseBonus <= 0) {
                    return null;
                }

                return $deliveries.':'.$baseBonus.':'.max(0, $ratingExtra);
            })
            ->filter()
            ->values()
            ->implode(',');

        if ($tiers === '') {
            return response()->json([
                'type' => 'error',
                'message' => 'Enter at least one valid checkpoint (deliveries:base_bonus:rating_extra). Example: 20:100:50,30:200:100',
            ], 422);
        }

        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'enable_rider_weekly_incentive'],
            ['value' => $validated['enabled'] ? '1' : '0']
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'enable_rider_weekly_rating_bonus'],
            ['value' => $validated['rating_bonus_enabled'] ? '1' : '0']
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'rider_weekly_incentive_tiers'],
            ['value' => $tiers]
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'rider_weekly_incentive_min_rating'],
            ['value' => (string) $validated['min_rating']]
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'rider_weekly_incentive_min_ratings'],
            ['value' => (string) $validated['min_ratings']]
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Weekly partner reward settings updated.',
            'rider_weekly_incentive_settings' => app(RiderIncentiveService::class)->settingsForFrontend($storeId),
        ]);
    }

    public function updateTipSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enabled' => 'required|boolean',
            'presets' => 'required|string|max:100',
            'min' => 'required|numeric|min:0|max:9999.99',
            'max' => 'required|numeric|min:0|max:9999.99|gte:min',
        ]);

        $storeId = $this->storeId();
        $presets = collect(explode(',', $validated['presets']))
            ->map(fn ($value) => (int) trim($value))
            ->filter(fn ($value) => $value > 0)
            ->values()
            ->implode(',');

        if ($presets === '') {
            return response()->json([
                'type' => 'error',
                'message' => 'Enter at least one valid preset amount.',
            ], 422);
        }

        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'enable_delivery_tips'],
            ['value' => $validated['enabled'] ? '1' : '0']
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'delivery_tip_presets'],
            ['value' => $presets]
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'delivery_tip_min'],
            ['value' => (string) $validated['min']]
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'delivery_tip_max'],
            ['value' => (string) $validated['max']]
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Delivery tip settings updated.',
            'delivery_tip_settings' => app(DeliveryTipService::class)->settingsForFrontend(),
        ]);
    }

    public function updateBatchDispatchSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enable_addon_batch' => 'required|boolean',
            'batch_max_detour_km' => 'required|numeric|min:0.1|max:50',
            'batch_max_address_distance_km' => 'required|numeric|min:0.1|max:50',
            'max_orders_per_rider' => 'required|integer|min:1|max:5',
        ]);

        $settings = app(DeliveryDispatchSettingsService::class)
            ->saveBatchSettings($this->storeId(), $validated);

        return response()->json([
            'type' => 'success',
            'message' => 'Grouped delivery settings saved.',
            'delivery_dispatch_settings' => $settings,
        ]);
    }

    public function updateCannotCompleteSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enable_cannot_complete_delivery' => 'required|boolean',
        ]);

        $settings = app(DeliveryDispatchSettingsService::class)
            ->saveCannotCompleteSettings(
                $this->storeId(),
                (bool) $validated['enable_cannot_complete_delivery'],
            );

        return response()->json([
            'type' => 'success',
            'message' => 'Delivery issue settings saved.',
            'delivery_dispatch_settings' => $settings,
        ]);
    }

    public function updateDispatchSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'enable_addon_batch' => 'required|boolean',
            'batch_max_detour_km' => 'required|numeric|min:0.1|max:50',
            'batch_max_address_distance_km' => 'required|numeric|min:0.1|max:50',
            'max_orders_per_rider' => 'required|integer|min:1|max:5',
            'enable_cannot_complete_delivery' => 'required|boolean',
        ]);

        $settings = app(DeliveryDispatchSettingsService::class)
            ->save($this->storeId(), $validated);

        return response()->json([
            'type' => 'success',
            'message' => 'Dispatch rules updated.',
            'delivery_dispatch_settings' => $settings,
        ]);
    }

    public function getStatePartialPincodes(string $stateName): JsonResponse
    {
        $storeId = $this->storeId();
        $pincodes = DB::table('rider_zone_pincodes')
            ->where('store_id', $storeId)
            ->where('state_name', $stateName)
            ->where('status', 1)
            ->orderBy('pincode')
            ->get();

        return response()->json(['type' => 'success', 'data' => $pincodes]);
    }
}
