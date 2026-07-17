<?php

namespace App\Console\Commands;

use App\Services\RiderAttendanceService;
use Illuminate\Console\Command;

class CloseRiderAttendanceSessions extends Command
{
    protected $signature = 'rider:close-attendance-sessions';

    protected $description = 'Auto-close rider attendance sessions left open from previous days';

    public function handle(RiderAttendanceService $attendance): int
    {
        $closed = $attendance->closeStaleOpenSessions();

        $this->info("Closed {$closed} stale attendance session(s).");

        return self::SUCCESS;
    }
}
