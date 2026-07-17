<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DeliveryProfile;
use App\Models\RiderCodDailySummary;
use App\Models\RiderPaySettlement;
use App\Services\RiderCodPaidHandler;
use App\Services\RiderCodSettlementService;
use App\Services\RiderPaySettlementService;
use App\Services\RiderSettlementSettingsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RiderSettlementController extends Controller
{
    public function __construct(
        protected RiderSettlementSettingsService $settings,
        protected RiderCodSettlementService $codSettlements,
        protected RiderPaySettlementService $paySettlements,
        protected RiderCodPaidHandler $codPaidHandler,
    ) {}

    public function index(): Response
    {
        return Inertia::render('Admin/Delivery/RiderSettlements/Index', [
            'settings' => $this->settings->settingsForFrontend($this->storeId()),
        ]);
    }

    public function settings(): JsonResponse
    {
        return response()->json([
            'type' => 'success',
            'data' => $this->settings->settingsForFrontend($this->storeId()),
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'pay_cycle' => 'sometimes|in:daily,weekly,monthly',
            'pay_cycle_anchor' => 'sometimes|string|max:20',
            'cod_return_frequency' => 'sometimes|in:daily',
            'incentive_pay_with_earnings' => 'sometimes|boolean',
        ]);

        $storeId = $this->storeId();
        $requestedPayCycle = $validated['pay_cycle'] ?? null;
        $payCycleSave = null;

        if ($requestedPayCycle !== null) {
            $payCycleSave = $this->settings->payCycleChangePreview($storeId, (string) $requestedPayCycle);
        }

        $this->settings->updateSettings($storeId, $validated);

        if ($requestedPayCycle !== null) {
            $this->paySettlements->syncDuePeriodsForStore($storeId);
        }

        $settings = $this->settings->settingsForFrontend($storeId);

        $message = match ($payCycleSave['status'] ?? null) {
            'transition' => $payCycleSave['message'] ?? 'Pay cycle transition scheduled.',
            'immediate' => $payCycleSave['message'] ?? 'Pay cycle updated.',
            'unchanged' => $payCycleSave['message'] ?? sprintf('Pay cycle remains %s.', ucfirst((string) $settings['pay_cycle'])),
            default => 'Rider settlement settings updated.',
        };

        return response()->json([
            'type' => 'success',
            'message' => $message,
            'pay_cycle_save' => $payCycleSave,
            'data' => $settings,
        ]);
    }

    public function codSummaries(Request $request): JsonResponse
    {
        $storeId = $this->storeId();
        $date = $request->filled('date')
            ? Carbon::parse($request->input('date'))->startOfDay()
            : now()->startOfDay();

        $this->codSettlements->syncAllStoresForDate($date);

        $rows = RiderCodDailySummary::query()
            ->with('rider:id,name,phone')
            ->where('store_id', $storeId)
            ->whereDate('summary_date', $date)
            ->where('cod_due', '>', 0)
            ->orderByDesc('cod_due')
            ->get()
            ->map(function (RiderCodDailySummary $summary) {
                $payload = $this->codSettlements->formatSummary($summary, includeOrders: true);
                $payload['rider'] = [
                    'id' => $summary->rider_id,
                    'name' => $summary->rider?->name,
                    'phone' => $summary->rider?->phone,
                ];

                return $payload;
            });

        return response()->json(['type' => 'success', 'data' => $rows]);
    }

    public function markCodReceived(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:0',
            'note' => 'nullable|string|max:500',
        ]);

        $summary = RiderCodDailySummary::query()
            ->where('id', $id)
            ->where('store_id', $this->storeId())
            ->firstOrFail();

        $summary = $this->codSettlements->adminMarkReceived(
            $summary,
            (float) $validated['amount'],
            (int) $request->user()->id,
            $validated['note'] ?? null,
        );

        $this->codPaidHandler->handleAdminCodReceived($summary);

        return response()->json([
            'type' => 'success',
            'message' => 'COD receipt recorded.',
            'data' => $this->codSettlements->formatSummary($summary, includeOrders: true),
        ]);
    }

    public function markCodOrderReceived(Request $request, int $assignmentId): JsonResponse
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:0',
            'note' => 'nullable|string|max:500',
        ]);

        $assignment = \App\Models\OrderAssignment::query()
            ->where('id', $assignmentId)
            ->where('store_id', $this->storeId())
            ->firstOrFail();

        $assignment = $this->codSettlements->adminMarkOrderReceived(
            $assignment,
            (float) $validated['amount'],
            (int) $request->user()->id,
            $validated['note'] ?? null,
        );

        $summary = RiderCodDailySummary::query()
            ->where('store_id', $assignment->store_id)
            ->where('rider_id', $assignment->rider_id)
            ->whereDate('summary_date', Carbon::parse($assignment->delivered_at ?? now())->toDateString())
            ->first();

        if ($summary) {
            $this->codPaidHandler->handleAdminCodReceived($summary);
        }

        return response()->json([
            'type' => 'success',
            'message' => 'COD order receipt recorded.',
            'data' => [
                'order' => $this->codSettlements->formatOrderHandover($assignment),
                'summary' => $summary
                    ? $this->codSettlements->formatSummary($summary, includeOrders: true)
                    : null,
            ],
        ]);
    }

    public function markCodReceivedAll(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'note' => 'nullable|string|max:500',
        ]);

        $summary = RiderCodDailySummary::query()
            ->where('id', $id)
            ->where('store_id', $this->storeId())
            ->firstOrFail();

        $summary = $this->codSettlements->adminMarkAllReceived(
            $summary,
            (int) $request->user()->id,
            $validated['note'] ?? null,
        );

        $this->codPaidHandler->handleAdminCodReceived($summary);

        return response()->json([
            'type' => 'success',
            'message' => 'All rider-paid COD orders received.',
            'data' => $this->codSettlements->formatSummary($summary, includeOrders: true),
        ]);
    }

    public function paySettlements(Request $request): JsonResponse
    {
        $storeId = $this->storeId();
        $status = $request->input('status');

        $date = $request->filled('month')
            ? Carbon::parse($request->input('month').'-01')->startOfDay()
            : ($request->filled('date')
                ? Carbon::parse($request->input('date'))->startOfDay()
                : now()->startOfDay());

        $cycle = $this->settings->payCycleForDate($storeId, $date);

        $this->paySettlements->syncDuePeriodsForStore($storeId, $date);

        ['start' => $periodStart, 'end' => $periodEnd] = $this->paySettlements->resolvePeriodForDate($storeId, $date);

        $query = RiderPaySettlement::query()
            ->with('rider:id,name,phone')
            ->where('store_id', $storeId);

        if ($cycle === RiderPaySettlement::PAY_CYCLE_DAILY) {
            $query->where(function ($builder) use ($date) {
                $builder->where(function ($daily) use ($date) {
                    $daily->where('pay_cycle', RiderPaySettlement::PAY_CYCLE_DAILY)
                        ->whereDate('period_start', $date);
                });

                if ($date->isMonday()) {
                    $prevWeekEnd = $date->copy()->subDay()->startOfDay();
                    $prevWeekStart = $prevWeekEnd->copy()->startOfWeek();
                    $builder->orWhere(function ($bonus) use ($prevWeekStart, $prevWeekEnd) {
                        $bonus->where('pay_cycle', RiderPaySettlement::PAY_CYCLE_WEEKLY_BONUS)
                            ->whereDate('period_start', $prevWeekStart)
                            ->whereDate('period_end', $prevWeekEnd);
                    });
                }
            });
        } else {
            $query->where('pay_cycle', $cycle)
                ->whereDate('period_start', $periodStart)
                ->whereDate('period_end', $periodEnd);
        }

        $query->orderByDesc('total_amount');

        if ($status) {
            $query->where('status', $status);
        } else {
            $query->whereIn('status', [
                RiderPaySettlement::STATUS_CLOSED,
                RiderPaySettlement::STATUS_PAID_PENDING_RIDER,
                RiderPaySettlement::STATUS_ACKNOWLEDGED,
                RiderPaySettlement::STATUS_DISPUTED,
            ]);
        }

        $rows = $query->limit(100)->get()->map(function (RiderPaySettlement $settlement) {
            $profile = DeliveryProfile::query()
                ->where('user_id', $settlement->rider_id)
                ->first();
            $payload = $this->paySettlements->formatSettlement($settlement, $profile);
            $payload['rider'] = [
                'id' => $settlement->rider_id,
                'name' => $settlement->rider?->name,
                'phone' => $settlement->rider?->phone,
                'is_online' => (bool) ($profile?->is_online),
            ];

            return $payload;
        });

        return response()->json([
            'type' => 'success',
            'data' => $rows,
            'meta' => [
                'pay_cycle' => $cycle,
                'active_pay_cycle' => $this->settings->payCycle($storeId),
                'transition_in_progress' => $this->settings->isTransitionActive($storeId),
                'period_start' => $periodStart->toDateString(),
                'period_end' => $periodEnd->toDateString(),
            ],
        ]);
    }

    public function markPaySettlementPaid(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'payment_reference' => 'nullable|string|max:191',
            'payment_method' => 'nullable|string|max:32',
            'note' => 'nullable|string|max:500',
        ]);

        $settlement = RiderPaySettlement::query()
            ->where('id', $id)
            ->where('store_id', $this->storeId())
            ->firstOrFail();

        $profile = DeliveryProfile::query()
            ->where('user_id', $settlement->rider_id)
            ->first();

        try {
            $settlement = $this->paySettlements->adminMarkPaid(
                $settlement,
                (int) $request->user()->id,
                $validated['payment_reference'] ?? null,
                $validated['payment_method'] ?? null,
                $validated['note'] ?? null,
                $profile,
            );
        } catch (ValidationException $e) {
            return response()->json([
                'type' => 'error',
                'message' => collect($e->errors())->flatten()->first() ?? 'Cannot mark payout as paid.',
            ], 422);
        }

        return response()->json([
            'type' => 'success',
            'message' => 'Payout marked paid. Waiting for rider confirmation.',
            'data' => $this->paySettlements->formatSettlement($settlement),
        ]);
    }
}
