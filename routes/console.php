<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\DB;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Popularity Statistics Command
Artisan::command('popularity:stats', function () {
    $this->info('=== Product Popularity Statistics ===');
    $this->newLine();
    
    // Top 10 popular products
    $topProducts = DB::table('product')
        ->select('id', 'pname', 'view_count', 'sales_count', 'popularity_score', 'featured')
        ->orderBy('popularity_score', 'desc')
        ->limit(10)
        ->get();
    
    $this->info('Top 10 Products by Popularity Score:');
    $this->table(
        ['ID', 'Product Name', 'Views', 'Sales', 'Score', 'Featured?'],
        $topProducts->map(function ($product) {
            return [
                $product->id,
                substr($product->pname, 0, 30),
                $product->view_count,
                $product->sales_count,
                $product->popularity_score,
                $product->featured ? '✓' : '✗'
            ];
        })
    );
    
    $this->newLine();
    
    // Overall stats
    $stats = [
        'Total Products' => DB::table('product')->count(),
        'Featured Products (featured=1)' => DB::table('product')->where('featured', 1)->count(),
        'Total Views Tracked' => DB::table('product_views')->count(),
        'Products with Views' => DB::table('product')->where('view_count', '>', 0)->count(),
        'Products with Sales' => DB::table('product')->where('sales_count', '>', 0)->count(),
        'Avg Popularity Score' => round(DB::table('product')->avg('popularity_score'), 2),
        'Max Popularity Score' => DB::table('product')->max('popularity_score'),
    ];
    
    $this->info('Overall Statistics:');
    foreach ($stats as $label => $value) {
        $this->line("  <fg=cyan>{$label}:</> {$value}");
    }
    
})->purpose('Show product popularity statistics');

// Schedule product popularity calculation to run daily at 3 AM
Schedule::command('products:calculate-popularity')->dailyAt('03:00');

// Optional: Clean old product views every week
Schedule::call(function () {
    \App\Services\ProductViewTracker::cleanup(90);
})->weekly();

// Check expired subscriptions daily
Schedule::command('subscriptions:check-expired')->daily();

// Expire loyalty points daily at 2 AM
Schedule::command('loyalty:expire-points')->dailyAt('02:00');

// Expire delivery offers every minute
Schedule::command('delivery:expire-offers')->everyMinute();

// Auto-assign unassigned processing orders to nearest online rider
Schedule::command('delivery:auto-assign')->everyMinute();

// Rider settlement jobs
Schedule::command('rider:sync-daily-cod')->dailyAt('23:55');
Schedule::command('rider:settle-weekly-incentives')->weeklyOn(1, '00:30');
Schedule::command('rider:close-pay-periods')->dailyAt('01:00');
Schedule::command('rider:close-attendance-sessions')->dailyAt('00:05');
