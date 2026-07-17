<?php

namespace App\Services;

use App\Models\Subscription;
use App\Models\CreditTransaction;
use App\Services\StoreService;
use Illuminate\Support\Facades\DB;

class CreditService
{
    /**
     * Get the current app subscription
     */
    protected function getSubscription(): ?Subscription
    {
        return Subscription::whereIn('status', ['trial', 'active'])
            ->where('store_id', StoreService::currentId())
            ->where('end_date', '>=', now())
            ->first();
    }

    /**
     * Get current credit balance
     */
    public function getBalance(): int
    {
        $subscription = $this->getSubscription();
        return $subscription ? $subscription->credits : 0;
    }

    /**
     * Check if sufficient credits available
     */
    public function hasSufficientCredits(int $amount): bool
    {
        return $this->getBalance() >= $amount;
    }

    /**
     * Deduct credits for service usage
     * 
     * @param int $amount Credits to deduct
     * @param string $serviceType otp, whatsapp, ai_image
     * @param string $description
     * @param array $metadata Additional data
     * @return CreditTransaction|null
     * @throws \Exception
     */
    public function deductCredits(int $amount, string $serviceType, string $description, array $metadata = []): ?CreditTransaction
    {
        $subscription = $this->getSubscription();

        if (!$subscription) {
            throw new \Exception('No active subscription found.');
        }

        if (!$this->hasSufficientCredits($amount)) {
            throw new \Exception('Insufficient credits. Please top-up to continue.');
        }

        return DB::transaction(function () use ($subscription, $amount, $serviceType, $description, $metadata) {
            // Deduct credits from subscription
            $newBalance = $subscription->credits - $amount;
            $subscription->update(['credits' => $newBalance]);

            // Create transaction record
            return CreditTransaction::create([
                'subscription_id' => $subscription->id,
                'type' => 'spent',
                'amount' => -$amount, // negative for deduction
                'balance_after' => $newBalance,
                'service_type' => $serviceType,
                'description' => $description,
                'metadata' => $metadata,
            ]);
        });
    }

    /**
     * Add credits (top-up or subscription bonus)
     * 
     * @param int $amount Credits to add
     * @param string $type earned or topup
     * @param string $serviceType subscription or topup
     * @param string $description
     * @param array $metadata
     * @return CreditTransaction|null
     */
    public function addCredits(int $amount, string $type, string $serviceType, string $description, array $metadata = []): ?CreditTransaction
    {
        $subscription = $this->getSubscription();

        if (!$subscription) {
            throw new \Exception('No active subscription found.');
        }

        return DB::transaction(function () use ($subscription, $amount, $type, $serviceType, $description, $metadata) {
            // Add credits to subscription
            $newBalance = $subscription->credits + $amount;
            $subscription->update(['credits' => $newBalance]);

            // Create transaction record
            return CreditTransaction::create([
                'subscription_id' => $subscription->id,
                'type' => $type,
                'amount' => $amount, // positive for addition
                'balance_after' => $newBalance,
                'service_type' => $serviceType,
                'description' => $description,
                'razorpay_payment_id' => $metadata['razorpay_payment_id'] ?? null,
                'metadata' => $metadata,
            ]);
        });
    }

    /**
     * Check if credits are low (below threshold)
     */
    public function isLowBalance(int $threshold = 20): bool
    {
        return $this->getBalance() < $threshold;
    }

    /**
     * Get credit transaction history
     */
    public function getTransactionHistory(int $limit = 50)
    {
        $subscription = $this->getSubscription();

        if (!$subscription) {
            return collect([]);
        }

        return CreditTransaction::where('subscription_id', $subscription->id)
            ->orderBy('created_at', 'desc')
            ->limit($limit)
            ->get();
    }

    /**
     * Calculate price for credits (100 credits = ₹25)
     */
    public function calculatePrice(int $credits): float
    {
        return ($credits * 0.25);
    }

    /**
     * Validate credit amount (must be multiple of 100)
     */
    public function validateCreditAmount(int $credits): bool
    {
        return $credits > 0 && $credits % 100 === 0;
    }
}
