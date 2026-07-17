<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Models\DeliveryProfile;
use App\Models\OrderAssignment;
use App\Models\RiderLocationLog;
use App\Services\DeliveryAvailabilityService;
use App\Services\DeliveryDispatchSettingsService;
use App\Services\DeliveryTipService;
use App\Services\GoogleMapsService;
use App\Support\DeliveryBroadcastConfig;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function __construct(
        protected DeliveryAvailabilityService $availability,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $riderId = $request->user()->id;
        $today = now()->startOfDay();
        $yesterdayStart = now()->subDay()->startOfDay();
        $yesterdayEnd = now()->subDay()->endOfDay();
        $profile = DeliveryProfile::where('user_id', $riderId)->first();
        $onlineSecondsToday = $profile
            ? $this->availability->getOnlineSecondsToday($profile)
            : 0;

        $assignmentsToday = OrderAssignment::where('rider_id', $riderId)
            ->where('status', 'delivered')
            ->where('delivered_at', '>=', $today)
            ->get();

        $assignmentsYesterday = OrderAssignment::where('rider_id', $riderId)
            ->where('status', 'delivered')
            ->whereBetween('delivered_at', [$yesterdayStart, $yesterdayEnd])
            ->get();

        $earningsToday = round((float) $assignmentsToday->sum(
            fn (OrderAssignment $assignment) => (float) ($assignment->rider_earning ?? 0)
        ), 2);

        $tipsToday = round($assignmentsToday->sum(
            fn (OrderAssignment $assignment) => $this->resolveAssignmentTip($assignment)
        ), 2);

        $earningsYesterday = round((float) $assignmentsYesterday->sum(
            fn (OrderAssignment $assignment) => (float) ($assignment->rider_earning ?? 0)
        ), 2);

        $tipsYesterday = round($assignmentsYesterday->sum(
            fn (OrderAssignment $assignment) => $this->resolveAssignmentTip($assignment)
        ), 2);

        $storeId = (int) ($request->user()->store_id ?? 0);
        $featureFlags = app(DeliveryDispatchSettingsService::class)->riderFeatureFlags($storeId);

        return response()->json([
            'success' => true,
            'data' => [
                'pending_offers' => OrderAssignment::where('rider_id', $riderId)
                    ->where('status', 'offered')
                    ->where('expires_at', '>', now())
                    ->count(),
                'active' => OrderAssignment::where('rider_id', $riderId)
                    ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
                    ->count(),
                'completed_today' => OrderAssignment::where('rider_id', $riderId)
                    ->where('status', 'delivered')
                    ->where('delivered_at', '>=', $today)
                    ->count(),
                'earnings_today' => $earningsToday,
                'tips_today' => $tipsToday,
                'earnings_yesterday' => $earningsYesterday,
                'tips_yesterday' => $tipsYesterday,
                'traveled_km_today' => $this->calculateTraveledKmToday($riderId, $today),
                'online_seconds_today' => $onlineSecondsToday,
                'online_hours_today' => round($onlineSecondsToday / 3600, 2),
                'features' => $featureFlags,
            ],
        ]);
    }

    private function resolveAssignmentTip(OrderAssignment $assignment): float
    {
        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if (! $order) {
            return 0.0;
        }

        return app(DeliveryTipService::class)->riderTipAmount($order, $assignment);
    }

    private function calculateTraveledKmToday(int $riderId, $todayStart): float
    {
        $logs = RiderLocationLog::query()
            ->where('rider_id', $riderId)
            ->where('recorded_at', '>=', $todayStart)
            ->orderBy('recorded_at')
            ->get(['latitude', 'longitude']);

        if ($logs->count() < 2) {
            return 0.0;
        }

        $maps = app(GoogleMapsService::class);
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

    /**
     * GET /delivery/v1/realtime-config
     */
    public function realtimeConfig(Request $request): JsonResponse
    {
        $payload = DeliveryBroadcastConfig::clientPayload(
            $request,
            'private-rider.'.$request->user()->id,
            ['dashboard' => 'RiderDashboardUpdated'],
            includeTracking: true,
        );

        return response()->json([
            'success' => true,
            'data' => $payload,
        ]);
    }
}
