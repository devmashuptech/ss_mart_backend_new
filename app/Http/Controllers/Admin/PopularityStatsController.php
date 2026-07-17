<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class PopularityStatsController extends Controller
{
    public function index()
    {
        $storeId = $this->storeId();

        // Get top products by popularity score
        $topProducts = DB::table('product')
            ->select([
                'id',
                'pname',
                'view_count',
                'sales_count',
                'popularity_score',
                'featured',
                'last_popularity_update',
            ])
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->orderBy('popularity_score', 'desc')
            ->limit(50)
            ->get();

        // Get stats
        $stats = [
            'total_views' => DB::table('product_views')->count(),
            'total_products' => DB::table('product')->where('store_id', $storeId)->where('status', 1)->count(),
            'popular_products' => DB::table('product')->where('store_id', $storeId)->where('featured', 1)->count(),
            'avg_popularity_score' => DB::table('product')
                ->where('store_id', $storeId)
                ->where('status', 1)
                ->avg('popularity_score'),
        ];

        return Inertia::render('Admin/PopularityStats', [
            'topProducts' => $topProducts,
            'stats' => $stats,
        ]);
    }

    /**
     * Manually trigger popularity recalculation
     */
    public function recalculate()
    {
        Artisan::call('products:calculate-popularity');

        return redirect()->back()->with('success', 'Popularity scores recalculated successfully!');
    }
}
