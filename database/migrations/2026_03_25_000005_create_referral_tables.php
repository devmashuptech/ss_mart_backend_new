<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Referral codes — one per user
        Schema::create('referral_codes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->onDelete('cascade');
            $table->string('code', 20)->unique();
            $table->integer('total_referrals')->default(0);
            $table->decimal('total_reward', 12, 2)->default(0);
            $table->timestamps();
        });

        // Each referral conversion
        Schema::create('referral_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('referrer_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('referred_id')->constrained('users')->onDelete('cascade');
            $table->string('reward_type'); // credit | loyalty_points | discount_coupon
            $table->decimal('reward_value', 10, 2)->default(0);
            $table->string('status')->default('pending'); // pending | awarded | expired
            $table->timestamp('awarded_at')->nullable();
            $table->timestamps();

            $table->unique('referred_id'); // each person can only be referred once
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('referral_transactions');
        Schema::dropIfExists('referral_codes');
    }
};
