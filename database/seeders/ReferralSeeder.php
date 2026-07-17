<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ReferralSeeder extends Seeder
{
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        DB::table('referral_transactions')->truncate();
        DB::table('referral_codes')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1');

        $customers = DB::table('users')->where('role', 'customer')->get();
        $adminId = DB::table('users')->where('role', 'admin')->value('id');

        if ($customers->isEmpty()) {
            $this->command->warn('ReferralSeeder: No customers found — skipping.');

            return;
        }

        // ── Settings for referral reward ──────────────────────────────
        DB::table('settings')->upsert(
            [
                ['key' => 'referral_reward_type',  'value' => 'credit'],
                ['key' => 'referral_reward_value', 'value' => '50'],
            ],
            ['key'],
            ['value']
        );

        // ── Create referral codes for all customers ───────────────────
        foreach ($customers as $customer) {
            if (DB::table('referral_codes')->where('user_id', $customer->id)->exists()) {
                continue;
            }

            // Generate unique 8-char code based on name + random suffix
            $base = strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $customer->name), 0, 4));
            $code = $base.strtoupper(Str::random(4));

            // Ensure uniqueness
            while (DB::table('referral_codes')->where('code', $code)->exists()) {
                $code = $base.strtoupper(Str::random(4));
            }

            DB::table('referral_codes')->insert([
                'user_id' => $customer->id,
                'code' => $code,
                'total_referrals' => 0,
                'total_reward' => 0.00,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        // ── Simulate a referral transaction (first customer referred the second) ──
        $allCustomers = DB::table('users')->where('role', 'customer')->orderBy('id')->get();

        if ($allCustomers->count() >= 2) {
            $referrer = $allCustomers->first();
            $referred = $allCustomers->skip(1)->first();

            // Only create if not already referral-linked
            if (! DB::table('referral_transactions')->where('referred_id', $referred->id)->exists()) {
                DB::table('referral_transactions')->insert([
                    'referrer_id' => $referrer->id,
                    'referred_id' => $referred->id,
                    'reward_type' => 'credit',
                    'reward_value' => 50.00,
                    'status' => 'awarded',
                    'awarded_at' => now()->subDays(7),
                    'created_at' => now()->subDays(7),
                    'updated_at' => now()->subDays(7),
                ]);

                // Update referrer's code stats
                DB::table('referral_codes')
                    ->where('user_id', $referrer->id)
                    ->increment('total_referrals', 1, ['total_reward' => DB::raw('total_reward + 50')]);
            }
        }

        $count = DB::table('referral_codes')->count();
        $this->command->info("ReferralSeeder: {$count} referral codes created, 1 sample referral transaction seeded.");
    }
}
