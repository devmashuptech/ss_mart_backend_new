<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->unsignedBigInteger('brand_id')->nullable()->after('sid');
            $table->foreign('brand_id')->references('id')->on('brands')->nullOnDelete();

            // Weight-based pricing fields (REQ-07)
            $table->tinyInteger('is_weight_based')->default(0)->after('discount');
            $table->enum('weight_unit', ['g', 'kg', 'ml', 'L'])->nullable()->after('is_weight_based');
            $table->decimal('price_per_unit', 10, 4)->nullable()->after('weight_unit');
        });
    }

    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->dropForeign(['brand_id']);
            $table->dropColumn(['brand_id', 'is_weight_based', 'weight_unit', 'price_per_unit']);
        });
    }
};
