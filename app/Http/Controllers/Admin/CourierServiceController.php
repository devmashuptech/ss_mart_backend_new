<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CourierServiceController extends Controller
{
    /**
     * Display courier services list
     */
    public function index(): Response
    {
        $storeId = $this->storeId();

        $couriers = DB::table('courier_services')
            ->where('store_id', $storeId)
            ->orderBy('name')
            ->paginate(20);

        // Get usage stats
        $pincodeUsage = DB::table('delivery_pincodes')
            ->select('courier_service_id', DB::raw('count(*) as pincode_count'))
            ->where('store_id', $storeId)
            ->whereNotNull('courier_service_id')
            ->groupBy('courier_service_id')
            ->pluck('pincode_count', 'courier_service_id');

        $stateUsage = DB::table('delivery_states')
            ->select('courier_service_id', DB::raw('count(*) as state_count'))
            ->where('store_id', $storeId)
            ->whereNotNull('courier_service_id')
            ->groupBy('courier_service_id')
            ->pluck('state_count', 'courier_service_id');

        // Attach usage stats to each courier
        foreach ($couriers as $courier) {
            $courier->pincode_count = $pincodeUsage[$courier->id] ?? 0;
            $courier->state_count = $stateUsage[$courier->id] ?? 0;
        }

        return Inertia::render('Admin/CourierServices/Index', [
            'couriers' => $couriers,
        ]);
    }

    /**
     * Store new courier service
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'tracking_url' => 'nullable|url|max:500',
            'contact_number' => 'nullable|string|max:20',
            'contact_email' => 'nullable|email|max:100',
            'notes' => 'nullable|string|max:1000',
            'status' => 'required|in:0,1',
        ]);

        $storeId = $this->storeId();

        $id = DB::table('courier_services')->insertGetId([
            'store_id' => $storeId,
            'name' => $validated['name'],
            'tracking_url' => $validated['tracking_url'] ?? null,
            'contact_number' => $validated['contact_number'] ?? null,
            'contact_email' => $validated['contact_email'] ?? null,
            'notes' => $validated['notes'] ?? null,
            'status' => $validated['status'],
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Courier service created successfully',
            'data' => DB::table('courier_services')->find($id),
        ]);
    }

    /**
     * Update courier service
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'tracking_url' => 'nullable|url|max:500',
            'contact_number' => 'nullable|string|max:20',
            'contact_email' => 'nullable|email|max:100',
            'notes' => 'nullable|string|max:1000',
            'status' => 'required|in:0,1',
        ]);

        $storeId = $this->storeId();

        $courier = DB::table('courier_services')
            ->where('id', $id)
            ->where('store_id', $storeId)
            ->first();

        if (! $courier) {
            return response()->json([
                'success' => false,
                'message' => 'Courier service not found',
            ], 404);
        }

        DB::table('courier_services')
            ->where('id', $id)
            ->update([
                'name' => $validated['name'],
                'tracking_url' => $validated['tracking_url'] ?? null,
                'contact_number' => $validated['contact_number'] ?? null,
                'contact_email' => $validated['contact_email'] ?? null,
                'notes' => $validated['notes'] ?? null,
                'status' => $validated['status'],
                'updated_at' => now(),
            ]);

        return response()->json([
            'success' => true,
            'message' => 'Courier service updated successfully',
            'data' => DB::table('courier_services')->find($id),
        ]);
    }

    /**
     * Delete courier service
     */
    public function destroy(int $id): JsonResponse
    {
        $storeId = $this->storeId();

        $courier = DB::table('courier_services')
            ->where('id', $id)
            ->where('store_id', $storeId)
            ->first();

        if (! $courier) {
            return response()->json([
                'success' => false,
                'message' => 'Courier service not found',
            ], 404);
        }

        // Check if courier is in use
        $pincodeCount = DB::table('delivery_pincodes')
            ->where('courier_service_id', $id)
            ->count();

        $stateCount = DB::table('delivery_states')
            ->where('courier_service_id', $id)
            ->count();

        if ($pincodeCount > 0 || $stateCount > 0) {
            return response()->json([
                'success' => false,
                'message' => "Cannot delete: This courier is assigned to {$pincodeCount} pincode(s) and {$stateCount} state(s)",
            ], 422);
        }

        DB::table('courier_services')->where('id', $id)->delete();

        return response()->json([
            'success' => true,
            'message' => 'Courier service deleted successfully',
        ]);
    }

    /**
     * Get active couriers for dropdown
     */
    public function getActive(): JsonResponse
    {
        $storeId = $this->storeId();

        $couriers = DB::table('courier_services')
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->orderBy('name')
            ->get(['id', 'name', 'tracking_url']);

        return response()->json([
            'success' => true,
            'data' => $couriers,
        ]);
    }
}
