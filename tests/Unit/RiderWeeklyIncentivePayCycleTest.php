<?php

namespace Tests\Unit;

use App\Models\RiderPaySettlement;
use App\Models\RiderWeeklyIncentiveSettlement;
use App\Services\RiderIncentiveSettlementService;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class RiderWeeklyIncentivePayCycleTest extends TestCase
{
    private int $storeId = 1;

    private int $riderId = 12;

    private RiderIncentiveSettlementService $incentiveSettlements;

    protected function setUp(): void
    {
        parent::setUp();

        Schema::dropIfExists('rider_weekly_incentive_settlements');
        Schema::dropIfExists('rider_pay_settlements');
        Schema::dropIfExists('settings');

        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->string('key');
            $table->text('value')->nullable();
        });

        Schema::create('rider_weekly_incentive_settlements', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->unsignedBigInteger('rider_id');
            $table->date('week_start');
            $table->date('week_end');
            $table->unsignedInteger('deliveries_count')->default(0);
            $table->unsignedInteger('ratings_count')->default(0);
            $table->decimal('average_rating', 3, 1)->nullable();
            $table->unsignedInteger('tier_deliveries')->nullable();
            $table->decimal('base_bonus', 10, 2)->default(0);
            $table->decimal('rating_extra_bonus', 10, 2)->default(0);
            $table->decimal('total_bonus', 10, 2)->default(0);
            $table->boolean('rating_met')->default(false);
            $table->json('settings_snapshot')->nullable();
            $table->string('status')->default('calculated');
            $table->unsignedBigInteger('pay_settlement_id')->nullable();
            $table->timestamp('calculated_at')->nullable();
            $table->timestamp('marked_paid_at')->nullable();
            $table->unsignedBigInteger('marked_paid_by')->nullable();
            $table->text('admin_note')->nullable();
            $table->timestamps();
        });

        Schema::create('rider_pay_settlements', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->unsignedBigInteger('rider_id');
            $table->string('pay_cycle');
            $table->date('period_start');
            $table->date('period_end');
            $table->unsignedInteger('order_count')->default(0);
            $table->decimal('delivery_earnings', 10, 2)->default(0);
            $table->decimal('tips', 10, 2)->default(0);
            $table->decimal('incentive_bonus', 10, 2)->default(0);
            $table->decimal('total_amount', 10, 2)->default(0);
            $table->string('status')->default('closed');
            $table->timestamp('closed_at')->nullable();
            $table->timestamp('marked_paid_at')->nullable();
            $table->unsignedBigInteger('marked_paid_by')->nullable();
            $table->string('payment_reference')->nullable();
            $table->string('payment_method')->nullable();
            $table->text('admin_note')->nullable();
            $table->timestamp('rider_acknowledged_at')->nullable();
            $table->text('rider_dispute_note')->nullable();
            $table->timestamps();
        });

        DB::table('settings')->insert([
            ['store_id' => $this->storeId, 'key' => 'rider_pay_cycle', 'value' => 'daily'],
            ['store_id' => $this->storeId, 'key' => 'rider_incentive_pay_with_earnings', 'value' => '1'],
            ['store_id' => $this->storeId, 'key' => 'enable_rider_weekly_incentive', 'value' => '1'],
        ]);

        $this->incentiveSettlements = app(RiderIncentiveSettlementService::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        Schema::dropIfExists('rider_weekly_incentive_settlements');
        Schema::dropIfExists('rider_pay_settlements');
        Schema::dropIfExists('settings');

        parent::tearDown();
    }

    public function test_daily_monday_period_includes_previous_week_locked_bonus(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-06 10:00:00'));

        RiderWeeklyIncentiveSettlement::query()->create([
            'store_id' => $this->storeId,
            'rider_id' => $this->riderId,
            'week_start' => '2026-06-30',
            'week_end' => '2026-07-05',
            'deliveries_count' => 25,
            'ratings_count' => 10,
            'average_rating' => 4.8,
            'tier_deliveries' => 20,
            'base_bonus' => 100,
            'rating_extra_bonus' => 0,
            'total_bonus' => 100,
            'rating_met' => true,
            'settings_snapshot' => ['enabled' => true, 'tiers' => [['deliveries' => 20, 'base_bonus' => 100, 'rating_extra' => 0]]],
            'status' => RiderWeeklyIncentiveSettlement::STATUS_CALCULATED,
            'calculated_at' => now(),
        ]);

        $periodStart = Carbon::parse('2026-07-06')->startOfDay();
        $periodEnd = Carbon::parse('2026-07-06')->startOfDay();

        $pending = (float) $this->incentiveSettlements
            ->pendingIncentivesQuery(
                $this->riderId,
                $this->storeId,
                $periodStart,
                $periodEnd,
                RiderPaySettlement::PAY_CYCLE_DAILY,
            )
            ->sum('total_bonus');

        $this->assertSame(100.0, $pending);
    }

    public function test_monthly_period_includes_completed_week_bonuses_in_month(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-20 10:00:00'));

        RiderWeeklyIncentiveSettlement::query()->create([
            'store_id' => $this->storeId,
            'rider_id' => $this->riderId,
            'week_start' => '2026-07-06',
            'week_end' => '2026-07-12',
            'deliveries_count' => 25,
            'ratings_count' => 10,
            'average_rating' => 4.8,
            'tier_deliveries' => 20,
            'base_bonus' => 100,
            'rating_extra_bonus' => 0,
            'total_bonus' => 100,
            'rating_met' => true,
            'settings_snapshot' => [],
            'status' => RiderWeeklyIncentiveSettlement::STATUS_CALCULATED,
            'calculated_at' => now(),
        ]);

        $periodStart = Carbon::parse('2026-07-01')->startOfMonth();
        $periodEnd = Carbon::parse('2026-07-31')->endOfMonth();

        $pending = (float) $this->incentiveSettlements
            ->pendingIncentivesQuery(
                $this->riderId,
                $this->storeId,
                $periodStart,
                $periodEnd,
                RiderPaySettlement::PAY_CYCLE_MONTHLY,
            )
            ->sum('total_bonus');

        $this->assertSame(100.0, $pending);
    }

    public function test_locked_week_progress_ignores_updated_admin_settings(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-06 10:00:00'));

        $settlement = RiderWeeklyIncentiveSettlement::query()->create([
            'store_id' => $this->storeId,
            'rider_id' => $this->riderId,
            'week_start' => '2026-06-30',
            'week_end' => '2026-07-05',
            'deliveries_count' => 25,
            'ratings_count' => 10,
            'average_rating' => 4.8,
            'tier_deliveries' => 20,
            'base_bonus' => 100,
            'rating_extra_bonus' => 0,
            'total_bonus' => 100,
            'rating_met' => true,
            'settings_snapshot' => [
                'enabled' => true,
                'rating_bonus_enabled' => true,
                'tiers' => [['deliveries' => 20, 'base_bonus' => 100, 'rating_extra' => 0, 'bonus' => 100]],
                'min_rating' => 4.5,
                'min_ratings' => 10,
            ],
            'status' => RiderWeeklyIncentiveSettlement::STATUS_CALCULATED,
            'calculated_at' => now(),
        ]);

        DB::table('settings')->insert([
            'store_id' => $this->storeId,
            'key' => 'rider_weekly_incentive_tiers',
            'value' => '20:500:0',
        ]);

        $progress = $this->incentiveSettlements->progressFromSettlement($settlement);

        $this->assertTrue($progress['is_locked']);
        $this->assertSame(100.0, $progress['earned_bonus']);
    }

    public function test_zero_bonus_week_locks_original_checkpoints(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-07-06 10:00:00'));

        $settlement = RiderWeeklyIncentiveSettlement::query()->create([
            'store_id' => $this->storeId,
            'rider_id' => $this->riderId,
            'week_start' => '2026-06-30',
            'week_end' => '2026-07-05',
            'deliveries_count' => 8,
            'ratings_count' => 5,
            'average_rating' => 4.6,
            'tier_deliveries' => null,
            'base_bonus' => 0,
            'rating_extra_bonus' => 0,
            'total_bonus' => 0,
            'rating_met' => false,
            'settings_snapshot' => [
                'enabled' => true,
                'rating_bonus_enabled' => true,
                'tiers' => [
                    ['deliveries' => 10, 'base_bonus' => 100, 'rating_extra' => 0, 'bonus' => 100],
                    ['deliveries' => 20, 'base_bonus' => 200, 'rating_extra' => 0, 'bonus' => 200],
                ],
                'min_rating' => 4.5,
                'min_ratings' => 10,
            ],
            'status' => RiderWeeklyIncentiveSettlement::STATUS_CALCULATED,
            'calculated_at' => now(),
        ]);

        DB::table('settings')->insert([
            'store_id' => $this->storeId,
            'key' => 'rider_weekly_incentive_tiers',
            'value' => '2:50:0,3:100:0',
        ]);

        $progress = $this->incentiveSettlements->progressFromSettlement($settlement);

        $this->assertTrue($progress['is_locked']);
        $this->assertSame(0.0, $progress['earned_bonus']);
        $this->assertCount(2, $progress['checkpoints']);
        $this->assertSame(10, $progress['checkpoints'][0]['deliveries']);
        $this->assertSame(20, $progress['checkpoints'][1]['deliveries']);
        $this->assertFalse($progress['checkpoints'][0]['reached']);
    }
}
