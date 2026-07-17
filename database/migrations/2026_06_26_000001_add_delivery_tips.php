<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            if (! Schema::hasColumn('online_orders', 'delivery_tip_amount')) {
                $table->decimal('delivery_tip_amount', 10, 2)->default(0)->after('delivery_charge');
            }
            if (! Schema::hasColumn('online_orders', 'delivery_tip_status')) {
                $table->string('delivery_tip_status', 20)->default('none')->after('delivery_tip_amount');
            }
        });

        Schema::table('order_assignments', function (Blueprint $table) {
            if (! Schema::hasColumn('order_assignments', 'rider_tip_amount')) {
                $table->decimal('rider_tip_amount', 10, 2)->default(0)->after('rider_earning');
            }
            if (! Schema::hasColumn('order_assignments', 'rider_tip_paid_at')) {
                $table->timestamp('rider_tip_paid_at')->nullable()->after('rider_tip_amount');
            }
        });

        if (! Schema::hasTable('order_delivery_tips')) {
            Schema::create('order_delivery_tips', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('store_id');
                $table->unsignedBigInteger('online_order_id');
                $table->unsignedBigInteger('user_id');
                $table->unsignedBigInteger('rider_id')->nullable();
                $table->decimal('amount', 10, 2);
                $table->string('source', 30)->default('checkout');
                $table->string('payment_method', 30)->nullable();
                $table->string('status', 20)->default('paid');
                $table->string('gateway_ref', 120)->nullable();
                $table->timestamps();

                $table->index(['online_order_id', 'status']);
                $table->index(['rider_id', 'created_at']);
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('order_delivery_tips');

        Schema::table('order_assignments', function (Blueprint $table) {
            if (Schema::hasColumn('order_assignments', 'rider_tip_paid_at')) {
                $table->dropColumn('rider_tip_paid_at');
            }
            if (Schema::hasColumn('order_assignments', 'rider_tip_amount')) {
                $table->dropColumn('rider_tip_amount');
            }
        });

        Schema::table('online_orders', function (Blueprint $table) {
            if (Schema::hasColumn('online_orders', 'delivery_tip_status')) {
                $table->dropColumn('delivery_tip_status');
            }
            if (Schema::hasColumn('online_orders', 'delivery_tip_amount')) {
                $table->dropColumn('delivery_tip_amount');
            }
        });
    }
};
