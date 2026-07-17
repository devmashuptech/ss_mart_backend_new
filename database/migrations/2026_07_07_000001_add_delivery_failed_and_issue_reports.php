<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('order_assignments')) {
            DB::statement("ALTER TABLE order_assignments MODIFY COLUMN status ENUM(
                'offered',
                'accepted',
                'rejected',
                'expired',
                'picked_up',
                'out_for_delivery',
                'delivered',
                'cancelled',
                'delivery_failed'
            ) NOT NULL DEFAULT 'offered'");
        }

        if (Schema::hasTable('delivery_issue_reports')) {
            return;
        }

        Schema::create('delivery_issue_reports', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('store_id');
            $table->unsignedBigInteger('order_id');
            $table->unsignedBigInteger('assignment_id');
            $table->unsignedBigInteger('rider_id');
            $table->string('reason_code', 64);
            $table->text('notes')->nullable();
            $table->string('assignment_status_at_report', 32);
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->string('resolution', 32)->default('pending');
            $table->text('admin_note')->nullable();
            $table->unsignedBigInteger('resolved_by')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();

            $table->index(['store_id', 'resolution', 'created_at'], 'delivery_issue_store_resolution');
            $table->index(['order_id', 'assignment_id']);
            $table->index(['rider_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('delivery_issue_reports');

        if (Schema::hasTable('order_assignments')) {
            DB::table('order_assignments')
                ->where('status', 'delivery_failed')
                ->update(['status' => 'cancelled']);

            DB::statement("ALTER TABLE order_assignments MODIFY COLUMN status ENUM(
                'offered',
                'accepted',
                'rejected',
                'expired',
                'picked_up',
                'out_for_delivery',
                'delivered',
                'cancelled'
            ) NOT NULL DEFAULT 'offered'");
        }
    }
};
