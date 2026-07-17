<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ProductReviewSeeder extends Seeder
{
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        DB::table('product_reviews')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1');

        // Pick first 3 products that exist
        $products = DB::table('product')->where('status', 1)->limit(3)->pluck('id')->toArray();

        if (empty($products)) {
            $this->command->warn('ProductReviewSeeder: No products found — skipping.');
            return;
        }

        $userId    = DB::table('users')->where('email', 'customer@example.com')->value('id');
        $adminId   = DB::table('users')->where('role', 'admin')->value('id');
        $secondUser = DB::table('users')->where('role', 'customer')->where('id', '!=', $userId)->value('id');

        if (! $userId) {
            $this->command->warn('ProductReviewSeeder: No test customer found — skipping.');
            return;
        }

        $reviews = [];

        foreach ($products as $index => $productId) {
            $reviewSets = [
                // Approved, verified purchase — primary test customer
                [
                    'product_id'        => $productId,
                    'user_id'           => $userId,
                    'order_id'          => null,
                    'rating'            => 5,
                    'review'            => 'Absolutely love this product! Fresh quality, prompt delivery. Will order again.',
                    'status'            => 'approved',
                    'admin_note'        => null,
                    'verified_purchase' => true,
                    'created_at'        => now()->subDays(15 + $index),
                    'updated_at'        => now()->subDays(15 + $index),
                ],
                // Approved, anonymous-style (different user if available)
                [
                    'product_id'        => $productId,
                    'user_id'           => $secondUser ?? $userId,
                    'order_id'          => null,
                    'rating'            => 4,
                    'review'            => 'Good product. Packaging could be better but overall satisfied.',
                    'status'            => 'approved',
                    'admin_note'        => null,
                    'verified_purchase' => false,
                    'created_at'        => now()->subDays(10 + $index),
                    'updated_at'        => now()->subDays(10 + $index),
                ],
                // Pending review (not yet moderated)
                [
                    'product_id'        => $productId,
                    'user_id'           => $userId,
                    'order_id'          => null,
                    'rating'            => 3,
                    'review'            => 'Decent quality but a bit overpriced. Expected more for the cost.',
                    'status'            => 'pending',
                    'admin_note'        => null,
                    'verified_purchase' => false,
                    'created_at'        => now()->subDays(2),
                    'updated_at'        => now()->subDays(2),
                ],
                // Rejected review (flagged by admin)
                [
                    'product_id'        => $productId,
                    'user_id'           => $secondUser ?? $userId,
                    'order_id'          => null,
                    'rating'            => 1,
                    'review'            => 'Spam review content — rejected.',
                    'status'            => 'rejected',
                    'admin_note'        => 'Spam — does not meet review guidelines',
                    'verified_purchase' => false,
                    'created_at'        => now()->subDays(5),
                    'updated_at'        => now()->subDays(5),
                ],
            ];

            // Only add one full set per product to avoid duplicate user+product combos
            $reviews[] = $reviewSets[0];
            $reviews[] = $reviewSets[2]; // pending
            if ($index === 0) {
                // Add the full set only for the first product
                $reviews[] = $reviewSets[1];
                $reviews[] = $reviewSets[3];
            }
        }

        // Remove duplicate user+product pairs (keep first occurrence)
        $seen = [];
        $filtered = [];
        foreach ($reviews as $r) {
            $key = $r['product_id'] . '_' . $r['user_id'] . '_' . $r['status'];
            if (! isset($seen[$key])) {
                $seen[$key]  = true;
                $filtered[]  = $r;
            }
        }

        DB::table('product_reviews')->insert($filtered);

        $this->command->info('ProductReviewSeeder: ' . count($filtered) . ' reviews seeded across ' . count($products) . ' products (approved, pending, rejected).');
    }
}
