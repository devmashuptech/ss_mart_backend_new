<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class SubscriptionPlanSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $plans = [
            [
                'name' => 'Monthly Plan',
                'duration_months' => 1,
                'price' => 1499.00,
                'initial_credits' => 100,
                'discount_percentage' => 0,
                'description' => 'Perfect for getting started. Pay monthly with no long-term commitment. Includes 100 free credits.',
                'is_active' => true,
                'sort_order' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Quarterly Plan',
                'duration_months' => 3,
                'price' => 4000.00, // Save ₹497 (11.05% discount)
                'initial_credits' => 400,
                'discount_percentage' => 11.05,
                'description' => 'Save 11% with our 3-month plan. Best value for growing businesses. Includes 400 free credits.',
                'is_active' => true,
                'sort_order' => 2,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Semi-Annual Plan',
                'duration_months' => 6,
                'price' => 8000.00, // Save ₹994 (11.05% discount)
                'initial_credits' => 800,
                'discount_percentage' => 11.05,
                'description' => 'Save 11% with our 6-month plan. Great for established stores. Includes 800 free credits.',
                'is_active' => true,
                'sort_order' => 3,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Annual Plan',
                'duration_months' => 12,
                'price' => 15000.00, // Save ₹2,988 (16.61% discount)
                'initial_credits' => 1600,
                'discount_percentage' => 16.61,
                'description' => 'Best value! Save 16.61% with our yearly plan. Most popular choice. Includes 1,600 free credits.',
                'is_active' => true,
                'sort_order' => 4,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'Lifetime Plan',
                'duration_months' => null, // Lifetime - never expires
                'price' => 49999.00, // One-time payment
                'initial_credits' => 10000,
                'discount_percentage' => 44.41,
                'description' => 'Pay once, use forever! Get lifetime access with 10,000 free credits. Best for long-term businesses.',
                'is_active' => true,
                'sort_order' => 5,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ];

        foreach ($plans as $plan) {
            DB::table('subscription_plans')->updateOrInsert(
                ['name' => $plan['name']],
                $plan
            );
        }
    }
}
