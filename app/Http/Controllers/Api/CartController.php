<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\OrderLimitService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class CartController extends Controller
{
    /**
     * Get cart items for the authenticated user
     */
    public function index(Request $request)
    {
        $user = $request->user();

        // Assuming you have a Cart model or using session-based cart
        // This is a basic implementation - adjust based on your cart storage method
        $cartItems = $user->cartItems()->with('product')->get();

        return response()->json([
            'success' => true,
            'cart' => $cartItems,
            'total' => $cartItems->sum(fn ($item) => $item->quantity * $item->price),
        ]);
    }

    /**
     * Add item to cart
     */
    public function addToCart(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'product_id' => 'required|exists:products,id',
            'quantity' => 'required|numeric|min:0.01',
            'variant_id' => 'nullable|exists:product_variants,id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = $request->user();

        // Check if item already exists in cart
        $cartItem = $user->cartItems()
            ->where('product_id', $request->product_id)
            ->where('variant_id', $request->variant_id)
            ->first();

        if ($cartItem) {
            // Update quantity if item exists
            $cartItem->quantity += $request->quantity;
            $cartItem->save();
        } else {
            // Create new cart item
            $cartItem = $user->cartItems()->create([
                'product_id' => $request->product_id,
                'variant_id' => $request->variant_id,
                'quantity' => $request->quantity,
                'price' => $request->price, // You might want to fetch this from the product
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Item added to cart successfully',
            'cart_item' => $cartItem->load('product'),
        ]);
    }

    /**
     * Update cart item quantity
     */
    public function updateCart(Request $request, $id)
    {
        $validator = Validator::make($request->all(), [
            'quantity' => 'required|numeric|min:0.01',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'errors' => $validator->errors(),
            ], 422);
        }

        $user = $request->user();

        $cartItem = $user->cartItems()->find($id);

        if (! $cartItem) {
            return response()->json([
                'success' => false,
                'message' => 'Cart item not found',
            ], 404);
        }

        $cartItem->quantity = $request->quantity;
        $cartItem->save();

        return response()->json([
            'success' => true,
            'message' => 'Cart updated successfully',
            'cart_item' => $cartItem->load('product'),
        ]);
    }

    /**
     * Remove item from cart
     */
    public function removeFromCart(Request $request, $id)
    {
        $user = $request->user();

        $cartItem = $user->cartItems()->find($id);

        if (! $cartItem) {
            return response()->json([
                'success' => false,
                'message' => 'Cart item not found',
            ], 404);
        }

        $cartItem->delete();

        return response()->json([
            'success' => true,
            'message' => 'Item removed from cart successfully',
        ]);
    }

    /**
     * Clear all items from cart
     */
    public function clearCart(Request $request)
    {
        $user = $request->user();

        $user->cartItems()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Cart cleared successfully',
        ]);
    }

    /**
     * Get cart item count
     */
    public function getCartCount(Request $request)
    {
        $user = $request->user();

        $count = $user->cartItems()->sum('quantity');

        return response()->json([
            'success' => true,
            'count' => $count,
        ]);
    }

    /**
     * Validate cart items availability before checkout.
     * Checks product status, variant status, and stock for each item.
     */
    public function validateCart(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|min:1',
            'items.*.variant_id' => 'nullable|integer|min:1',
            'items.*.quantity' => 'required|numeric|min:0.01',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid request data.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $items = $request->input('items');

        // Collect unique product IDs and variant IDs for batch queries
        $productIds = array_unique(array_column($items, 'product_id'));
        $variantIds = array_filter(array_unique(array_column($items, 'variant_id')));

        // Batch-fetch products
        $products = DB::table('product')
            ->whereIn('id', $productIds)
            ->get(['id', 'pname', 'status', 'stock', 'min_order_qty', 'max_order_qty'])
            ->keyBy('id');

        // Batch-fetch variants
        $variants = collect();
        if (! empty($variantIds)) {
            $variants = DB::table('product_variants')
                ->whereIn('id', $variantIds)
                ->get(['id', 'product_id', 'stock', 'status', 'sku'])
                ->keyBy('id');
        }

        $results = [];
        $allAvailable = true;

        foreach ($items as $item) {
            $productId = (int) $item['product_id'];
            $variantId = isset($item['variant_id']) ? (int) $item['variant_id'] : null;
            $quantity = (float) $item['quantity'];

            $entry = [
                'product_id' => $productId,
                'variant_id' => $variantId,
                'quantity' => $quantity,
                'available' => false,
                'issue' => null,
                'available_stock' => 0,
                'min_order_qty' => OrderLimitService::effectiveMinQty(null),
                'max_order_qty' => OrderLimitService::effectiveMaxQty(null),
                'product_name' => null,
            ];

            // 1. Check product exists
            if (! isset($products[$productId])) {
                $entry['issue'] = 'product_not_found';
                $allAvailable = false;
                $results[] = $entry;

                continue;
            }

            $product = $products[$productId];
            $entry['product_name'] = $product->pname;
            $entry['min_order_qty'] = OrderLimitService::effectiveMinQty($product);
            $entry['max_order_qty'] = OrderLimitService::effectiveMaxQty($product);

            // 2. Check product is active
            if ((int) $product->status !== 1) {
                $entry['issue'] = 'product_inactive';
                $allAvailable = false;
                $results[] = $entry;

                continue;
            }

            // 3. If a variant is specified, validate it
            if ($variantId !== null) {
                if (! isset($variants[$variantId])) {
                    $entry['issue'] = 'variant_not_found';
                    $allAvailable = false;
                    $results[] = $entry;

                    continue;
                }

                $variant = $variants[$variantId];

                // Ensure variant belongs to the correct product
                if ((int) $variant->product_id !== $productId) {
                    $entry['issue'] = 'variant_not_found';
                    $allAvailable = false;
                    $results[] = $entry;

                    continue;
                }

                // Check variant is active
                if ((int) $variant->status !== 1) {
                    $entry['issue'] = 'variant_inactive';
                    $allAvailable = false;
                    $results[] = $entry;

                    continue;
                }

                $availableStock = (float) $variant->stock;
                $entry['available_stock'] = $availableStock;

                if ($availableStock <= 0) {
                    $entry['issue'] = 'out_of_stock';
                    $allAvailable = false;
                    $results[] = $entry;

                    continue;
                }
            } else {
                // No variant — use product-level stock
                $availableStock = (float) $product->stock;
                $entry['available_stock'] = $availableStock;

                if ($availableStock <= 0) {
                    $entry['issue'] = 'out_of_stock';
                    $allAvailable = false;
                    $results[] = $entry;

                    continue;
                }
            }

            $min = OrderLimitService::effectiveMinQty($product);
            $max = OrderLimitService::effectiveMaxQty($product);
            $entry['min_order_qty'] = $min;
            $entry['max_order_qty'] = $max;

            // Min qty cannot be fulfilled because stock is lower
            if ($min > $availableStock) {
                $entry['issue'] = 'min_qty_exceeds_stock';
                $allAvailable = false;
                $results[] = $entry;

                continue;
            }

            if ($quantity > $availableStock) {
                $entry['issue'] = 'insufficient_stock';
                $allAvailable = false;
                $results[] = $entry;

                continue;
            }

            $qtyError = OrderLimitService::validateLineQty($quantity, $product, $product->pname);
            if ($qtyError) {
                $entry['issue'] = $quantity < $min ? 'below_min_qty' : 'above_max_qty';
                $allAvailable = false;
                $results[] = $entry;

                continue;
            }

            $entry['available'] = true;
            $results[] = $entry;
        }

        return response()->json([
            'success' => true,
            'all_available' => $allAvailable,
            'items' => $results,
        ]);
    }
}
