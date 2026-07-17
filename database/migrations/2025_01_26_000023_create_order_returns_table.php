<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_returns', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('online_order_id');
            $table->unsignedBigInteger('user_id');
            $table->enum('status', ['PENDING', 'APPROVED', 'REJECTED', 'REFUND_ISSUED'])->default('PENDING');
            $table->text('overall_note')->nullable();
            $table->text('admin_note')->nullable();
            $table->timestamp('refund_issued_at')->nullable();
            $table->timestamps();

            $table->foreign('online_order_id')->references('id')->on('online_orders')->onDelete('cascade');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_returns');
    }
};
