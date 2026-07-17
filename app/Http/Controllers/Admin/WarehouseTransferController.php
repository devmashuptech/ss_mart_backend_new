<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\InventoryService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class WarehouseTransferController extends Controller
{
    public function __construct(private InventoryService $inventory) {}

    public function store(Request $request)
    {
        $storeId = $this->storeId();

        $validated = $request->validate([
            'from_warehouse_id' => 'required|integer',
            'to_warehouse_id'   => 'required|integer|different:from_warehouse_id',
            'product_id'        => 'required|integer',
            'variant_id'        => 'nullable|integer',
            'quantity'          => 'required|numeric|min:0.001',
            'notes'             => 'nullable|string|max:500',
        ]);

        // Verify both warehouses belong to this store
        $warehouses = DB::table('warehouses')
            ->where('store_id', $storeId)
            ->whereIn('id', [$validated['from_warehouse_id'], $validated['to_warehouse_id']])
            ->pluck('id')
            ->toArray();

        if (count($warehouses) < 2) {
            return back()->withErrors(['error' => 'Invalid warehouse selection.']);
        }

        // Verify product belongs to this store
        $product = DB::table('product')
            ->where('id', $validated['product_id'])
            ->where('store_id', $storeId)
            ->first();

        if (! $product) {
            return back()->withErrors(['error' => 'Product not found.']);
        }

        try {
            $this->inventory->transfer(
                productId:       (int) $validated['product_id'],
                variantId:       $validated['variant_id'] ? (int) $validated['variant_id'] : null,
                fromWarehouseId: (int) $validated['from_warehouse_id'],
                toWarehouseId:   (int) $validated['to_warehouse_id'],
                quantity:        (float) $validated['quantity'],
                notes:           $validated['notes'] ?? null,
                createdBy:       Auth::id()
            );

            return back()->with('success', 'Transfer completed successfully.');
        } catch (\RuntimeException $e) {
            return back()->withErrors(['error' => $e->getMessage()]);
        } catch (\Throwable $e) {
            return back()->withErrors(['error' => 'Transfer failed. Please try again.']);
        }
    }
}
