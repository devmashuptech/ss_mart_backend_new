<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Earn/burn rules
        Schema::create('loyalty_rules', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('type'); // purchase_earn | event_earn | redeem
            $table->string('event')->nullable(); // first_order | birthday | review | signup
            $table->decimal('points_value', 10, 2)->default(0); // points per ₹1 earned OR points per event
            $table->decimal('rupee_value', 10, 2)->default(0);  // ₹ value of 1 point (for redeem)
            $table->integer('expiry_days')->nullable();          // null = never expire
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // One account per user
        Schema::create('loyalty_accounts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->onDelete('cascade');
            $table->decimal('balance', 12, 2)->default(0);
            $table->decimal('total_earned', 12, 2)->default(0);
            $table->decimal('total_redeemed', 12, 2)->default(0);
            $table->timestamps();
        });

        // Every earn/burn event
        Schema::create('loyalty_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            $table->string('type'); // earned | redeemed | expired | adjusted
            $table->decimal('points', 12, 2);
            $table->decimal('balance_after', 12, 2);
            $table->string('reference_type')->nullable(); // online_order | pos_order | review | event
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->string('event')->nullable();
            $table->string('notes')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('expired_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['user_id', 'type']);
            $table->index('expires_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('loyalty_transactions');
        Schema::dropIfExists('loyalty_accounts');
        Schema::dropIfExists('loyalty_rules');
    }
};
