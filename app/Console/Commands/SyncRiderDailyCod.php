<?php

namespace App\Console\Commands;

use App\Services\RiderCodSettlementService;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;

class SyncRiderDailyCod extends Command
{
    protected $signature = 'rider:sync-daily-cod {--date=}';

    protected $description = 'Sync rider COD daily summaries for a given date (default: today)';

    public function handle(RiderCodSettlementService $codSettlements): int
    {
        $date = $this->option('date')
            ? Carbon::parse($this->option('date'))->startOfDay()
            : now()->startOfDay();

        $count = $codSettlements->syncAllStoresForDate($date);
        $this->info("Synced {$count} rider COD summary row(s) for {$date->toDateString()}.");

        return self::SUCCESS;
    }
}
