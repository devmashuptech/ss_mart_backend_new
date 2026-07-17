<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    /**
     * GET /reports/sales?from=&to=
     */
    public function sales(Request $request): JsonResponse
    {
        try {
            $from = $request->get('from', Carbon::now()->startOfMonth()->toDateString());
            $to   = $request->get('to', Carbon::now()->toDateString());

            $summary = DB::table('online_orders')
                ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
                ->where('status', '!=', 'CANCELLED')
                ->selectRaw('
                    COUNT(*) as total_orders,
                    SUM(total_amount) as total_revenue,
                    SUM(total_amount - COALESCE(delivery_charge, 0)) as net_sales,
                    SUM(delivery_charge) as total_delivery,
                    SUM(discount_amount) as total_discounts,
                    AVG(total_amount) as avg_order_value
                ')
                ->first();

            $byDay = DB::table('online_orders')
                ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
                ->where('status', '!=', 'CANCELLED')
                ->selectRaw('DATE(created_at) as date, COUNT(*) as orders, SUM(total_amount) as revenue')
                ->groupBy('date')
                ->orderBy('date')
                ->get()
                ->map(fn ($r) => ['date' => $r->date, 'orders' => (int) $r->orders, 'revenue' => (float) $r->revenue]);

            $byPayment = DB::table('online_orders')
                ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
                ->where('status', '!=', 'CANCELLED')
                ->selectRaw('payment_method, COUNT(*) as orders, SUM(total_amount) as revenue')
                ->groupBy('payment_method')
                ->get()
                ->map(fn ($r) => ['method' => $r->payment_method, 'orders' => (int) $r->orders, 'revenue' => (float) $r->revenue]);

            $topProducts = DB::table('online_order_items')
                ->join('online_orders', 'online_order_items.online_order_id', '=', 'online_orders.id')
                ->join('product', 'online_order_items.product_id', '=', 'product.id')
                ->whereBetween(DB::raw('DATE(online_orders.created_at)'), [$from, $to])
                ->where('online_orders.status', '!=', 'CANCELLED')
                ->selectRaw('product.id, product.pname, SUM(online_order_items.quantity) as qty_sold, SUM(online_order_items.quantity * online_order_items.price) as revenue')
                ->groupBy('product.id', 'product.pname')
                ->orderByDesc('revenue')
                ->limit(10)
                ->get();

            return response()->json([
                'success' => true,
                'data' => [
                    'from'         => $from,
                    'to'           => $to,
                    'summary'      => [
                        'total_orders'   => (int)   ($summary->total_orders ?? 0),
                        'total_revenue'  => (float) ($summary->total_revenue ?? 0),
                        'net_sales'      => (float) ($summary->net_sales ?? 0),
                        'avg_order_value'=> round((float) ($summary->avg_order_value ?? 0), 2),
                        'total_discounts'=> (float) ($summary->total_discounts ?? 0),
                        'total_delivery' => (float) ($summary->total_delivery ?? 0),
                    ],
                    'by_day'       => $byDay,
                    'by_payment'   => $byPayment,
                    'top_products' => $topProducts,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to generate sales report.'], 500);
        }
    }

    /**
     * GET /reports/stock?category_id=&low_stock=
     */
    public function stock(Request $request): JsonResponse
    {
        try {
            $query = DB::table('product')
                ->leftJoin('category', 'product.cid', '=', 'category.id')
                ->select(
                    'product.id',
                    'product.pname as name',
                    'product.Barcode as barcode',
                    'product.stock',
                    'product.unit',
                    'product.sprice as selling_price',
                    'product.pprice as purchase_price',
                    'product.status',
                    'category.catname as category_name',
                );

            if ($request->filled('category_id')) {
                $query->where('product.cid', $request->category_id);
            }

            if ($request->boolean('low_stock')) {
                $query->where('product.stock', '<=', 10);
            }

            $products = $query->orderByRaw('product.stock ASC')->paginate(50);

            $totals = DB::table('product')
                ->selectRaw('
                    COUNT(*) as total_products,
                    SUM(stock) as total_stock_units,
                    SUM(stock * sprice) as total_stock_value,
                    SUM(CASE WHEN stock <= 0 THEN 1 ELSE 0 END) as out_of_stock,
                    SUM(CASE WHEN stock > 0 AND stock <= 10 THEN 1 ELSE 0 END) as low_stock
                ')
                ->first();

            return response()->json([
                'success' => true,
                'data' => [
                    'products' => $products,
                    'totals'   => [
                        'total_products'    => (int)   ($totals->total_products ?? 0),
                        'total_stock_units' => (float) ($totals->total_stock_units ?? 0),
                        'total_stock_value' => (float) ($totals->total_stock_value ?? 0),
                        'out_of_stock'      => (int)   ($totals->out_of_stock ?? 0),
                        'low_stock'         => (int)   ($totals->low_stock ?? 0),
                    ],
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to generate stock report.'], 500);
        }
    }

    /**
     * GET /reports/expenses?from=&to=
     */
    public function expenses(Request $request): JsonResponse
    {
        try {
            $from = $request->get('from', Carbon::now()->startOfMonth()->toDateString());
            $to   = $request->get('to', Carbon::now()->toDateString());

            $byCategory = DB::table('expenses')
                ->join('expense_categories', 'expenses.expense_category_id', '=', 'expense_categories.id')
                ->whereBetween('expenses.expense_date', [$from, $to])
                ->selectRaw('expense_categories.name as category, COUNT(*) as count, SUM(expenses.amount) as total')
                ->groupBy('expense_categories.id', 'expense_categories.name')
                ->orderByDesc('total')
                ->get()
                ->map(fn ($r) => ['category' => $r->category, 'count' => (int) $r->count, 'total' => (float) $r->total]);

            $totalAmount = (float) DB::table('expenses')->whereBetween('expense_date', [$from, $to])->sum('amount');
            $totalCount  = (int)   DB::table('expenses')->whereBetween('expense_date', [$from, $to])->count();

            $byDay = DB::table('expenses')
                ->whereBetween('expense_date', [$from, $to])
                ->selectRaw('expense_date as date, SUM(amount) as amount')
                ->groupBy('expense_date')
                ->orderBy('expense_date')
                ->get()
                ->map(fn ($r) => ['date' => $r->date, 'amount' => (float) $r->amount]);

            return response()->json([
                'success' => true,
                'data' => [
                    'from'         => $from,
                    'to'           => $to,
                    'total_amount' => $totalAmount,
                    'total_count'  => $totalCount,
                    'by_category'  => $byCategory,
                    'by_day'       => $byDay,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to generate expenses report.'], 500);
        }
    }

    /**
     * GET /reports/profit-loss?from=&to=
     */
    public function profitLoss(Request $request): JsonResponse
    {
        try {
            $from = $request->get('from', Carbon::now()->startOfMonth()->toDateString());
            $to   = $request->get('to', Carbon::now()->toDateString());

            $revenue = (float) DB::table('online_orders')
                ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
                ->whereNotIn('status', ['CANCELLED'])
                ->sum('total_amount');

            $purchasesCost = (float) DB::table('purchases')
                ->whereBetween('purchase_date', [$from, $to])
                ->sum('total_amount');

            $totalExpenses = (float) DB::table('expenses')
                ->whereBetween('expense_date', [$from, $to])
                ->sum('amount');

            $grossProfit = $revenue - $purchasesCost;
            $netProfit   = $grossProfit - $totalExpenses;

            return response()->json([
                'success' => true,
                'data' => [
                    'from'            => $from,
                    'to'              => $to,
                    'revenue'         => $revenue,
                    'purchases_cost'  => $purchasesCost,
                    'gross_profit'    => $grossProfit,
                    'total_expenses'  => $totalExpenses,
                    'net_profit'      => $netProfit,
                    'profit_margin'   => $revenue > 0 ? round(($netProfit / $revenue) * 100, 2) : 0,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to generate profit-loss report.'], 500);
        }
    }

    /**
     * GET /reports/gst?from=&to=
     */
    public function gst(Request $request): JsonResponse
    {
        try {
            $from = $request->get('from', Carbon::now()->startOfMonth()->toDateString());
            $to   = $request->get('to', Carbon::now()->toDateString());

            // Sales GST — from order items
            $salesGst = DB::table('online_order_items')
                ->join('online_orders', 'online_order_items.online_order_id', '=', 'online_orders.id')
                ->whereBetween(DB::raw('DATE(online_orders.created_at)'), [$from, $to])
                ->where('online_orders.status', '!=', 'CANCELLED')
                ->selectRaw('
                    online_order_items.tax_rate as gst_rate,
                    SUM(online_order_items.quantity * online_order_items.price) as taxable_value,
                    SUM(online_order_items.tax_amount) as tax_amount
                ')
                ->groupBy('online_order_items.tax_rate')
                ->orderBy('gst_rate')
                ->get()
                ->map(fn ($r) => [
                    'gst_rate'     => (float) $r->gst_rate,
                    'taxable_value'=> (float) $r->taxable_value,
                    'tax_amount'   => (float) $r->tax_amount,
                    'cgst'         => round((float) $r->tax_amount / 2, 2),
                    'sgst'         => round((float) $r->tax_amount / 2, 2),
                ]);

            // Purchase GST — from purchase items
            $purchaseGst = DB::table('purchase_items')
                ->join('purchases', 'purchase_items.purchase_id', '=', 'purchases.id')
                ->whereBetween('purchases.purchase_date', [$from, $to])
                ->selectRaw('
                    purchase_items.tax_percent as gst_rate,
                    SUM(purchase_items.quantity * purchase_items.purchase_price) as taxable_value,
                    SUM(purchase_items.tax_amount) as tax_amount
                ')
                ->groupBy('purchase_items.tax_percent')
                ->orderBy('gst_rate')
                ->get()
                ->map(fn ($r) => [
                    'gst_rate'     => (float) $r->gst_rate,
                    'taxable_value'=> (float) $r->taxable_value,
                    'tax_amount'   => (float) $r->tax_amount,
                    'cgst'         => round((float) $r->tax_amount / 2, 2),
                    'sgst'         => round((float) $r->tax_amount / 2, 2),
                ]);

            $totalSalesTax    = $salesGst->sum('tax_amount');
            $totalPurchaseTax = $purchaseGst->sum('tax_amount');

            return response()->json([
                'success' => true,
                'data' => [
                    'from'               => $from,
                    'to'                 => $to,
                    'sales_gst'          => $salesGst,
                    'purchase_gst'       => $purchaseGst,
                    'total_sales_tax'    => (float) $totalSalesTax,
                    'total_purchase_tax' => (float) $totalPurchaseTax,
                    'net_gst_liability'  => (float) ($totalSalesTax - $totalPurchaseTax),
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to generate GST report.'], 500);
        }
    }
}
