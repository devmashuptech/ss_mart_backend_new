<?php

namespace App\Console\Commands;

use App\Services\RiderAttendanceService;
use Illuminate\Console\Command;

class CloseRiderAttendanceSessions extends Command
{
    protected $signature = 'rider:close-attendance-sessions';

    protected $description = 'Split overnight rider attendance at midnight and continue today from 12:00 AM when still online';

    public function handle(RiderAttendanceService $attendance): int
    {
        $closed = $attendance->closeStaleOpenSessions();

        $this->info("Split/closed {$closed} overnight attendance session(s).");

        return self::SUCCESS;
    }
}
