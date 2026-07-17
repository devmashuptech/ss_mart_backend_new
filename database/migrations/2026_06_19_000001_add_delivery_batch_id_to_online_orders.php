<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('online_orders', 'delivery_batch_id')) {
                $table->uuid('delivery_batch_id')->nullable()->after('status');
                $table->index('delivery_batch_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            if (Schema::hasColumn('online_orders', 'delivery_batch_id')) {
                $table->dropIndex(['delivery_batch_id']);
                $table->dropColumn('delivery_batch_id');
            }
        });
    }
};
