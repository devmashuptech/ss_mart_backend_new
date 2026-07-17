<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('online_orders', 'coupon_code')) {
                $table->string('coupon_code', 50)->nullable()->after('discount_amount');
            }
            if (! Schema::hasColumn('online_orders', 'coupon_discount')) {
                $table->decimal('coupon_discount', 10, 2)->default(0)->after('coupon_code');
            }
            if (! Schema::hasColumn('online_orders', 'loyalty_points_used')) {
                $table->decimal('loyalty_points_used', 10, 2)->default(0)->after('coupon_discount');
            }
            if (! Schema::hasColumn('online_orders', 'loyalty_discount')) {
                $table->decimal('loyalty_discount', 10, 2)->default(0)->after('loyalty_points_used');
            }
            if (! Schema::hasColumn('online_orders', 'advance_balance_used')) {
                $table->decimal('advance_balance_used', 10, 2)->default(0)->after('loyalty_discount');
            }
            if (! Schema::hasColumn('online_orders', 'loyalty_awarded')) {
                $table->tinyInteger('loyalty_awarded')->default(0)->after('advance_balance_used');
            }
            if (! Schema::hasColumn('online_orders', 'is_delivery_charge_pending')) {
                $table->tinyInteger('is_delivery_charge_pending')->default(0)->after('delivery_charge');
            }
        });
    }

    public function down(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            $drop = [];
            foreach (['coupon_code', 'coupon_discount', 'loyalty_points_used', 'loyalty_discount', 'advance_balance_used', 'loyalty_awarded', 'is_delivery_charge_pending'] as $col) {
                if (Schema::hasColumn('online_orders', $col)) {
                    $drop[] = $col;
                }
            }
            if ($drop) {
                $table->dropColumn($drop);
            }
        });
    }
};
