<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Models\RiderCodDailySummary;
use App\Models\RiderPaySettlement;
use App\Models\RiderWeeklyIncentiveSettlement;
use App\Services\RiderCodPaidHandler;
use App\Services\RiderCodSettlementService;
use App\Services\RiderEarningsCalculator;
use App\Services\RiderIncentiveService;
use App\Services\RiderPaySettlementService;
use App\Services\RiderSettlementSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class SettlementController extends Controller
{
    public function __construct(
        protected RiderSettlementSettingsService $settings,
        protected RiderCodSettlementService $codSettlements,
        protected RiderPaySettlementService $paySettlements,
        protected RiderCodPaidHandler $codPaidHandler,
        protected RiderEarningsCalculator $calculator,
        protected RiderIncentiveService $incentives,
    ) {}

    public function summary(Request $request): JsonResponse
    {
        $user = $request->user();
        $storeId = (int) $user->store_id;
        $riderId = (int) $user->id;

        $this->paySettlements->syncDuePeriodsForRider($riderId, $storeId);
        $today = $this->codSettlements->syncToday($riderId, $storeId);
        $settings = $this->settings->settingsForFrontend($storeId);
        $transition = $this->settings->transitionState($storeId);

        $pendingPayout = RiderPaySettlement::query()
            ->where('store_id', $storeId)
            ->where('rider_id', $riderId)
            ->where('status', RiderPaySettlement::STATUS_PAID_PENDING_RIDER)
            ->orderByDesc('marked_paid_at')
            ->first();

        $accrued = RiderPaySettlement::query()
            ->where('store_id', $storeId)
            ->where('rider_id', $riderId)
            ->where('status', RiderPaySettlement::STATUS_CLOSED)
            ->sum('total_amount');

        $currentPeriod = $this->buildCurrentPeriodSnapshot($riderId, $storeId);

        return response()->json([
            'success' => true,
            'data' => [
                'settings' => $settings,
                'transition' => $transition ? [
                    'from' => $transition['from'],
                    'to' => $transition['to'],
                    'start' => $transition['start']->toDateString(),
                    'close' => $transition['close']->toDateString(),
                    'in_progress' => $this->settings->isTransitionActive($storeId),
                ] : null,
                'cod_today' => $this->codSettlements->formatSummary($today, includeOrders: true),
                'accrued_unpaid' => round((float) $accrued, 2),
                'current_period' => $currentPeriod,
                'pending_payout' => $pendingPayout
                    ? $this->paySettlements->formatSettlement($pendingPayout)
                    : null,
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function buildCurrentPeriodSnapshot(int $riderId, int $storeId): array
    {
        $today = Carbon::today();
        ['start' => $periodStart, 'end' => $periodEnd] = $this->paySettlements->resolvePeriodForDate($storeId, $today);
        $cycle = $this->settings->payCycleForDate($storeId, $today);

        $earnThrough = $periodEnd->copy()->endOfDay();
        if ($earnThrough->gt(Carbon::now())) {
            $earnThrough = Carbon::now()->endOfDay();
        }

        $earnings = $this->calculator->summarize($riderId, $storeId, $periodStart, $earnThrough);
        $incentiveBonus = $this->paySettlements->pendingDisplayBonusForPeriod(
            $riderId,
            $storeId,
            $periodStart,
            $periodEnd,
            $cycle,
        );

        $deliveryEarnings = round((float) ($earnings['delivery_earnings'] ?? 0), 2);
        $tips = round((float) ($earnings['tips'] ?? 0), 2);
        $earningsTotal = round($deliveryEarnings + $tips, 2);
        $accruedTotal = round($earningsTotal + $incentiveBonus, 2);

        return [
            'pay_cycle' => $cycle,
            'period_start' => $periodStart->toDateString(),
            'period_end' => $periodEnd->toDateString(),
            'next_payout_date' => $periodEnd->toDateString(),
            'delivery_earnings' => $deliveryEarnings,
            'tips' => $tips,
            'earnings_total' => $earningsTotal,
            'incentive_bonus' => $incentiveBonus,
            'accrued_total' => $accruedTotal,
            'cod_pending' => $this->codSettlements->codPendingForPeriod(
                $riderId,
                $storeId,
                $periodStart,
                $periodEnd,
            ),
        ];
    }

    public function codToday(Request $request): JsonResponse
    {
        $user = $request->user();
        $summary = $this->codSettlements->syncToday((int) $user->id, (int) $user->store_id);

        return response()->json([
            'success' => true,
            'data' => $this->codSettlements->formatSummary($summary),
        ]);
    }

    public function codHistory(Request $request): JsonResponse
    {
        $user = $request->user();
        $storeId = (int) $user->store_id;
        $riderId = (int) $user->id;

        $this->codSettlements->syncRecentForRider($riderId, $storeId);

        $rows = RiderCodDailySummary::query()
            ->where('store_id', $storeId)
            ->where('rider_id', $riderId)
            ->where(function ($query) {
                $query->where('cod_due', '>', 0)
                    ->orWhereNotNull('received_at')
                    ->orWhere('status', RiderCodDailySummary::STATUS_RIDER_SUBMITTED);
            })
            ->orderByDesc('summary_date')
            ->limit(60)
            ->get()
            ->map(fn ($row) => $this->codSettlements->formatSummary($row, includeOrders: true));

        return response()->json(['success' => true, 'data' => $rows]);
    }

    public function submitCodHandover(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'summary_date' => 'nullable|date',
            'amount' => 'nullable|numeric|min:0',
            'note' => 'nullable|string|max:500',
        ]);

        $user = $request->user();
        $date = isset($validated['summary_date'])
            ? Carbon::parse($validated['summary_date'])->startOfDay()
            : Carbon::today();

        $result = $this->codSettlements->riderSubmitAllForDate($user, $date);
        $summary = $result['summary'];

        if ($validated['note'] ?? null) {
            $summary->rider_note = $validated['note'];
            $summary->save();
            $summary = $summary->fresh();
        }

        return response()->json([
            'success' => true,
            'message' => sprintf(
                '%d COD order(s) marked as paid. You can continue delivering.',
                $result['submitted_count'],
            ),
            'data' => $this->codSettlements->formatSummary($summary, includeOrders: true),
        ]);
    }

    public function submitCodOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'assignment_id' => 'required|integer|min:1',
        ]);

        $user = $request->user();
        $assignment = $this->codSettlements->riderSubmitOrderHandover(
            $user,
            (int) $validated['assignment_id'],
        );

        $summary = $this->codSettlements->syncForDate(
            (int) $user->id,
            (int) $user->store_id,
            Carbon::parse($assignment->delivered_at ?? now())->startOfDay(),
        );

        return response()->json([
            'success' => true,
            'message' => 'COD marked as paid for this order.',
            'data' => [
                'order' => $this->codSettlements->formatOrderHandover($assignment),
                'summary' => $this->codSettlements->formatSummary($summary, includeOrders: true),
            ],
        ]);
    }

    public function payouts(Request $request): JsonResponse
    {
        $user = $request->user();
        $storeId = (int) $user->store_id;
        $riderId = (int) $user->id;

        $this->paySettlements->syncDuePeriodsForRider($riderId, $storeId);

        $rows = RiderPaySettlement::query()
            ->where('store_id', (int) $user->store_id)
            ->where('rider_id', (int) $user->id)
            ->orderByDesc('period_end')
            ->limit(40)
            ->get()
            ->map(fn ($row) => $this->paySettlements->formatSettlement($row));

        return response()->json(['success' => true, 'data' => $rows]);
    }

    public function acknowledgePayout(Request $request, int $id): JsonResponse
    {
        $user = $request->user();

        $settlement = RiderPaySettlement::query()
            ->where('id', $id)
            ->where('store_id', (int) $user->store_id)
            ->where('rider_id', (int) $user->id)
            ->firstOrFail();

        $settlement = $this->paySettlements->riderAcknowledge($settlement);

        return response()->json([
            'success' => true,
            'message' => 'Payout acknowledged. Thank you!',
            'data' => $this->paySettlements->formatSettlement($settlement),
        ]);
    }

    public function disputePayout(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'note' => 'required|string|max:1000',
        ]);

        $user = $request->user();

        $settlement = RiderPaySettlement::query()
            ->where('id', $id)
            ->where('store_id', (int) $user->store_id)
            ->where('rider_id', (int) $user->id)
            ->firstOrFail();

        $settlement = $this->paySettlements->riderDispute($settlement, $validated['note']);

        return response()->json([
            'success' => true,
            'message' => 'Issue reported. Store will review.',
            'data' => $this->paySettlements->formatSettlement($settlement),
        ]);
    }
}
