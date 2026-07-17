<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function index()
    {
        $storeId = $this->storeId();

        // Get date ranges
        $today = Carbon::today();
        $startOfMonth = Carbon::now()->startOfMonth();
        $startOfLastMonth = Carbon::now()->subMonth()->startOfMonth();
        $endOfLastMonth = Carbon::now()->subMonth()->endOfMonth();
        $last7Days = Carbon::now()->subDays(7);
        $last30Days = Carbon::now()->subDays(30);

        // Total Revenue
        $totalRevenue = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereIn('status', ['COMPLETED', 'PROCESSING'])
            ->sum('total_amount');

        // This Month Revenue
        $monthRevenue = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereIn('status', ['COMPLETED', 'PROCESSING'])
            ->where('created_at', '>=', $startOfMonth)
            ->sum('total_amount');

        // Last Month Revenue
        $lastMonthRevenue = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereIn('status', ['COMPLETED', 'PROCESSING'])
            ->whereBetween('created_at', [$startOfLastMonth, $endOfLastMonth])
            ->sum('total_amount');

        // Revenue Growth Percentage
        $revenueGrowth = $lastMonthRevenue > 0
            ? (($monthRevenue - $lastMonthRevenue) / $lastMonthRevenue) * 100
            : 0;

        // Orders Statistics
        $totalOrders = DB::table('online_orders')->where('store_id', $storeId)->count();
        $todayOrders = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereDate('created_at', $today)
            ->count();

        $monthOrders = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->where('created_at', '>=', $startOfMonth)
            ->count();

        $lastMonthOrders = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween('created_at', [$startOfLastMonth, $endOfLastMonth])
            ->count();

        $ordersGrowth = $lastMonthOrders > 0
            ? (($monthOrders - $lastMonthOrders) / $lastMonthOrders) * 100
            : 0;

        // Total Customers
        $totalCustomers = DB::table('users')->where('store_id', $storeId)->count();
        $newCustomersThisMonth = DB::table('users')
            ->where('store_id', $storeId)
            ->where('created_at', '>=', $startOfMonth)
            ->count();

        $newCustomersLastMonth = DB::table('users')
            ->where('store_id', $storeId)
            ->whereBetween('created_at', [$startOfLastMonth, $endOfLastMonth])
            ->count();

        $customersGrowth = $newCustomersLastMonth > 0
            ? (($newCustomersThisMonth - $newCustomersLastMonth) / $newCustomersLastMonth) * 100
            : 0;

        // Total Products
        $totalProducts = DB::table('product')->where('store_id', $storeId)->count();
        $activeProducts = DB::table('product')->where('store_id', $storeId)->where('status', 1)->count();
        $inactiveProducts = DB::table('product')->where('store_id', $storeId)->where('status', 0)->count();

        // Order Status Breakdown
        $ordersByStatus = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->select('status', DB::raw('count(*) as count'))
            ->groupBy('status')
            ->get()
            ->mapWithKeys(fn ($item) => [$item->status => $item->count])
            ->toArray();

        // Sales Chart â€” Weekly (last 7 days by day)
        $weeklyChartData = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->select(DB::raw('DATE(created_at) as date'), DB::raw('COUNT(*) as orders'), DB::raw('SUM(total_amount) as revenue'))
            ->where('created_at', '>=', Carbon::now()->subDays(6)->startOfDay())
            ->whereIn('status', ['COMPLETED', 'PROCESSING'])
            ->groupBy('date')->orderBy('date')->get()
            ->keyBy(fn ($r) => $r->date);
        $weeklyChartData = collect(range(6, 0))->map(function ($ago) use ($weeklyChartData) {
            $d = Carbon::now()->subDays($ago)->format('Y-m-d');
            $row = $weeklyChartData->get($d);

            return ['date' => Carbon::parse($d)->format('D'), 'orders' => (int) ($row->orders ?? 0), 'revenue' => (float) ($row->revenue ?? 0)];
        })->values();

        // Sales Chart â€” Monthly (every day of the current calendar month)
        $monthStart = Carbon::now()->startOfMonth();
        $daysInMonth = Carbon::now()->daysInMonth;
        $daysPassed = Carbon::now()->day; // 1-based, so iterate 0..(daysPassed-1)

        $salesChartRaw = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->select(DB::raw('DATE(created_at) as date'), DB::raw('COUNT(*) as orders'), DB::raw('SUM(total_amount) as revenue'))
            ->where('created_at', '>=', $monthStart)
            ->where('created_at', '<=', Carbon::now()->endOfDay())
            ->whereIn('status', ['COMPLETED', 'PROCESSING'])
            ->groupBy('date')->orderBy('date')->get()
            ->keyBy(fn ($r) => $r->date);

        $salesChartData = collect(range(0, $daysPassed - 1))->map(function ($offset) use ($monthStart, $salesChartRaw) {
            $d = $monthStart->copy()->addDays($offset)->format('Y-m-d');
            $row = $salesChartRaw->get($d);

            return [
                'date' => Carbon::parse($d)->format('d'),
                'orders' => (int) ($row->orders ?? 0),
                'revenue' => (float) ($row->revenue ?? 0),
            ];
        })->values();

        // Sales Chart â€” Yearly (last 12 months by month)
        $yearlyChartData = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->select(DB::raw('DATE_FORMAT(created_at, "%Y-%m") as month'), DB::raw('COUNT(*) as orders'), DB::raw('SUM(total_amount) as revenue'))
            ->where('created_at', '>=', Carbon::now()->subMonths(11)->startOfMonth())
            ->whereIn('status', ['COMPLETED', 'PROCESSING'])
            ->groupBy('month')->orderBy('month')->get()
            ->keyBy(fn ($r) => $r->month);
        $yearlyChartData = collect(range(11, 0))->map(function ($ago) use ($yearlyChartData) {
            $m = Carbon::now()->subMonths($ago)->format('Y-m');
            $row = $yearlyChartData->get($m);

            return ['date' => Carbon::parse($m.'-01')->format('M Y'), 'orders' => (int) ($row->orders ?? 0), 'revenue' => (float) ($row->revenue ?? 0)];
        })->values();

        // Top Selling Products
        $topProducts = DB::table('online_order_items')
            ->join('product', 'online_order_items.product_id', '=', 'product.id')
            ->join('online_orders', 'online_order_items.online_order_id', '=', 'online_orders.id')
            ->where('online_orders.store_id', $storeId)
            ->select(
                'product.pname',
                'product.pimg',
                DB::raw('SUM(online_order_items.quantity) as total_sold'),
                DB::raw('SUM(online_order_items.quantity * online_order_items.price) as revenue')
            )
            ->whereIn('online_orders.status', ['COMPLETED', 'PROCESSING'])
            ->groupBy('product.id', 'product.pname', 'product.pimg')
            ->orderBy('total_sold', 'desc')
            ->limit(5)
            ->get();

        // Recent Orders
        $recentOrders = DB::table('online_orders')
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->where('online_orders.store_id', $storeId)
            ->select(
                'online_orders.id',
                'online_orders.order_no',
                'online_orders.total_amount',
                'online_orders.status',
                'online_orders.fulfillment_type',
                'online_orders.created_at',
                'users.name as customer_name',
                'users.email as customer_email',
                'users.phone as customer_phone'
            )
            ->orderBy('online_orders.created_at', 'desc')
            ->limit(5)
            ->get();

        // Revenue by Payment Method
        $revenueByPayment = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->select('payment_method', DB::raw('SUM(total_amount) as revenue'))
            ->whereIn('status', ['COMPLETED', 'PROCESSING'])
            ->groupBy('payment_method')
            ->get()
            ->map(function ($item) {
                return [
                    'name' => $item->payment_method,
                    'value' => (float) $item->revenue,
                ];
            });

        // Low Stock Products (stock <= 10, including out-of-stock)
        $lowStockProducts = DB::table('product')
            ->where('store_id', $storeId)
            ->where('stock', '<=', 10)
            ->where('status', 1)
            ->select('id', 'pname', 'stock', 'pimg')
            ->orderBy('stock')
            ->limit(5)
            ->get();

        return Inertia::render('Admin/Dashboard/Index', [
            'stats' => [
                'revenue' => [
                    'total' => (float) $totalRevenue,
                    'month' => (float) $monthRevenue,
                    'growth' => round($revenueGrowth, 1),
                ],
                'orders' => [
                    'total' => $totalOrders,
                    'today' => $todayOrders,
                    'month' => $monthOrders,
                    'growth' => round($ordersGrowth, 1),
                ],
                'customers' => [
                    'total' => $totalCustomers,
                    'new' => $newCustomersThisMonth,
                    'growth' => round($customersGrowth, 1),
                ],
                'products' => [
                    'total' => $totalProducts,
                    'active' => $activeProducts,
                    'inactive' => $inactiveProducts,
                ],
            ],
            'ordersByStatus' => $ordersByStatus,
            'currentMonth' => Carbon::now()->format('F Y'),
            'salesChartData' => $salesChartData,
            'weeklyChartData' => $weeklyChartData,
            'yearlyChartData' => $yearlyChartData,
            'topProducts' => $topProducts,
            'recentOrders' => $recentOrders,
            'revenueByPayment' => $revenueByPayment,
            'lowStockProducts' => $lowStockProducts,
        ]);
    }
}
