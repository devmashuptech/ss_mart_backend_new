<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('credit_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subscription_id')->constrained('subscriptions')->onDelete('cascade');
            $table->enum('type', ['earned', 'spent', 'topup']); // earned=from subscription, spent=used, topup=purchased
            $table->integer('amount'); // positive for add, negative for deduct
            $table->integer('balance_after');
            $table->enum('service_type', ['otp', 'whatsapp', 'ai_image', 'subscription', 'topup'])->nullable();
            $table->text('description')->nullable();
            $table->string('razorpay_payment_id')->nullable(); // for topup payments
            $table->json('metadata')->nullable(); // store references, phone numbers, etc.
            $table->timestamps();

            // Indexes
            $table->index('subscription_id');
            $table->index('type');
            $table->index('service_type');
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('credit_transactions');
    }
};
