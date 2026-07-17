<?php

namespace App\Services;

use App\Models\DeliveryProfile;
use App\Models\RiderPaySettlement;
use App\Models\RiderWeeklyIncentiveSettlement;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RiderPaySettlementService
{
    public function __construct(
        protected RiderEarningsCalculator $calculator,
        protected RiderSettlementSettingsService $settings,
        protected RiderCodComplianceService $codCompliance,
        protected RiderIncentiveSettlementService $incentiveSettlements,
    ) {}

    /**
     * @return array{start: Carbon, end: Carbon}
     */
    public function resolvePeriodForDate(int $storeId, Carbon $date): array
    {
        $transition = $this->settings->transitionState($storeId, promote: false);
        if ($transition !== null) {
            $day = $date->copy()->startOfDay();
            if ($day->lte($transition['close'])) {
                return [
                    'start' => $transition['start']->copy()->startOfDay(),
                    'end' => $transition['close']->copy()->startOfDay(),
                ];
            }
        }

        $cycle = $this->settings->payCycleForDate($storeId, $date);

        return match ($cycle) {
            RiderPaySettlement::PAY_CYCLE_DAILY => [
                'start' => $date->copy()->startOfDay(),
                'end' => $date->copy()->startOfDay(),
            ],
            RiderPaySettlement::PAY_CYCLE_MONTHLY => [
                'start' => $date->copy()->startOfMonth(),
                'end' => $date->copy()->endOfMonth(),
            ],
            default => [
                'start' => $date->copy()->startOfWeek(),
                'end' => $date->copy()->endOfWeek(),
            ],
        };
    }

    public function shouldClosePeriod(int $storeId, Carbon $date): bool
    {
        $transition = $this->settings->transitionState($storeId, promote: false);
        if ($transition !== null) {
            return $date->isSameDay($transition['close']);
        }

        $cycle = $this->settings->payCycleForDate($storeId, $date);

        return match ($cycle) {
            RiderPaySettlement::PAY_CYCLE_DAILY => true,
            RiderPaySettlement::PAY_CYCLE_MONTHLY => $date->isSameDay($date->copy()->endOfMonth()),
            default => $date->isSunday(),
        };
    }

    public function isPeriodEnded(string $payCycle, Carbon $periodEnd): bool
    {
        $today = now()->startOfDay();

        return match ($payCycle) {
            RiderPaySettlement::PAY_CYCLE_DAILY,
            RiderPaySettlement::PAY_CYCLE_WEEKLY_BONUS => true,
            RiderPaySettlement::PAY_CYCLE_WEEKLY,
            RiderPaySettlement::PAY_CYCLE_MONTHLY => $today->gt($periodEnd->copy()->startOfDay()),
            default => $today->gt($periodEnd->copy()->startOfDay()),
        };
    }

    public function closeDailyEarningsForRider(int $riderId, int $storeId, Carbon $date): ?RiderPaySettlement
    {
        $start = $date->copy()->startOfDay();
        $end = $date->copy()->startOfDay();

        return $this->upsertSettlement(
            $riderId,
            $storeId,
            $start,
            $end,
            RiderPaySettlement::PAY_CYCLE_DAILY,
            includeEarnings: true,
            includeIncentive: $this->settings->incentivePayWithEarnings($storeId),
        );
    }

    public function closeWeeklyPayoutForRider(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
    ): ?RiderPaySettlement {
        return $this->upsertSettlement(
            $riderId,
            $storeId,
            $periodStart,
            $periodEnd,
            RiderPaySettlement::PAY_CYCLE_WEEKLY,
            includeEarnings: true,
            includeIncentive: true,
        );
    }

    public function closeMonthlyPayoutForRider(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
    ): ?RiderPaySettlement {
        return $this->upsertSettlement(
            $riderId,
            $storeId,
            $periodStart,
            $periodEnd,
            RiderPaySettlement::PAY_CYCLE_MONTHLY,
            includeEarnings: true,
            includeIncentive: true,
        );
    }

    public function closeWeeklyBonusForRider(
        int $riderId,
        int $storeId,
        Carbon $weekStart,
        Carbon $weekEnd,
    ): ?RiderPaySettlement {
        return $this->upsertSettlement(
            $riderId,
            $storeId,
            $weekStart,
            $weekEnd,
            RiderPaySettlement::PAY_CYCLE_WEEKLY_BONUS,
            includeEarnings: false,
            includeIncentive: true,
        );
    }

    public function closePeriodForRider(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
    ): ?RiderPaySettlement {
        $cycle = $this->settings->payCycleForDate($storeId, $periodEnd);

        return match ($cycle) {
            RiderPaySettlement::PAY_CYCLE_DAILY => $this->closeDailyEarningsForRider($riderId, $storeId, $periodStart),
            RiderPaySettlement::PAY_CYCLE_MONTHLY => $this->closeMonthlyPayoutForRider($riderId, $storeId, $periodStart, $periodEnd),
            default => $this->closeWeeklyPayoutForRider($riderId, $storeId, $periodStart, $periodEnd),
        };
    }

    public function closeDuePeriods(?Carbon $forDate = null): int
    {
        $date = Carbon::parse(($forDate ?? now()->subDay())->toDateString())->startOfDay();
        $today = Carbon::now()->startOfDay();
        $count = 0;

        $storeIds = DB::table('settings')
            ->where('key', 'rider_pay_cycle')
            ->pluck('store_id')
            ->unique()
            ->merge(
                DB::table('delivery_profiles')->distinct()->pluck('store_id')
            )
            ->unique();

        foreach ($storeIds as $storeId) {
            $storeId = (int) $storeId;
            $count += $this->closeDuePeriodsForStore($storeId, $date, $today);
        }

        return $count;
    }

    public function closeDuePeriodsForStore(int $storeId, Carbon $throughDate, ?Carbon $referenceDate = null): int
    {
        $count = 0;
        $referenceDate ??= $throughDate->copy();
        $cycle = $this->settings->payCycleForDate($storeId, $throughDate);

        if ($cycle === RiderPaySettlement::PAY_CYCLE_DAILY && $throughDate->isSunday()) {
            $weekStart = $throughDate->copy()->startOfWeek();
            $riderIds = $this->riderIdsWithDeliveries($storeId, $weekStart, $throughDate);

            foreach ($riderIds as $riderId) {
                $this->incentiveSettlements->ensureWeekSettledForRider((int) $riderId, $storeId, $weekStart);
            }
        }

        if (! $this->shouldClosePeriod($storeId, $throughDate)) {
            return $count;
        }

        ['start' => $start, 'end' => $end] = $this->resolvePeriodForDate($storeId, $throughDate);
        $riderIds = $this->riderIdsWithDeliveries($storeId, $start, $end);

        foreach ($riderIds as $riderId) {
            $compliance = $this->codCompliance->assessPeriod((int) $riderId, $storeId, $start, $end);
            if (! $compliance['cod_period_cleared']) {
                continue;
            }

            if ($this->closePeriodForRider((int) $riderId, $storeId, $start, $end)) {
                $count++;
            }
        }

        $transition = $this->settings->transitionState($storeId, promote: false);
        if ($transition !== null && $throughDate->isSameDay($transition['close'])) {
            $this->settings->promoteScheduledPayCycle($storeId);
        }

        return $count;
    }

    public function syncDuePeriodsForRider(int $riderId, int $storeId, ?Carbon $throughDate = null): int
    {
        $through = Carbon::parse(($throughDate ?? now())->toDateString())->startOfDay();
        $count = 0;
        $cycle = $this->settings->payCycleForDate($storeId, $through);

        if ($cycle === RiderPaySettlement::PAY_CYCLE_DAILY && $through->isSunday()) {
            $weekStart = $through->copy()->startOfWeek();
            $this->incentiveSettlements->ensureWeekSettledForRider($riderId, $storeId, $weekStart);
        }

        if ($this->settings->incentivePayWithEarnings($storeId)) {
            ['start' => $periodStart, 'end' => $periodEnd] = $this->resolvePeriodForDate($storeId, $through);
            $this->incentiveSettlements->ensureCompletedWeeksSettledForPeriod(
                $riderId,
                $storeId,
                $periodStart,
                $periodEnd,
                $cycle,
            );
        }

        if (! $this->shouldClosePeriod($storeId, $through)) {
            return $count;
        }

        ['start' => $start, 'end' => $end] = $this->resolvePeriodForDate($storeId, $through);
        $compliance = $this->codCompliance->assessPeriod($riderId, $storeId, $start, $end);
        if ($compliance['cod_period_cleared']
            && $this->closePeriodForRider($riderId, $storeId, $start, $end)) {
            $count++;
        }

        return $count;
    }

    public function pendingIncentiveBonusForPeriod(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
    ): float {
        if (! $this->settings->incentivePayWithEarnings($storeId)) {
            return 0.0;
        }

        $this->incentiveSettlements->ensureCompletedWeeksSettledForPeriod(
            $riderId,
            $storeId,
            $periodStart,
            $periodEnd,
            $payCycle,
        );

        return $this->incentiveSettlements->pendingBonusForPayPeriod(
            $riderId,
            $storeId,
            $periodStart,
            $periodEnd,
            $payCycle,
        );
    }

    /**
     * @return float
     */
    public function pendingDisplayBonusForPeriod(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
    ): float {
        if (! $this->settings->incentivePayWithEarnings($storeId)) {
            return 0.0;
        }

        $this->incentiveSettlements->ensureCompletedWeeksSettledForPeriod(
            $riderId,
            $storeId,
            $periodStart,
            $periodEnd,
            $payCycle,
        );

        return $this->incentiveSettlements->pendingDisplayBonusForPeriod(
            $riderId,
            $storeId,
            $periodStart,
            $periodEnd,
            $payCycle,
        );
    }

    public function syncDuePeriodsForStore(int $storeId, ?Carbon $throughDate = null): int
    {
        $through = Carbon::parse(($throughDate ?? now())->toDateString())->startOfDay();

        return $this->closeDuePeriodsForStore($storeId, $through, Carbon::now()->startOfDay());
    }

    public function backfillDailyPayoutsForStore(int $storeId, int $lookbackDays = 30): int
    {
        $count = 0;
        $today = Carbon::now()->startOfDay();

        for ($offset = 0; $offset <= $lookbackDays; $offset++) {
            $date = $today->copy()->subDays($offset);
            if ($this->settings->payCycleForDate($storeId, $date) !== RiderPaySettlement::PAY_CYCLE_DAILY) {
                continue;
            }

            $count += $this->closeDuePeriodsForStore($storeId, $date, $today);
        }

        return $count;
    }

    /**
     * @return array{can_mark_paid: bool, block_reason: ?string}
     */
    public function canAdminMarkPaid(RiderPaySettlement $settlement, ?DeliveryProfile $profile): array
    {
        if ($settlement->status !== RiderPaySettlement::STATUS_CLOSED) {
            return ['can_mark_paid' => false, 'block_reason' => 'Payout is not ready to be marked paid.'];
        }

        $periodStart = Carbon::parse($settlement->period_start)->startOfDay();
        $periodEnd = Carbon::parse($settlement->period_end)->startOfDay();

        if (! $this->isPeriodEnded($settlement->pay_cycle, $periodEnd)) {
            return ['can_mark_paid' => false, 'block_reason' => 'Pay period has not ended yet.'];
        }

        $compliance = $this->codCompliance->assessPeriod(
            (int) $settlement->rider_id,
            (int) $settlement->store_id,
            $periodStart,
            $periodEnd,
        );

        if (! $compliance['cod_period_cleared']) {
            $pending = $compliance['cod_pending_days'];

            return [
                'can_mark_paid' => false,
                'block_reason' => $pending === 1
                    ? '1 COD day in this period is not fully cleared (rider paid + admin received).'
                    : "{$pending} COD days in this period are not fully cleared (rider paid + admin received).",
            ];
        }

        return ['can_mark_paid' => true, 'block_reason' => null];
    }

    public function adminMarkPaid(
        RiderPaySettlement $settlement,
        int $adminUserId,
        ?string $reference = null,
        ?string $method = null,
        ?string $note = null,
        ?DeliveryProfile $profile = null,
    ): RiderPaySettlement {
        $gate = $this->canAdminMarkPaid($settlement, $profile);
        if (! $gate['can_mark_paid']) {
            throw ValidationException::withMessages([
                'payment_reference' => $gate['block_reason'] ?? 'Cannot mark this payout as paid.',
            ]);
        }

        if (in_array($settlement->status, [
            RiderPaySettlement::STATUS_ACKNOWLEDGED,
            RiderPaySettlement::STATUS_VOID,
        ], true)) {
            return $settlement;
        }

        $settlement->marked_paid_at = now();
        $settlement->marked_paid_by = $adminUserId;
        $settlement->payment_reference = $reference;
        $settlement->payment_method = $method;
        $settlement->admin_note = $note;
        $settlement->status = RiderPaySettlement::STATUS_PAID_PENDING_RIDER;
        $settlement->save();

        RiderWeeklyIncentiveSettlement::query()
            ->where('pay_settlement_id', $settlement->id)
            ->update([
                'status' => RiderWeeklyIncentiveSettlement::STATUS_PAID,
                'marked_paid_at' => now(),
                'marked_paid_by' => $adminUserId,
            ]);

        return $settlement->fresh();
    }

    public function riderAcknowledge(RiderPaySettlement $settlement): RiderPaySettlement
    {
        if ($settlement->status !== RiderPaySettlement::STATUS_PAID_PENDING_RIDER) {
            return $settlement;
        }

        $settlement->rider_acknowledged_at = now();
        $settlement->status = RiderPaySettlement::STATUS_ACKNOWLEDGED;
        $settlement->save();

        return $settlement->fresh();
    }

    public function riderDispute(RiderPaySettlement $settlement, string $note): RiderPaySettlement
    {
        if ($settlement->status !== RiderPaySettlement::STATUS_PAID_PENDING_RIDER) {
            return $settlement;
        }

        $settlement->rider_dispute_note = $note;
        $settlement->status = RiderPaySettlement::STATUS_DISPUTED;
        $settlement->save();

        return $settlement->fresh();
    }

    /**
     * @return array<string, mixed>
     */
    public function formatSettlement(RiderPaySettlement $settlement, ?DeliveryProfile $profile = null): array
    {
        $periodStart = Carbon::parse($settlement->period_start)->startOfDay();
        $periodEnd = Carbon::parse($settlement->period_end)->startOfDay();
        $compliance = $this->codCompliance->assessPeriod(
            (int) $settlement->rider_id,
            (int) $settlement->store_id,
            $periodStart,
            $periodEnd,
        );
        $gate = $this->canAdminMarkPaid($settlement, $profile);

        return [
            'id' => $settlement->id,
            'pay_cycle' => $settlement->pay_cycle,
            'payout_type' => $this->payoutTypeLabel($settlement->pay_cycle),
            'period_start' => $settlement->period_start?->toDateString(),
            'period_end' => $settlement->period_end?->toDateString(),
            'order_count' => (int) $settlement->order_count,
            'delivery_earnings' => (float) $settlement->delivery_earnings,
            'tips' => (float) $settlement->tips,
            'incentive_bonus' => (float) $settlement->incentive_bonus,
            'total_amount' => (float) $settlement->total_amount,
            'status' => $settlement->status,
            'closed_at' => $settlement->closed_at?->toIso8601String(),
            'marked_paid_at' => $settlement->marked_paid_at?->toIso8601String(),
            'payment_reference' => $settlement->payment_reference,
            'payment_method' => $settlement->payment_method,
            'admin_note' => $settlement->admin_note,
            'rider_acknowledged_at' => $settlement->rider_acknowledged_at?->toIso8601String(),
            'rider_dispute_note' => $settlement->rider_dispute_note,
            'needs_rider_acknowledgement' => $settlement->status === RiderPaySettlement::STATUS_PAID_PENDING_RIDER,
            'cod_period_cleared' => $compliance['cod_period_cleared'],
            'cod_total_days' => $compliance['cod_total_days'],
            'cod_cleared_days' => $compliance['cod_cleared_days'],
            'cod_pending_days' => $compliance['cod_pending_days'],
            'cod_pending_amount' => $compliance['cod_pending_amount'],
            'can_mark_paid' => $gate['can_mark_paid'],
            'block_reason' => $gate['block_reason'],
            'period_ended' => $this->isPeriodEnded($settlement->pay_cycle, $periodEnd),
        ];
    }

    private function upsertSettlement(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
        bool $includeEarnings,
        bool $includeIncentive,
    ): ?RiderPaySettlement {
        $existing = RiderPaySettlement::query()
            ->where('store_id', $storeId)
            ->where('rider_id', $riderId)
            ->where('pay_cycle', $payCycle)
            ->whereDate('period_start', $periodStart)
            ->whereDate('period_end', $periodEnd)
            ->first();

        if ($existing && $existing->status !== RiderPaySettlement::STATUS_CLOSED) {
            return $existing;
        }

        $summary = $includeEarnings
            ? $this->calculator->summarize($riderId, $storeId, $periodStart, $periodEnd->copy()->endOfDay())
            : ['delivery_earnings' => 0, 'tips' => 0, 'order_count' => 0];

        $deliveryEarnings = round((float) ($summary['delivery_earnings'] ?? 0), 2);
        $tips = round((float) ($summary['tips'] ?? 0), 2);
        $incentiveBonus = 0.0;

        if (! $existing && ! $includeIncentive && $deliveryEarnings <= 0 && $tips <= 0) {
            return null;
        }

        $settlement = $existing ?? new RiderPaySettlement([
            'store_id' => $storeId,
            'rider_id' => $riderId,
            'pay_cycle' => $payCycle,
            'period_start' => $periodStart->toDateString(),
            'period_end' => $periodEnd->toDateString(),
        ]);

        $settlement->fill([
            'order_count' => (int) ($summary['order_count'] ?? 0),
            'delivery_earnings' => $deliveryEarnings,
            'tips' => $tips,
            'incentive_bonus' => 0,
            'total_amount' => round($deliveryEarnings + $tips, 2),
            'status' => RiderPaySettlement::STATUS_CLOSED,
            'closed_at' => now(),
        ]);
        $settlement->save();

        if ($includeIncentive && $this->settings->incentivePayWithEarnings($storeId)) {
            $this->incentiveSettlements->ensureCompletedWeeksSettledForPeriod(
                $riderId,
                $storeId,
                $periodStart,
                $periodEnd,
                $payCycle,
            );

            $attached = $this->incentiveSettlements->attachPendingToPayPeriod(
                $riderId,
                $storeId,
                $periodStart,
                $periodEnd,
                $payCycle,
                (int) $settlement->id,
            );
            $incentiveBonus = $attached['bonus'];
        }

        $total = round($deliveryEarnings + $tips + $incentiveBonus, 2);

        if ($total <= 0 && ! $existing) {
            $settlement->delete();

            return null;
        }

        $settlement->fill([
            'incentive_bonus' => $incentiveBonus,
            'total_amount' => $total,
        ]);
        $settlement->save();

        return $settlement->fresh();
    }

    /**
     * @return Collection<int, int>
     */
    private function riderIdsWithDeliveries(int $storeId, Carbon $start, Carbon $end): Collection
    {
        return DB::table('order_assignments')
            ->where('store_id', $storeId)
            ->where('status', 'delivered')
            ->whereRaw('COALESCE(delivered_at, updated_at) >= ?', [$start])
            ->whereRaw('COALESCE(delivered_at, updated_at) <= ?', [$end->copy()->endOfDay()])
            ->distinct()
            ->pluck('rider_id');
    }

    private function payoutTypeLabel(string $payCycle): string
    {
        return match ($payCycle) {
            RiderPaySettlement::PAY_CYCLE_DAILY => 'Daily earnings',
            RiderPaySettlement::PAY_CYCLE_WEEKLY_BONUS => 'Weekly bonus',
            RiderPaySettlement::PAY_CYCLE_WEEKLY => 'Weekly payout',
            RiderPaySettlement::PAY_CYCLE_MONTHLY => 'Monthly payout',
            default => ucfirst(str_replace('_', ' ', $payCycle)),
        };
    }
}
