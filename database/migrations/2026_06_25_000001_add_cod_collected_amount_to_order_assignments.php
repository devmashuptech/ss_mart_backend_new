<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (! Schema::hasColumn('order_assignments', 'cod_collected_amount')) {
                $table->decimal('cod_collected_amount', 10, 2)->nullable()->after('rider_earning');
            }
        });
    }

    public function down(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (Schema::hasColumn('order_assignments', 'cod_collected_amount')) {
                $table->dropColumn('cod_collected_amount');
            }
        });
    }
};
