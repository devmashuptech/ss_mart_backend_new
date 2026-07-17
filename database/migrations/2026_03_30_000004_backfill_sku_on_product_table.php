<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Back-fill any product rows that have no SKU yet.
        // Format: SKU-000001, SKU-000002, … (zero-padded to 6 digits).
        DB::statement("
            UPDATE `product`
            SET sku = CONCAT('SKU-', LPAD(id, 6, '0'))
            WHERE sku IS NULL
        ");
    }

    public function down(): void
    {
        // Remove auto-generated SKUs (those matching the generated pattern).
        DB::statement("
            UPDATE `product`
            SET sku = NULL
            WHERE sku REGEXP '^SKU-[0-9]{6}$'
        ");
    }
};
