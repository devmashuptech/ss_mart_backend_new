<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('product_id');
            $table->unsignedBigInteger('variant_id')->nullable();
            $table->enum('type', [
                'opening',           // Initial stock entry
                'purchase_in',       // Stock received from supplier purchase
                'sale_out',          // Stock deducted when order placed
                'sale_return_in',    // Stock restored when customer return approved
                'purchase_return_out', // Stock deducted when purchase returned to supplier
                'adjustment_add',    // Manual positive adjustment
                'adjustment_remove', // Manual negative adjustment
            ]);
            $table->decimal('quantity', 10, 2);         // Absolute movement quantity (always positive)
            $table->decimal('before_stock', 10, 2);     // Stock before this movement
            $table->decimal('after_stock', 10, 2);      // Stock after this movement
            $table->string('reference_type')->nullable(); // online_order, pos_order, purchase, return, adjustment
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable(); // user_id
            $table->timestamps();

            $table->foreign('product_id')->references('id')->on('product')->onDelete('cascade');
            $table->foreign('variant_id')->references('id')->on('product_variants')->onDelete('cascade');
            $table->index(['product_id', 'created_at']);
            $table->index(['variant_id', 'created_at']);
            $table->index(['reference_type', 'reference_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_movements');
    }
};
