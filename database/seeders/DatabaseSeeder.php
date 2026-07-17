<?php

namespace Database\Seeders;

// use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            SuperAdminSeeder::class,
            CustomerSeeder::class,
            SettingsSeeder::class,
            SubscriptionPlanSeeder::class,
            WebSettingSeeder::class,
            TimeSlotSeeder::class,
            BannerSeeder::class,
            // ProductSeeder::class,
            // ProductPopularitySeeder::class,
            BrandSeeder::class,
            ProductAttributeSeeder::class,
            VegetableSeeder::class,
            WhatsappTemplateMappingSeeder::class,
            // ── New module seeders ──────────────────────────────────────
            LoyaltySeeder::class,
            CouponSeeder::class,
            ProductReviewSeeder::class,
            ReferralSeeder::class,
            CustomerLedgerSeeder::class,
            LayoutSeeder::class,
            GstRateSeeder::class,
        ]);
    }
}
