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
        Schema::table('users', function (Blueprint $table) {
            // Add country code field
            $table->string('country_code', 10)->default('+1')->after('phone');
            
            // Add is_guest flag
            $table->boolean('is_guest')->default(false)->after('role');
            
            // Make password nullable for guest users
            $table->string('password')->nullable()->change();
            
            // Add password_set_at timestamp to track when password was set
            $table->timestamp('password_set_at')->nullable()->after('password');
        });
        
        // Update existing unique constraint on phone to be composite with country_code
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['phone']);
            $table->unique(['country_code', 'phone'], 'users_country_code_phone_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique('users_country_code_phone_unique');
            $table->unique('phone');
        });
        
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['country_code', 'is_guest', 'password_set_at']);
            $table->string('password')->nullable(false)->change();
        });
    }
};
