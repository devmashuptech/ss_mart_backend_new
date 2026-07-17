<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryCriteriaController extends Controller
{
    public function index(): Response
    {
        $storeId = $this->storeId();
        $tab = request('tab', 'pincodes');
        $deliveryMode = DB::table('settings')->where('store_id', $storeId)->where('key', 'delivery_mode')->value('value') ?? 'pincode';
        $timeslotRequired = (bool) (DB::table('settings')->where('store_id', $storeId)->where('key', 'timeslot_required')->value('value') ?? '0');

        // -- Pincodes --
        $pincodeQuery = DB::table('delivery_pincodes')->where('store_id', $storeId);
        if ($tab === 'pincodes' && request('search')) {
            $pincodeQuery->where(function ($q) {
                $q->where('pincode', 'like', '%'.request('search').'%')
                    ->orWhere('area_name', 'like', '%'.request('search').'%');
            });
        }
        $pincodeQuery->orderBy(
            $tab === 'pincodes' ? request('sort', 'id') : 'id',
            $tab === 'pincodes' ? request('order', 'desc') : 'desc'
        );
        $pincodes = $pincodeQuery->paginate($tab === 'pincodes' ? request('per_page', 10) : 10);
        $pincodes->getCollection()->transform(function ($p) {
            $p->delivery_charge = (float) $p->delivery_charge;
            $p->status = (int) $p->status;

            return $p;
        });

        // -- States --
        $stateQuery = DB::table('delivery_states')->where('store_id', $storeId);
        if ($tab === 'states' && request('search')) {
            $stateQuery->where('state_name', 'like', '%'.request('search').'%');
        }
        $stateQuery->orderBy(
            $tab === 'states' ? request('sort', 'state_name') : 'state_name',
            $tab === 'states' ? request('order', 'asc') : 'asc'
        );
        $states = $stateQuery->paginate($tab === 'states' ? request('per_page', 40) : 40);
        $states->getCollection()->transform(function ($s) {
            $s->delivery_charge = (float) $s->delivery_charge;
            $s->status = (int) $s->status;

            return $s;
        });

        // -- Weight Delivery Rates --
        $weightQuery = DB::table('weight_delivery_rates')->where('store_id', $storeId);
        if ($tab === 'weight' && request('search')) {
            $weightQuery->where('state_name', 'like', '%'.request('search').'%');
        }
        $weightQuery->orderByRaw('is_default DESC')->orderBy('state_name', 'asc');
        $weightRates = $weightQuery->paginate($tab === 'weight' ? request('per_page', 40) : 40);
        $weightRates->getCollection()->transform(function ($r) {
            $r->rate_per_kg = (float) $r->rate_per_kg;
            $r->is_default = (int) $r->is_default;
            $r->status = (int) $r->status;

            return $r;
        });

        // -- Time Slots --
        $slots = DB::table('time_slots')->where('store_id', $storeId)->orderBy('id', 'asc')->get();

        return Inertia::render('Admin/DeliveryCriteria/Index', [
            'active_tab' => $tab,
            'delivery_mode' => $deliveryMode,
            'timeslot_required' => $timeslotRequired,
            'pincodes' => $pincodes,
            'pincode_stats' => [
                'total' => DB::table('delivery_pincodes')->where('store_id', $storeId)->count(),
                'active' => DB::table('delivery_pincodes')->where('store_id', $storeId)->where('status', 1)->count(),
                'inactive' => DB::table('delivery_pincodes')->where('store_id', $storeId)->where('status', 0)->count(),
            ],
            'states' => $states,
            'state_stats' => [
                'total' => DB::table('delivery_states')->where('store_id', $storeId)->count(),
                'active' => DB::table('delivery_states')->where('store_id', $storeId)->where('status', 1)->count(),
                'inactive' => DB::table('delivery_states')->where('store_id', $storeId)->where('status', 0)->count(),
            ],
            'weight_rates' => $weightRates,
            'weight_stats' => [
                'total' => DB::table('weight_delivery_rates')->where('store_id', $storeId)->count(),
                'active' => DB::table('weight_delivery_rates')->where('store_id', $storeId)->where('status', 1)->count(),
                'inactive' => DB::table('weight_delivery_rates')->where('store_id', $storeId)->where('status', 0)->count(),
            ],
            'slots' => $slots,
            'slot_stats' => [
                'total' => DB::table('time_slots')->where('store_id', $storeId)->count(),
                'active' => DB::table('time_slots')->where('store_id', $storeId)->where('status', 1)->count(),
                'inactive' => DB::table('time_slots')->where('store_id', $storeId)->where('status', 0)->count(),
            ],
        ]);
    }
}
