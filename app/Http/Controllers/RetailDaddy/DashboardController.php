<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        try {
            $today            = Carbon::today();
            $startOfMonth     = Carbon::now()->startOfMonth();
            $startOfLastMonth = Carbon::now()->subMonth()->startOfMonth();
            $endOfLastMonth   = Carbon::now()->subMonth()->endOfMonth();

            // ── Revenue ─────────────────────────────────────────────────────
            $totalRevenue    = (float) DB::table('online_orders')->whereIn('status', ['COMPLETED', 'PROCESSING'])->sum('total_amount');
            $monthRevenue    = (float) DB::table('online_orders')->whereIn('status', ['COMPLETED', 'PROCESSING'])->where('created_at', '>=', $startOfMonth)->sum('total_amount');
            $lastMonthRev    = (float) DB::table('online_orders')->whereIn('status', ['COMPLETED', 'PROCESSING'])->whereBetween('created_at', [$startOfLastMonth, $endOfLastMonth])->sum('total_amount');
            $revenueGrowth   = $lastMonthRev > 0 ? round((($monthRevenue - $lastMonthRev) / $lastMonthRev) * 100, 1) : 0;

            // ── Orders ──────────────────────────────────────────────────────
            $totalOrders     = DB::table('online_orders')->count();
            $todayOrders     = DB::table('online_orders')->whereDate('created_at', $today)->count();
            $monthOrders     = DB::table('online_orders')->where('created_at', '>=', $startOfMonth)->count();
            $lastMonthOrders = DB::table('online_orders')->whereBetween('created_at', [$startOfLastMonth, $endOfLastMonth])->count();
            $ordersGrowth    = $lastMonthOrders > 0 ? round((($monthOrders - $lastMonthOrders) / $lastMonthOrders) * 100, 1) : 0;

            // ── Customers ───────────────────────────────────────────────────
            $totalCustomers     = DB::table('users')->where('role', 'customer')->count();
            $newThisMonth       = DB::table('users')->where('role', 'customer')->where('created_at', '>=', $startOfMonth)->count();
            $newLastMonth       = DB::table('users')->where('role', 'customer')->whereBetween('created_at', [$startOfLastMonth, $endOfLastMonth])->count();
            $customersGrowth    = $newLastMonth > 0 ? round((($newThisMonth - $newLastMonth) / $newLastMonth) * 100, 1) : 0;

            // ── Products ────────────────────────────────────────────────────
            $totalProducts  = DB::table('product')->count();
            $activeProducts = DB::table('product')->where('status', 1)->count();

            // ── Orders by status ────────────────────────────────────────────
            $ordersByStatus = DB::table('online_orders')
                ->select('status', DB::raw('count(*) as count'))
                ->groupBy('status')
                ->get()
                ->mapWithKeys(fn ($r) => [$r->status => $r->count])
                ->toArray();

            // ── Weekly chart (last 7 days) ───────────────────────────────────
            $weeklyRaw = DB::table('online_orders')
                ->select(DB::raw('DATE(created_at) as date'), DB::raw('COUNT(*) as orders'), DB::raw('SUM(total_amount) as revenue'))
                ->where('created_at', '>=', Carbon::now()->subDays(6)->startOfDay())
                ->whereIn('status', ['COMPLETED', 'PROCESSING'])
                ->groupBy('date')->orderBy('date')->get()->keyBy('date');

            $weeklyChart = collect(range(6, 0))->map(function ($ago) use ($weeklyRaw) {
                $d   = Carbon::now()->subDays($ago)->format('Y-m-d');
                $row = $weeklyRaw->get($d);
                return ['date' => Carbon::parse($d)->format('D'), 'orders' => (int) ($row->orders ?? 0), 'revenue' => (float) ($row->revenue ?? 0)];
            })->values();

            // ── Monthly chart (days of this month) ───────────────────────────
            $monthlyRaw = DB::table('online_orders')
                ->select(DB::raw('DATE(created_at) as date'), DB::raw('COUNT(*) as orders'), DB::raw('SUM(total_amount) as revenue'))
                ->where('created_at', '>=', $startOfMonth)
                ->where('created_at', '<=', Carbon::now()->endOfDay())
                ->whereIn('status', ['COMPLETED', 'PROCESSING'])
                ->groupBy('date')->orderBy('date')->get()->keyBy('date');

            $daysPassed  = Carbon::now()->day;
            $monthlyChart = collect(range(0, $daysPassed - 1))->map(function ($offset) use ($startOfMonth, $monthlyRaw) {
                $d   = $startOfMonth->copy()->addDays($offset)->format('Y-m-d');
                $row = $monthlyRaw->get($d);
                return ['date' => Carbon::parse($d)->format('d'), 'orders' => (int) ($row->orders ?? 0), 'revenue' => (float) ($row->revenue ?? 0)];
            })->values();

            // ── Top products ─────────────────────────────────────────────────
            $topProducts = DB::table('online_order_items')
                ->join('product', 'online_order_items.product_id', '=', 'product.id')
                ->join('online_orders', 'online_order_items.online_order_id', '=', 'online_orders.id')
                ->select('product.pname', 'product.pimg', DB::raw('SUM(online_order_items.quantity) as total_sold'), DB::raw('SUM(online_order_items.quantity * online_order_items.price) as revenue'))
                ->whereIn('online_orders.status', ['COMPLETED', 'PROCESSING'])
                ->groupBy('product.id', 'product.pname', 'product.pimg')
                ->orderByDesc('total_sold')
                ->limit(5)
                ->get()
                ->map(fn ($p) => [
                    'pname'      => $p->pname,
                    'pimg'       => $p->pimg,
                    'total_sold' => (float) $p->total_sold,
                    'revenue'    => (float) $p->revenue,
                ]);

            // ── Recent orders ─────────────────────────────────────────────────
            $recentOrders = DB::table('online_orders')
                ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
                ->select('online_orders.id', 'online_orders.order_no', 'online_orders.total_amount', 'online_orders.status', 'online_orders.created_at', 'users.name as customer_name', 'users.phone as customer_phone')
                ->orderByDesc('online_orders.created_at')
                ->limit(5)
                ->get()
                ->map(fn ($o) => [
                    'id'            => $o->id,
                    'order_no'      => $o->order_no,
                    'total_amount'  => (float) $o->total_amount,
                    'status'        => $o->status,
                    'customer_name' => $o->customer_name,
                    'customer_phone'=> $o->customer_phone,
                    'created_at'    => $o->created_at,
                ]);

            // ── Revenue by payment ────────────────────────────────────────────
            $revenueByPayment = DB::table('online_orders')
                ->select('payment_method', DB::raw('SUM(total_amount) as revenue'))
                ->whereIn('status', ['COMPLETED', 'PROCESSING'])
                ->groupBy('payment_method')
                ->get()
                ->map(fn ($r) => ['name' => $r->payment_method, 'value' => (float) $r->revenue]);

            // ── Low stock ─────────────────────────────────────────────────────
            $lowStock = DB::table('product')
                ->where('stock', '<=', 10)
                ->where('status', 1)
                ->select('id', 'pname', 'stock', 'pimg')
                ->orderBy('stock')
                ->limit(5)
                ->get()
                ->map(fn ($p) => ['id' => $p->id, 'pname' => $p->pname, 'stock' => (int) $p->stock, 'pimg' => $p->pimg]);

            return response()->json([
                'success' => true,
                'data' => [
                    'stats' => [
                        'revenue'   => ['total' => $totalRevenue, 'month' => $monthRevenue, 'growth' => $revenueGrowth],
                        'orders'    => ['total' => $totalOrders, 'today' => $todayOrders, 'month' => $monthOrders, 'growth' => $ordersGrowth],
                        'customers' => ['total' => $totalCustomers, 'new' => $newThisMonth, 'growth' => $customersGrowth],
                        'products'  => ['total' => $totalProducts, 'active' => $activeProducts],
                    ],
                    'orders_by_status'   => $ordersByStatus,
                    'current_month'      => Carbon::now()->format('F Y'),
                    'weekly_chart'       => $weeklyChart,
                    'monthly_chart'      => $monthlyChart,
                    'top_products'       => $topProducts,
                    'recent_orders'      => $recentOrders,
                    'revenue_by_payment' => $revenueByPayment,
                    'low_stock_products' => $lowStock,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load dashboard.'], 500);
        }
    }
}
