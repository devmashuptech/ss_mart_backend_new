<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_assignments', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->unsignedBigInteger('order_id');
            $table->unsignedBigInteger('rider_id');
            $table->unsignedBigInteger('assigned_by')->nullable();
            $table->enum('status', [
                'offered',
                'accepted',
                'rejected',
                'expired',
                'picked_up',
                'out_for_delivery',
                'delivered',
                'cancelled',
            ])->default('offered');
            $table->timestamp('offered_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->string('reject_reason')->nullable();
            $table->timestamp('picked_up_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->foreign('order_id')->references('id')->on('online_orders')->cascadeOnDelete();
            $table->foreign('rider_id')->references('id')->on('users')->cascadeOnDelete();
            $table->index(['rider_id', 'status']);
            $table->index(['order_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_assignments');
    }
};
