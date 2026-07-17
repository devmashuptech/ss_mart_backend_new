<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('product_reviews', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('product_id');
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            $table->unsignedBigInteger('order_id')->nullable(); // verified purchase reference
            $table->tinyInteger('rating'); // 1-5
            $table->text('review')->nullable();
            $table->string('status')->default('pending'); // pending | approved | rejected
            $table->string('admin_note')->nullable();
            $table->boolean('verified_purchase')->default(false);
            $table->timestamps();

            $table->index(['product_id', 'status']);
            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_reviews');
    }
};
