<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Add warehouse columns to stock_movements
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->unsignedBigInteger('warehouse_id')->nullable()->after('variant_id');
            $table->unsignedBigInteger('to_warehouse_id')->nullable()->after('warehouse_id');

            $table->foreign('warehouse_id')->references('id')->on('warehouses')->onDelete('set null');
            $table->foreign('to_warehouse_id')->references('id')->on('warehouses')->onDelete('set null');
        });

        // 2. Extend the type enum to include transfer types
        // MySQL ALTER COLUMN ENUM must list ALL values
        DB::statement("ALTER TABLE stock_movements MODIFY COLUMN type ENUM(
            'opening',
            'purchase_in',
            'sale_out',
            'sale_return_in',
            'purchase_return_out',
            'adjustment_add',
            'adjustment_remove',
            'transfer_out',
            'transfer_in'
        ) NOT NULL");

        // 3. Add warehouse_id to purchase_items
        Schema::table('purchase_items', function (Blueprint $table) {
            $table->unsignedBigInteger('warehouse_id')->nullable()->after('variant_id');
            $table->foreign('warehouse_id')->references('id')->on('warehouses')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::table('purchase_items', function (Blueprint $table) {
            $table->dropForeign(['warehouse_id']);
            $table->dropColumn('warehouse_id');
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropForeign(['to_warehouse_id']);
            $table->dropForeign(['warehouse_id']);
            $table->dropColumn(['to_warehouse_id', 'warehouse_id']);
        });

        DB::statement("ALTER TABLE stock_movements MODIFY COLUMN type ENUM(
            'opening',
            'purchase_in',
            'sale_out',
            'sale_return_in',
            'purchase_return_out',
            'adjustment_add',
            'adjustment_remove'
        ) NOT NULL");
    }
};
