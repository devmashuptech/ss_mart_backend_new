<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // MySQL treated the first TIMESTAMP column as
        // DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, so every
        // checkout/update rewrote check_in_at (and break started_at) to "now".
        if (Schema::hasTable('rider_attendance_sessions')) {
            DB::statement('ALTER TABLE rider_attendance_sessions MODIFY check_in_at DATETIME NOT NULL');
            DB::statement('ALTER TABLE rider_attendance_sessions MODIFY check_out_at DATETIME NULL');

            DB::statement('
                UPDATE rider_attendance_sessions
                SET check_in_at = created_at
                WHERE created_at IS NOT NULL
                  AND check_out_at IS NOT NULL
                  AND (
                    check_in_at = check_out_at
                    OR check_in_at > check_out_at
                  )
            ');

            // Rebuild gross online seconds from restored timestamps when they diverge.
            DB::statement('
                UPDATE rider_attendance_sessions
                SET work_seconds = TIMESTAMPDIFF(SECOND, check_in_at, check_out_at)
                WHERE check_out_at IS NOT NULL
                  AND check_in_at IS NOT NULL
                  AND check_out_at >= check_in_at
                  AND work_seconds != TIMESTAMPDIFF(SECOND, check_in_at, check_out_at)
            ');
        }

        if (Schema::hasTable('rider_attendance_breaks')) {
            DB::statement('ALTER TABLE rider_attendance_breaks MODIFY started_at DATETIME NOT NULL');
            DB::statement('ALTER TABLE rider_attendance_breaks MODIFY ended_at DATETIME NULL');

            DB::statement('
                UPDATE rider_attendance_breaks
                SET started_at = created_at
                WHERE created_at IS NOT NULL
                  AND duration_seconds > 0
                  AND ended_at IS NOT NULL
                  AND (
                    started_at = ended_at
                    OR started_at > ended_at
                  )
            ');
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('rider_attendance_sessions')) {
            DB::statement('ALTER TABLE rider_attendance_sessions MODIFY check_in_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
            DB::statement('ALTER TABLE rider_attendance_sessions MODIFY check_out_at TIMESTAMP NULL DEFAULT NULL');
        }

        if (Schema::hasTable('rider_attendance_breaks')) {
            DB::statement('ALTER TABLE rider_attendance_breaks MODIFY started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP');
            DB::statement('ALTER TABLE rider_attendance_breaks MODIFY ended_at TIMESTAMP NULL DEFAULT NULL');
        }
    }
};
