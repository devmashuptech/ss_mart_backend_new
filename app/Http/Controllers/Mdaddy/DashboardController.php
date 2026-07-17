<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\Subscription;
use App\Services\SubscriptionModuleService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends BaseController
{
    /**
     * MDaddy dashboard — single endpoint that returns everything the home screen needs.
     *
     * GET /mdaddy/v1/dashboard
     *
     * Response shape:
     * {
     *   success: true,
     *   today: { revenue, order_count, avg_order_value },
     *   alerts: { low_stock: [...], pending_orders, processing_orders, pending_returns },
     *   analytics: {
     *     week:  { points: [{x, y, orders}], total_revenue, total_orders },
     *     month: { points: [{x, y, orders}], total_revenue, total_orders },
     *     year:  { points: [{x, y, orders}], total_revenue, total_orders },
     *   }
     * }
     */
    public function index(Request $request): JsonResponse
    {
        $today = Carbon::today();

        // ── TODAY ──────────────────────────────────────────────────────────

        $storeId = $this->storeId();

        $todayRevenue = (float) DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereDate('created_at', $today)
            ->whereIn('status', ['COMPLETED', 'PROCESSING'])
            ->sum('total_amount');

        $todayOrderCount = (int) DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereDate('created_at', $today)
            ->count();

        $avgOrderValue = $todayOrderCount > 0
            ? round($todayRevenue / $todayOrderCount, 2)
            : 0.0;

        // ── ALERTS ─────────────────────────────────────────────────────────

        $outOfStockCount = (int) DB::table('product')
            ->where('stock', '<=', 0)
            ->where('status', 1)
            ->count();

        $lowStockCount = (int) DB::table('product')
            ->where('stock', '>', 0)
            ->where('stock', '<=', 10)
            ->where('status', 1)
            ->count();

        $pendingOrders = (int) DB::table('online_orders')
            ->where('store_id', $storeId)
            ->where('status', 'PENDING')
            ->count();

        $processingOrders = (int) DB::table('online_orders')
            ->where('store_id', $storeId)
            ->where('status', 'PROCESSING')
            ->count();

        $pendingReturns = (int) DB::table('order_returns')
            ->where('status', 'pending')
            ->count();

        $subscription = Subscription::whereIn('status', ['trial', 'active'])->latest()->first();

        $alerts = [];

        if ($outOfStockCount > 0) {
            $alerts[] = [
                'type' => 'out_of_stock',
                'title' => 'Out of Stock',
                'message' => "{$outOfStockCount} ".($outOfStockCount === 1 ? 'product is' : 'products are').' out of stock.',
                'severity' => 'critical',
                'count' => $outOfStockCount,
            ];
        }

        if ($lowStockCount > 0) {
            $alerts[] = [
                'type' => 'low_stock',
                'title' => 'Low Stock',
                'message' => "{$lowStockCount} ".($lowStockCount === 1 ? 'product is' : 'products are').' running low on stock.',
                'severity' => 'warning',
                'count' => $lowStockCount,
            ];
        }

        if ($pendingOrders > 0) {
            $alerts[] = [
                'type' => 'pending_orders',
                'title' => 'Pending Orders',
                'message' => "{$pendingOrders} ".($pendingOrders === 1 ? 'order is' : 'orders are').' waiting to be confirmed.',
                'severity' => 'warning',
                'count' => $pendingOrders,
            ];
        }

        if ($processingOrders > 0) {
            $alerts[] = [
                'type' => 'processing_orders',
                'title' => 'Processing Orders',
                'message' => "{$processingOrders} ".($processingOrders === 1 ? 'order is' : 'orders are').' currently being processed.',
                'severity' => 'info',
                'count' => $processingOrders,
            ];
        }

        if ($pendingReturns > 0) {
            $alerts[] = [
                'type' => 'pending_returns',
                'title' => 'Pending Returns',
                'message' => "{$pendingReturns} return ".($pendingReturns === 1 ? 'request is' : 'requests are').' awaiting approval.',
                'severity' => 'warning',
                'count' => $pendingReturns,
            ];
        }

        if ($subscription) {
            if (! $subscription->isLifetime()) {
                $daysLeft = $subscription->daysRemaining();
                if ($daysLeft !== null && $daysLeft <= 7) {
                    $alerts[] = [
                        'type' => 'subscription_expiring',
                        'title' => 'Subscription Expiring',
                        'message' => "Your subscription expires in {$daysLeft} ".($daysLeft === 1 ? 'day' : 'days').'. Renew now to avoid interruption.',
                        'severity' => $daysLeft <= 2 ? 'critical' : 'warning',
                        'count' => $daysLeft,
                    ];
                }
            }
        } else {
            $alerts[] = [
                'type' => 'subscription_expired',
                'title' => 'Subscription Expired',
                'message' => 'Your subscription has expired. Please renew to continue using all features.',
                'severity' => 'critical',
                'count' => 0,
            ];
        }

        // ── ANALYTICS ──────────────────────────────────────────────────────

        // 1 WEEK — last 7 days, one point per day
        $weekPoints = $this->buildWeekAnalytics();

        // 1 MONTH — last 30 days (rolling), one point per day
        $monthPoints = $this->buildMonthAnalytics();

        // 1 YEAR — last 12 months, one point per month
        $yearPoints = $this->buildYearAnalytics();

        return response()->json([
            'success' => true,
            'delivery_partner_enabled' => SubscriptionModuleService::isDeliveryPartnerEnabled($storeId),
            'today' => [
                'revenue' => $todayRevenue,
                'order_count' => $todayOrderCount,
                'avg_order_value' => $avgOrderValue,
            ],
            'alerts' => $alerts,
            'analytics' => [
                'week' => $weekPoints,
                'month' => $monthPoints,
                'year' => $yearPoints,
            ],
        ]);
    }

    /**
     * Sample dashboard response with hardcoded dummy data — for Flutter UI development.
     *
     * GET /mdaddy/v1/dashboard/sample
     */
    public function sampleIndex(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'today' => [
                'revenue' => 18450.00,
                'order_count' => 34,
                'avg_order_value' => 542.65,
            ],
            'alerts' => [
                ['type' => 'out_of_stock',        'title' => 'Out of Stock',          'message' => '3 products are out of stock.',                              'severity' => 'critical', 'count' => 3],
                ['type' => 'low_stock',            'title' => 'Low Stock',             'message' => '8 products are running low on stock.',                      'severity' => 'warning',  'count' => 8],
                ['type' => 'pending_orders',       'title' => 'Pending Orders',        'message' => '5 orders are waiting to be confirmed.',                     'severity' => 'warning',  'count' => 5],
                ['type' => 'processing_orders',    'title' => 'Processing Orders',     'message' => '2 orders are currently being processed.',                   'severity' => 'info',     'count' => 2],
                ['type' => 'pending_returns',      'title' => 'Pending Returns',       'message' => '1 return request is awaiting approval.',                    'severity' => 'warning',  'count' => 1],
                ['type' => 'subscription_expiring', 'title' => 'Subscription Expiring', 'message' => 'Your subscription expires in 5 days. Renew now to avoid interruption.', 'severity' => 'warning', 'count' => 5],
            ],
            'analytics' => [
                'week' => [
                    'points' => [
                        ['x' => 'Sun 23', 'y' => 4200.00,  'orders' => 8],
                        ['x' => 'Mon 24', 'y' => 6750.50,  'orders' => 12],
                        ['x' => 'Tue 25', 'y' => 3100.00,  'orders' => 6],
                        ['x' => 'Wed 26', 'y' => 8900.75,  'orders' => 17],
                        ['x' => 'Thu 27', 'y' => 5600.00,  'orders' => 10],
                        ['x' => 'Fri 28', 'y' => 11200.00, 'orders' => 21],
                        ['x' => 'Sat 29', 'y' => 18450.00, 'orders' => 34],
                    ],
                    'total_revenue' => 58201.25,
                    'total_orders' => 108,
                ],
                'month' => [
                    'points' => [
                        ['x' => '28 Feb', 'y' => 3200.00,  'orders' => 6],
                        ['x' => '01 Mar', 'y' => 5400.00,  'orders' => 10],
                        ['x' => '02 Mar', 'y' => 4100.00,  'orders' => 8],
                        ['x' => '03 Mar', 'y' => 7800.00,  'orders' => 15],
                        ['x' => '04 Mar', 'y' => 6200.00,  'orders' => 12],
                        ['x' => '05 Mar', 'y' => 9100.00,  'orders' => 18],
                        ['x' => '06 Mar', 'y' => 4500.00,  'orders' => 9],
                        ['x' => '07 Mar', 'y' => 3900.00,  'orders' => 7],
                        ['x' => '08 Mar', 'y' => 11200.00, 'orders' => 22],
                        ['x' => '09 Mar', 'y' => 8700.00,  'orders' => 16],
                        ['x' => '10 Mar', 'y' => 6600.00,  'orders' => 13],
                        ['x' => '29 Mar', 'y' => 18450.00, 'orders' => 34],
                    ],
                    'total_revenue' => 245800.00,
                    'total_orders' => 478,
                ],
                'year' => [
                    'points' => [
                        ['x' => 'Apr 2025', 'y' => 142000.00, 'orders' => 280],
                        ['x' => 'May 2025', 'y' => 168000.00, 'orders' => 330],
                        ['x' => 'Jun 2025', 'y' => 135000.00, 'orders' => 265],
                        ['x' => 'Jul 2025', 'y' => 190000.00, 'orders' => 375],
                        ['x' => 'Aug 2025', 'y' => 175000.00, 'orders' => 345],
                        ['x' => 'Sep 2025', 'y' => 158000.00, 'orders' => 310],
                        ['x' => 'Oct 2025', 'y' => 210000.00, 'orders' => 415],
                        ['x' => 'Nov 2025', 'y' => 245000.00, 'orders' => 480],
                        ['x' => 'Dec 2025', 'y' => 312000.00, 'orders' => 615],
                        ['x' => 'Jan 2026', 'y' => 198000.00, 'orders' => 390],
                        ['x' => 'Feb 2026', 'y' => 172000.00, 'orders' => 340],
                        ['x' => 'Mar 2026', 'y' => 245800.00, 'orders' => 478],
                    ],
                    'total_revenue' => 2350800.00,
                    'total_orders' => 4623,
                ],
            ],
        ]);
    }

    // ── Private helpers ────────────────────────────────────────────────────

    /**
     * Last 7 days — x = "Mon 24", y = revenue, orders = count
     */
    private function buildWeekAnalytics(): array
    {
        $rows = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->select(
                DB::raw('DATE(created_at) as date'),
                DB::raw('SUM(CASE WHEN status IN ("COMPLETED","PROCESSING") THEN total_amount ELSE 0 END) as revenue'),
                DB::raw('COUNT(*) as orders')
            )
            ->where('created_at', '>=', Carbon::now()->subDays(6)->startOfDay())
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->keyBy('date');

        $points = collect(range(6, 0))->map(function (int $ago) use ($rows) {
            $d = Carbon::now()->subDays($ago);
            $key = $d->format('Y-m-d');
            $row = $rows->get($key);

            return [
                'x' => $d->format('D d'),   // e.g. "Mon 24"
                'y' => (float) ($row->revenue ?? 0),
                'orders' => (int) ($row->orders ?? 0),
            ];
        })->values()->all();

        return [
            'points' => $points,
            'total_revenue' => (float) array_sum(array_column($points, 'y')),
            'total_orders' => (int) array_sum(array_column($points, 'orders')),
        ];
    }

    /**
     * Last 30 days (rolling) — x = "24 Mar", y = revenue, orders = count
     */
    private function buildMonthAnalytics(): array
    {
        $rows = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->select(
                DB::raw('DATE(created_at) as date'),
                DB::raw('SUM(CASE WHEN status IN ("COMPLETED","PROCESSING") THEN total_amount ELSE 0 END) as revenue'),
                DB::raw('COUNT(*) as orders')
            )
            ->where('created_at', '>=', Carbon::now()->subDays(29)->startOfDay())
            ->groupBy('date')
            ->orderBy('date')
            ->get()
            ->keyBy('date');

        $points = collect(range(29, 0))->map(function (int $ago) use ($rows) {
            $d = Carbon::now()->subDays($ago);
            $key = $d->format('Y-m-d');
            $row = $rows->get($key);

            return [
                'x' => $d->format('d M'),   // e.g. "24 Mar"
                'y' => (float) ($row->revenue ?? 0),
                'orders' => (int) ($row->orders ?? 0),
            ];
        })->values()->all();

        return [
            'points' => $points,
            'total_revenue' => (float) array_sum(array_column($points, 'y')),
            'total_orders' => (int) array_sum(array_column($points, 'orders')),
        ];
    }

    /**
     * Last 12 months — x = "Mar 2026", y = revenue, orders = count
     */
    private function buildYearAnalytics(): array
    {
        $rows = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->select(
                DB::raw('DATE_FORMAT(created_at, "%Y-%m") as month'),
                DB::raw('SUM(CASE WHEN status IN ("COMPLETED","PROCESSING") THEN total_amount ELSE 0 END) as revenue'),
                DB::raw('COUNT(*) as orders')
            )
            ->where('created_at', '>=', Carbon::now()->subMonths(11)->startOfMonth())
            ->groupBy('month')
            ->orderBy('month')
            ->get()
            ->keyBy('month');

        $points = collect(range(11, 0))->map(function (int $ago) use ($rows) {
            $m = Carbon::now()->subMonths($ago);
            $key = $m->format('Y-m');
            $row = $rows->get($key);

            return [
                'x' => $m->format('M Y'),   // e.g. "Mar 2026"
                'y' => (float) ($row->revenue ?? 0),
                'orders' => (int) ($row->orders ?? 0),
            ];
        })->values()->all();

        return [
            'points' => $points,
            'total_revenue' => (float) array_sum(array_column($points, 'y')),
            'total_orders' => (int) array_sum(array_column($points, 'orders')),
        ];
    }
}
