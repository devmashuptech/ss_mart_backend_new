<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class CalculateProductPopularity extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'products:calculate-popularity 
                            {--days=30 : Number of days to consider for views} 
                            {--sales-weight=0.7 : Weight for sales in popularity calculation (0-1)}
                            {--views-weight=0.3 : Weight for views in popularity calculation (0-1)}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Calculate and update popularity scores for all products based on sales and views';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $this->info('Calculating product popularity scores...');
        
        $days = $this->option('days');
        $salesWeight = (float) $this->option('sales-weight');
        $viewsWeight = (float) $this->option('views-weight');
        
        // Validate weights
        if ($salesWeight + $viewsWeight != 1.0) {
            $this->error('Sales weight and views weight must sum to 1.0');
            return 1;
        }

        // Step 1: Update sales counts from order items
        $this->info('Updating sales counts...');
        $this->updateSalesCounts($days);
        
        // Step 2: Calculate popularity scores
        $this->info('Calculating popularity scores...');
        $updatedCount = $this->calculatePopularityScores($salesWeight, $viewsWeight, $days);
        
        $this->info("✓ Successfully updated popularity scores for {$updatedCount} products");
        
        return 0;
    }

    /**
     * Update sales counts for all products
     */
    protected function updateSalesCounts(int $days): void
    {
        $cutoffDate = now()->subDays($days);
        
        // Get sales count for each product from online orders
        $salesData = DB::table('online_order_items')
            ->join('online_orders', 'online_order_items.online_order_id', '=', 'online_orders.id')
            ->where('online_orders.created_at', '>=', $cutoffDate)
            ->whereIn('online_orders.status', ['CONFIRMED', 'DELIVERED', 'PROCESSING'])
            ->select('product_id', DB::raw('SUM(quantity) as total_sales'))
            ->groupBy('product_id')
            ->get();

        // Update each product's sales count
        foreach ($salesData as $sale) {
            DB::table('product')
                ->where('id', $sale->product_id)
                ->update(['sales_count' => $sale->total_sales]);
        }
        
        // Reset sales count to 0 for products with no sales
        DB::table('product')
            ->whereNotIn('id', $salesData->pluck('product_id'))
            ->update(['sales_count' => 0]);
    }

    /**
     * Calculate and update popularity scores
     */
    protected function calculatePopularityScores(float $salesWeight, float $viewsWeight, int $days): int
    {
        // Get all products with their current stats
        $products = DB::table('product')
            ->where('status', 1)
            ->select('id', 'view_count', 'sales_count')
            ->get();

        if ($products->isEmpty()) {
            return 0;
        }

        // Find max values for normalization
        $maxViews = $products->max('view_count') ?: 1;
        $maxSales = $products->max('sales_count') ?: 1;

        // Calculate and update popularity score for each product
        $updated = 0;
        foreach ($products as $product) {
            // Normalize values to 0-100 scale
            $normalizedViews = ($product->view_count / $maxViews) * 100;
            $normalizedSales = ($product->sales_count / $maxSales) * 100;
            
            // Calculate weighted popularity score
            $popularityScore = ($normalizedSales * $salesWeight) + ($normalizedViews * $viewsWeight);
            
            // Update product
            DB::table('product')
                ->where('id', $product->id)
                ->update([
                    'popularity_score' => round($popularityScore, 2),
                    'last_popularity_update' => now(),
                ]);
                
            $updated++;
        }

        return $updated;
    }
}
