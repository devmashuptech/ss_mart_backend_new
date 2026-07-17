<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class RiderSettlementSettingsService
{
    private const KEY_PAY_CYCLE = 'rider_pay_cycle';

    private const KEY_SCHEDULED = 'rider_pay_cycle_scheduled';

    private const KEY_EFFECTIVE_FROM = 'rider_pay_cycle_effective_from';

    private const KEY_TRANSITION_CLOSE = 'rider_pay_cycle_transition_close';

    public function payCycle(?int $storeId = null): string
    {
        $this->promoteScheduledPayCycle($storeId);

        $value = $this->settingValue($storeId, self::KEY_PAY_CYCLE, 'daily');

        return in_array($value, ['daily', 'weekly', 'monthly'], true) ? $value : 'daily';
    }

    public function payCycleForDate(int $storeId, Carbon $date): string
    {
        $transition = $this->transitionState($storeId, promote: false);
        if ($transition !== null) {
            $day = $date->copy()->startOfDay();
            if ($day->gte($transition['start'])) {
                return $transition['to'];
            }
        }

        $scheduled = $this->settingValue($storeId, self::KEY_SCHEDULED, '');
        $effectiveFrom = $this->settingValue($storeId, self::KEY_EFFECTIVE_FROM, '');

        if ($scheduled !== ''
            && $effectiveFrom !== ''
            && $date->copy()->startOfDay()->gte(Carbon::parse($effectiveFrom)->startOfDay())) {
            return in_array($scheduled, ['daily', 'weekly', 'monthly'], true) ? $scheduled : $this->payCycle($storeId);
        }

        return $this->payCycle($storeId);
    }

    public function payCycleAnchor(?int $storeId = null): string
    {
        return $this->settingValue($storeId, 'rider_pay_cycle_anchor', 'monday');
    }

    public function codReturnFrequency(?int $storeId = null): string
    {
        $value = $this->settingValue($storeId, 'rider_cod_return_frequency', 'daily');

        return $value === 'daily' ? 'daily' : 'daily';
    }

    public function incentivePayWithEarnings(?int $storeId = null): bool
    {
        return filter_var(
            $this->settingValue($storeId, 'rider_incentive_pay_with_earnings', '1'),
            FILTER_VALIDATE_BOOL
        );
    }

    /**
     * @return array{from: string, to: string, start: Carbon, close: Carbon}|null
     */
    public function transitionState(?int $storeId = null, bool $promote = true): ?array
    {
        if ($promote) {
            $this->promoteScheduledPayCycle($storeId);
        }

        $storeId ??= StoreService::currentId();
        $scheduled = $this->settingValue($storeId, self::KEY_SCHEDULED, '');
        $start = $this->settingValue($storeId, self::KEY_EFFECTIVE_FROM, '');
        $close = $this->settingValue($storeId, self::KEY_TRANSITION_CLOSE, '');

        if ($scheduled === '' || $start === '' || $close === '') {
            return null;
        }

        if (! in_array($scheduled, ['daily', 'weekly', 'monthly'], true)) {
            return null;
        }

        return [
            'from' => $this->settingValue($storeId, self::KEY_PAY_CYCLE, 'daily'),
            'to' => $scheduled,
            'start' => Carbon::parse($start)->startOfDay(),
            'close' => Carbon::parse($close)->startOfDay(),
        ];
    }

    public function isTransitionActive(?int $storeId = null): bool
    {
        $transition = $this->transitionState($storeId);

        return $transition !== null
            && now()->startOfDay()->lte($transition['close']);
    }

    /**
     * @return array<string, mixed>
     */
    public function settingsForFrontend(?int $storeId = null): array
    {
        $storeId ??= StoreService::currentId();
        $this->promoteScheduledPayCycle($storeId);

        $scheduled = $this->settingValue($storeId, self::KEY_SCHEDULED, '');
        $effectiveFrom = $this->settingValue($storeId, self::KEY_EFFECTIVE_FROM, '');
        $transitionClose = $this->settingValue($storeId, self::KEY_TRANSITION_CLOSE, '');

        $active = $this->payCycle($storeId);
        $transition = $this->transitionState($storeId, promote: false);

        return [
            'pay_cycle' => $active,
            'pay_cycle_active' => $active,
            'pay_cycle_pending' => $scheduled !== '' ? $scheduled : null,
            'pay_cycle_anchor' => $this->payCycleAnchor($storeId),
            'cod_return_frequency' => $this->codReturnFrequency($storeId),
            'incentive_pay_with_earnings' => $this->incentivePayWithEarnings($storeId),
            'pay_cycle_scheduled' => $scheduled !== '' ? $scheduled : null,
            'pay_cycle_effective_from' => $effectiveFrom !== '' ? $effectiveFrom : null,
            'pay_cycle_transition_close' => $transitionClose !== '' ? $transitionClose : null,
            'pay_cycle_first_payout_date' => $transitionClose !== '' ? $transitionClose : null,
            'transition_in_progress' => $this->isTransitionActive($storeId),
            'pay_cycle_change_notice' => $this->payCycleChangeNotice($storeId),
            'has_pending_pay_cycle_change' => $scheduled !== '' && $effectiveFrom !== '',
        ];
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    public function updateSettings(int $storeId, array $validated): void
    {
        if (array_key_exists('pay_cycle', $validated)) {
            $this->schedulePayCycleChange($storeId, (string) $validated['pay_cycle']);
            unset($validated['pay_cycle']);
        }

        $map = [
            'pay_cycle_anchor' => 'rider_pay_cycle_anchor',
            'cod_return_frequency' => 'rider_cod_return_frequency',
            'incentive_pay_with_earnings' => 'rider_incentive_pay_with_earnings',
        ];

        foreach ($map as $input => $key) {
            if (! array_key_exists($input, $validated)) {
                continue;
            }

            $value = $validated[$input];
            if ($input === 'incentive_pay_with_earnings') {
                $value = $validated[$input] ? '1' : '0';
            }

            DB::table('settings')->updateOrInsert(
                ['store_id' => $storeId, 'key' => $key],
                ['value' => (string) $value]
            );
        }
    }

    public function schedulePayCycleChange(int $storeId, string $newCycle): void
    {
        if (! in_array($newCycle, ['daily', 'weekly', 'monthly'], true)) {
            return;
        }

        $current = $this->payCycle($storeId);
        if ($newCycle === $current) {
            $this->clearScheduledPayCycleChange($storeId);

            return;
        }

        if ($newCycle === 'daily') {
            DB::table('settings')->updateOrInsert(
                ['store_id' => $storeId, 'key' => self::KEY_PAY_CYCLE],
                ['value' => 'daily']
            );
            $this->clearScheduledPayCycleChange($storeId);

            app(RiderPaySettlementService::class)->backfillDailyPayoutsForStore($storeId);

            return;
        }

        $today = Carbon::today();
        $transitionClose = $this->firstPeriodCloseForCycle($newCycle, $today);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => self::KEY_SCHEDULED],
            ['value' => $newCycle]
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => self::KEY_EFFECTIVE_FROM],
            ['value' => $today->toDateString()]
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => self::KEY_TRANSITION_CLOSE],
            ['value' => $transitionClose->toDateString()]
        );
    }

    public function firstPeriodCloseForCycle(string $cycle, \DateTimeInterface $from): Carbon
    {
        $date = Carbon::instance($from)->copy();

        return match ($cycle) {
            'daily' => $date->startOfDay(),
            'monthly' => $date->endOfMonth()->startOfDay(),
            default => $date->endOfWeek(Carbon::SUNDAY)->startOfDay(),
        };
    }

    public function nextPeriodBoundary(string $cycle, Carbon $from): Carbon
    {
        return match ($cycle) {
            'daily' => $from->copy()->addDay()->startOfDay(),
            'monthly' => $from->copy()->addMonth()->startOfMonth()->startOfDay(),
            default => $from->copy()->next(Carbon::MONDAY)->startOfDay(),
        };
    }

    /**
     * @return array{
     *     status: 'unchanged'|'immediate'|'transition',
     *     applies_immediately: bool,
     *     active_cycle: string,
     *     requested_cycle: string,
     *     effective_from: string|null,
     *     first_payout_date: string|null,
     *     message: string,
     * }
     */
    public function payCycleChangePreview(int $storeId, string $newCycle): array
    {
        if (! in_array($newCycle, ['daily', 'weekly', 'monthly'], true)) {
            $newCycle = 'daily';
        }

        $active = $this->payCycle($storeId);

        if ($newCycle === $active && ! $this->isTransitionActive($storeId)) {
            return [
                'status' => 'unchanged',
                'applies_immediately' => true,
                'active_cycle' => $active,
                'requested_cycle' => $newCycle,
                'effective_from' => null,
                'first_payout_date' => null,
                'message' => sprintf('Pay cycle remains %s.', ucfirst($active)),
            ];
        }

        if ($newCycle === 'daily') {
            return [
                'status' => 'immediate',
                'applies_immediately' => true,
                'active_cycle' => $active,
                'requested_cycle' => $newCycle,
                'effective_from' => now()->toDateString(),
                'first_payout_date' => now()->toDateString(),
                'message' => sprintf(
                    'Pay cycle switched from %s to Daily immediately.',
                    ucfirst($active),
                ),
            ];
        }

        $today = Carbon::today();
        $firstPayout = $this->firstPeriodCloseForCycle($newCycle, $today);

        return [
            'status' => 'transition',
            'applies_immediately' => false,
            'active_cycle' => $active,
            'requested_cycle' => $newCycle,
            'effective_from' => $today->toDateString(),
            'first_payout_date' => $firstPayout->toDateString(),
            'message' => sprintf(
                'Switching to %s now. Earnings from today until %s will be paid as one %s payout. %s payouts stop immediately.',
                ucfirst($newCycle),
                $firstPayout->format('j M Y'),
                strtolower($newCycle),
                ucfirst($active),
            ),
        ];
    }

    public function promoteScheduledPayCycle(?int $storeId): void
    {
        $storeId ??= StoreService::currentId();
        $scheduled = $this->settingValue($storeId, self::KEY_SCHEDULED, '');
        $effectiveFrom = $this->settingValue($storeId, self::KEY_EFFECTIVE_FROM, '');
        $transitionClose = $this->settingValue($storeId, self::KEY_TRANSITION_CLOSE, '');

        if ($scheduled === '' || $effectiveFrom === '') {
            return;
        }

        if ($transitionClose !== '') {
            if (now()->startOfDay()->lte(Carbon::parse($transitionClose)->startOfDay())) {
                return;
            }
        } elseif (now()->startOfDay()->lt(Carbon::parse($effectiveFrom)->startOfDay())) {
            return;
        }

        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => self::KEY_PAY_CYCLE],
            ['value' => $scheduled]
        );

        $this->clearScheduledPayCycleChange($storeId);
    }

    private function payCycleChangeNotice(int $storeId): ?string
    {
        $transition = $this->transitionState($storeId, promote: false);
        if ($transition === null) {
            return null;
        }

        return sprintf(
            'Transitioning from %s to %s. Earnings accumulate until %s, then the first %s payout is created.',
            ucfirst($transition['from']),
            ucfirst($transition['to']),
            $transition['close']->format('j M Y'),
            ucfirst($transition['to']),
        );
    }

    private function clearScheduledPayCycleChange(int $storeId): void
    {
        DB::table('settings')->where('store_id', $storeId)->whereIn('key', [
            self::KEY_SCHEDULED,
            self::KEY_EFFECTIVE_FROM,
            self::KEY_TRANSITION_CLOSE,
        ])->delete();
    }

    private function settingValue(?int $storeId, string $key, string $default): string
    {
        $storeId ??= StoreService::currentId();

        $value = DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', $key)
            ->value('value');

        return $value !== null ? (string) $value : $default;
    }
}
