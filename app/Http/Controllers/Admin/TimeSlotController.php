<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class TimeSlotController extends Controller
{
    public function index(): Response
    {
        $storeId = $this->storeId();
        $slots = DB::table('time_slots')->where('store_id', $storeId)->orderBy('id', 'asc')->get();

        return Inertia::render('Admin/TimeSlots/Index', [
            'slots' => $slots,
            'stats' => [
                'total'    => DB::table('time_slots')->where('store_id', $storeId)->count(),
                'active'   => DB::table('time_slots')->where('store_id', $storeId)->where('status', 1)->count(),
                'inactive' => DB::table('time_slots')->where('store_id', $storeId)->where('status', 0)->count(),
            ],
        ]);
    }

    public function toggle(int $id): JsonResponse
    {
        $slot = DB::table('time_slots')->where('store_id', $this->storeId())->where('id', $id)->first();

        if (! $slot) {
            return response()->json(['type' => 'error', 'message' => 'Time slot not found'], 404);
        }

        $newStatus = $slot->status === 1 ? 0 : 1;
        DB::table('time_slots')->where('store_id', $this->storeId())->where('id', $id)->update(['status' => $newStatus]);
        $updatedSlot = DB::table('time_slots')->where('store_id', $this->storeId())->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Time slot status updated successfully', 'data' => $updatedSlot]);
    }
}
