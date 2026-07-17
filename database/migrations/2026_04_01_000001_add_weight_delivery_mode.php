<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Weight-based delivery rates table
        Schema::create('weight_delivery_rates', function (Blueprint $table) {
            $table->id();
            // null = "All Other States" catch-all row
            $table->string('state_name', 100)->nullable()->unique();
            $table->decimal('rate_per_kg', 10, 2)->default(0);
            // 1 = fallback row used when no matching state found
            $table->tinyInteger('is_default')->default(0);
            $table->tinyInteger('status')->default(1);
            $table->timestamps();
        });

        // Shipping weight for products (in grams, 0 = not set)
        Schema::table('product', function (Blueprint $table) {
            $table->integer('shipping_weight_grams')->default(0)->after('pgms');
        });

        // Shipping weight for variants (overrides product weight; null = inherit)
        Schema::table('product_variants', function (Blueprint $table) {
            $table->integer('shipping_weight_grams')->nullable()->after('stock');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('weight_delivery_rates');

        Schema::table('product', function (Blueprint $table) {
            $table->dropColumn('shipping_weight_grams');
        });

        Schema::table('product_variants', function (Blueprint $table) {
            $table->dropColumn('shipping_weight_grams');
        });
    }
};
