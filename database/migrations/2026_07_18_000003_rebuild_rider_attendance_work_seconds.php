<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('rider_attendance_sessions')) {
            return;
        }

        // After restoring check_in_at from created_at, rebuild work_seconds for
        // rows that were closed while check_in_at was corrupted mid-session.
        DB::statement('
            UPDATE rider_attendance_sessions
            SET work_seconds = TIMESTAMPDIFF(SECOND, check_in_at, check_out_at)
            WHERE check_out_at IS NOT NULL
              AND check_in_at IS NOT NULL
              AND check_out_at >= check_in_at
              AND work_seconds != TIMESTAMPDIFF(SECOND, check_in_at, check_out_at)
        ');
    }

    public function down(): void
    {
        // Irreversible data repair.
    }
};
