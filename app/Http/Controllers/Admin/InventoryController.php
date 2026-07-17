<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class InventoryController extends Controller
{
    public function __construct(private InventoryService $inventoryService) {}

    /**
     * Main inventory page — product stock overview with search & filters.
     */
    public function index(Request $request): Response
    {
        $storeId = $this->storeId();

        $query = DB::table('product')
            ->leftJoin('category', 'product.cid', '=', 'category.id')
            ->leftJoin('subcategory', 'product.sid', '=', 'subcategory.id')
            ->where('product.store_id', $storeId)
            ->select(
                'product.id',
                'product.pname as name',
                'product.sname as short_name',
                'product.Barcode as barcode',
                'product.stock',
                'product.status',
                'product.is_weight_based',
                'product.unit',
                'product.sprice as price',
                'category.catname as category_name',
                'subcategory.name as subcategory_name'
            )
            ->where('product.is_weight_based', 0);

        if ($request->filled('search')) {
            $s = $request->search;
            $query->where(function ($q) use ($s) {
                $q->where('product.pname', 'like', "%{$s}%")
                  ->orWhere('product.Barcode', 'like', "%{$s}%")
                  ->orWhere('category.catname', 'like', "%{$s}%");
            });
        }

        if ($request->filled('stock_filter')) {
            match ($request->stock_filter) {
                'out'  => $query->where('product.stock', '<=', 0),
                'low'  => $query->where('product.stock', '>', 0)->where('product.stock', '<=', 10),
                'ok'   => $query->where('product.stock', '>', 10),
                default => null,
            };
        }

        $sortColumn = $request->get('sort', 'product.stock');
        $sortOrder  = $request->get('order', 'asc');
        $query->orderBy($sortColumn, $sortOrder);

        $products = $query->paginate($request->get('per_page', 20));

        $stats = [
            'total_products' => DB::table('product')->where('store_id', $storeId)->where('is_weight_based', 0)->count(),
            'out_of_stock'   => DB::table('product')->where('store_id', $storeId)->where('is_weight_based', 0)->where('stock', '<=', 0)->count(),
            'low_stock'      => DB::table('product')->where('store_id', $storeId)->where('is_weight_based', 0)->where('stock', '>', 0)->where('stock', '<=', 10)->count(),
            'in_stock'       => DB::table('product')->where('store_id', $storeId)->where('is_weight_based', 0)->where('stock', '>', 10)->count(),
        ];

        return Inertia::render('Admin/Inventory/Index', [
            'products' => $products,
            'stats'    => $stats,
            'filters'  => $request->only(['search', 'stock_filter', 'sort', 'order', 'per_page']),
        ]);
    }

    /**
     * Stock movements for a single product (+ its variants).
     */
    public function movements(Request $request, int $productId): JsonResponse
    {
        $product = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('id', $productId)
            ->select('id', 'pname as name', 'Barcode as barcode', 'stock', 'unit')
            ->first();

        if (! $product) {
            return response()->json(['message' => 'Product not found.'], 404);
        }

        $query = DB::table('stock_movements')
            ->leftJoin('users', 'stock_movements.created_by', '=', 'users.id')
            ->leftJoin('product_variants', 'stock_movements.variant_id', '=', 'product_variants.id')
            ->where('stock_movements.product_id', $productId)
            ->select(
                'stock_movements.*',
                'users.name as created_by_name',
                'product_variants.sku as variant_sku'
            )
            ->orderByDesc('stock_movements.created_at');

        if ($request->filled('type')) {
            $query->where('stock_movements.type', $request->type);
        }

        $movements = $query->paginate(30);

        // Variant stocks
        $variants = DB::table('product_variants')
            ->where('product_id', $productId)
            ->select('id', 'sku', 'stock', 'price', 'sale_price')
            ->get();

        return response()->json([
            'product'   => $product,
            'variants'  => $variants,
            'movements' => $movements,
        ]);
    }

    /**
     * Store a manual stock adjustment.
     */
    public function adjust(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id'   => 'required|integer|exists:product,id',
            'variant_id'   => 'nullable|integer|exists:product_variants,id',
            'warehouse_id' => 'nullable|integer|exists:warehouses,id',
            'type'         => 'required|in:adjustment_add,adjustment_remove,opening',
            'quantity'     => 'required|numeric|min:0.01',
            'notes'        => 'nullable|string|max:500',
        ]);

        // Extra guard: cannot remove more than available
        if ($validated['type'] === 'adjustment_remove') {
            $variantId = $validated['variant_id'] ?? null;
            $currentStock = $variantId
                ? (float) DB::table('product_variants')->where('id', $variantId)->value('stock')
                : (float) DB::table('product')->where('id', $validated['product_id'])->value('stock');

            if ($validated['quantity'] > $currentStock) {
                return response()->json([
                    'message' => "Cannot remove {$validated['quantity']} units — only {$currentStock} in stock.",
                ], 422);
            }
        }

        $this->inventoryService->record(
            productId:     $validated['product_id'],
            variantId:     $validated['variant_id'] ?? null,
            type:          $validated['type'],
            quantity:      (float) $validated['quantity'],
            referenceType: 'adjustment',
            referenceId:   null,
            notes:         $validated['notes'] ?? null,
            createdBy:     Auth::id(),
            warehouseId:   $validated['warehouse_id'] ?? null
        );

        $newStock = ($validated['variant_id'] ?? null)
            ? DB::table('product_variants')->where('id', $validated['variant_id'])->value('stock')
            : DB::table('product')->where('id', $validated['product_id'])->value('stock');

        $productName = DB::table('product')->where('id', $validated['product_id'])->value('pname');

        return response()->json([
            'type'      => 'success',
            'message'   => "Stock adjusted for \"{$productName}\". New stock: {$newStock}.",
            'new_stock' => $newStock,
        ]);
    }
}
