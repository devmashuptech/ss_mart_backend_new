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
        // Add initial_credits to subscription_plans
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->integer('initial_credits')->default(0)->after('price');
        });

        // Add credits to subscriptions
        Schema::table('subscriptions', function (Blueprint $table) {
            $table->integer('credits')->default(0)->after('amount_paid');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('subscription_plans', function (Blueprint $table) {
            $table->dropColumn('initial_credits');
        });

        Schema::table('subscriptions', function (Blueprint $table) {
            $table->dropColumn('credits');
        });
    }
};
