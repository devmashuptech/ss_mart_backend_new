<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('online_orders', 'source')) {
                $table->string('source', 20)->default('online')->after('is_exported_to_pos');
            }
            if (! Schema::hasColumn('online_orders', 'discount_amount')) {
                $table->decimal('discount_amount', 10, 2)->default(0)->after('delivery_charge');
            }
            if (! Schema::hasColumn('online_orders', 'guest_phone')) {
                $table->string('guest_phone', 20)->nullable()->after('time_slot_id');
            }
            if (! Schema::hasColumn('online_orders', 'pos_customer_name')) {
                $table->string('pos_customer_name', 100)->nullable()->after('guest_phone');
            }
        });
    }

    public function down(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            $cols = [];
            if (Schema::hasColumn('online_orders', 'pos_customer_name')) $cols[] = 'pos_customer_name';
            if (Schema::hasColumn('online_orders', 'guest_phone')) $cols[] = 'guest_phone';
            if ($cols) $table->dropColumn($cols);
        });
    }
};
