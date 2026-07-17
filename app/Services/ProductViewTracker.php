<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Http\Request;

class ProductViewTracker
{
    /**
     * Track a product view
     * 
     * @param int $productId
     * @param Request $request
     * @return void
     */
    public static function track(int $productId, Request $request): void
    {
        try {
            // Insert view record
            DB::table('product_views')->insert([
                'product_id' => $productId,
                'ip_address' => $request->ip(),
                'user_agent' => $request->userAgent(),
                'user_id' => auth()->id(),
                'viewed_at' => now(),
            ]);

            // Increment view count on product
            DB::table('product')
                ->where('id', $productId)
                ->increment('view_count');

        } catch (\Exception $e) {
            // Silently fail - view tracking should not break the app
            logger()->error('Failed to track product view: ' . $e->getMessage());
        }
    }

    /**
     * Get unique views for a product in the last N days
     * 
     * @param int $productId
     * @param int $days
     * @return int
     */
    public static function getUniqueViews(int $productId, int $days = 30): int
    {
        return DB::table('product_views')
            ->where('product_id', $productId)
            ->where('viewed_at', '>=', now()->subDays($days))
            ->distinct('ip_address')
            ->count('ip_address');
    }

    /**
     * Clean old view records (older than specified days)
     * 
     * @param int $days
     * @return int Number of records deleted
     */
    public static function cleanup(int $days = 90): int
    {
        return DB::table('product_views')
            ->where('viewed_at', '<', now()->subDays($days))
            ->delete();
    }
}
