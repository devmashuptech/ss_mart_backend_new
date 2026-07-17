<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryStateController extends Controller
{
    public function index(): Response
    {
        $storeId = $this->storeId();
        $query = DB::table('delivery_states as ds')
            ->leftJoin('courier_services as cs', 'ds.courier_service_id', '=', 'cs.id')
            ->where('ds.store_id', $storeId)
            ->select('ds.*', 'cs.name as courier_name');

        if (request('search')) {
            $query->where(function ($q) {
                $q->where('ds.state_name', 'like', '%'.request('search').'%')
                    ->orWhere('cs.name', 'like', '%'.request('search').'%');
            });
        }

        $query->orderBy(request('sort', 'ds.state_name'), request('order', 'asc'));
        $states = $query->paginate(request('per_page', 40));

        $states->getCollection()->transform(function ($state) {
            $state->delivery_charge = (float) $state->delivery_charge;
            $state->status          = (int) $state->status;

            return $state;
        });

        // Get active couriers for dropdown
        $couriers = DB::table('courier_services')
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('Admin/DeliveryStates/Index', [
            'states'        => $states,
            'couriers'      => $couriers,
            'delivery_mode' => DB::table('settings')->where('store_id', $storeId)->where('key', 'delivery_mode')->value('value') ?? 'pincode',
            'stats'         => [
                'total'    => DB::table('delivery_states')->where('store_id', $storeId)->count(),
                'active'   => DB::table('delivery_states')->where('store_id', $storeId)->where('status', 1)->count(),
                'inactive' => DB::table('delivery_states')->where('store_id', $storeId)->where('status', 0)->count(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'state_name'         => 'required|string|max:100|unique:delivery_states,state_name',
            'delivery_charge'    => 'required|numeric|min:0|max:9999.99',
            'courier_service_id' => 'nullable|integer|exists:courier_services,id',
            'status'             => 'required|integer|in:0,1',
        ]);

        $id    = DB::table('delivery_states')->insertGetId(array_merge($validated, ['store_id' => $this->storeId(), 'created_at' => now(), 'updated_at' => now()]));
        $state = DB::table('delivery_states')->where('id', $id)->first();

        $state->delivery_charge = (float) $state->delivery_charge;
        $state->status          = (int) $state->status;

        return response()->json(['type' => 'success', 'message' => 'Delivery state created successfully', 'data' => $state]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'state_name'         => 'required|string|max:100|unique:delivery_states,state_name,'.$id,
            'delivery_charge'    => 'required|numeric|min:0|max:9999.99',
            'courier_service_id' => 'nullable|integer|exists:courier_services,id',
            'status'             => 'required|integer|in:0,1',
        ]);

        DB::table('delivery_states')->where('store_id', $this->storeId())->where('id', $id)->update(array_merge($validated, ['updated_at' => now()]));
        $state = DB::table('delivery_states')->where('id', $id)->first();

        $state->delivery_charge = (float) $state->delivery_charge;
        $state->status          = (int) $state->status;

        return response()->json(['type' => 'success', 'message' => 'Delivery state updated successfully', 'data' => $state]);
    }

    public function destroy(int $id): JsonResponse
    {
        DB::table('delivery_states')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return response()->json(['type' => 'success', 'message' => 'Delivery state deleted successfully']);
    }
}
