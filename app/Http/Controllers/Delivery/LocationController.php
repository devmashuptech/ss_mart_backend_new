<?php

namespace App\Http\Controllers\Delivery;

use App\Events\RiderLocationUpdated;
use App\Http\Controllers\Controller;
use App\Models\DeliveryProfile;
use App\Models\OrderAssignment;
use App\Models\RiderLocationLog;
use App\Services\DeliveryAutoAssignService;
use App\Services\DeliveryProximityService;
use App\Support\DeliveryBroadcastConfig;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class LocationController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => 'required|integer',
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
        ]);

        $assignment = OrderAssignment::where('order_id', $validated['order_id'])
            ->where('rider_id', $request->user()->id)
            ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
            ->first();

        if (! $assignment) {
            return response()->json(['success' => false, 'message' => 'Active assignment not found.'], 404);
        }

        $recordedAt = now();

        RiderLocationLog::create([
            'rider_id' => $request->user()->id,
            'order_id' => $validated['order_id'],
            'latitude' => $validated['latitude'],
            'longitude' => $validated['longitude'],
            'recorded_at' => $recordedAt,
        ]);

        app(DeliveryAutoAssignService::class)->updateRiderLocation(
            (int) $request->user()->id,
            (float) $validated['latitude'],
            (float) $validated['longitude'],
        );

        if (DeliveryBroadcastConfig::isEnabled()) {
            try {
                RiderLocationUpdated::dispatch(
                    (int) $validated['order_id'],
                    (float) $validated['latitude'],
                    (float) $validated['longitude'],
                    $recordedAt->toIso8601String(),
                );
            } catch (\Throwable $e) {
                Log::warning('Rider location broadcast failed (non-fatal)', [
                    'order_id' => $validated['order_id'],
                    'error' => $e->getMessage(),
                ]);
            }
        }

        app(DeliveryProximityService::class)->maybeNotifyCustomerRiderNearby(
            (int) $validated['order_id'],
            (int) $assignment->id,
            (float) $validated['latitude'],
            (float) $validated['longitude'],
        );

        return response()->json(['success' => true, 'message' => 'Location recorded.']);
    }

    public function heartbeat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => 'required|numeric|between:-90,90',
            'longitude' => 'required|numeric|between:-180,180',
        ]);

        $profile = DeliveryProfile::where('user_id', $request->user()->id)->first();
        if (! $profile?->is_online) {
            return response()->json([
                'success' => false,
                'message' => 'You must be online to send location updates.',
            ], 422);
        }

        app(DeliveryAutoAssignService::class)->updateRiderLocation(
            (int) $request->user()->id,
            (float) $validated['latitude'],
            (float) $validated['longitude'],
        );

        return response()->json(['success' => true, 'message' => 'Location updated.']);
    }
}
