<?php

namespace App\Http\Controllers\Mdaddy;

use App\Services\GstService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends BaseController
{
    public function __construct(private GstService $gstService) {}

    // ─── GET /mdaddy/v1/reports/profit-loss ──────────────────────────────────
    // Query params: from (YYYY-MM-DD), to (YYYY-MM-DD)
    public function profitLoss(Request $request)
    {
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to',   now()->toDateString());

        $revenue = (float) DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->where('status', '!=', 'CANCELLED')
            ->sum('total_amount');

        $purchasesTotal = (float) DB::table('purchases')
            ->whereBetween('purchase_date', [$from, $to])
            ->sum('total_amount');

        $totalExpenses = (float) DB::table('expenses')
            ->whereBetween('expense_date', [$from, $to])
            ->sum('amount');

        $grossProfit = $revenue - $purchasesTotal;
        $netProfit   = $grossProfit - $totalExpenses;

        $byMonthRevenue = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->where('status', '!=', 'CANCELLED')
            ->selectRaw('DATE_FORMAT(created_at, "%Y-%m") as month, SUM(total_amount) as revenue, COUNT(*) as orders')
            ->groupByRaw('DATE_FORMAT(created_at, "%Y-%m")')
            ->orderBy('month')
            ->get()
            ->keyBy('month');

        $byMonthPurchases = DB::table('purchases')
            ->whereBetween('purchase_date', [$from, $to])
            ->selectRaw('DATE_FORMAT(purchase_date, "%Y-%m") as month, SUM(total_amount) as purchases')
            ->groupByRaw('DATE_FORMAT(purchase_date, "%Y-%m")')
            ->get()
            ->keyBy('month');

        $byMonthExpenses = DB::table('expenses')
            ->whereBetween('expense_date', [$from, $to])
            ->selectRaw('DATE_FORMAT(expense_date, "%Y-%m") as month, SUM(amount) as expenses')
            ->groupByRaw('DATE_FORMAT(expense_date, "%Y-%m")')
            ->get()
            ->keyBy('month');

        // Merge all months from all three sources
        $allMonths = collect($byMonthRevenue->keys())
            ->merge($byMonthPurchases->keys())
            ->merge($byMonthExpenses->keys())
            ->unique()
            ->sort()
            ->values();

        $byMonth = $allMonths->map(function ($month) use ($byMonthRevenue, $byMonthPurchases, $byMonthExpenses) {
            $revenue   = (float) ($byMonthRevenue->get($month)?->revenue ?? 0);
            $purchases = (float) ($byMonthPurchases->get($month)?->purchases ?? 0);
            $expenses  = (float) ($byMonthExpenses->get($month)?->expenses ?? 0);

            return [
                'month'        => $month,
                'revenue'      => $revenue,
                'orders'       => (int) ($byMonthRevenue->get($month)?->orders ?? 0),
                'purchases'    => $purchases,
                'expenses'     => $expenses,
                'gross_profit' => $revenue - $purchases,
                'net_profit'   => $revenue - $purchases - $expenses,
            ];
        })->values();

        return response()->json([
            'from'            => $from,
            'to'              => $to,
            'revenue'         => $revenue,
            'purchases_total' => $purchasesTotal,
            'total_expenses'  => $totalExpenses,
            'gross_profit'    => $grossProfit,
            'net_profit'      => $netProfit,
            'by_month'        => $byMonth,
        ]);
    }

    // ─── GET /mdaddy/v1/reports/tax ──────────────────────────────────────────
    // Query params: from (YYYY-MM-DD), to (YYYY-MM-DD)
    public function tax(Request $request)
    {
        $from = $request->input('from', now()->startOfMonth()->toDateString());
        $to   = $request->input('to',   now()->toDateString());

        // Sales GST summary (GSTR-1 style) — grouped by supply type
        $salesGst = $this->gstService->salesGstSummary($from, $to, $this->storeId());

        // Purchase GST summary (GSTR-2 style) — grouped by supply type
        $purchaseGst = $this->gstService->purchaseGstSummary($from, $to, $this->storeId());

        // Sales GST row-level (paginated)
        $salesRows = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->whereNotNull('cgst_amount')
            ->select(
                'id',
                'order_no as order_number',
                DB::raw('DATE(created_at) as date'),
                'total_amount',
                'cgst_amount',
                'sgst_amount',
                'igst_amount',
                'supply_type',
                'customer_gstin'
            )
            ->orderByDesc('created_at')
            ->paginate(50);

        // Totals across all supply types
        $salesTotals = [
            'total_cgst'      => (float) collect($salesGst)->sum(fn($r) => (float) ($r->total_cgst ?? 0)),
            'total_sgst'      => (float) collect($salesGst)->sum(fn($r) => (float) ($r->total_sgst ?? 0)),
            'total_igst'      => (float) collect($salesGst)->sum(fn($r) => (float) ($r->total_igst ?? 0)),
            'invoice_count'   => (int)   collect($salesGst)->sum(fn($r) => (int)   ($r->invoice_count ?? 0)),
        ];

        $purchaseTotals = [
            'total_taxable'   => (float) collect($purchaseGst)->sum(fn($r) => (float) ($r->total_taxable ?? 0)),
            'total_cgst'      => (float) collect($purchaseGst)->sum(fn($r) => (float) ($r->total_cgst ?? 0)),
            'total_sgst'      => (float) collect($purchaseGst)->sum(fn($r) => (float) ($r->total_sgst ?? 0)),
            'total_igst'      => (float) collect($purchaseGst)->sum(fn($r) => (float) ($r->total_igst ?? 0)),
            'total_tax'       => (float) collect($purchaseGst)->sum(fn($r) => (float) ($r->total_tax ?? 0)),
        ];

        return response()->json([
            'from'             => $from,
            'to'               => $to,
            'sales_gst'        => $salesGst,
            'sales_totals'     => $salesTotals,
            'purchase_gst'     => $purchaseGst,
            'purchase_totals'  => $purchaseTotals,
            'sales_rows'       => $salesRows,
        ]);
    }

    // ─── GET /mdaddy/v1/reports/ledger/customers ─────────────────────────────
    // Query params: from, to, customer_id (required), page
    public function customerLedger(Request $request)
    {
        $from       = $request->input('from', now()->startOfMonth()->toDateString());
        $to         = $request->input('to',   now()->toDateString());
        $customerId = $request->input('customer_id');

        // Customer list (for picker)
        $customers = DB::table('users')
            ->where('role', 'customer')
            ->where('store_id', $this->storeId())
            ->select('id', 'name', 'phone', 'email')
            ->orderBy('name')
            ->get();

        if (!$customerId) {
            return response()->json([
                'from'      => $from,
                'to'        => $to,
                'customers' => $customers,
                'customer'  => null,
                'entries'   => [],
                'balance'   => null,
            ]);
        }

        $customer = DB::table('users')->where('id', $customerId)->first();

        if (!$customer) {
            return response()->json(['message' => 'Customer not found.'], 404);
        }

        $entries = DB::table('customer_ledger')
            ->where('user_id', $customerId)
            ->whereBetween(DB::raw('DATE(transaction_date)'), [$from, $to])
            ->orderBy('transaction_date')
            ->orderBy('id')
            ->get()
            ->map(fn($e) => [
                'id'             => $e->id,
                'type'           => $e->type,
                'reference_type' => $e->reference_type,
                'reference_id'   => $e->reference_id,
                'transaction_date'=> $e->transaction_date,
                'debit'          => (float) $e->debit,
                'credit'         => (float) $e->credit,
                'balance'        => (float) $e->balance,
                'description'    => $e->description,
                'payment_method' => $e->payment_method,
            ]);

        $balance = (float) (DB::table('customer_ledger')
            ->where('user_id', $customerId)
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->value('balance') ?? 0);

        return response()->json([
            'from'      => $from,
            'to'        => $to,
            'customers' => $customers,
            'customer'  => $customer,
            'entries'   => $entries,
            'balance'   => $balance,
        ]);
    }

    // ─── GET /mdaddy/v1/reports/ledger/suppliers ─────────────────────────────
    // Query params: from, to, party_id (required), page
    public function supplierLedger(Request $request)
    {
        $from    = $request->input('from', now()->startOfMonth()->toDateString());
        $to      = $request->input('to',   now()->toDateString());
        $partyId = $request->input('party_id');

        // Party list (for picker)
        $parties = DB::table('parties')
            ->where('is_active', true)
            ->select('id', 'name', 'phone', 'type')
            ->orderBy('name')
            ->get();

        if (!$partyId) {
            return response()->json([
                'from'    => $from,
                'to'      => $to,
                'parties' => $parties,
                'party'   => null,
                'entries' => [],
                'balance' => null,
            ]);
        }

        $party = DB::table('parties')->where('id', $partyId)->first();

        if (!$party) {
            return response()->json(['message' => 'Party not found.'], 404);
        }

        $entries = DB::table('party_ledger')
            ->where('party_id', $partyId)
            ->whereBetween(DB::raw('DATE(transaction_date)'), [$from, $to])
            ->orderBy('transaction_date')
            ->orderBy('id')
            ->get()
            ->map(fn($e) => [
                'id'              => $e->id,
                'type'            => $e->type,
                'reference_type'  => $e->reference_type,
                'reference_id'    => $e->reference_id,
                'transaction_date'=> $e->transaction_date,
                'debit'           => (float) $e->debit,
                'credit'          => (float) $e->credit,
                'balance'         => (float) $e->balance,
                'description'     => $e->description,
                'payment_method'  => $e->payment_method,
            ]);

        $balance = (float) (DB::table('party_ledger')
            ->where('party_id', $partyId)
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->value('balance') ?? 0);

        return response()->json([
            'from'    => $from,
            'to'      => $to,
            'parties' => $parties,
            'party'   => $party,
            'entries' => $entries,
            'balance' => $balance,
        ]);
    }
}
