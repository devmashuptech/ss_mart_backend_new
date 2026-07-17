<?php

namespace App\Services;

use App\Models\LoyaltyAccount;
use App\Models\LoyaltyTransaction;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class LoyaltyService
{
    /**
     * Get or create a loyalty account for the user.
     */
    public function account(int $userId): LoyaltyAccount
    {
        return LoyaltyAccount::firstOrCreate(['user_id' => $userId]);
    }

    /**
     * Earn points — called on purchase, review, event etc.
     *
     * @param  int         $userId
     * @param  float       $points
     * @param  string      $referenceType  e.g. 'online_order', 'pos_order', 'event'
     * @param  int|null    $referenceId
     * @param  string|null $event          e.g. 'purchase', 'first_order', 'birthday', 'review'
     * @param  string|null $notes
     */
    public function earn(
        int $userId,
        float $points,
        string $referenceType,
        ?int $referenceId = null,
        ?string $event = null,
        ?string $notes = null,
    ): LoyaltyTransaction {
        return DB::transaction(function () use ($userId, $points, $referenceType, $referenceId, $event, $notes) {
            $account = $this->account($userId);
            $account->increment('balance', $points);
            $account->increment('total_earned', $points);
            $balanceAfter = (float) LoyaltyAccount::where('user_id', $userId)->value('balance');

            // Compute expiry from rules
            $expiryDays = DB::table('loyalty_rules')
                ->where('type', 'purchase_earn')
                ->where('is_active', true)
                ->value('expiry_days');

            return LoyaltyTransaction::create([
                'user_id'        => $userId,
                'type'           => 'earned',
                'points'         => $points,
                'balance_after'  => $balanceAfter,
                'reference_type' => $referenceType,
                'reference_id'   => $referenceId,
                'event'          => $event ?? 'purchase',
                'notes'          => $notes,
                'expires_at'     => $expiryDays ? now()->addDays($expiryDays) : null,
            ]);
        });
    }

    /**
     * Redeem points at checkout. Returns the rupee value of redeemed points.
     */
    public function redeem(int $userId, float $points, ?int $orderId = null): float
    {
        return DB::transaction(function () use ($userId, $points, $orderId) {
            $account = $this->account($userId);

            if ($account->balance < $points) {
                throw new \RuntimeException("Insufficient loyalty points. Balance: {$account->balance}");
            }

            // Get rupee value per point
            $rupeeValue = (float) (DB::table('loyalty_rules')
                ->where('type', 'redeem')
                ->where('is_active', true)
                ->value('rupee_value') ?? 0.25);

            $discount = round($points * $rupeeValue, 2);

            $account->decrement('balance', $points);
            $account->increment('total_redeemed', $points);
            $balanceAfter = (float) LoyaltyAccount::where('user_id', $userId)->value('balance');

            LoyaltyTransaction::create([
                'user_id'        => $userId,
                'type'           => 'redeemed',
                'points'         => -$points,
                'balance_after'  => $balanceAfter,
                'reference_type' => 'online_order',
                'reference_id'   => $orderId,
                'notes'          => "Redeemed {$points} points = ₹{$discount}",
            ]);

            return $discount;
        });
    }

    /**
     * Calculate points earned for an order total, based on active earn rule.
     */
    public function pointsForAmount(float $orderTotal): float
    {
        $rate = (float) (DB::table('loyalty_rules')
            ->where('type', 'purchase_earn')
            ->where('is_active', true)
            ->value('points_value') ?? 1.0);

        return floor($orderTotal * $rate);
    }

    /**
     * Expire points whose expires_at has passed.
     */
    public function expirePoints(): int
    {
        $expired = 0;

        LoyaltyTransaction::where('type', 'earned')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now())
            ->whereNull('expired_at')
            ->chunkById(100, function ($txns) use (&$expired) {
                foreach ($txns as $txn) {
                    try {
                        DB::transaction(function () use ($txn) {
                            $account = $this->account($txn->user_id);
                            $remaining = min($txn->points, $account->balance);
                            if ($remaining > 0) {
                                $account->decrement('balance', $remaining);
                                $balanceAfter = (float) LoyaltyAccount::where('user_id', $txn->user_id)->value('balance');
                                LoyaltyTransaction::create([
                                    'user_id'       => $txn->user_id,
                                    'type'          => 'expired',
                                    'points'        => -$remaining,
                                    'balance_after' => $balanceAfter,
                                    'notes'         => "Expired from transaction #{$txn->id}",
                                ]);
                            }
                            $txn->update(['expired_at' => now()]);
                        });
                        $expired++;
                    } catch (\Exception $e) {
                        Log::error('LoyaltyService::expirePoints failed', ['txn' => $txn->id, 'error' => $e->getMessage()]);
                    }
                }
            });

        return $expired;
    }
}
