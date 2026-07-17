<?php

namespace App\Console\Commands;

use App\Services\RiderPaySettlementService;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class CloseRiderPayPeriods extends Command
{
    protected $signature = 'rider:close-pay-periods {--date=}';

    protected $description = 'Close due rider pay settlement periods';

    public function handle(RiderPaySettlementService $paySettlements): int
    {
        $date = $this->option('date')
            ? Carbon::parse($this->option('date'))->startOfDay()
            : null;

        $count = $paySettlements->closeDuePeriods($date);
        $this->info("Closed {$count} rider pay settlement period(s).");

        return self::SUCCESS;
    }
}
