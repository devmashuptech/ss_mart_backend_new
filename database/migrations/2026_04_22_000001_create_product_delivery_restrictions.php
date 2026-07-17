<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Create courier services table
        Schema::create('courier_services', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->string('name', 100); // e.g., "Delhivery", "Blue Dart", "DTDC"
            $table->string('tracking_url')->nullable(); // e.g., "https://www.delhivery.com/track/package/{tracking_number}"
            $table->string('contact_number', 20)->nullable();
            $table->string('contact_email', 100)->nullable();
            $table->text('notes')->nullable();
            $table->tinyInteger('status')->default(1);
            $table->timestamps();

            $table->foreign('store_id')->references('id')->on('stores')->onDelete('cascade');
        });

        // 2. Add courier_service_id to delivery_pincodes
        Schema::table('delivery_pincodes', function (Blueprint $table) {
            $table->unsignedBigInteger('courier_service_id')->nullable()->after('delivery_charge');
            $table->foreign('courier_service_id')->references('id')->on('courier_services')->onDelete('set null');
        });

        // 3. Add courier_service_id to delivery_states
        Schema::table('delivery_states', function (Blueprint $table) {
            $table->unsignedBigInteger('courier_service_id')->nullable()->after('delivery_charge');
            $table->foreign('courier_service_id')->references('id')->on('courier_services')->onDelete('set null');
        });

        // 4. Add delivery restriction flag to product table
        Schema::table('product', function (Blueprint $table) {
            $table->boolean('has_delivery_restrictions')->default(false)->after('status');
        });

        // 5. Create product delivery restrictions junction table
        Schema::create('product_delivery_restrictions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('product_id');
            $table->unsignedBigInteger('store_id');
            $table->enum('restriction_type', ['allow', 'deny'])->default('allow');
            // 'allow' = product available ONLY in these locations
            // 'deny' = product available everywhere EXCEPT these locations
            
            $table->string('location_type'); // 'pincode' or 'state'
            $table->unsignedBigInteger('location_id'); 
            // References either delivery_pincodes.id or delivery_states.id based on location_type
            
            $table->timestamps();

            $table->foreign('product_id')->references('id')->on('product')->onDelete('cascade');
            $table->foreign('store_id')->references('id')->on('stores')->onDelete('cascade');
            
            // Ensure each product-location combination is unique
            $table->unique(['product_id', 'location_type', 'location_id'], 'unique_product_location');
            
            $table->index(['product_id', 'restriction_type']);
            $table->index(['location_type', 'location_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('product_delivery_restrictions');
        
        Schema::table('product', function (Blueprint $table) {
            $table->dropColumn('has_delivery_restrictions');
        });

        Schema::table('delivery_states', function (Blueprint $table) {
            $table->dropForeign(['courier_service_id']);
            $table->dropColumn('courier_service_id');
        });

        Schema::table('delivery_pincodes', function (Blueprint $table) {
            $table->dropForeign(['courier_service_id']);
            $table->dropColumn('courier_service_id');
        });

        Schema::dropIfExists('courier_services');
    }
};
