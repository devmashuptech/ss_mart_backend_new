<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('online_orders', 'amount_paid')) {
                $table->decimal('amount_paid', 10, 2)->nullable()->after('total_amount');
            }
            if (! Schema::hasColumn('online_orders', 'balance_due')) {
                $table->decimal('balance_due', 10, 2)->default(0)->after('amount_paid');
            }
        });
    }

    public function down(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            $cols = [];
            if (Schema::hasColumn('online_orders', 'amount_paid')) {
                $cols[] = 'amount_paid';
            }
            if (Schema::hasColumn('online_orders', 'balance_due')) {
                $cols[] = 'balance_due';
            }
            if ($cols) {
                $table->dropColumn($cols);
            }
        });
    }
};
