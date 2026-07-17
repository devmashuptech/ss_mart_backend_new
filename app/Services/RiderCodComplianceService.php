<?php

namespace App\Services;

use App\Models\RiderCodDailySummary;
use Illuminate\Support\Carbon;

class RiderCodComplianceService
{
    public function __construct(
        protected RiderCodSettlementService $codSettlements,
    ) {}

    /**
     * @return array{
     *     cod_period_cleared: bool,
     *     cod_total_days: int,
     *     cod_cleared_days: int,
     *     cod_pending_days: int,
     *     cod_pending_amount: float
     * }
     */
    public function assessPeriod(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
    ): array {
        $pendingDays = 0;
        $pendingAmount = 0.0;
        $totalCodDays = 0;
        $clearedDays = 0;

        $cursor = $periodStart->copy()->startOfDay();
        $end = $periodEnd->copy()->startOfDay();

        while ($cursor->lte($end)) {
            $summary = $this->codSettlements->syncForDate($riderId, $storeId, $cursor->copy());

            if ((float) $summary->cod_due > 0) {
                $totalCodDays++;

                if ($this->isDayClearedForPayout($summary)) {
                    $clearedDays++;
                } else {
                    $pendingDays++;
                    $pendingAmount += (float) $summary->cod_due;
                }
            }

            $cursor->addDay();
        }

        return [
            'cod_period_cleared' => $pendingDays === 0,
            'cod_total_days' => $totalCodDays,
            'cod_cleared_days' => $clearedDays,
            'cod_pending_days' => $pendingDays,
            'cod_pending_amount' => round($pendingAmount, 2),
        ];
    }

    public function isDayClearedForPayout(RiderCodDailySummary $summary): bool
    {
        return $this->codSettlements->isDayClearedForPayout($summary);
    }
}
