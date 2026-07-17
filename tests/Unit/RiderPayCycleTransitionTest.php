<?php

namespace Tests\Unit;

use App\Services\RiderPaySettlementService;
use App\Services\RiderSettlementSettingsService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class RiderPayCycleTransitionTest extends TestCase
{
    private int $storeId = 1;

    private RiderSettlementSettingsService $settings;

    private RiderPaySettlementService $paySettlements;

    protected function setUp(): void
    {
        parent::setUp();

        Schema::dropIfExists('settings');
        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->string('key');
            $table->text('value')->nullable();
        });

        DB::table('settings')->insert([
            'store_id' => $this->storeId,
            'key' => 'rider_pay_cycle',
            'value' => 'daily',
        ]);

        $this->settings = app(RiderSettlementSettingsService::class);
        $this->paySettlements = app(RiderPaySettlementService::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        Schema::dropIfExists('settings');

        parent::tearDown();
    }

    public function test_daily_to_monthly_transition_ends_at_current_month_end(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-15 10:00:00'));

        $preview = $this->settings->payCycleChangePreview($this->storeId, 'monthly');

        $this->assertSame('transition', $preview['status']);
        $this->assertSame('2026-07-31', $preview['first_payout_date']);

        $this->settings->schedulePayCycleChange($this->storeId, 'monthly');

        $this->assertSame('daily', $this->settings->payCycle($this->storeId));
        $this->assertTrue($this->settings->isTransitionActive($this->storeId));
        $this->assertSame(
            'monthly',
            $this->settings->payCycleForDate($this->storeId, Carbon::parse('2026-07-20'))
        );
    }

    public function test_monthly_to_weekly_transition_ends_at_current_week_end(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-15 10:00:00'));

        DB::table('settings')
            ->where('store_id', $this->storeId)
            ->where('key', 'rider_pay_cycle')
            ->update(['value' => 'monthly']);

        $preview = $this->settings->payCycleChangePreview($this->storeId, 'weekly');

        $this->assertSame('transition', $preview['status']);
        $this->assertSame('2026-07-19', $preview['first_payout_date']);

        $this->settings->schedulePayCycleChange($this->storeId, 'weekly');

        $this->assertSame(
            'weekly',
            $this->settings->payCycleForDate($this->storeId, Carbon::parse('2026-07-16'))
        );
    }

    public function test_switch_to_daily_is_immediate(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-15 10:00:00'));

        DB::table('settings')
            ->where('store_id', $this->storeId)
            ->where('key', 'rider_pay_cycle')
            ->update(['value' => 'monthly']);

        $this->mock(RiderPaySettlementService::class, function ($mock) {
            $mock->shouldReceive('backfillDailyPayoutsForStore')
                ->once()
                ->with($this->storeId);
        });

        $this->settings = app(RiderSettlementSettingsService::class);
        $this->settings->schedulePayCycleChange($this->storeId, 'daily');

        $this->assertSame('daily', $this->settings->payCycle($this->storeId));
        $this->assertNull($this->settings->transitionState($this->storeId));
    }

    public function test_transition_period_bounds_are_used_for_settlement_resolution(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-15 10:00:00'));

        $this->settings->schedulePayCycleChange($this->storeId, 'monthly');

        $period = $this->paySettlements->resolvePeriodForDate($this->storeId, Carbon::parse('2026-07-20'));

        $this->assertSame('2026-07-15', $period['start']->toDateString());
        $this->assertSame('2026-07-31', $period['end']->toDateString());
    }

    public function test_transition_closes_only_on_transition_close_date(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-15 10:00:00'));

        $this->settings->schedulePayCycleChange($this->storeId, 'monthly');

        $this->assertFalse(
            $this->paySettlements->shouldClosePeriod($this->storeId, Carbon::parse('2026-07-16'))
        );
        $this->assertTrue(
            $this->paySettlements->shouldClosePeriod($this->storeId, Carbon::parse('2026-07-31'))
        );
    }

    public function test_scheduled_cycle_promotes_after_transition_close(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-15 10:00:00'));

        $this->settings->schedulePayCycleChange($this->storeId, 'monthly');

        Carbon::setTestNow(Carbon::parse('2026-08-01 01:00:00'));

        $this->assertSame('monthly', $this->settings->payCycle($this->storeId));
        $this->assertNull($this->settings->transitionState($this->storeId));
    }
}
