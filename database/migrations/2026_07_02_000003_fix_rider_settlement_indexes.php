<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('rider_weekly_incentive_settlements')) {
            return;
        }

        $existing = collect(DB::select('SHOW INDEX FROM rider_weekly_incentive_settlements'))
            ->pluck('Key_name')
            ->unique();

        if (! $existing->contains('rider_incentive_store_week')) {
            Schema::table('rider_weekly_incentive_settlements', function (Blueprint $table) {
                $table->index(['store_id', 'week_start', 'status'], 'rider_incentive_store_week');
            });
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('rider_weekly_incentive_settlements')) {
            return;
        }

        $existing = collect(DB::select('SHOW INDEX FROM rider_weekly_incentive_settlements'))
            ->pluck('Key_name')
            ->unique();

        if ($existing->contains('rider_incentive_store_week')) {
            Schema::table('rider_weekly_incentive_settlements', function (Blueprint $table) {
                $table->dropIndex('rider_incentive_store_week');
            });
        }
    }
};
