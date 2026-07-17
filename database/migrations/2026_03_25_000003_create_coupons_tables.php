<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('coupons', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->string('description')->nullable();
            $table->string('type'); // flat | percent | free_shipping | buy_x_get_y
            $table->decimal('value', 10, 2)->default(0);      // amount or percent
            $table->decimal('max_discount', 10, 2)->nullable(); // cap for percent type
            $table->decimal('min_order_value', 10, 2)->nullable();
            // Buy X get Y
            $table->integer('buy_quantity')->nullable();
            $table->integer('get_quantity')->nullable();
            $table->unsignedBigInteger('get_product_id')->nullable(); // null = same product
            // Restrictions
            $table->boolean('first_order_only')->default(false);
            $table->integer('usage_limit')->nullable();           // total uses allowed
            $table->integer('per_user_limit')->nullable();        // per user
            $table->integer('used_count')->default(0);
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('coupon_usages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('coupon_id')->constrained()->onDelete('cascade');
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedBigInteger('order_id')->nullable();
            $table->decimal('discount_applied', 10, 2)->default(0);
            $table->timestamps();

            $table->index(['coupon_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coupon_usages');
        Schema::dropIfExists('coupons');
    }
};
