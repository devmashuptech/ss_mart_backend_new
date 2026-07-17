<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('rider_cod_daily_summaries')) {
            Schema::create('rider_cod_daily_summaries', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('store_id');
                $table->unsignedBigInteger('rider_id');
                $table->date('summary_date');
                $table->unsignedInteger('order_count')->default(0);
                $table->decimal('cod_due', 10, 2)->default(0);
                $table->decimal('cod_received', 10, 2)->nullable();
                $table->string('status', 32)->default('pending');
                $table->timestamp('rider_submitted_at')->nullable();
                $table->decimal('rider_submitted_amount', 10, 2)->nullable();
                $table->text('rider_note')->nullable();
                $table->timestamp('received_at')->nullable();
                $table->unsignedBigInteger('received_by')->nullable();
                $table->text('admin_note')->nullable();
                $table->timestamps();

                $table->unique(['store_id', 'rider_id', 'summary_date'], 'rider_cod_daily_unique');
                $table->index(['store_id', 'summary_date', 'status'], 'rider_cod_store_date_status');
            });
        }

        if (! Schema::hasTable('rider_pay_settlements')) {
            Schema::create('rider_pay_settlements', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('store_id');
                $table->unsignedBigInteger('rider_id');
                $table->string('pay_cycle', 16);
                $table->date('period_start');
                $table->date('period_end');
                $table->unsignedInteger('order_count')->default(0);
                $table->decimal('delivery_earnings', 10, 2)->default(0);
                $table->decimal('tips', 10, 2)->default(0);
                $table->decimal('incentive_bonus', 10, 2)->default(0);
                $table->decimal('total_amount', 10, 2)->default(0);
                $table->string('status', 32)->default('closed');
                $table->timestamp('closed_at')->nullable();
                $table->timestamp('marked_paid_at')->nullable();
                $table->unsignedBigInteger('marked_paid_by')->nullable();
                $table->string('payment_reference')->nullable();
                $table->string('payment_method', 32)->nullable();
                $table->text('admin_note')->nullable();
                $table->timestamp('rider_acknowledged_at')->nullable();
                $table->text('rider_dispute_note')->nullable();
                $table->timestamps();

                $table->unique(
                    ['store_id', 'rider_id', 'pay_cycle', 'period_start', 'period_end'],
                    'rider_pay_settlement_unique'
                );
                $table->index(['store_id', 'status'], 'rider_pay_store_status');
                $table->index(['rider_id', 'status'], 'rider_pay_rider_status');
            });
        }

        if (! Schema::hasTable('rider_weekly_incentive_settlements')) {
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
                $table->string('status', 32)->default('calculated');
                $table->unsignedBigInteger('pay_settlement_id')->nullable();
                $table->timestamp('calculated_at')->nullable();
                $table->timestamp('marked_paid_at')->nullable();
                $table->unsignedBigInteger('marked_paid_by')->nullable();
                $table->text('admin_note')->nullable();
                $table->timestamps();

                $table->unique(['store_id', 'rider_id', 'week_start'], 'rider_weekly_incentive_unique');
                $table->index(['store_id', 'week_start', 'status'], 'rider_incentive_store_week');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('rider_weekly_incentive_settlements');
        Schema::dropIfExists('rider_pay_settlements');
        Schema::dropIfExists('rider_cod_daily_summaries');
    }
};
