<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            if (! Schema::hasColumn('product', 'min_order_qty')) {
                $table->unsignedInteger('min_order_qty')->nullable()->after('stock');
            }
            if (! Schema::hasColumn('product', 'max_order_qty')) {
                $table->unsignedInteger('max_order_qty')->nullable()->after('min_order_qty');
            }
        });
    }

    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            if (Schema::hasColumn('product', 'max_order_qty')) {
                $table->dropColumn('max_order_qty');
            }
            if (Schema::hasColumn('product', 'min_order_qty')) {
                $table->dropColumn('min_order_qty');
            }
        });
    }
};
