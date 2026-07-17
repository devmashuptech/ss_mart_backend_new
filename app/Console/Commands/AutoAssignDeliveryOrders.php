<?php

namespace App\Console\Commands;

use App\Services\DeliveryAutoAssignService;
use Illuminate\Console\Command;

class AutoAssignDeliveryOrders extends Command
{
    protected $signature = 'delivery:auto-assign';

    protected $description = 'Broadcast unassigned processing orders to all online delivery partners';

    public function handle(DeliveryAutoAssignService $autoAssign): int
    {
        if (! $autoAssign->isEnabled()) {
            $this->comment('Auto-assign is disabled.');

            return self::SUCCESS;
        }

        $count = $autoAssign->processPendingOrders();
        $this->info("Auto-assigned {$count} order(s).");

        return self::SUCCESS;
    }
}
