<?php

namespace App\Services;

use App\Models\OrderAssignment;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class RiderIncentiveService
{
    public function isEnabled(?int $storeId = null): bool
    {
        if (! SubscriptionModuleService::isDeliveryPartnerEnabled()) {
            return false;
        }

        $storeId ??= StoreService::currentId();

        return filter_var(
            $this->settingValue($storeId, 'enable_rider_weekly_incentive', '0'),
            FILTER_VALIDATE_BOOL
        );
    }

    public function isRatingBonusEnabled(?int $storeId = null): bool
    {
        $storeId ??= StoreService::currentId();

        return filter_var(
            $this->settingValue($storeId, 'enable_rider_weekly_rating_bonus', '1'),
            FILTER_VALIDATE_BOOL
        );
    }

    public function minRating(?int $storeId = null): float
    {
        $storeId ??= StoreService::currentId();

        return max(1.0, min(5.0, (float) $this->settingValue($storeId, 'rider_weekly_incentive_min_rating', '4.5')));
    }

    public function minRatings(?int $storeId = null): int
    {
        $storeId ??= StoreService::currentId();

        return max(0, (int) $this->settingValue($storeId, 'rider_weekly_incentive_min_ratings', '10'));
    }

    /**
     * @return array<int, array{deliveries: int, base_bonus: float, rating_extra: float}>
     */
    public function tiers(?int $storeId = null): array
    {
        $storeId ??= StoreService::currentId();
        $raw = (string) $this->settingValue($storeId, 'rider_weekly_incentive_tiers', '20:100:50,30:200:100');

        $tiers = collect(explode(',', $raw))
            ->map(function (string $chunk) {
                $parts = array_map('trim', explode(':', $chunk));

                if (count($parts) < 2) {
                    return null;
                }

                $deliveries = (int) $parts[0];
                $baseBonus = round((float) $parts[1], 2);
                $ratingExtra = round((float) ($parts[2] ?? 0), 2);

                if ($deliveries <= 0 || $baseBonus <= 0) {
                    return null;
                }

                return [
                    'deliveries' => $deliveries,
                    'base_bonus' => $baseBonus,
                    'rating_extra' => max(0, $ratingExtra),
                    // Backward compatibility for older clients.
                    'bonus' => $baseBonus,
                ];
            })
            ->filter()
            ->sortBy('deliveries')
            ->values()
            ->all();

        return $tiers;
    }

    /**
     * @return array{
     *     enabled: bool,
     *     rating_bonus_enabled: bool,
     *     tiers: array<int, array{deliveries: int, base_bonus: float, rating_extra: float, bonus: float}>,
     *     min_rating: float,
     *     min_ratings: int
     * }
     */
    public function settingsForFrontend(?int $storeId = null): array
    {
        $storeId ??= StoreService::currentId();

        return [
            'enabled' => $this->isEnabled($storeId),
            'rating_bonus_enabled' => $this->isRatingBonusEnabled($storeId),
            'tiers' => $this->tiers($storeId),
            'min_rating' => $this->minRating($storeId),
            'min_ratings' => $this->minRatings($storeId),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function progressForRider(
        int $riderId,
        int $storeId,
        ?Carbon $weekStart = null,
        bool $forSettlement = false,
    ): array {
        $settings = $this->settingsForFrontend($storeId);
        $weekStart = ($weekStart ?? now())->copy()->startOfWeek();
        $weekEnd = $weekStart->copy()->endOfWeek();
        $isCurrentWeek = $weekStart->toDateString() === now()->startOfWeek()->toDateString();

        if (! $forSettlement && ! $isCurrentWeek && $weekEnd->copy()->startOfDay()->lt(now()->startOfDay())) {
            $settlements = app(RiderIncentiveSettlementService::class);
            $settlement = $settlements->findForWeek($riderId, $storeId, $weekStart);

            if (! $settlement) {
                $settlement = $settlements->ensureWeekSettledForRider($riderId, $storeId, $weekStart);
            }

            if ($settlement) {
                return $settlements->progressFromSettlement($settlement);
            }
        }

        if (! $settings['enabled'] || $settings['tiers'] === []) {
            return $this->emptyProgress($weekStart, $weekEnd, $settings, $isCurrentWeek);
        }

        $deliveriesCount = $this->deliveriesCount($riderId, $storeId, $weekStart, $weekEnd);
        $ratingStats = $this->weeklyRatingStats($riderId, $storeId, $weekStart, $weekEnd);
        $ratingsCount = (int) ($ratingStats->count ?? 0);
        $averageRating = $ratingStats->average !== null
            ? round((float) $ratingStats->average, 1)
            : null;

        $minRating = $settings['min_rating'];
        $minRatings = $settings['min_ratings'];
        $ratingBonusEnabled = $settings['rating_bonus_enabled'];
        $ratingMet = ! $ratingBonusEnabled
            || $minRatings <= 0
            || ($ratingsCount >= $minRatings && $averageRating !== null && $averageRating >= $minRating);

        $eligibleTier = $this->resolveEligibleTier($settings['tiers'], $deliveriesCount);
        $nextTier = $this->resolveNextTier($settings['tiers'], $deliveriesCount);

        $baseBonus = $eligibleTier !== null ? (float) $eligibleTier['base_bonus'] : 0.0;
        $ratingExtraBonus = ($eligibleTier !== null && $ratingBonusEnabled && $ratingMet)
            ? (float) $eligibleTier['rating_extra']
            : 0.0;
        $earnedBonus = round($baseBonus + $ratingExtraBonus, 2);

        $targetTier = $nextTier ?? $eligibleTier;
        $projectedBase = $targetTier !== null ? (float) $targetTier['base_bonus'] : 0.0;
        $projectedRatingExtra = ($targetTier !== null && $ratingBonusEnabled)
            ? (float) $targetTier['rating_extra']
            : 0.0;
        $projectedBonus = round($projectedBase + $projectedRatingExtra, 2);

        $targetDeliveries = $targetTier['deliveries'] ?? 0;
        $deliveriesRemaining = $nextTier !== null
            ? max(0, (int) $nextTier['deliveries'] - $deliveriesCount)
            : 0;
        $ratingsNeeded = ($ratingBonusEnabled && $minRatings > 0)
            ? max(0, $minRatings - $ratingsCount)
            : 0;

        $baseUnlocked = $eligibleTier !== null;
        $ratingExtraUnlocked = $ratingExtraBonus > 0;

        $checkpoints = collect($settings['tiers'])
            ->map(function (array $tier) use ($deliveriesCount, $nextTier) {
                return [
                    'deliveries' => $tier['deliveries'],
                    'base_bonus' => $tier['base_bonus'],
                    'rating_extra' => $tier['rating_extra'],
                    'reached' => $deliveriesCount >= $tier['deliveries'],
                    'is_next' => $nextTier !== null && (int) $nextTier['deliveries'] === (int) $tier['deliveries'],
                ];
            })
            ->values()
            ->all();

        return [
            'enabled' => true,
            'rating_bonus_enabled' => $ratingBonusEnabled,
            'week_start' => $weekStart->toDateString(),
            'week_end' => $weekEnd->toDateString(),
            'is_current_week' => $isCurrentWeek,
            'deliveries_count' => $deliveriesCount,
            'ratings_count' => $ratingsCount,
            'average_rating' => $averageRating,
            'min_rating' => $minRating,
            'min_ratings' => $minRatings,
            'rating_met' => $ratingMet,
            'ratings_needed' => $ratingsNeeded,
            'eligible_tier' => $eligibleTier,
            'next_tier' => $nextTier,
            'checkpoints' => $checkpoints,
            'target_deliveries' => $targetDeliveries,
            'deliveries_remaining' => $deliveriesRemaining,
            'base_bonus' => $baseBonus,
            'rating_extra_bonus' => $ratingExtraBonus,
            'earned_bonus' => $earnedBonus,
            'projected_base_bonus' => $projectedBase,
            'projected_rating_extra' => $projectedRatingExtra,
            'projected_bonus' => $projectedBonus,
            'base_unlocked' => $baseUnlocked,
            'rating_extra_unlocked' => $ratingExtraUnlocked,
            'unlocked' => $earnedBonus > 0,
            'message' => $this->buildMessage(
                $deliveriesCount,
                $nextTier,
                $eligibleTier,
                $averageRating,
                $ratingsCount,
                $minRatings,
                $minRating,
                $ratingBonusEnabled,
                $ratingMet,
                $baseBonus,
                $ratingExtraBonus,
                $earnedBonus,
                $projectedBase,
                $projectedRatingExtra,
                $projectedBonus,
            ),
        ];
    }

    /**
     * @param  array<int, array{deliveries: int, base_bonus: float, rating_extra: float}>  $tiers
     * @return array{deliveries: int, base_bonus: float, rating_extra: float, bonus: float}|null
     */
    private function resolveEligibleTier(array $tiers, int $deliveriesCount): ?array
    {
        $eligible = null;

        foreach ($tiers as $tier) {
            if ($deliveriesCount >= $tier['deliveries']) {
                $eligible = $tier;
            }
        }

        return $eligible;
    }

    /**
     * @param  array<int, array{deliveries: int, base_bonus: float, rating_extra: float}>  $tiers
     * @return array{deliveries: int, base_bonus: float, rating_extra: float, bonus: float}|null
     */
    private function resolveNextTier(array $tiers, int $deliveriesCount): ?array
    {
        foreach ($tiers as $tier) {
            if ($deliveriesCount < $tier['deliveries']) {
                return $tier;
            }
        }

        return null;
    }

    private function deliveriesCount(int $riderId, int $storeId, Carbon $weekStart, Carbon $weekEnd): int
    {
        return (int) OrderAssignment::query()
            ->where('rider_id', $riderId)
            ->where('store_id', $storeId)
            ->where('status', 'delivered')
            ->whereRaw(
                'COALESCE(order_assignments.delivered_at, order_assignments.updated_at) >= ?',
                [$weekStart]
            )
            ->whereRaw(
                'COALESCE(order_assignments.delivered_at, order_assignments.updated_at) <= ?',
                [$weekEnd]
            )
            ->count();
    }

    private function weeklyRatingStats(int $riderId, int $storeId, Carbon $weekStart, Carbon $weekEnd): object
    {
        return DB::table('order_assignments')
            ->where('rider_id', $riderId)
            ->where('store_id', $storeId)
            ->whereNotNull('rider_rating')
            ->whereBetween('rider_rated_at', [$weekStart, $weekEnd])
            ->selectRaw('COUNT(*) as count, AVG(rider_rating) as average')
            ->first() ?? (object) ['count' => 0, 'average' => null];
    }

    /**
     * @param  array{deliveries: int, base_bonus: float, rating_extra: float}|null  $nextTier
     * @param  array{deliveries: int, base_bonus: float, rating_extra: float}|null  $eligibleTier
     */
    private function buildMessage(
        int $deliveriesCount,
        ?array $nextTier,
        ?array $eligibleTier,
        ?float $averageRating,
        int $ratingsCount,
        int $minRatings,
        float $minRating,
        bool $ratingBonusEnabled,
        bool $ratingMet,
        float $baseBonus,
        float $ratingExtraBonus,
        float $earnedBonus,
        float $projectedBase,
        float $projectedRatingExtra,
        float $projectedBonus,
    ): string {
        $parts = [];

        if ($nextTier !== null) {
            $parts[] = "{$deliveriesCount}/{$nextTier['deliveries']} deliveries";
        } elseif ($eligibleTier !== null) {
            $parts[] = "{$deliveriesCount}/{$eligibleTier['deliveries']} deliveries";
        }

        if ($baseBonus > 0) {
            $parts[] = '₹'.number_format($baseBonus, 0).' delivery bonus earned';
        } elseif ($nextTier !== null && $projectedBase > 0) {
            $parts[] = '₹'.number_format($projectedBase, 0).' delivery bonus if you finish';
        }

        if ($ratingBonusEnabled) {
            if ($minRatings > 0) {
                if ($averageRating !== null) {
                    $parts[] = sprintf(
                        '%.1f★ avg · %d/%d rated · need ≥ %.1f★',
                        $averageRating,
                        $ratingsCount,
                        $minRatings,
                        $minRating
                    );
                } else {
                    $parts[] = sprintf(
                        'Complete %d orders with ratings ≥ %.1f★ · %d/%d',
                        $minRatings,
                        $minRating,
                        $ratingsCount,
                        $minRatings
                    );
                }
            } else {
                $parts[] = sprintf(
                    'Complete orders with ratings ≥ %.1f★',
                    $minRating
                );
            }

            if ($ratingExtraBonus > 0) {
                $parts[] = '+₹'.number_format($ratingExtraBonus, 0).' rating extra earned';
            } elseif ($eligibleTier !== null && (float) $eligibleTier['rating_extra'] > 0 && ! $ratingMet) {
                $extra = (float) $eligibleTier['rating_extra'];
                if ($ratingsCount >= $minRatings && $averageRating !== null && $averageRating < $minRating) {
                    $parts[] = '+₹'.number_format($extra, 0).' rating extra if avg ≥ '.number_format($minRating, 1);
                } else {
                    $parts[] = '+₹'.number_format($extra, 0).' rating extra when rating target met';
                }
            } elseif ($nextTier !== null && $projectedRatingExtra > 0 && $baseBonus <= 0) {
                $parts[] = '+₹'.number_format($projectedRatingExtra, 0).' rating extra with target rating';
            }
        }

        if ($earnedBonus > 0) {
            $parts[] = '₹'.number_format($earnedBonus, 0).' total';
        } elseif ($nextTier !== null && $projectedBonus > 0 && $baseBonus <= 0) {
            $parts[] = 'up to ₹'.number_format($projectedBonus, 0).' this week';
        }

        return implode(' · ', $parts);
    }

    /**
     * @param  array{
     *     enabled: bool,
     *     rating_bonus_enabled: bool,
     *     tiers: array<int, array{deliveries: int, base_bonus: float, rating_extra: float}>,
     *     min_rating: float,
     *     min_ratings: int
     * }  $settings
     * @return array<string, mixed>
     */
    private function emptyProgress(Carbon $weekStart, Carbon $weekEnd, array $settings, bool $isCurrentWeek): array
    {
        return [
            'enabled' => false,
            'rating_bonus_enabled' => $settings['rating_bonus_enabled'],
            'week_start' => $weekStart->toDateString(),
            'week_end' => $weekEnd->toDateString(),
            'is_current_week' => $isCurrentWeek,
            'deliveries_count' => 0,
            'ratings_count' => 0,
            'average_rating' => null,
            'min_rating' => $settings['min_rating'],
            'min_ratings' => $settings['min_ratings'],
            'rating_met' => false,
            'ratings_needed' => $settings['min_ratings'],
            'eligible_tier' => null,
            'next_tier' => null,
            'checkpoints' => [],
            'target_deliveries' => 0,
            'deliveries_remaining' => 0,
            'base_bonus' => 0.0,
            'rating_extra_bonus' => 0.0,
            'earned_bonus' => 0.0,
            'projected_base_bonus' => 0.0,
            'projected_rating_extra' => 0.0,
            'projected_bonus' => 0.0,
            'base_unlocked' => false,
            'rating_extra_unlocked' => false,
            'unlocked' => false,
            'message' => '',
        ];
    }

    private function settingValue(int $storeId, string $key, string $default): string
    {
        $value = DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', $key)
            ->value('value');

        return $value !== null ? (string) $value : $default;
    }
}
