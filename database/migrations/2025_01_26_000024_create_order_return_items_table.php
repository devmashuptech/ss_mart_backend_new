<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_return_items', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('order_return_id');
            $table->unsignedBigInteger('order_item_id');
            $table->unsignedBigInteger('product_id');
            $table->string('product_name');
            $table->integer('quantity_returned');
            $table->decimal('unit_price', 10, 2);
            $table->string('return_reason');
            $table->text('return_note')->nullable();
            $table->timestamps();

            $table->foreign('order_return_id')->references('id')->on('order_returns')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_return_items');
    }
};
