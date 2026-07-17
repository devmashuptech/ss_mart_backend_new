<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('deals', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('image')->nullable();           // uploaded banner image path
            $table->string('badge_label')->nullable();     // e.g. "🔥 20% OFF"
            $table->string('bg_color', 20)->default('#FF5733'); // fallback card color
            $table->enum('type', ['percentage', 'fixed', 'flat_price', 'buy_x_get_y']);
            $table->decimal('value', 10, 2)->default(0);   // discount value / flat price
            $table->unsignedInteger('buy_qty')->default(1); // for buy_x_get_y
            $table->unsignedInteger('get_qty')->default(1); // for buy_x_get_y
            $table->enum('scope', ['product', 'category', 'bundle']);
            $table->unsignedInteger('priority')->default(0); // higher = wins conflict
            $table->boolean('is_active')->default(true);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->timestamps();
        });

        // Products explicitly attached to a deal (scope = product or bundle)
        Schema::create('deal_products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('deal_id')->constrained('deals')->onDelete('cascade');
            $table->unsignedBigInteger('product_id');
            $table->unique(['deal_id', 'product_id']);
        });

        // Categories attached to a deal (scope = category)
        Schema::create('deal_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('deal_id')->constrained('deals')->onDelete('cascade');
            $table->unsignedBigInteger('category_id');
            $table->unique(['deal_id', 'category_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('deal_categories');
        Schema::dropIfExists('deal_products');
        Schema::dropIfExists('deals');
    }
};
