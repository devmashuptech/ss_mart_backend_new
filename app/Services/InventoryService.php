<?php

namespace App\Services;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class InventoryService
{
    /**
     * Record a stock movement and update product/variant stock atomically.
     *
     * @param  string  $type  One of StockMovement::$addTypes or $removeTypes
     * @param  float  $quantity  Absolute (positive) quantity moved
     * @param  string|null  $referenceType  e.g. 'online_order', 'pos_order', 'purchase', 'return', 'adjustment'
     * @param  int|null  $createdBy  user_id — falls back to logged-in user
     * @param  int|null  $warehouseId  If provided, warehouse_stock is updated for this location
     */
    public function record(
        int $productId,
        ?int $variantId,
        string $type,
        float $quantity,
        ?string $referenceType = null,
        ?int $referenceId = null,
        ?string $notes = null,
        ?int $createdBy = null,
        ?int $warehouseId = null
    ): void {
        $addTypes    = ['opening', 'purchase_in', 'sale_return_in', 'adjustment_add', 'transfer_in'];
        $removeTypes = ['sale_out', 'purchase_return_out', 'adjustment_remove', 'transfer_out'];

        $isAdd = in_array($type, $addTypes);

        try {
            DB::transaction(function () use (
                $productId, $variantId, $type, $quantity,
                $referenceType, $referenceId, $notes, $createdBy,
                $isAdd, $warehouseId
            ) {
                if ($variantId) {
                    // Variant-level movement
                    $beforeStock = (float) DB::table('product_variants')
                        ->where('id', $variantId)
                        ->value('stock') ?? 0;

                    $afterStock = $isAdd
                        ? $beforeStock + $quantity
                        : max(0, $beforeStock - $quantity);

                    DB::table('product_variants')
                        ->where('id', $variantId)
                        ->update(['stock' => $afterStock]);
                } else {
                    // Product-level movement
                    $beforeStock = (float) DB::table('product')
                        ->where('id', $productId)
                        ->value('stock') ?? 0;

                    $afterStock = $isAdd
                        ? $beforeStock + $quantity
                        : max(0, $beforeStock - $quantity);

                    DB::table('product')
                        ->where('id', $productId)
                        ->update(['stock' => $afterStock]);
                }

                // Update warehouse_stock if a warehouse is specified
                if ($warehouseId) {
                    $this->adjustWarehouseStock($warehouseId, $productId, $variantId, $quantity, $isAdd);
                }

                DB::table('stock_movements')->insert([
                    'product_id'     => $productId,
                    'variant_id'     => $variantId,
                    'warehouse_id'   => $warehouseId,
                    'type'           => $type,
                    'quantity'       => $quantity,
                    'before_stock'   => $beforeStock,
                    'after_stock'    => $afterStock,
                    'reference_type' => $referenceType,
                    'reference_id'   => $referenceId,
                    'notes'          => $notes,
                    'created_by'     => $createdBy ?? Auth::id(),
                    'created_at'     => now(),
                    'updated_at'     => now(),
                ]);
            });
        } catch (\Throwable $e) {
            Log::error('InventoryService::record failed', [
                'product_id' => $productId,
                'variant_id' => $variantId,
                'type'       => $type,
                'quantity'   => $quantity,
                'error'      => $e->getMessage(),
            ]);
        }
    }

    /**
     * Insert a movement record only — stock is already updated by the caller.
     * Use this in checkout/POS flows where stock is decremented via raw DB calls.
     */
    public function logMovement(
        int $productId,
        ?int $variantId,
        string $type,
        float $quantity,
        float $beforeStock,
        float $afterStock,
        ?string $referenceType = null,
        ?int $referenceId = null,
        ?string $notes = null,
        ?int $createdBy = null
    ): void {
        try {
            DB::table('stock_movements')->insert([
                'product_id'     => $productId,
                'variant_id'     => $variantId,
                'warehouse_id'   => null,
                'type'           => $type,
                'quantity'       => $quantity,
                'before_stock'   => $beforeStock,
                'after_stock'    => $afterStock,
                'reference_type' => $referenceType,
                'reference_id'   => $referenceId,
                'notes'          => $notes,
                'created_by'     => $createdBy ?? Auth::id(),
                'created_at'     => now(),
                'updated_at'     => now(),
            ]);
        } catch (\Throwable $e) {
            Log::error('InventoryService::logMovement failed', [
                'product_id' => $productId,
                'error'      => $e->getMessage(),
            ]);
        }
    }

    /**
     * Record sale_out movements for all items in an order (online or POS).
     *
     * @param  array  $items  Each item must have: product_id, variant_id (nullable), quantity, is_weight_based (nullable)
     * @param  string  $referenceType  'online_order' or 'pos_order'
     */
    public function recordSaleOut(array $items, int $orderId, string $referenceType, ?int $createdBy = null): void
    {
        foreach ($items as $item) {
            $isWeightBased = ! empty($item['is_weight_based']);
            if ($isWeightBased) {
                continue; // Weight-based stock is informational, skip
            }

            $variantId = $item['variant_id'] ?? null;

            $this->record(
                productId: (int) $item['product_id'],
                variantId: $variantId ? (int) $variantId : null,
                type: 'sale_out',
                quantity: (float) $item['quantity'],
                referenceType: $referenceType,
                referenceId: $orderId,
                notes: null,
                createdBy: $createdBy
            );
        }
    }

    /**
     * Restore stock for items in a return (sale_return_in).
     *
     * @param  array  $items  Each: product_id, variant_id (nullable), quantity
     */
    public function recordSaleReturnIn(int $returnId, array $items, ?int $createdBy = null): void
    {
        foreach ($items as $item) {
            $this->record(
                productId: (int) $item['product_id'],
                variantId: ! empty($item['variant_id']) ? (int) $item['variant_id'] : null,
                type: 'sale_return_in',
                quantity: (float) $item['quantity'],
                referenceType: 'return',
                referenceId: $returnId,
                notes: null,
                createdBy: $createdBy
            );
        }
    }

    /**
     * Transfer stock between two warehouses.
     * Does NOT change product.stock total — only redistributes warehouse_stock rows.
     *
     * @throws \RuntimeException  If source warehouse has insufficient stock
     */
    public function transfer(
        int $productId,
        ?int $variantId,
        int $fromWarehouseId,
        int $toWarehouseId,
        float $quantity,
        ?string $notes = null,
        ?int $createdBy = null
    ): void {
        DB::transaction(function () use (
            $productId, $variantId, $fromWarehouseId, $toWarehouseId,
            $quantity, $notes, $createdBy
        ) {
            // Check source has enough
            $sourceQty = (float) DB::table('warehouse_stock')
                ->where('warehouse_id', $fromWarehouseId)
                ->where('product_id', $productId)
                ->where('variant_id', $variantId)
                ->value('quantity') ?? 0;

            if ($sourceQty < $quantity) {
                throw new \RuntimeException(
                    "Insufficient stock in source warehouse ({$sourceQty} available, {$quantity} requested)."
                );
            }

            // Deduct from source
            $this->adjustWarehouseStock($fromWarehouseId, $productId, $variantId, $quantity, false);

            // Add to destination
            $this->adjustWarehouseStock($toWarehouseId, $productId, $variantId, $quantity, true);

            // Get current product total stock for movement log
            $currentTotal = $variantId
                ? (float) DB::table('product_variants')->where('id', $variantId)->value('stock')
                : (float) DB::table('product')->where('id', $productId)->value('stock');

            $now = now();
            $by  = $createdBy ?? Auth::id();

            // Log transfer_out from source
            DB::table('stock_movements')->insert([
                'product_id'      => $productId,
                'variant_id'      => $variantId,
                'warehouse_id'    => $fromWarehouseId,
                'to_warehouse_id' => $toWarehouseId,
                'type'            => 'transfer_out',
                'quantity'        => $quantity,
                'before_stock'    => $currentTotal,
                'after_stock'     => $currentTotal, // total unchanged
                'reference_type'  => 'transfer',
                'reference_id'    => null,
                'notes'           => $notes,
                'created_by'      => $by,
                'created_at'      => $now,
                'updated_at'      => $now,
            ]);

            // Log transfer_in to destination
            DB::table('stock_movements')->insert([
                'product_id'      => $productId,
                'variant_id'      => $variantId,
                'warehouse_id'    => $toWarehouseId,
                'to_warehouse_id' => null,
                'type'            => 'transfer_in',
                'quantity'        => $quantity,
                'before_stock'    => $currentTotal,
                'after_stock'     => $currentTotal,
                'reference_type'  => 'transfer',
                'reference_id'    => null,
                'notes'           => $notes,
                'created_by'      => $by,
                'created_at'      => $now,
                'updated_at'      => $now,
            ]);
        });
    }

    /**
     * Upsert a row in warehouse_stock by adding or subtracting quantity.
     */
    private function adjustWarehouseStock(
        int $warehouseId,
        int $productId,
        ?int $variantId,
        float $quantity,
        bool $add
    ): void {
        $existing = DB::table('warehouse_stock')
            ->where('warehouse_id', $warehouseId)
            ->where('product_id', $productId)
            ->where('variant_id', $variantId)
            ->first();

        if ($existing) {
            $newQty = $add
                ? $existing->quantity + $quantity
                : max(0, $existing->quantity - $quantity);

            DB::table('warehouse_stock')
                ->where('id', $existing->id)
                ->update(['quantity' => $newQty, 'updated_at' => now()]);
        } else {
            DB::table('warehouse_stock')->insert([
                'warehouse_id' => $warehouseId,
                'product_id'   => $productId,
                'variant_id'   => $variantId,
                'quantity'     => $add ? $quantity : 0,
                'updated_at'   => now(),
            ]);
        }
    }
}
