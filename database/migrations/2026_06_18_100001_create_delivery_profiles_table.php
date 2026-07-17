<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('delivery_profiles', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->unique();
            $table->unsignedBigInteger('store_id');
            $table->enum('registration_source', ['admin', 'self'])->default('admin');
            $table->boolean('is_online')->default(false);
            $table->timestamp('last_online_at')->nullable();
            $table->timestamp('last_offline_at')->nullable();
            $table->string('license_image_url')->nullable();
            $table->string('vehicle_image_url')->nullable();
            $table->enum('documents_status', ['missing', 'pending', 'approved', 'rejected'])->default('missing');
            $table->timestamp('documents_submitted_at')->nullable();
            $table->timestamp('documents_verified_at')->nullable();
            $table->unsignedBigInteger('verified_by')->nullable();
            $table->text('rejection_note')->nullable();
            $table->timestamp('reject_blocked_until')->nullable();
            $table->string('fcm_token')->nullable();
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('users')->cascadeOnDelete();
            $table->index(['store_id', 'is_online']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('delivery_profiles');
    }
};
