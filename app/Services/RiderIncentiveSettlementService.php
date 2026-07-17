<?php

namespace App\Services;

use App\Models\RiderPaySettlement;
use App\Models\RiderWeeklyIncentiveSettlement;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class RiderIncentiveSettlementService
{
    public function __construct(
        protected RiderIncentiveService $incentives,
    ) {}

    public function isWeekComplete(Carbon $weekStart): bool
    {
        return $weekStart->copy()->endOfWeek()->startOfDay()->lt(Carbon::today());
    }

    public function ensureWeekSettledForRider(int $riderId, int $storeId, Carbon $weekStart): ?RiderWeeklyIncentiveSettlement
    {
        if (! $this->incentives->isEnabled($storeId)) {
            return null;
        }

        $weekStart = $weekStart->copy()->startOfWeek();
        if (! $this->isWeekComplete($weekStart)) {
            return null;
        }

        return $this->settleWeekForRider($riderId, $storeId, $weekStart);
    }

    public function ensureCompletedWeeksSettledForPeriod(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
    ): void {
        if (! $this->incentives->isEnabled($storeId)) {
            return;
        }

        if ($payCycle === RiderPaySettlement::PAY_CYCLE_MONTHLY) {
            $cursor = $periodStart->copy()->startOfWeek();
            while ($cursor->lte($periodEnd)) {
                if ($cursor->copy()->endOfWeek()->startOfDay()->lte($periodEnd->copy()->startOfDay())
                    && $this->isWeekComplete($cursor)) {
                    $this->ensureWeekSettledForRider($riderId, $storeId, $cursor);
                }
                $cursor->addWeek();
            }

            return;
        }

        $previousWeekStart = $periodStart->copy()->startOfWeek()->subWeek();
        if ($this->isWeekComplete($previousWeekStart)) {
            $this->ensureWeekSettledForRider($riderId, $storeId, $previousWeekStart);
        }
    }

    /**
     * @return Builder<RiderWeeklyIncentiveSettlement>
     */
    public function pendingIncentivesQuery(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
    ): Builder {
        $query = RiderWeeklyIncentiveSettlement::query()
            ->where('store_id', $storeId)
            ->where('rider_id', $riderId)
            ->where('status', RiderWeeklyIncentiveSettlement::STATUS_CALCULATED);

        if ($payCycle === RiderPaySettlement::PAY_CYCLE_MONTHLY) {
            $cutoff = $periodEnd->copy()->startOfDay();
            $today = Carbon::today();
            if ($cutoff->gt($today)) {
                $cutoff = $today;
            }

            return $query
                ->whereDate('week_end', '>=', $periodStart->toDateString())
                ->whereDate('week_end', '<=', $cutoff->toDateString());
        }

        return $query->whereDate('week_end', '<', $periodStart->toDateString());
    }

    public function pendingBonusForPayPeriod(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
    ): float {
        if (! $this->incentives->isEnabled($storeId)) {
            return 0.0;
        }

        return round(
            (float) $this->pendingIncentivesQuery($riderId, $storeId, $periodStart, $periodEnd, $payCycle)
                ->sum('total_bonus'),
            2,
        );
    }

    /**
     * Bonus for profile accrued display.
     * Daily/weekly: latest completed week's bonus only.
     * Monthly: all weekly bonuses in the current month.
     */
    public function pendingDisplayBonusForPeriod(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
    ): float {
        if (! $this->incentives->isEnabled($storeId)) {
            return 0.0;
        }

        return round(
            (float) $this->pendingIncentivesForAttach($riderId, $storeId, $periodStart, $periodEnd, $payCycle)
                ->sum('total_bonus'),
            2,
        );
    }

    /**
     * @return Collection<int, RiderWeeklyIncentiveSettlement>
     */
    public function pendingIncentivesForAttach(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
    ): Collection {
        $query = $this->pendingIncentivesQuery($riderId, $storeId, $periodStart, $periodEnd, $payCycle);

        if ($payCycle === RiderPaySettlement::PAY_CYCLE_MONTHLY) {
            return $query->orderBy('week_end')->get();
        }

        return $query->orderByDesc('week_end')->limit(1)->get();
    }

    /**
     * @return array{bonus: float, incentives: Collection<int, RiderWeeklyIncentiveSettlement>}
     */
    public function attachPendingToPayPeriod(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
        string $payCycle,
        int $paySettlementId,
    ): array {
        $incentives = $this->pendingIncentivesForAttach($riderId, $storeId, $periodStart, $periodEnd, $payCycle);
        $bonus = round((float) $incentives->sum('total_bonus'), 2);

        if ($incentives->isEmpty()) {
            return ['bonus' => 0.0, 'incentives' => $incentives];
        }

        RiderWeeklyIncentiveSettlement::query()
            ->whereIn('id', $incentives->pluck('id'))
            ->update([
                'status' => RiderWeeklyIncentiveSettlement::STATUS_ATTACHED,
                'pay_settlement_id' => $paySettlementId,
            ]);

        return ['bonus' => $bonus, 'incentives' => $incentives];
    }

    public function settleWeekForRider(int $riderId, int $storeId, Carbon $weekStart): ?RiderWeeklyIncentiveSettlement
    {
        if (! $this->incentives->isEnabled($storeId)) {
            return null;
        }

        $weekStart = $weekStart->copy()->startOfWeek();
        $weekEnd = $weekStart->copy()->endOfWeek();

        $existing = RiderWeeklyIncentiveSettlement::query()
            ->where('store_id', $storeId)
            ->where('rider_id', $riderId)
            ->whereDate('week_start', $weekStart)
            ->first();

        if ($existing) {
            return $existing;
        }

        $progress = $this->incentives->progressForRider($riderId, $storeId, $weekStart, forSettlement: true);
        $deliveriesCount = (int) ($progress['deliveries_count'] ?? 0);

        if ($deliveriesCount <= 0) {
            return null;
        }

        $eligibleTier = $progress['eligible_tier'] ?? null;

        return RiderWeeklyIncentiveSettlement::query()->create([
            'store_id' => $storeId,
            'rider_id' => $riderId,
            'week_start' => $weekStart->toDateString(),
            'week_end' => $weekEnd->toDateString(),
            'deliveries_count' => (int) ($progress['deliveries_count'] ?? 0),
            'ratings_count' => (int) ($progress['ratings_count'] ?? 0),
            'average_rating' => $progress['average_rating'],
            'tier_deliveries' => $eligibleTier['deliveries'] ?? null,
            'base_bonus' => (float) ($progress['base_bonus'] ?? 0),
            'rating_extra_bonus' => (float) ($progress['rating_extra_bonus'] ?? 0),
            'total_bonus' => (float) ($progress['earned_bonus'] ?? 0),
            'rating_met' => (bool) ($progress['rating_met'] ?? false),
            'settings_snapshot' => $this->incentives->settingsForFrontend($storeId),
            'status' => RiderWeeklyIncentiveSettlement::STATUS_CALCULATED,
            'calculated_at' => now(),
        ]);
    }

    public function settlePreviousWeek(?Carbon $reference = null): int
    {
        $reference = ($reference ?? Carbon::now())->copy()->startOfWeek()->subDay();
        $weekStart = $reference->copy()->startOfWeek();
        $count = 0;

        $storeIds = DB::table('settings')
            ->where('key', 'enable_rider_weekly_incentive')
            ->where('value', '1')
            ->pluck('store_id');

        foreach ($storeIds as $storeId) {
            $storeId = (int) $storeId;

            $riderIds = DB::table('order_assignments')
                ->where('store_id', $storeId)
                ->where('status', 'delivered')
                ->whereRaw('COALESCE(delivered_at, updated_at) >= ?', [$weekStart])
                ->whereRaw('COALESCE(delivered_at, updated_at) <= ?', [$weekStart->copy()->endOfWeek()])
                ->distinct()
                ->pluck('rider_id');

            foreach ($riderIds as $riderId) {
                if ($this->settleWeekForRider((int) $riderId, $storeId, $weekStart)) {
                    $count++;
                }
            }
        }

        return $count;
    }

    public function settleOpenCompletedWeeksForStore(int $storeId, int $lookbackWeeks = 16): int
    {
        $count = 0;

        for ($weeksAgo = 1; $weeksAgo <= $lookbackWeeks; $weeksAgo++) {
            $weekStart = Carbon::now()->startOfWeek()->subWeeks($weeksAgo);
            if (! $this->isWeekComplete($weekStart)) {
                continue;
            }

            $weekEnd = $weekStart->copy()->endOfWeek();
            $riderIds = DB::table('order_assignments')
                ->where('store_id', $storeId)
                ->where('status', 'delivered')
                ->whereRaw('COALESCE(delivered_at, updated_at) >= ?', [$weekStart])
                ->whereRaw('COALESCE(delivered_at, updated_at) <= ?', [$weekEnd])
                ->distinct()
                ->pluck('rider_id');

            foreach ($riderIds as $riderId) {
                if ($this->findForWeek((int) $riderId, $storeId, $weekStart)) {
                    continue;
                }

                if ($this->settleWeekForRider((int) $riderId, $storeId, $weekStart)) {
                    $count++;
                }
            }
        }

        return $count;
    }

    public function findForWeek(int $riderId, int $storeId, Carbon $weekStart): ?RiderWeeklyIncentiveSettlement
    {
        return RiderWeeklyIncentiveSettlement::query()
            ->where('store_id', $storeId)
            ->where('rider_id', $riderId)
            ->whereDate('week_start', $weekStart->copy()->startOfWeek())
            ->first();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function formatSettlement(?RiderWeeklyIncentiveSettlement $settlement): ?array
    {
        if (! $settlement) {
            return null;
        }

        return [
            'id' => $settlement->id,
            'week_start' => $settlement->week_start?->toDateString(),
            'week_end' => $settlement->week_end?->toDateString(),
            'deliveries_count' => (int) $settlement->deliveries_count,
            'ratings_count' => (int) $settlement->ratings_count,
            'average_rating' => $settlement->average_rating !== null ? (float) $settlement->average_rating : null,
            'base_bonus' => (float) $settlement->base_bonus,
            'rating_extra_bonus' => (float) $settlement->rating_extra_bonus,
            'total_bonus' => (float) $settlement->total_bonus,
            'rating_met' => (bool) $settlement->rating_met,
            'status' => $settlement->status,
            'payout_label' => $this->payoutLabel($settlement),
            'calculated_at' => $settlement->calculated_at?->toIso8601String(),
            'marked_paid_at' => $settlement->marked_paid_at?->toIso8601String(),
            'pay_settlement_id' => $settlement->pay_settlement_id,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function progressFromSettlement(RiderWeeklyIncentiveSettlement $settlement): array
    {
        $settings = is_array($settlement->settings_snapshot)
            ? $settlement->settings_snapshot
            : $this->incentives->settingsForFrontend((int) $settlement->store_id);

        $weekStart = Carbon::parse($settlement->week_start)->startOfWeek();
        $weekEnd = Carbon::parse($settlement->week_end)->endOfWeek();
        $isCurrentWeek = $weekStart->toDateString() === Carbon::now()->startOfWeek()->toDateString();
        $tiers = $settings['tiers'] ?? [];
        $tierDeliveries = (int) ($settlement->tier_deliveries ?? 0);
        $eligibleTier = collect($tiers)->firstWhere('deliveries', $tierDeliveries);
        $nextTier = null;

        foreach ($tiers as $tier) {
            if ((int) $settlement->deliveries_count < (int) $tier['deliveries']) {
                $nextTier = $tier;
                break;
            }
        }

        $checkpoints = collect($tiers)
            ->map(function (array $tier) use ($settlement, $nextTier) {
                return [
                    'deliveries' => $tier['deliveries'],
                    'base_bonus' => $tier['base_bonus'],
                    'rating_extra' => $tier['rating_extra'],
                    'reached' => (int) $settlement->deliveries_count >= (int) $tier['deliveries'],
                    'is_next' => $nextTier !== null && (int) $nextTier['deliveries'] === (int) $tier['deliveries'],
                ];
            })
            ->values()
            ->all();

        return [
            'enabled' => (bool) ($settings['enabled'] ?? true),
            'rating_bonus_enabled' => (bool) ($settings['rating_bonus_enabled'] ?? true),
            'week_start' => $weekStart->toDateString(),
            'week_end' => $weekEnd->toDateString(),
            'is_current_week' => $isCurrentWeek,
            'is_locked' => true,
            'deliveries_count' => (int) $settlement->deliveries_count,
            'ratings_count' => (int) $settlement->ratings_count,
            'average_rating' => $settlement->average_rating !== null ? (float) $settlement->average_rating : null,
            'min_rating' => (float) ($settings['min_rating'] ?? 4.5),
            'min_ratings' => (int) ($settings['min_ratings'] ?? 10),
            'rating_met' => (bool) $settlement->rating_met,
            'ratings_needed' => 0,
            'eligible_tier' => $eligibleTier,
            'next_tier' => $nextTier,
            'checkpoints' => $checkpoints,
            'target_deliveries' => $tierDeliveries,
            'deliveries_remaining' => 0,
            'base_bonus' => (float) $settlement->base_bonus,
            'rating_extra_bonus' => (float) $settlement->rating_extra_bonus,
            'earned_bonus' => (float) $settlement->total_bonus,
            'projected_base_bonus' => (float) $settlement->base_bonus,
            'projected_rating_extra' => (float) $settlement->rating_extra_bonus,
            'projected_bonus' => (float) $settlement->total_bonus,
            'base_unlocked' => (float) $settlement->base_bonus > 0,
            'rating_extra_unlocked' => (float) $settlement->rating_extra_bonus > 0,
            'unlocked' => (float) $settlement->total_bonus > 0,
            'settlement' => $this->formatSettlement($settlement),
            'message' => (float) $settlement->total_bonus > 0
                ? '₹'.number_format((float) $settlement->total_bonus, 0).' locked for this week'
                : sprintf(
                    '%d deliveries completed · week locked with original checkpoints',
                    (int) $settlement->deliveries_count,
                ),
        ];
    }

    private function payoutLabel(RiderWeeklyIncentiveSettlement $settlement): string
    {
        return match ($settlement->status) {
            RiderWeeklyIncentiveSettlement::STATUS_PAID => $settlement->marked_paid_at
                ? 'Paid on '.$settlement->marked_paid_at->format('d M Y')
                : 'Paid',
            RiderWeeklyIncentiveSettlement::STATUS_ATTACHED => 'Pending payout',
            default => 'Pending payout',
        };
    }
}
