<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\StoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class WarehouseController extends Controller
{
    public function index()
    {
        $storeId = $this->storeId();

        $warehouses = DB::table('warehouses')
            ->where('store_id', $storeId)
            ->orderByDesc('is_default')
            ->orderBy('name')
            ->get();

        // Attach SKU count and total stock value per warehouse
        $warehouseIds = $warehouses->pluck('id');

        $stockStats = DB::table('warehouse_stock')
            ->whereIn('warehouse_id', $warehouseIds)
            ->select(
                'warehouse_id',
                DB::raw('COUNT(DISTINCT product_id) as sku_count'),
                DB::raw('SUM(quantity) as total_units')
            )
            ->groupBy('warehouse_id')
            ->get()
            ->keyBy('warehouse_id');

        $warehouses = $warehouses->map(function ($wh) use ($stockStats) {
            $stats = $stockStats->get($wh->id);
            $wh->sku_count   = $stats ? (int) $stats->sku_count   : 0;
            $wh->total_units = $stats ? (float) $stats->total_units : 0;

            return $wh;
        });

        return Inertia::render('Admin/Warehouses/Index', [
            'warehouses' => $warehouses,
        ]);
    }

    public function store(Request $request)
    {
        $storeId = $this->storeId();

        $validated = $request->validate([
            'name'       => 'required|string|max:100',
            'address'    => 'nullable|string|max:1000',
            'is_default' => 'boolean',
        ]);

        try {
            DB::transaction(function () use ($storeId, $validated) {
                if (! empty($validated['is_default'])) {
                    // Clear existing default for this store
                    DB::table('warehouses')
                        ->where('store_id', $storeId)
                        ->update(['is_default' => false]);
                }

                DB::table('warehouses')->insert([
                    'store_id'   => $storeId,
                    'name'       => $validated['name'],
                    'address'    => $validated['address'] ?? null,
                    'is_default' => $validated['is_default'] ?? false,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            });

            return back()->with('success', 'Warehouse created.');
        } catch (\Throwable $e) {
            return back()->withErrors(['error' => 'Failed to create warehouse.']);
        }
    }

    public function update(Request $request, int $id)
    {
        $storeId = $this->storeId();

        $warehouse = DB::table('warehouses')
            ->where('id', $id)
            ->where('store_id', $storeId)
            ->first();

        if (! $warehouse) {
            abort(404);
        }

        $validated = $request->validate([
            'name'       => 'required|string|max:100',
            'address'    => 'nullable|string|max:1000',
            'is_default' => 'boolean',
        ]);

        try {
            DB::transaction(function () use ($storeId, $id, $validated) {
                if (! empty($validated['is_default'])) {
                    DB::table('warehouses')
                        ->where('store_id', $storeId)
                        ->where('id', '!=', $id)
                        ->update(['is_default' => false]);
                }

                DB::table('warehouses')->where('id', $id)->update([
                    'name'       => $validated['name'],
                    'address'    => $validated['address'] ?? null,
                    'is_default' => $validated['is_default'] ?? false,
                    'updated_at' => now(),
                ]);
            });

            return back()->with('success', 'Warehouse updated.');
        } catch (\Throwable $e) {
            return back()->withErrors(['error' => 'Failed to update warehouse.']);
        }
    }

    public function destroy(int $id)
    {
        $storeId = $this->storeId();

        $warehouse = DB::table('warehouses')
            ->where('id', $id)
            ->where('store_id', $storeId)
            ->first();

        if (! $warehouse) {
            abort(404);
        }

        if ($warehouse->is_default) {
            return back()->withErrors(['error' => 'Cannot delete the default warehouse.']);
        }

        DB::table('warehouses')->where('id', $id)->delete();

        return back()->with('success', 'Warehouse deleted.');
    }

    public function show(int $id)
    {
        $storeId = $this->storeId();

        $warehouse = DB::table('warehouses')
            ->where('id', $id)
            ->where('store_id', $storeId)
            ->first();

        if (! $warehouse) {
            abort(404);
        }

        // Stock rows for this warehouse with product info
        $stock = DB::table('warehouse_stock as ws')
            ->join('product as p', 'p.id', '=', 'ws.product_id')
            ->leftJoin('product_variants as pv', 'pv.id', '=', 'ws.variant_id')
            ->where('ws.warehouse_id', $id)
            ->where('ws.quantity', '>', 0)
            ->select(
                'ws.id',
                'ws.product_id',
                'ws.variant_id',
                'ws.quantity',
                'p.pname as product_name',
                'p.Barcode as product_sku',
                DB::raw('(SELECT GROUP_CONCAT(pav2.value ORDER BY pa2.id SEPARATOR " / ")
                          FROM product_variant_attributes pva2
                          JOIN product_attribute_values pav2 ON pva2.attribute_value_id = pav2.id
                          JOIN product_attributes pa2 ON pav2.attribute_id = pa2.id
                          WHERE pva2.variant_id = ws.variant_id) as variant_name'),
                'pv.sku  as variant_sku',
            )
            ->orderBy('p.pname')
            ->paginate(50);

        // Other warehouses (for transfer destination selector)
        $otherWarehouses = DB::table('warehouses')
            ->where('store_id', $storeId)
            ->where('id', '!=', $id)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('Admin/Warehouses/Show', [
            'warehouse'       => $warehouse,
            'stock'           => $stock,
            'otherWarehouses' => $otherWarehouses,
        ]);
    }
}
