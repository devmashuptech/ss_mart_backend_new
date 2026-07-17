<?php

namespace App\Services;

use App\Models\RiderCodDailySummary;
use App\Models\User;

class RiderCodPaidHandler
{
    public function __construct(
        protected RiderPaySettlementService $paySettlements,
        protected RiderCodComplianceService $codCompliance,
        protected RiderSettlementSettingsService $settings,
    ) {}

    /**
     * @return array<string, mixed>|null
     */
    public function handleRiderPaid(User $user, RiderCodDailySummary $summary): ?array
    {
        return null;
    }

    public function handleAdminCodReceived(RiderCodDailySummary $summary): void
    {
        $storeId = (int) $summary->store_id;
        $riderId = (int) $summary->rider_id;
        $date = \Illuminate\Support\Carbon::parse($summary->summary_date)->startOfDay();
        $cycle = $this->settings->payCycleForDate($storeId, $date);

        if ($cycle === 'daily') {
            $compliance = $this->codCompliance->assessPeriod($riderId, $storeId, $date, $date);
            if ($compliance['cod_period_cleared']) {
                $this->paySettlements->closeDailyEarningsForRider($riderId, $storeId, $date);
            }

            return;
        }

        if ($cycle === 'weekly') {
            ['start' => $start, 'end' => $end] = $this->paySettlements->resolvePeriodForDate($storeId, $date);
            $compliance = $this->codCompliance->assessPeriod($riderId, $storeId, $start, $end);
            if ($compliance['cod_period_cleared'] && $this->paySettlements->isPeriodEnded('weekly', $end)) {
                $this->paySettlements->closeWeeklyPayoutForRider($riderId, $storeId, $start, $end);
            }

            return;
        }

        if ($cycle === 'monthly') {
            ['start' => $start, 'end' => $end] = $this->paySettlements->resolvePeriodForDate($storeId, $date);
            $compliance = $this->codCompliance->assessPeriod($riderId, $storeId, $start, $end);
            if ($compliance['cod_period_cleared'] && $this->paySettlements->isPeriodEnded('monthly', $end)) {
                $this->paySettlements->closeMonthlyPayoutForRider($riderId, $storeId, $start, $end);
            }
        }
    }
}
