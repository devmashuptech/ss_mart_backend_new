<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class ProductPopularitySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->command->info('Seeding product popularity data...');

        // Get all active products
        $products = DB::table('product')->where('status', 1)->pluck('id')->toArray();

        if (empty($products)) {
            $this->command->warn('No products found. Run ProductSeeder first.');
            return;
        }

        // Disable foreign key checks
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        
        // Clear existing test data
        DB::table('product_views')->truncate();
        
        // Re-enable foreign key checks
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');
        
        DB::table('product')->update([
            'view_count' => 0,
            'sales_count' => 0,
            'popularity_score' => 0,
            'last_popularity_update' => null,
        ]);

        $this->command->info('Generating product views...');
        $this->seedProductViews($products);

        $this->command->info('Simulating sales data...');
        $this->seedSalesData($products);

        $this->command->info('Done! Run "php artisan products:calculate-popularity" to calculate scores.');
    }

    /**
     * Seed product views with realistic patterns
     */
    private function seedProductViews(array $productIds): void
    {
        $ips = [
            '192.168.1.1', '192.168.1.2', '192.168.1.3', 
            '10.0.0.1', '10.0.0.2', '10.0.0.3',
            '172.16.0.1', '172.16.0.2', '172.16.0.3',
            '203.0.113.1', '203.0.113.2', '203.0.113.3',
        ];

        $userAgents = [
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X) AppleWebKit/605.1.15',
            'Mozilla/5.0 (Android 11; Mobile) AppleWebKit/537.36',
        ];

        $viewsData = [];
        $viewCounts = [];

        // Create different popularity tiers
        $topProducts = array_slice($productIds, 0, min(5, count($productIds))); // Top 5
        $mediumProducts = array_slice($productIds, 5, min(10, count($productIds) - 5)); // Next 10
        $lowProducts = array_slice($productIds, 15); // Rest

        // Top products: 100-300 views
        foreach ($topProducts as $productId) {
            $views = rand(100, 300);
            $viewCounts[$productId] = $views;
            
            for ($i = 0; $i < $views; $i++) {
                $viewsData[] = [
                    'product_id' => $productId,
                    'ip_address' => $ips[array_rand($ips)],
                    'user_agent' => $userAgents[array_rand($userAgents)],
                    'user_id' => rand(0, 10) > 7 ? rand(1, 5) : null,
                    'viewed_at' => Carbon::now()->subDays(rand(0, 30))->subHours(rand(0, 23)),
                ];
            }
        }

        // Medium products: 30-100 views
        foreach ($mediumProducts as $productId) {
            $views = rand(30, 100);
            $viewCounts[$productId] = $views;
            
            for ($i = 0; $i < $views; $i++) {
                $viewsData[] = [
                    'product_id' => $productId,
                    'ip_address' => $ips[array_rand($ips)],
                    'user_agent' => $userAgents[array_rand($userAgents)],
                    'user_id' => rand(0, 10) > 7 ? rand(1, 5) : null,
                    'viewed_at' => Carbon::now()->subDays(rand(0, 30))->subHours(rand(0, 23)),
                ];
            }
        }

        // Low products: 1-30 views
        foreach ($lowProducts as $productId) {
            $views = rand(1, 30);
            $viewCounts[$productId] = $views;
            
            for ($i = 0; $i < $views; $i++) {
                $viewsData[] = [
                    'product_id' => $productId,
                    'ip_address' => $ips[array_rand($ips)],
                    'user_agent' => $userAgents[array_rand($userAgents)],
                    'user_id' => rand(0, 10) > 7 ? rand(1, 5) : null,
                    'viewed_at' => Carbon::now()->subDays(rand(0, 30))->subHours(rand(0, 23)),
                ];
            }
        }

        // Batch insert views
        foreach (array_chunk($viewsData, 500) as $chunk) {
            DB::table('product_views')->insert($chunk);
        }

        // Update view counts on products
        foreach ($viewCounts as $productId => $count) {
            DB::table('product')->where('id', $productId)->update(['view_count' => $count]);
        }

        $this->command->info('Created ' . count($viewsData) . ' product views');
    }

    /**
     * Seed sales data (simulate order items)
     */
    private function seedSalesData(array $productIds): void
    {
        // Create different sales tiers
        $topProducts = array_slice($productIds, 0, min(5, count($productIds)));
        $mediumProducts = array_slice($productIds, 5, min(10, count($productIds) - 5));
        $lowProducts = array_slice($productIds, 15);

        // Check if we have any orders to work with
        $ordersExist = DB::table('online_orders')->exists();

        if (!$ordersExist) {
            // Create a few test orders if none exist
            $this->createTestOrders($topProducts, $mediumProducts, $lowProducts);
        }

        // Update sales counts directly for testing
        // Top products: 50-150 sales
        foreach ($topProducts as $productId) {
            DB::table('product')->where('id', $productId)->update([
                'sales_count' => rand(50, 150)
            ]);
        }

        // Medium products: 10-50 sales
        foreach ($mediumProducts as $productId) {
            DB::table('product')->where('id', $productId)->update([
                'sales_count' => rand(10, 50)
            ]);
        }

        // Low products: 0-10 sales
        foreach ($lowProducts as $productId) {
            DB::table('product')->where('id', $productId)->update([
                'sales_count' => rand(0, 10)
            ]);
        }

        $this->command->info('Updated sales counts for all products');
    }

    /**
     * Create test orders with items
     */
    private function createTestOrders(array $topProducts, array $mediumProducts, array $lowProducts): void
    {
        $userId = DB::table('users')->first()?->id ?? null;

        // Create 10 test orders
        for ($i = 1; $i <= 10; $i++) {
            $orderId = DB::table('online_orders')->insertGetId([
                'order_no' => 'TEST-' . str_pad($i, 6, '0', STR_PAD_LEFT),
                'user_id' => $userId,
                'total_amount' => rand(100, 1000),
                'payment_method' => 'COD',
                'status' => 'CONFIRMED',
                'is_exported_to_pos' => 0,
                'created_at' => Carbon::now()->subDays(rand(0, 30)),
            ]);

            // Add items to this order - favor top products
            $orderProducts = [];
            
            // Always add some top products
            if (!empty($topProducts)) {
                $orderProducts[] = $topProducts[array_rand($topProducts)];
                if (rand(0, 1)) {
                    $orderProducts[] = $topProducts[array_rand($topProducts)];
                }
            }
            
            // Sometimes add medium products
            if (!empty($mediumProducts) && rand(0, 10) > 5) {
                $orderProducts[] = $mediumProducts[array_rand($mediumProducts)];
            }
            
            // Rarely add low products
            if (!empty($lowProducts) && rand(0, 10) > 8) {
                $orderProducts[] = $lowProducts[array_rand($lowProducts)];
            }

            // Insert order items
            foreach ($orderProducts as $productId) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id' => $productId,
                    'quantity' => rand(1, 5),
                    'price' => rand(10, 100),
                ]);
            }
        }

        $this->command->info('Created 10 test orders with items');
    }
}
