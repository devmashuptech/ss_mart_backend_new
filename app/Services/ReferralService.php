<?php

namespace App\Services;

use App\Models\ReferralCode;
use App\Models\ReferralTransaction;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class ReferralService
{
    /**
     * Get or create a referral code for a user.
     */
    public function getOrCreateCode(int $userId): ReferralCode
    {
        return ReferralCode::firstOrCreate(
            ['user_id' => $userId],
            ['code' => $this->generateUniqueCode($userId), 'total_referrals' => 0, 'total_reward' => 0]
        );
    }

    /**
     * Validate a referral code and return the referring user's ID.
     * Returns null if code is invalid or belongs to the new user themselves.
     */
    public function validateCode(string $code, int $newUserId): ?int
    {
        $referral = ReferralCode::where('code', strtoupper(trim($code)))->first();

        if (! $referral) {
            return null;
        }

        // Prevent self-referral
        if ($referral->user_id === $newUserId) {
            return null;
        }

        // Prevent double registration via same code
        $alreadyReferred = ReferralTransaction::where('referred_id', $newUserId)->exists();
        if ($alreadyReferred) {
            return null;
        }

        return $referral->user_id;
    }

    /**
     * Award the referrer after a new user signs up via their referral code.
     * Reward type and value come from the 'referral_reward_type' and 'referral_reward_value' settings.
     * Defaults: credit, ₹50.
     */
    public function awardReferrer(int $referrerId, int $referredId): void
    {
        $rewardType = DB::table('settings')->where('key', 'referral_reward_type')->value('value') ?? 'credit';
        $rewardValue = (float) (DB::table('settings')->where('key', 'referral_reward_value')->value('value') ?? 50);

        if ($rewardValue <= 0) {
            return;
        }

        DB::transaction(function () use ($referrerId, $referredId, $rewardType, $rewardValue) {
            // Record transaction
            ReferralTransaction::create([
                'referrer_id' => $referrerId,
                'referred_id' => $referredId,
                'reward_type' => $rewardType,
                'reward_value' => $rewardValue,
                'status' => 'awarded',
                'awarded_at' => now(),
            ]);

            // Update referral code stats
            ReferralCode::where('user_id', $referrerId)->increment('total_referrals');
            ReferralCode::where('user_id', $referrerId)->increment('total_reward', $rewardValue);

            // Issue the reward
            if ($rewardType === 'credit') {
                app(LedgerService::class)->issueCustomerCreditNote(
                    userId: $referrerId,
                    amount: $rewardValue,
                    reason: 'Referral reward — new user signed up',
                    refType: 'referral',
                    refId: $referredId
                );
            } elseif ($rewardType === 'loyalty') {
                app(LoyaltyService::class)->earn(
                    userId: $referrerId,
                    points: $rewardValue,
                    referenceType: 'referral',
                    referenceId: $referredId,
                    event: 'referral_signup',
                    notes: 'Bonus points for referring a new customer'
                );
            }
        });
    }

    private function generateUniqueCode(int $userId): string
    {
        $user = User::find($userId);
        $base = $user ? strtoupper(preg_replace('/[^A-Za-z]/', '', $user->name)) : '';
        $base = substr($base ?: 'USER', 0, 4);

        do {
            $code = $base.strtoupper(substr(bin2hex(random_bytes(2)), 0, 4));
        } while (ReferralCode::where('code', $code)->exists());

        return $code;
    }
}
