<?php

namespace App\Services;

use App\Models\Purchase;
use App\Models\PurchaseItem;
use App\Models\PurchasePayment;
use App\Models\PurchaseReturn;
use App\Models\PurchaseReturnItem;
use Illuminate\Support\Facades\DB;

class PurchaseService
{
    public function createPurchase(array $data, array $items): Purchase
    {
        return DB::transaction(function () use ($data, $items) {
            $data['invoice_number'] = $this->generateInvoiceNumber();
            $data['created_by']     = auth()->id();

            // Normalize nullable numeric fields to avoid NOT NULL constraint violations
            $data['discount_amount'] = $data['discount_amount'] ?? 0;
            $data['amount_paid']     = $data['amount_paid'] ?? 0;

            // Calculate totals
            $subtotal       = 0;
            $taxAmount      = 0;
            $discountAmount = $data['discount_amount'];

            $purchase = Purchase::create($data + [
                'subtotal'      => 0,
                'tax_amount'    => 0,
                'total_amount'  => 0,
                'balance_due'   => 0,
            ]);

            foreach ($items as $item) {
                $lineTotal  = ($item['quantity'] * $item['purchase_price']);
                $lineTax    = $lineTotal * ($item['tax_percent'] / 100);
                $lineNet    = $lineTotal + $lineTax - ($lineTotal * ($item['discount_percent'] / 100));

                $variantId = !empty($item['variant_id']) ? (int) $item['variant_id'] : null;
                $warehouseId = !empty($item['warehouse_id']) ? (int) $item['warehouse_id'] : (!empty($data['warehouse_id']) ? (int) $data['warehouse_id'] : null);

                PurchaseItem::create([
                    'purchase_id'      => $purchase->id,
                    'product_id'       => $item['product_id'] ?? null,
                    'variant_id'       => $variantId,
                    'warehouse_id'     => $warehouseId,
                    'product_name'     => $item['product_name'],
                    'sku'              => $item['sku'] ?? null,
                    'hsn_code'         => $item['hsn_code'] ?? null,
                    'quantity'         => $item['quantity'],
                    'unit'             => $item['unit'] ?? null,
                    'purchase_price'   => $item['purchase_price'],
                    'selling_price'    => $item['selling_price'] ?? null,
                    'mrp'              => !empty($item['mrp']) ? $item['mrp'] : null,
                    'discount_percent' => $item['discount_percent'] ?? 0,
                    'tax_percent'      => $item['tax_percent'] ?? 0,
                    'tax_amount'       => $lineTax,
                    'total'            => $lineNet,
                ]);

                // Update product/variant stock via InventoryService (handles stock_movements too)
                if (!empty($item['product_id'])) {
                    app(InventoryService::class)->record(
                        (int) $item['product_id'],
                        $variantId,
                        'purchase_in',
                        (float) $item['quantity'],
                        'purchases',
                        $purchase->id,
                        'Purchase: ' . $purchase->invoice_number,
                        null,
                        $warehouseId
                    );
                }

                $subtotal  += $lineTotal;
                $taxAmount += $lineTax;
            }

            $totalAmount = $subtotal + $taxAmount - $discountAmount;
            $balanceDue  = $totalAmount - ($data['amount_paid'] ?? 0);

            $purchase->update([
                'subtotal'       => $subtotal,
                'tax_amount'     => $taxAmount,
                'total_amount'   => $totalAmount,
                'balance_due'    => $balanceDue,
                'payment_status' => $this->resolvePaymentStatus($totalAmount, $data['amount_paid'] ?? 0),
            ]);

            // Write to party ledger
            app(LedgerService::class)->recordPartyEntry(
                $purchase->party_id,
                'purchase',
                $totalAmount,
                0,
                'purchases',
                $purchase->id,
                'Purchase Invoice: ' . $purchase->invoice_number
            );

            return $purchase;
        });
    }

    public function recordPayment(Purchase $purchase, array $data): PurchasePayment
    {
        return DB::transaction(function () use ($purchase, $data) {
            $payment = PurchasePayment::create([
                'purchase_id'    => $purchase->id,
                'amount'         => $data['amount'],
                'payment_date'   => $data['payment_date'],
                'payment_method' => $data['payment_method'],
                'reference'      => $data['reference'] ?? null,
                'notes'          => $data['notes'] ?? null,
                'recorded_by'    => auth()->id(),
            ]);

            $newPaid    = $purchase->amount_paid + $data['amount'];
            $newBalance = $purchase->total_amount - $newPaid;

            $purchase->update([
                'amount_paid'    => $newPaid,
                'balance_due'    => $newBalance,
                'payment_status' => $this->resolvePaymentStatus($purchase->total_amount, $newPaid),
            ]);

            // Deduct from party ledger (we paid)
            app(LedgerService::class)->recordPartyEntry(
                $purchase->party_id,
                'payment_made',
                0,
                $data['amount'],
                'purchase_payments',
                $payment->id,
                'Payment: ' . ($data['reference'] ?? $data['payment_method'])
            );

            return $payment;
        });
    }

    public function createReturn(Purchase $purchase, array $data, array $items): PurchaseReturn
    {
        return DB::transaction(function () use ($purchase, $data, $items) {
            $totalAmount = array_sum(array_column($items, 'total'));

            $return = PurchaseReturn::create([
                'return_number'       => $this->generateReturnNumber(),
                'purchase_id'         => $purchase->id,
                'party_id'            => $purchase->party_id,
                'return_date'         => $data['return_date'],
                'total_amount'        => $totalAmount,
                'reason'              => $data['reason'] ?? null,
                'status'              => 'approved',
                'credit_note_number'  => $this->generateCreditNoteNumber(),
                'created_by'          => auth()->id(),
            ]);

            foreach ($items as $item) {
                PurchaseReturnItem::create([
                    'purchase_return_id' => $return->id,
                    'purchase_item_id'   => $item['purchase_item_id'] ?? null,
                    'product_id'         => $item['product_id'] ?? null,
                    'variant_id'         => !empty($item['variant_id']) ? (int) $item['variant_id'] : null,
                    'product_name'       => $item['product_name'],
                    'quantity'           => $item['quantity'],
                    'purchase_price'     => $item['purchase_price'],
                    'total'              => $item['total'],
                ]);

                // Immediately deduct from variant or product stock
                if (!empty($item['product_id'])) {
                    $variantId = !empty($item['variant_id']) ? (int) $item['variant_id'] : null;
                    app(InventoryService::class)->record(
                        (int) $item['product_id'],
                        $variantId,
                        'purchase_return_out',
                        (float) $item['quantity'],
                        'purchase_returns',
                        $return->id,
                        'Purchase Return: ' . $return->return_number
                    );
                }
            }

            // Record party ledger credit (supplier owes us)
            app(LedgerService::class)->recordPartyEntry(
                $purchase->party_id,
                'purchase_return',
                $totalAmount,
                0,
                'purchase_returns',
                $return->id,
                'Purchase Return: ' . $return->return_number
            );

            return $return;
        });
    }

    public function approveReturn(PurchaseReturn $return): void
    {
        // Guard: already approved — stock was deducted at creation
        if ($return->status === 'approved') {
            return;
        }

        DB::transaction(function () use ($return) {
            $return->update(['status' => 'approved', 'credit_note_number' => $this->generateCreditNoteNumber()]);

            foreach ($return->items as $item) {
                if ($item->product_id) {
                    app(InventoryService::class)->record(
                        (int) $item->product_id,
                        $item->variant_id ? (int) $item->variant_id : null,
                        'purchase_return_out',
                        (float) $item->quantity,
                        'purchase_returns',
                        $return->id,
                        'Purchase Return: ' . $return->return_number
                    );
                }
            }

            // Record party ledger credit (supplier owes us)
            app(LedgerService::class)->recordPartyEntry(
                $return->party_id,
                'purchase_return',
                $return->total_amount,
                0,
                'purchase_returns',
                $return->id,
                'Purchase Return: ' . $return->return_number
            );
        });
    }

    private function resolvePaymentStatus(float $total, float $paid): string
    {
        if ($paid <= 0) return 'unpaid';
        if ($paid >= $total) return 'paid';
        return 'partial';
    }

    private function generateInvoiceNumber(): string
    {
        $last = Purchase::latest('id')->value('id') ?? 0;
        return 'PUR-' . str_pad($last + 1, 5, '0', STR_PAD_LEFT);
    }

    private function generateReturnNumber(): string
    {
        $last = PurchaseReturn::latest('id')->value('id') ?? 0;
        return 'PRN-' . str_pad($last + 1, 5, '0', STR_PAD_LEFT);
    }

    private function generateCreditNoteNumber(): string
    {
        return 'CN-PUR-' . str_pad(PurchaseReturn::latest('id')->value('id') ?? 1, 5, '0', STR_PAD_LEFT);
    }
}
