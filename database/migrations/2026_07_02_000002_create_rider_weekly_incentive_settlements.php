<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('rider_weekly_incentive_settlements')) {
            return;
        }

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

    public function down(): void
    {
        Schema::dropIfExists('rider_weekly_incentive_settlements');
    }
};
