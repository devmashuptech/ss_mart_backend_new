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
        Schema::create('delivery_pincodes', function (Blueprint $table) {
            $table->id();
            $table->string('pincode', 10)->unique();
            $table->string('area_name', 100);
            $table->decimal('delivery_charge', 10, 2)->default(0);
            $table->tinyInteger('status')->default(1);
            $table->timestamps();
        });

        // Update addresses table
        Schema::table('addresses', function (Blueprint $table) {
            $table->tinyInteger('is_default')->default(0)->after('landmark');
            $table->string('address_type', 20)->default('home')->after('is_default'); // home, work, other
            $table->timestamp('updated_at')->nullable()->after('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('addresses', function (Blueprint $table) {
            $table->dropColumn(['is_default', 'address_type', 'updated_at']);
        });
        
        Schema::dropIfExists('delivery_pincodes');
    }
};
