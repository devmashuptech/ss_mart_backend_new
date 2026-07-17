<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rider_attendance_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rider_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedBigInteger('store_id');
            $table->date('attendance_date');
            $table->timestamp('check_in_at');
            $table->timestamp('check_out_at')->nullable();
            $table->string('status', 20)->default('working');
            $table->unsignedInteger('work_seconds')->default(0);
            $table->unsignedInteger('break_seconds')->default(0);
            $table->decimal('check_in_latitude', 10, 7)->nullable();
            $table->decimal('check_in_longitude', 10, 7)->nullable();
            $table->decimal('check_out_latitude', 10, 7)->nullable();
            $table->decimal('check_out_longitude', 10, 7)->nullable();
            $table->timestamps();

            $table->index(['rider_id', 'attendance_date']);
            $table->index(['store_id', 'attendance_date']);
            $table->index(['rider_id', 'status']);
        });

        Schema::create('rider_attendance_breaks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_id')->constrained('rider_attendance_sessions')->cascadeOnDelete();
            $table->timestamp('started_at');
            $table->timestamp('ended_at')->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->timestamps();

            $table->index(['session_id', 'ended_at']);
        });

        Schema::create('rider_leave_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('rider_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedBigInteger('store_id');
            $table->string('leave_type', 20);
            $table->date('start_date');
            $table->date('end_date');
            $table->text('reason')->nullable();
            $table->string('status', 20)->default('pending');
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->text('admin_note')->nullable();
            $table->timestamps();

            $table->index(['store_id', 'status']);
            $table->index(['rider_id', 'start_date', 'end_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('rider_leave_requests');
        Schema::dropIfExists('rider_attendance_breaks');
        Schema::dropIfExists('rider_attendance_sessions');
    }
};
