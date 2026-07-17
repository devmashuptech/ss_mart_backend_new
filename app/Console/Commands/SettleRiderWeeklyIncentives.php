<?php

namespace App\Console\Commands;

use App\Services\RiderIncentiveSettlementService;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class SettleRiderWeeklyIncentives extends Command
{
    protected $signature = 'rider:settle-weekly-incentives {--date=}';

    protected $description = 'Calculate and lock weekly rider incentive bonuses for the previous week';

    public function handle(RiderIncentiveSettlementService $incentiveSettlements): int
    {
        $reference = $this->option('date')
            ? Carbon::parse($this->option('date'))->startOfDay()
            : null;

        $count = $incentiveSettlements->settlePreviousWeek($reference);
        $this->info("Settled {$count} rider weekly incentive record(s).");

        return self::SUCCESS;
    }
}
