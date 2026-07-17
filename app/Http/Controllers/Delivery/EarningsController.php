<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Models\OrderAssignment;
use App\Models\RiderWeeklyIncentiveSettlement;
use App\Services\DeliveryAssignmentService;
use App\Services\DeliveryTipService;
use App\Services\RiderIncentiveService;
use App\Services\RiderIncentiveSettlementService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class EarningsController extends Controller
{
    public function __construct(
        protected DeliveryAssignmentService $assignments,
        protected RiderIncentiveService $incentives,
        protected RiderIncentiveSettlementService $incentiveSettlements,
    ) {}

    public function weeklyIncentive(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'week_start' => 'nullable|date',
        ]);

        $user = $request->user();
        $weekStart = isset($validated['week_start'])
            ? Carbon::parse($validated['week_start'])->startOfWeek()
            : Carbon::now()->startOfWeek();
        $weekEnd = $weekStart->copy()->endOfWeek();
        $isPastWeek = $weekEnd->copy()->startOfDay()->lt(now()->startOfDay());

        if ($isPastWeek) {
            $settlement = $this->incentiveSettlements->findForWeek(
                (int) $user->id,
                (int) $user->store_id,
                $weekStart,
            ) ?? $this->incentiveSettlements->ensureWeekSettledForRider(
                (int) $user->id,
                (int) $user->store_id,
                $weekStart,
            );

            if ($settlement) {
                return response()->json([
                    'success' => true,
                    'data' => $this->incentiveSettlements->progressFromSettlement($settlement),
                ]);
            }
        }

        $progress = $this->incentives->progressForRider(
            (int) $user->id,
            (int) $user->store_id,
            $weekStart,
        );

        return response()->json([
            'success' => true,
            'data' => $progress,
        ]);
    }

    public function monthRewards(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'month' => 'required|date_format:Y-m',
        ]);

        $user = $request->user();
        $riderId = (int) $user->id;
        $storeId = (int) $user->store_id;
        $monthStart = Carbon::parse($validated['month'].'-01')->startOfMonth();
        $monthEnd = $monthStart->copy()->endOfMonth();

        $settled = (float) RiderWeeklyIncentiveSettlement::query()
            ->where('store_id', $storeId)
            ->where('rider_id', $riderId)
            ->whereDate('week_start', '>=', $monthStart->toDateString())
            ->whereDate('week_start', '<=', $monthEnd->toDateString())
            ->sum('total_bonus');

        $currentWeekStart = Carbon::now()->startOfWeek();
        $liveBonus = 0.0;

        if ($this->incentives->isEnabled($storeId)
            && $currentWeekStart->gte($monthStart)
            && $currentWeekStart->lte($monthEnd)) {
            $existing = $this->incentiveSettlements->findForWeek($riderId, $storeId, $currentWeekStart);
            if (! $existing) {
                $progress = $this->incentives->progressForRider($riderId, $storeId, $currentWeekStart);
                $liveBonus = round((float) ($progress['earned_bonus'] ?? 0), 2);
            }
        }

        return response()->json([
            'success' => true,
            'data' => [
                'month' => $monthStart->format('Y-m'),
                'total_rewards' => round($settled + $liveBonus, 2),
                'settled_rewards' => round($settled, 2),
                'live_week_bonus' => $liveBonus,
            ],
        ]);
    }

    public function history(Request $request): JsonResponse
    {
        if ($request->filled('date')) {
            return $this->historyForDate($request);
        }

        $filter = $request->input('filter', 'today');
        $allowed = ['all', 'today', 'week', 'month', 'year'];
        if (! in_array($filter, $allowed, true)) {
            $filter = 'today';
        }

        $riderId = (int) $request->user()->id;
        $from = $this->resolveFilterStart($filter);
        $to = $filter === 'today' ? Carbon::today()->endOfDay() : null;

        $assignments = $this->deliveredAssignmentsQuery($riderId, $from, $to)
            ->orderByDesc(DB::raw('COALESCE(order_assignments.delivered_at, order_assignments.updated_at)'))
            ->get();

        $rows = $this->aggregateDailyRows($assignments);
        $orders = $filter === 'today'
            ? $assignments
                ->map(fn (OrderAssignment $assignment) => $this->assignments->formatOrderDetail($assignment))
                ->values()
                ->all()
            : [];

        $chart = $filter === 'today'
            ? $this->buildHourlyChart($assignments)
            : $this->buildDailyChart($rows, $filter);

        return response()->json([
            'success' => true,
            'data' => [
                'mode' => $filter === 'today' ? 'today' : 'summary',
                'filter' => $filter,
                'date' => $filter === 'today' ? Carbon::today()->toDateString() : null,
                'history' => $rows,
                'orders' => $orders,
                'total_earnings' => round($assignments->sum(fn (OrderAssignment $a) => $this->resolveAssignmentEarning($a)), 2),
                'total_tips' => round($assignments->sum(fn (OrderAssignment $a) => $this->resolveAssignmentTip($a)), 2),
                'total_cod_collections' => round($assignments->sum(fn (OrderAssignment $a) => $this->resolveCodCollected($a)), 2),
                'total_completed' => $assignments->count(),
                'chart' => $chart,
            ],
        ]);
    }

    private function historyForDate(Request $request): JsonResponse
    {
        $date = Carbon::parse($request->input('date'))->startOfDay();
        $end = $date->copy()->endOfDay();
        $riderId = (int) $request->user()->id;

        $assignments = $this->deliveredAssignmentsQuery($riderId, $date, $end)
            ->orderByDesc(DB::raw('COALESCE(order_assignments.delivered_at, order_assignments.updated_at)'))
            ->get();

        $orders = $assignments
            ->map(fn (OrderAssignment $assignment) => $this->assignments->formatOrderDetail($assignment))
            ->values()
            ->all();

        $totalEarnings = round($assignments->sum(fn (OrderAssignment $a) => $this->resolveAssignmentEarning($a)), 2);
        $totalTips = round($assignments->sum(fn (OrderAssignment $a) => $this->resolveAssignmentTip($a)), 2);
        $totalCodCollections = round($assignments->sum(fn (OrderAssignment $a) => $this->resolveCodCollected($a)), 2);

        return response()->json([
            'success' => true,
            'data' => [
                'mode' => 'date',
                'filter' => null,
                'date' => $date->toDateString(),
                'history' => [[
                    'date' => $date->toDateString(),
                    'completed_count' => $assignments->count(),
                    'earnings' => $totalEarnings,
                    'tips' => $totalTips,
                    'cod_collections' => $totalCodCollections,
                ]],
                'orders' => $orders,
                'total_earnings' => $totalEarnings,
                'total_tips' => $totalTips,
                'total_cod_collections' => $totalCodCollections,
                'total_completed' => $assignments->count(),
                'chart' => $this->buildHourlyChart($assignments),
            ],
        ]);
    }

    private function deliveredAssignmentsQuery(int $riderId, ?Carbon $from, ?Carbon $to): Builder
    {
        $query = OrderAssignment::query()
            ->join('online_orders', 'order_assignments.order_id', '=', 'online_orders.id')
            ->where('order_assignments.rider_id', $riderId)
            ->where('order_assignments.status', 'delivered')
            ->select('order_assignments.*');

        if ($from !== null) {
            $query->whereRaw(
                'COALESCE(order_assignments.delivered_at, order_assignments.updated_at) >= ?',
                [$from]
            );
        }

        if ($to !== null) {
            $query->whereRaw(
                'COALESCE(order_assignments.delivered_at, order_assignments.updated_at) <= ?',
                [$to]
            );
        }

        return $query;
    }

    /**
     * @param  \Illuminate\Support\Collection<int, OrderAssignment>  $assignments
     * @return array<int, array<string, mixed>>
     */
    private function aggregateDailyRows($assignments): array
    {
        return $assignments
            ->groupBy(fn (OrderAssignment $assignment) => $this->effectiveDeliveredAt($assignment)->toDateString())
            ->map(function ($items, $date) {
                return [
                    'date' => (string) $date,
                    'completed_count' => $items->count(),
                    'earnings' => round($items->sum(fn (OrderAssignment $a) => $this->resolveAssignmentEarning($a)), 2),
                    'tips' => round($items->sum(fn (OrderAssignment $a) => $this->resolveAssignmentTip($a)), 2),
                    'cod_collections' => round($items->sum(fn (OrderAssignment $a) => $this->resolveCodCollected($a)), 2),
                ];
            })
            ->sortByDesc('date')
            ->values()
            ->all();
    }

    /**
     * @param  \Illuminate\Support\Collection<int, OrderAssignment>  $assignments
     */
    private function buildHourlyChart($assignments): array
    {
        $grouped = $assignments->groupBy(
            fn (OrderAssignment $assignment) => $this->effectiveDeliveredAt($assignment)->hour
        );

        $totalEarnings = round($assignments->sum(fn (OrderAssignment $a) => $this->resolveAssignmentEarning($a)), 2);
        $useCounts = $totalEarnings <= 0 && $assignments->isNotEmpty();

        $points = [];
        for ($hour = 0; $hour < 24; $hour++) {
            $items = $grouped->get($hour, collect());
            $points[] = [
                'label' => sprintf('%02d:00', $hour),
                'value' => $useCounts
                    ? (float) $items->count()
                    : round($items->sum(fn (OrderAssignment $a) => $this->resolveAssignmentEarning($a)), 2),
            ];
        }

        return [
            'type' => 'hourly',
            'x_label' => 'Time',
            'y_label' => $useCounts ? 'Deliveries' : 'Earnings (₹)',
            'points' => $points,
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $rows
     */
    private function buildDailyChart(array $rows, string $filter): array
    {
        $sorted = collect($rows)->sortBy('date')->values();
        $totalEarnings = round($sorted->sum('earnings'), 2);
        $useCounts = $totalEarnings <= 0 && $sorted->sum('completed_count') > 0;

        if ($filter === 'year' || $filter === 'all') {
            $grouped = $sorted->groupBy(function (array $row) {
                return Carbon::parse($row['date'])->format('M Y');
            });

            $points = $grouped->map(function ($items, $label) use ($useCounts) {
                return [
                    'label' => (string) $label,
                    'value' => $useCounts
                        ? (float) $items->sum('completed_count')
                        : round($items->sum('earnings'), 2),
                ];
            })->values()->all();

            return [
                'type' => 'monthly',
                'x_label' => $filter === 'year' ? 'Month' : 'Period',
                'y_label' => $useCounts ? 'Deliveries' : 'Earnings (₹)',
                'points' => $points,
            ];
        }

        $points = $sorted->map(function (array $row) use ($filter, $useCounts) {
            $date = Carbon::parse($row['date']);
            $label = match ($filter) {
                'week' => $date->format('D d'),
                'month' => $date->format('d M'),
                default => $date->format('d M'),
            };

            return [
                'label' => $label,
                'value' => $useCounts
                    ? (float) $row['completed_count']
                    : (float) $row['earnings'],
            ];
        })->values()->all();

        return [
            'type' => 'daily',
            'x_label' => 'Day',
            'y_label' => $useCounts ? 'Deliveries' : 'Earnings (₹)',
            'points' => $points,
        ];
    }

    private function effectiveDeliveredAt(OrderAssignment $assignment): Carbon
    {
        return Carbon::parse($assignment->delivered_at ?? $assignment->updated_at ?? now());
    }

    private function resolveAssignmentEarning(OrderAssignment $assignment): float
    {
        $deliveryEarning = 0.0;

        if ($assignment->rider_earning !== null) {
            $deliveryEarning = (float) $assignment->rider_earning;
        } else {
            $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
            if ($order) {
                $earning = \App\Services\DeliveryService::resolveRiderEarning(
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
        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if (! $order) {
            return 0.0;
        }

        return app(DeliveryTipService::class)->riderTipAmount($order, $assignment);
    }

    private function resolveCodCollected(OrderAssignment $assignment): float
    {
        if ($assignment->cod_collection_method === OrderAssignment::COD_COLLECTION_UPI) {
            return 0.0;
        }

        if ($assignment->cod_collected_amount !== null) {
            return (float) $assignment->cod_collected_amount;
        }

        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if (($order->payment_method ?? '') !== 'COD') {
            return 0;
        }

        return (float) ($order->total_amount ?? 0);
    }

    private function resolveFilterStart(string $filter): ?Carbon
    {
        return match ($filter) {
            'today' => Carbon::today(),
            'week' => Carbon::now()->startOfWeek(),
            'month' => Carbon::now()->startOfMonth(),
            'year' => Carbon::now()->startOfYear(),
            default => null,
        };
    }
}
