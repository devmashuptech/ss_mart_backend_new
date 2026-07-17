<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\GstService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class ReportController extends Controller
{
    public function __construct(private GstService $gstService) {}

    // ─── 1. Sales Report ──────────────────────────────────────────────────────

    public function sales(Request $request)
    {
        $storeId = $this->storeId();
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to', now()->toDateString());

        $summary = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->where('status', '!=', 'CANCELLED')
            ->selectRaw('COUNT(*) as total_orders, SUM(total_amount) as total_revenue, SUM(cgst_amount) as total_cgst, SUM(sgst_amount) as total_sgst, SUM(igst_amount) as total_igst')
            ->first();

        $byDay = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->where('status', '!=', 'CANCELLED')
            ->selectRaw('DATE(created_at) as date, COUNT(*) as orders, SUM(total_amount) as revenue')
            ->groupByRaw('DATE(created_at)')
            ->orderBy('date')
            ->get();

        $topProducts = DB::table('online_order_items as i')
            ->join('online_orders as o', 'o.id', '=', 'i.online_order_id')
            ->join('product as p', 'p.id', '=', 'i.product_id')
            ->where('o.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(o.created_at)'), [$from, $to])
            ->whereIn('o.status', ['DELIVERED', 'SHIPPED', 'PROCESSING', 'NEW'])
            ->selectRaw('p.pname as product_name, SUM(i.quantity) as qty_sold, SUM(i.quantity * i.price) as revenue')
            ->groupBy('p.id', 'p.pname')
            ->orderByDesc('revenue')
            ->limit(10)
            ->get();

        return Inertia::render('Admin/Reports/Sales', [
            'summary'     => $summary,
            'byDay'       => $byDay,
            'topProducts' => $topProducts,
            'filters'     => compact('from', 'to'),
        ]);
    }

    // ─── 2. Purchase Report ───────────────────────────────────────────────────

    public function purchases(Request $request)
    {
        $storeId = $this->storeId();
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to', now()->toDateString());

        $summary = DB::table('purchases')
            ->where('store_id', $storeId)
            ->whereBetween('purchase_date', [$from, $to])
            ->selectRaw('COUNT(*) as total_bills, SUM(subtotal) as total_subtotal, SUM(tax_amount) as total_tax, SUM(total_amount) as total_amount, SUM(amount_paid) as total_paid, SUM(total_amount - amount_paid) as total_due')
            ->first();

        $bySupplier = DB::table('purchases as p')
            ->join('parties as s', 's.id', '=', 'p.party_id')
            ->where('p.store_id', $storeId)
            ->whereBetween('p.purchase_date', [$from, $to])
            ->selectRaw('s.name as supplier, COUNT(*) as bills, SUM(p.total_amount) as amount')
            ->groupBy('s.id', 's.name')
            ->orderByDesc('amount')
            ->limit(10)
            ->get();

        $rows = DB::table('purchases as p')
            ->join('parties as s', 's.id', '=', 'p.party_id')
            ->where('p.store_id', $storeId)
            ->whereBetween('p.purchase_date', [$from, $to])
            ->select('p.id', 'p.invoice_number', 'p.purchase_date', 's.name as supplier', 'p.total_amount', 'p.amount_paid', 'p.status')
            ->orderByDesc('p.purchase_date')
            ->paginate(50);

        return Inertia::render('Admin/Reports/Purchases', [
            'summary'    => $summary,
            'bySupplier' => $bySupplier,
            'rows'       => $rows,
            'filters'    => compact('from', 'to'),
        ]);
    }

    // ─── 3. Sale Returns Report ───────────────────────────────────────────────

    public function saleReturns(Request $request)
    {
        $storeId = $this->storeId();
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to', now()->toDateString());

        $summary = DB::table('order_returns')
            ->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')
            ->where('online_orders.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(order_returns.created_at)'), [$from, $to])
            ->selectRaw('COUNT(*) as total, COUNT(CASE WHEN order_returns.status = "REFUND_ISSUED" THEN 1 END) as total_refunded')
            ->first();

        $rows = DB::table('order_returns as r')
            ->join('online_orders as o', 'o.id', '=', 'r.online_order_id')
            ->where('o.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(r.created_at)'), [$from, $to])
            ->select('r.id', 'r.created_at', 'o.order_no as order_number', 'r.overall_note as reason', 'r.status', DB::raw('0 as refund_amount'))
            ->orderByDesc('r.created_at')
            ->paginate(50);

        return Inertia::render('Admin/Reports/SaleReturns', [
            'summary' => $summary,
            'rows'    => $rows,
            'filters' => compact('from', 'to'),
        ]);
    }

    // ─── 4. Purchase Returns Report ───────────────────────────────────────────

    public function purchaseReturns(Request $request)
    {
        $storeId = $this->storeId();
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to', now()->toDateString());

        $summary = DB::table('purchase_returns')
            ->join('purchases', 'purchase_returns.purchase_id', '=', 'purchases.id')
            ->where('purchases.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(purchase_returns.return_date)'), [$from, $to])
            ->selectRaw('COUNT(*) as total, SUM(purchase_returns.total_amount) as total_amount')
            ->first();

        $rows = DB::table('purchase_returns as pr')
            ->join('purchases as p', 'p.id', '=', 'pr.purchase_id')
            ->join('parties as s', 's.id', '=', 'p.party_id')
            ->where('p.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(pr.return_date)'), [$from, $to])
            ->select('pr.id', 'pr.return_date', 'pr.return_number', 's.name as supplier', 'pr.total_amount', 'pr.status', 'pr.reason')
            ->orderByDesc('pr.return_date')
            ->paginate(50);

        return Inertia::render('Admin/Reports/PurchaseReturns', [
            'summary' => $summary,
            'rows'    => $rows,
            'filters' => compact('from', 'to'),
        ]);
    }

    // ─── 5. Stock / Inventory Report ─────────────────────────────────────────

    public function stock(Request $request)
    {
        $storeId   = $this->storeId();
        $category  = $request->input('category');
        $lowStock  = $request->boolean('low_stock');

        $q = DB::table('product as p')
            ->leftJoin('category as c', 'c.id', '=', 'p.cid')
            ->select('p.id', 'p.pname as name', 'c.catname as category', 'p.stock',
                DB::raw('10 as min_stock_level'),
                'p.sprice as price',
                DB::raw('p.stock * p.sprice as stock_value'))
            ->where('p.store_id', $storeId)
            ->where('p.status', 1)
            ->where('p.is_weight_based', 0);

        if ($category) $q->where('c.catname', $category);
        if ($lowStock)  $q->whereRaw('p.stock <= 10');

        $products = $q->orderBy('p.pname')->paginate(100);

        $totals = DB::table('product')
            ->where('store_id', $storeId)
            ->where('status', 1)
            ->where('is_weight_based', 0)
            ->selectRaw('COUNT(*) as total_skus, SUM(stock) as total_units, SUM(stock * sprice) as total_value, SUM(CASE WHEN stock <= 10 THEN 1 ELSE 0 END) as low_stock_count')
            ->first();

        $movements = DB::table('stock_movements as m')
            ->join('product as p', 'p.id', '=', 'm.product_id')
            ->where('p.store_id', $storeId)
            ->select('m.*', 'p.pname as product_name')
            ->orderByDesc('m.created_at')
            ->limit(100)
            ->get();

        $categories = DB::table('category')->where('store_id', $storeId)->pluck('catname');

        return Inertia::render('Admin/Reports/Stock', [
            'products'   => $products,
            'totals'     => $totals,
            'movements'  => $movements,
            'categories' => $categories,
            'filters'    => compact('category', 'lowStock'),
        ]);
    }

    // ─── 6. Expense Report ────────────────────────────────────────────────────

    public function expenses(Request $request)
    {
        $storeId  = $this->storeId();
        $from     = $request->input('from', now()->startOfMonth()->toDateString());
        $to       = $request->input('to', now()->toDateString());
        $category = $request->input('category');

        $q = DB::table('expenses as e')
            ->join('expense_categories as c', 'c.id', '=', 'e.expense_category_id')
            ->where('e.store_id', $storeId)
            ->whereBetween('e.expense_date', [$from, $to]);

        if ($category) $q->where('c.name', $category);

        $rows = (clone $q)
            ->select('e.id', 'e.expense_date', 'c.name as category', 'e.amount', 'e.payment_method', 'e.description', 'e.reference')
            ->orderByDesc('e.expense_date')
            ->paginate(50);

        $byCategory = DB::table('expenses as e')
            ->join('expense_categories as c', 'c.id', '=', 'e.expense_category_id')
            ->where('e.store_id', $storeId)
            ->whereBetween('e.expense_date', [$from, $to])
            ->selectRaw('c.name as category, COUNT(*) as count, SUM(e.amount) as total')
            ->groupBy('c.id', 'c.name')
            ->orderByDesc('total')
            ->get();

        $total = $byCategory->sum('total');

        $categories = DB::table('expense_categories')->where('store_id', $storeId)->pluck('name');

        return Inertia::render('Admin/Reports/Expenses', [
            'rows'       => $rows,
            'byCategory' => $byCategory,
            'total'      => $total,
            'categories' => $categories,
            'filters'    => compact('from', 'to', 'category'),
        ]);
    }

    // ─── 7. Profit & Loss ─────────────────────────────────────────────────────

    public function profitLoss(Request $request)
    {
        $storeId = $this->storeId();
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to', now()->toDateString());

        // Revenue = total of non-cancelled sales
        $revenue = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->where('status', '!=', 'CANCELLED')
            ->sum('total_amount');

        // COGS estimated from purchases total as cost basis
        $cogs = 0;

        // Purchases total (goods cost)
        $purchasesTotal = DB::table('purchases')
            ->where('store_id', $storeId)
            ->whereBetween('purchase_date', [$from, $to])
            ->sum('total_amount') ?? 0;

        // Expenses
        $totalExpenses = DB::table('expenses')
            ->where('store_id', $storeId)
            ->whereBetween('expense_date', [$from, $to])
            ->sum('amount') ?? 0;

        // Sale returns — no monetary refund_amount column
        $refunds = 0;

        $grossProfit  = $revenue - $purchasesTotal - $refunds;
        $netProfit    = $grossProfit - $totalExpenses;

        $byMonth = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->where('status', '!=', 'CANCELLED')
            ->selectRaw('DATE_FORMAT(created_at, "%Y-%m") as month, SUM(total_amount) as revenue')
            ->groupByRaw('DATE_FORMAT(created_at, "%Y-%m")')
            ->orderBy('month')
            ->get();

        return Inertia::render('Admin/Reports/ProfitLoss', [
            'revenue'        => $revenue,
            'cogs'           => $cogs,
            'purchasesTotal' => $purchasesTotal,
            'totalExpenses'  => $totalExpenses,
            'refunds'        => $refunds,
            'grossProfit'    => $grossProfit,
            'netProfit'      => $netProfit,
            'byMonth'        => $byMonth,
            'filters'        => compact('from', 'to'),
        ]);
    }

    // ─── 8. GST Report ────────────────────────────────────────────────────────

    public function gst(Request $request)
    {
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to', now()->toDateString());

        $storeId     = $this->storeId();
        $salesGst    = $this->gstService->salesGstSummary($from, $to, $storeId);
        $purchaseGst = $this->gstService->purchaseGstSummary($from, $to, $storeId);

        $salesGstRows = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->whereNotNull('cgst_amount')
            ->select('id', 'order_no as order_number', DB::raw('DATE(created_at) as date'), 'total_amount', 'cgst_amount', 'sgst_amount', 'igst_amount', 'supply_type', 'customer_gstin')
            ->orderByDesc('created_at')
            ->paginate(50);

        return Inertia::render('Admin/Reports/GST', [
            'salesGst'    => $salesGst,
            'purchaseGst' => $purchaseGst,
            'salesGstRows'=> $salesGstRows,
            'filters'     => compact('from', 'to'),
        ]);
    }

    // ─── 9. Customer Ledger Report ────────────────────────────────────────────

    public function customerLedger(Request $request)
    {
        $from       = $request->input('from', now()->startOfMonth()->toDateString());
        $to         = $request->input('to', now()->toDateString());
        $customerId = $request->input('customer_id');

        $customers = DB::table('users')
            ->where('store_id', $this->storeId())
            ->where('role', 'customer')
            ->select('id', 'name', 'email', 'phone')
            ->orderBy('name')
            ->get();

        $entries = collect();
        $balance = null;
        $customer = null;

        if ($customerId) {
            $customer = DB::table('users')->where('store_id', $this->storeId())->where('id', $customerId)->first();
            $entries  = DB::table('customer_ledger')
                ->where('user_id', $customerId)
                ->whereBetween(DB::raw('DATE(transaction_date)'), [$from, $to])
                ->orderBy('transaction_date')
                ->orderBy('id')
                ->get();

            $balance = DB::table('customer_ledger')
                ->where('user_id', $customerId)
                ->orderByDesc('transaction_date')
                ->orderByDesc('id')
                ->value('balance');
        }

        return Inertia::render('Admin/Reports/CustomerLedger', [
            'customers' => $customers,
            'entries'   => $entries,
            'balance'   => $balance,
            'customer'  => $customer,
            'filters'   => compact('from', 'to', 'customerId'),
        ]);
    }

    // ─── 10. Supplier Ledger Report ───────────────────────────────────────────

    public function supplierLedger(Request $request)
    {
        $from     = $request->input('from', now()->startOfMonth()->toDateString());
        $to       = $request->input('to', now()->toDateString());
        $partyId  = $request->input('party_id');

        $parties = DB::table('parties')
            ->where('store_id', $this->storeId())
            ->where('is_active', true)
            ->select('id', 'name', 'phone', 'type')
            ->orderBy('name')
            ->get();

        $entries = collect();
        $balance = null;
        $party   = null;

        if ($partyId) {
            $party   = DB::table('parties')->where('store_id', $this->storeId())->where('id', $partyId)->first();
            $entries = DB::table('party_ledger')
                ->where('party_id', $partyId)
                ->whereBetween(DB::raw('DATE(transaction_date)'), [$from, $to])
                ->orderBy('transaction_date')
                ->orderBy('id')
                ->get();

            $balance = DB::table('party_ledger')
                ->where('party_id', $partyId)
                ->orderByDesc('transaction_date')
                ->orderByDesc('id')
                ->value('balance');
        }

        return Inertia::render('Admin/Reports/SupplierLedger', [
            'parties' => $parties,
            'entries' => $entries,
            'balance' => $balance,
            'party'   => $party,
            'filters' => compact('from', 'to', 'partyId'),
        ]);
    }

    // ─── 11. Business Performance Dashboard ──────────────────────────────────

    public function dashboard(Request $request)
    {
        $storeId = $this->storeId();
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to', now()->toDateString());

        $sales = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->where('status', '!=', 'CANCELLED')
            ->selectRaw('COUNT(*) as orders, SUM(total_amount) as revenue')
            ->first();

        $newCustomers = DB::table('users')
            ->where('store_id', $storeId)
            ->where('role', 'customer')
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->count();

        $purchases = DB::table('purchases')
            ->where('store_id', $storeId)
            ->whereBetween('purchase_date', [$from, $to])
            ->selectRaw('COUNT(*) as bills, SUM(total_amount) as amount')
            ->first();

        $expenses = DB::table('expenses')
            ->where('store_id', $storeId)
            ->whereBetween('expense_date', [$from, $to])
            ->sum('amount');

        $topCategories = DB::table('online_order_items as i')
            ->join('online_orders as o', 'o.id', '=', 'i.online_order_id')
            ->join('product as p', 'p.id', '=', 'i.product_id')
            ->leftJoin('category as c', 'c.id', '=', 'p.cid')
            ->where('o.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(o.created_at)'), [$from, $to])
            ->where('o.status', '!=', 'CANCELLED')
            ->selectRaw('COALESCE(c.catname, "Uncategorised") as category, SUM(i.quantity * i.price) as revenue')
            ->groupBy('c.id', 'c.catname')
            ->orderByDesc('revenue')
            ->limit(5)
            ->get();

        $revenueByDay = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->where('status', '!=', 'CANCELLED')
            ->selectRaw('DATE(created_at) as date, SUM(total_amount) as revenue, COUNT(*) as orders')
            ->groupByRaw('DATE(created_at)')
            ->orderBy('date')
            ->get();

        $ordersByStatus = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->selectRaw('status, COUNT(*) as count')
            ->groupBy('status')
            ->get();

        $loyaltyStats = DB::table('loyalty_accounts')
            ->join('users', 'users.id', '=', 'loyalty_accounts.user_id')
            ->where('users.store_id', $storeId)
            ->selectRaw('COUNT(*) as accounts, SUM(loyalty_accounts.balance) as total_points')
            ->first();

        return Inertia::render('Admin/Reports/Dashboard', [
            'sales'          => $sales,
            'newCustomers'   => $newCustomers,
            'purchases'      => $purchases,
            'expenses'       => $expenses,
            'topCategories'  => $topCategories,
            'revenueByDay'   => $revenueByDay,
            'ordersByStatus' => $ordersByStatus,
            'loyaltyStats'   => $loyaltyStats,
            'filters'        => compact('from', 'to'),
        ]);
    }

    // ─── 12. Affiliate / Referral Report ─────────────────────────────────────

    public function affiliate(Request $request)
    {
        $storeId = $this->storeId();
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to', now()->toDateString());

        $summary = DB::table('referral_transactions')
            ->join('users', 'users.id', '=', 'referral_transactions.referrer_id')
            ->where('users.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(referral_transactions.created_at)'), [$from, $to])
            ->selectRaw('COUNT(*) as total, SUM(referral_transactions.reward_value) as total_rewards')
            ->first();

        $topReferrers = DB::table('referral_transactions as t')
            ->join('users as u', 'u.id', '=', 't.referrer_id')
            ->where('u.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(t.created_at)'), [$from, $to])
            ->selectRaw('u.name, u.email, COUNT(*) as referrals, SUM(t.reward_value) as earned')
            ->groupBy('u.id', 'u.name', 'u.email')
            ->orderByDesc('referrals')
            ->limit(20)
            ->get();

        $rows = DB::table('referral_transactions as t')
            ->join('users as referrer', 'referrer.id', '=', 't.referrer_id')
            ->join('users as referred', 'referred.id', '=', 't.referred_id')
            ->where('referrer.store_id', $storeId)
            ->whereBetween(DB::raw('DATE(t.created_at)'), [$from, $to])
            ->select('t.id', 't.created_at', 'referrer.name as referrer_name', 'referred.name as referred_name', 't.reward_type', 't.reward_value', 't.status')
            ->orderByDesc('t.created_at')
            ->paginate(50);

        return Inertia::render('Admin/Reports/Affiliate', [
            'summary'      => $summary,
            'topReferrers' => $topReferrers,
            'rows'         => $rows,
            'filters'      => compact('from', 'to'),
        ]);
    }
}
