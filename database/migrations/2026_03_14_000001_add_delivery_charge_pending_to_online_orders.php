<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('online_orders', 'is_delivery_charge_pending')) {
                $table->tinyInteger('is_delivery_charge_pending')->default(0)->after('delivery_charge');
            }
        });

        // Add the global custom delivery charge mode setting
        DB::table('settings')->insertOrIgnore([
            'key'   => 'custom_delivery_charge_mode',
            'value' => '0',
        ]);
    }

    public function down(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            $table->dropColumn('is_delivery_charge_pending');
        });
        DB::table('settings')->where('key', 'custom_delivery_charge_mode')->delete();
    }
};
