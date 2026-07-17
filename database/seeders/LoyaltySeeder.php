<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class LoyaltySeeder extends Seeder
{
    public function run(): void
    {
        // ── Loyalty Rules ───────────────────────────────────────────────
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        DB::table('loyalty_rules')->truncate();

        DB::table('loyalty_rules')->insert([
            [
                'name'         => 'Purchase Earn',
                'type'         => 'purchase_earn',
                'event'        => null,
                'points_value' => 1.00,   // 1 point per ₹1 spent
                'rupee_value'  => 0.00,
                'expiry_days'  => 365,
                'is_active'    => true,
                'created_at'   => now(),
                'updated_at'   => now(),
            ],
            [
                'name'         => 'Redeem Points',
                'type'         => 'redeem',
                'event'        => null,
                'points_value' => 0.00,
                'rupee_value'  => 0.25,   // 1 point = ₹0.25
                'expiry_days'  => null,
                'is_active'    => true,
                'created_at'   => now(),
                'updated_at'   => now(),
            ],
            [
                'name'         => 'First Order Bonus',
                'type'         => 'event_earn',
                'event'        => 'first_order',
                'points_value' => 100.00, // 100 bonus points on first order
                'rupee_value'  => 0.00,
                'expiry_days'  => 180,
                'is_active'    => true,
                'created_at'   => now(),
                'updated_at'   => now(),
            ],
            [
                'name'         => 'Review Bonus',
                'type'         => 'review_earn',
                'event'        => 'review',
                'points_value' => 25.00,  // 25 points for leaving a review
                'rupee_value'  => 0.00,
                'expiry_days'  => 180,
                'is_active'    => true,
                'created_at'   => now(),
                'updated_at'   => now(),
            ],
            [
                'name'         => 'Signup Bonus',
                'type'         => 'event_earn',
                'event'        => 'signup',
                'points_value' => 50.00,  // 50 welcome points
                'rupee_value'  => 0.00,
                'expiry_days'  => 90,
                'is_active'    => true,
                'created_at'   => now(),
                'updated_at'   => now(),
            ],
        ]);
        DB::statement('SET FOREIGN_KEY_CHECKS=1');

        // ── Loyalty Account + Transactions for test customer ────────────
        $userId = DB::table('users')->where('email', 'customer@example.com')->value('id');

        if (! $userId) {
            $this->command->warn('LoyaltySeeder: No test customer found — skipping account/transaction seed.');
            return;
        }

        DB::table('loyalty_accounts')->updateOrInsert(
            ['user_id' => $userId],
            [
                'balance'        => 350.00,
                'total_earned'   => 500.00,
                'total_redeemed' => 150.00,
                'created_at'     => now(),
                'updated_at'     => now(),
            ]
        );

        DB::table('loyalty_transactions')->where('user_id', $userId)->delete();

        DB::table('loyalty_transactions')->insert([
            [
                'user_id'        => $userId,
                'type'           => 'earned',
                'points'         => 50.00,
                'balance_after'  => 50.00,
                'reference_type' => 'event',
                'reference_id'   => null,
                'event'          => 'signup',
                'notes'          => 'Welcome bonus',
                'expires_at'     => now()->addDays(90),
                'expired_at'     => null,
                'created_by'     => null,
                'created_at'     => now()->subDays(60),
                'updated_at'     => now()->subDays(60),
            ],
            [
                'user_id'        => $userId,
                'type'           => 'earned',
                'points'         => 250.00,
                'balance_after'  => 300.00,
                'reference_type' => 'online_order',
                'reference_id'   => 1,
                'event'          => 'first_order',
                'notes'          => 'Order #ORD-001 + first order bonus',
                'expires_at'     => now()->addDays(365),
                'expired_at'     => null,
                'created_by'     => null,
                'created_at'     => now()->subDays(30),
                'updated_at'     => now()->subDays(30),
            ],
            [
                'user_id'        => $userId,
                'type'           => 'redeemed',
                'points'         => -150.00,
                'balance_after'  => 150.00,
                'reference_type' => 'online_order',
                'reference_id'   => 2,
                'event'          => null,
                'notes'          => 'Redeemed at checkout for order #ORD-002',
                'expires_at'     => null,
                'expired_at'     => null,
                'created_by'     => null,
                'created_at'     => now()->subDays(10),
                'updated_at'     => now()->subDays(10),
            ],
            [
                'user_id'        => $userId,
                'type'           => 'earned',
                'points'         => 200.00,
                'balance_after'  => 350.00,
                'reference_type' => 'online_order',
                'reference_id'   => 3,
                'event'          => null,
                'notes'          => 'Order #ORD-003',
                'expires_at'     => now()->addDays(365),
                'expired_at'     => null,
                'created_by'     => null,
                'created_at'     => now()->subDays(5),
                'updated_at'     => now()->subDays(5),
            ],
        ]);

        $this->command->info('LoyaltySeeder: rules, account, and transactions seeded.');
    }
}
