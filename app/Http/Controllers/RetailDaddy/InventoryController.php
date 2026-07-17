<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class InventoryController extends Controller
{
    public function __construct(private InventoryService $inventoryService) {}

    /**
     * GET /inventory
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = DB::table('product')
                ->leftJoin('category', 'product.cid', '=', 'category.id')
                ->leftJoin('subcategory', 'product.sid', '=', 'subcategory.id')
                ->select(
                    'product.id',
                    'product.pname as name',
                    'product.sname as short_name',
                    'product.Barcode as barcode',
                    'product.stock',
                    'product.status',
                    'product.unit',
                    'product.sprice as price',
                    'category.catname as category_name',
                    'subcategory.name as subcategory_name',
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
            $sortOrder  = $request->get('order', 'asc') === 'asc' ? 'asc' : 'desc';
            $query->orderBy($sortColumn, $sortOrder);

            $products = $query->paginate(min((int) $request->get('per_page', 20), 100));

            $stats = [
                'total_products' => DB::table('product')->where('is_weight_based', 0)->count(),
                'out_of_stock'   => DB::table('product')->where('is_weight_based', 0)->where('stock', '<=', 0)->count(),
                'low_stock'      => DB::table('product')->where('is_weight_based', 0)->where('stock', '>', 0)->where('stock', '<=', 10)->count(),
                'in_stock'       => DB::table('product')->where('is_weight_based', 0)->where('stock', '>', 10)->count(),
            ];

            return response()->json(['success' => true, 'data' => ['products' => $products, 'stats' => $stats]]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load inventory.'], 500);
        }
    }

    /**
     * POST /inventory/adjust
     */
    public function adjust(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'product_id' => 'required|integer|exists:product,id',
                'type'       => 'required|in:adjustment_add,adjustment_remove,opening',
                'quantity'   => 'required|numeric|min:0.01',
                'notes'      => 'nullable|string|max:500',
            ]);

            if ($validated['type'] === 'adjustment_remove') {
                $currentStock = (float) DB::table('product')->where('id', $validated['product_id'])->value('stock');
                if ($validated['quantity'] > $currentStock) {
                    return response()->json([
                        'success' => false,
                        'message' => "Cannot remove {$validated['quantity']} units — only {$currentStock} in stock.",
                    ], 422);
                }
            }

            $before = (float) DB::table('product')->where('id', $validated['product_id'])->value('stock');

            $this->inventoryService->record(
                productId:     $validated['product_id'],
                variantId:     null,
                type:          $validated['type'],
                quantity:      (float) $validated['quantity'],
                referenceType: 'adjustment',
                referenceId:   null,
                notes:         $validated['notes'] ?? null,
                createdBy:     Auth::id(),
            );

            $after = (float) DB::table('product')->where('id', $validated['product_id'])->value('stock');

            return response()->json([
                'success' => true,
                'message' => 'Stock updated successfully.',
                'data'    => ['product_id' => $validated['product_id'], 'previous_stock' => $before, 'new_stock' => $after],
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to adjust stock.'], 500);
        }
    }

    /**
     * GET /inventory/{productId}/movements
     */
    public function movements(Request $request, int $productId): JsonResponse
    {
        try {
            $product = DB::table('product')->where('id', $productId)->select('id', 'pname as name', 'Barcode as barcode', 'stock', 'unit')->first();

            if (! $product) {
                return response()->json(['success' => false, 'message' => 'Product not found.'], 404);
            }

            $query = DB::table('stock_movements')
                ->leftJoin('users', 'stock_movements.created_by', '=', 'users.id')
                ->where('stock_movements.product_id', $productId)
                ->select('stock_movements.*', 'users.name as created_by_name')
                ->orderByDesc('stock_movements.created_at');

            if ($request->filled('type')) {
                $query->where('stock_movements.type', $request->type);
            }

            $movements = $query->paginate(30);

            return response()->json(['success' => true, 'data' => ['product' => $product, 'movements' => $movements]]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load movements.'], 500);
        }
    }
}
