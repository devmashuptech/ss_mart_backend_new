<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Models\DeliveryProfile;
use App\Models\OrderAssignment;
use App\Models\RiderLocationLog;
use App\Services\DeliveryAvailabilityService;
use App\Services\DeliveryService;
use App\Services\DeliveryTipService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PerformanceController extends Controller
{
    public function __construct(
        protected DeliveryAvailabilityService $availability,
    ) {}

    public function show(Request $request): JsonResponse
    {
        /** @var \App\Models\User $user */
        $user = $request->user();
        $profile = $this->availability->getOrCreateProfile($user);
        $riderId = (int) $user->id;

        $deliveredQuery = OrderAssignment::query()
            ->where('rider_id', $riderId)
            ->where('status', 'delivered');

        $totalOrders = (clone $deliveredQuery)->count();

        $deliveredAssignments = (clone $deliveredQuery)->get();
        $totalEarnings = round($deliveredAssignments->sum(
            fn (OrderAssignment $assignment) => $this->resolveAssignmentEarning($assignment)
        ), 2);
        $totalTips = round($deliveredAssignments->sum(
            fn (OrderAssignment $assignment) => $this->resolveAssignmentTip($assignment)
        ), 2);

        $avgEarningPerOrder = $totalOrders > 0
            ? round($totalEarnings / $totalOrders, 2)
            : 0.0;

        $finishedAttempts = OrderAssignment::query()
            ->where('rider_id', $riderId)
            ->whereIn('status', ['delivered', 'rejected', 'expired', 'cancelled'])
            ->count();

        $completionRate = $finishedAttempts > 0
            ? round(($totalOrders / $finishedAttempts) * 100, 1)
            : 0.0;

        $totalOnlineSeconds = $this->resolveTotalOnlineSeconds($profile);
        $totalDistanceKm = $this->resolveTotalDistanceKm($riderId);

        $averageRating = $profile->average_rating !== null
            ? round((float) $profile->average_rating, 1)
            : null;
        $ratingsCount = (int) ($profile->ratings_count ?? 0);

        return response()->json([
            'success' => true,
            'data' => [
                'average_rating' => $averageRating,
                'ratings_count' => $ratingsCount,
                'completion_rate' => $completionRate,
                'total_orders' => $totalOrders,
                'total_earnings' => $totalEarnings,
                'total_tips' => $totalTips,
                'avg_earning_per_order' => $avgEarningPerOrder,
                'total_online_seconds' => $totalOnlineSeconds,
                'total_distance_km' => $totalDistanceKm,
                'completed_this_week' => OrderAssignment::query()
                    ->where('rider_id', $riderId)
                    ->where('status', 'delivered')
                    ->where('delivered_at', '>=', now()->startOfWeek())
                    ->count(),
            ],
        ]);
    }

    private function resolveAssignmentEarning(OrderAssignment $assignment): float
    {
        $deliveryEarning = 0.0;

        if ($assignment->rider_earning !== null) {
            $deliveryEarning = (float) $assignment->rider_earning;
        } else {
            $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
            if ($order) {
                $earning = DeliveryService::resolveRiderEarning(
                    (float) ($order->delivery_charge ?? 0),
                    (bool) ($order->is_delivery_charge_pending ?? false),
                    (int) $assignment->store_id,
                );

                $deliveryEarning = (float) ($earning['rider_earning'] ?? 0);
            }
        }

        return round($deliveryEarning + $this->resolveAssignmentTip($assignment), 2);
    }

    private function resolveAssignmentTip(OrderAssignment $assignment): float
    {
        if ($assignment->rider_tip_amount !== null) {
            return (float) $assignment->rider_tip_amount;
        }

        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if (! $order) {
            return 0.0;
        }

        return app(DeliveryTipService::class)->riderTipAmount($order, $assignment);
    }

    private function resolveTotalOnlineSeconds(DeliveryProfile $profile): int
    {
        $logs = RiderLocationLog::query()
            ->where('rider_id', $profile->user_id)
            ->orderBy('recorded_at')
            ->get(['recorded_at']);

        $total = 0;
        $previous = null;

        foreach ($logs as $log) {
            if ($previous !== null) {
                $gap = $previous->recorded_at->diffInSeconds($log->recorded_at);
                if ($gap > 0 && $gap <= 300) {
                    $total += $gap;
                }
            }
            $previous = $log;
        }

        if ($profile->is_online && $profile->last_online_at) {
            $total += max(0, $profile->last_online_at->diffInSeconds(now()));
        }

        return (int) $total;
    }

    private function resolveTotalDistanceKm(int $riderId): float
    {
        $logs = RiderLocationLog::query()
            ->where('rider_id', $riderId)
            ->orderBy('recorded_at')
            ->get(['latitude', 'longitude']);

        if ($logs->count() < 2) {
            return 0.0;
        }

        $maps = app(\App\Services\GoogleMapsService::class);
        $totalKm = 0.0;
        $previous = null;

        foreach ($logs as $log) {
            if ($previous !== null) {
                $segmentKm = $maps->haversineKm(
                    (float) $previous->latitude,
                    (float) $previous->longitude,
                    (float) $log->latitude,
                    (float) $log->longitude,
                );

                if ($segmentKm >= 0.01 && $segmentKm <= 5) {
                    $totalKm += $segmentKm;
                }
            }

            $previous = $log;
        }

        return round($totalKm, 1);
    }
}
