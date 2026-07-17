<?php

namespace App\Console\Commands;

use App\Services\LoyaltyService;
use Illuminate\Console\Command;

class ExpireLoyaltyPoints extends Command
{
    protected $signature   = 'loyalty:expire-points';
    protected $description = 'Expire loyalty points that have passed their expiry date';

    public function __construct(protected LoyaltyService $loyalty)
    {
        parent::__construct();
    }

    public function handle(): int
    {
        $expired = $this->loyalty->expirePoints();

        $this->info("Expired loyalty points for {$expired} transaction(s).");

        return self::SUCCESS;
    }
}
