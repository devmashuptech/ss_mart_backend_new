<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (! Schema::hasColumn('order_assignments', 'rider_earning')) {
                $table->decimal('rider_earning', 10, 2)->nullable()->after('delivered_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (Schema::hasColumn('order_assignments', 'rider_earning')) {
                $table->dropColumn('rider_earning');
            }
        });
    }
};
