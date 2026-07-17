<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('order_assignments', 'rider_nearby_notified_at')) {
            Schema::table('order_assignments', function (Blueprint $table) {
                $table->timestamp('rider_nearby_notified_at')->nullable()->after('delivered_at');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('order_assignments', 'rider_nearby_notified_at')) {
            Schema::table('order_assignments', function (Blueprint $table) {
                $table->dropColumn('rider_nearby_notified_at');
            });
        }
    }
};
