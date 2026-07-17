<?php

namespace App\Console\Commands;

use App\Services\DeliveryAssignmentService;
use Illuminate\Console\Command;

class ExpireDeliveryOffers extends Command
{
    protected $signature = 'delivery:expire-offers';

    protected $description = 'Expire delivery order offers past their 60-second timeout';

    public function handle(DeliveryAssignmentService $assignments): int
    {
        $count = $assignments->expireStaleOffers();
        $this->info("Expired {$count} delivery offer(s).");

        return self::SUCCESS;
    }
}
