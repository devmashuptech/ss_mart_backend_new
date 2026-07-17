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
        // Remove guest_phone from online_orders since all users will be in users table
        Schema::table('online_orders', function (Blueprint $table) {
            $table->dropColumn('guest_phone');
        });
        
        // Update users table to make email optional (phone is primary identifier)
        Schema::table('users', function (Blueprint $table) {
            // Email is optional, phone is required
            $table->string('email')->nullable()->change();
            
            // Remove is_guest since everyone is a customer after OTP verification
            $table->dropColumn('is_guest');
            
            // Add phone_verified_at timestamp
            $table->timestamp('phone_verified_at')->nullable()->after('email_verified_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            $table->string('guest_phone', 20)->nullable()->after('user_id');
        });
        
        Schema::table('users', function (Blueprint $table) {
            $table->string('email')->nullable(false)->change();
            $table->boolean('is_guest')->default(false)->after('role');
            $table->dropColumn('phone_verified_at');
        });
    }
};
