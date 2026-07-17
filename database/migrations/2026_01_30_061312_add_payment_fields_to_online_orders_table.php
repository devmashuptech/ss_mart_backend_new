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
        Schema::table('online_orders', function (Blueprint $table) {
            $table->string('payment_status', 30)->nullable()->after('payment_method');
            $table->string('razorpay_payment_id', 100)->nullable()->after('payment_status');
            $table->string('razorpay_order_id', 100)->nullable()->after('razorpay_payment_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            $table->dropColumn(['payment_status', 'razorpay_payment_id', 'razorpay_order_id']);
        });
    }
};
