<?php

namespace App\Services;

use App\Models\GstRate;
use Illuminate\Support\Facades\DB;

class GstService
{
    /**
     * Calculate CGST/SGST (intrastate) or IGST (interstate) for a given amount and rate.
     */
    public function calculate(float $taxableAmount, float $gstRate, string $supplyType = 'intrastate'): array
    {
        $total = round($taxableAmount * $gstRate / 100, 2);

        if ($supplyType === 'interstate') {
            return [
                'taxable_amount' => $taxableAmount,
                'cgst_rate'      => 0,
                'sgst_rate'      => 0,
                'igst_rate'      => $gstRate,
                'cgst_amount'    => 0,
                'sgst_amount'    => 0,
                'igst_amount'    => $total,
                'total_tax'      => $total,
            ];
        }

        $half = round($total / 2, 2);
        return [
            'taxable_amount' => $taxableAmount,
            'cgst_rate'      => $gstRate / 2,
            'sgst_rate'      => $gstRate / 2,
            'igst_rate'      => 0,
            'cgst_amount'    => $half,
            'sgst_amount'    => $total - $half,
            'igst_amount'    => 0,
            'total_tax'      => $total,
        ];
    }

    public function getActiveRates(): \Illuminate\Database\Eloquent\Collection
    {
        return GstRate::where('is_active', true)->orderBy('rate')->get();
    }

    /**
     * Record GST breakdown for a purchase item.
     */
    public function recordPurchaseGst(int $purchaseId, int $purchaseItemId, float $taxableAmount, float $gstRate, string $supplyType = 'intrastate'): void
    {
        $calc = $this->calculate($taxableAmount, $gstRate, $supplyType);

        DB::table('purchase_gst_entries')->insert([
            'purchase_id'      => $purchaseId,
            'purchase_item_id' => $purchaseItemId,
            'supply_type'      => $supplyType,
            'taxable_amount'   => $calc['taxable_amount'],
            'cgst_rate'        => $calc['cgst_rate'],
            'sgst_rate'        => $calc['sgst_rate'],
            'igst_rate'        => $calc['igst_rate'],
            'cgst_amount'      => $calc['cgst_amount'],
            'sgst_amount'      => $calc['sgst_amount'],
            'igst_amount'      => $calc['igst_amount'],
            'total_tax'        => $calc['total_tax'],
            'created_at'       => now(),
            'updated_at'       => now(),
        ]);
    }

    /**
     * Update an online_order with GST split (called after order placement).
     */
    public function applyToOrder(int $orderId, float $taxableAmount, float $gstRate, string $supplyType = 'intrastate', ?string $customerGstin = null): void
    {
        $calc = $this->calculate($taxableAmount, $gstRate, $supplyType);

        DB::table('online_orders')->where('id', $orderId)->update([
            'cgst_amount'     => $calc['cgst_amount'],
            'sgst_amount'     => $calc['sgst_amount'],
            'igst_amount'     => $calc['igst_amount'],
            'supply_type'     => $supplyType,
            'customer_gstin'  => $customerGstin,
        ]);
    }

    /**
     * Summary of GST collected (sales) in a date range — GSTR-1 style.
     */
    public function salesGstSummary(string $from, string $to, int $storeId): array
    {
        $rows = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->whereBetween('created_at', [$from . ' 00:00:00', $to . ' 23:59:59'])
            ->whereNotNull('cgst_amount')
            ->select(
                DB::raw('supply_type'),
                DB::raw('SUM(cgst_amount) as total_cgst'),
                DB::raw('SUM(sgst_amount) as total_sgst'),
                DB::raw('SUM(igst_amount) as total_igst'),
                DB::raw('COUNT(*) as invoice_count'),
            )
            ->groupBy('supply_type')
            ->get()
            ->toArray();

        return $rows;
    }

    /**
     * Summary of GST paid on purchases (GSTR-2 style).
     */
    public function purchaseGstSummary(string $from, string $to, int $storeId): array
    {
        $rows = DB::table('purchase_gst_entries as g')
            ->join('purchases as p', 'p.id', '=', 'g.purchase_id')
            ->where('p.store_id', $storeId)
            ->whereBetween('p.purchase_date', [$from, $to])
            ->select(
                'g.supply_type',
                DB::raw('SUM(g.taxable_amount) as total_taxable'),
                DB::raw('SUM(g.cgst_amount) as total_cgst'),
                DB::raw('SUM(g.sgst_amount) as total_sgst'),
                DB::raw('SUM(g.igst_amount) as total_igst'),
                DB::raw('SUM(g.total_tax) as total_tax'),
            )
            ->groupBy('g.supply_type')
            ->get()
            ->toArray();

        return $rows;
    }
}
