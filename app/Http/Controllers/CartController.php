<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use App\Services\DealService;
use App\Services\DeliveryService;
use App\Services\OrderLimitService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Session;

class CartController extends Controller
{
    /**
     * Parse composite cart key (e.g. "1:3" -> [1, 3]; 1 -> [1, null])
     */
    private static function parseCartKey($key): array
    {
        $key = (string) $key;
        if (str_contains($key, ':')) {
            [$pid, $vid] = explode(':', $key, 2);
            return [(int) $pid, (int) $vid];
        }
        return [(int) $key, null];
    }

    /**
     * Build a cart session key.  With variant: "productId:variantId". Without: plain int.
     */
    private static function cartKey(int $productId, ?int $variantId): string|int
    {
        return $variantId ? "{$productId}:{$variantId}" : $productId;
    }

    /**
     * Get cart data with items and totals
     */
    private function getCartData()
    {
        $cart = Session::get('cart', []);
        $cartItems = [];
        $totalAmount = 0;

        if (! empty($cart)) {
            // Parse composite keys to get unique product and variant IDs
            $productIds = [];
            $variantIds = [];
            foreach (array_keys($cart) as $cartKey) {
                [$pid, $vid] = self::parseCartKey($cartKey);
                $productIds[] = $pid;
                if ($vid) {
                    $variantIds[] = $vid;
                }
            }
            $productIds = array_unique($productIds);

            $products = DB::table('product')
                ->where('store_id', $this->storeId())
                ->whereIn('id', $productIds)
                ->where('status', 1)
                ->get()
                ->keyBy('id');

            $variantMap = count($variantIds) > 0
                ? \App\Models\ProductVariant::with('attributeValues')
                    ->whereIn('id', array_unique($variantIds))
                    ->get()
                    ->keyBy('id')
                : collect();

            // Resolve active deals in one batch query
            $dealMap = DealService::getDealMapForProducts($products->values()->all());

            foreach ($cart as $cartKey => $quantity) {
                [$productId, $variantId] = self::parseCartKey($cartKey);
                $product = $products[$productId] ?? null;
                if (! $product || $quantity <= 0) {
                    continue;
                }

                $variant       = $variantId ? ($variantMap[$variantId] ?? null) : null;
                $deal          = $dealMap[$productId] ?? null;
                $isWeightBased = ! empty($product->is_weight_based);

                $freeQty = 0;
                if ($variant) {
                    // Variant price always takes precedence
                    $effectivePrice = floatval($variant->sale_price ?? $variant->price);
                } elseif ($isWeightBased) {
                    $effectivePrice = floatval($product->price_per_unit ?? $product->sprice);
                } else {
                    $effectivePrice = $deal ? floatval($deal->deal_price) : floatval($product->sprice);
                    // Buy X Get Y: compute how many free units the customer earns
                    if ($deal && $deal->type === 'buy_x_get_y') {
                        $buyQty  = max(1, intval($deal->buy_qty ?? 1));
                        $getQty  = max(0, intval($deal->get_qty ?? 1));
                        $freeQty = (int) floor($quantity / $buyQty) * $getQty;
                    }
                }

                $totalQty  = $quantity + $freeQty;
                $itemTotal = $effectivePrice * $quantity;
                $totalAmount += $itemTotal;

                // Expose effective limits for storefront qty UI
                $product->min_order_qty = OrderLimitService::effectiveMinQty($product);
                $product->max_order_qty = OrderLimitService::effectiveMaxQty($product);

                $cartItems[] = [
                    'product'        => $product,
                    'variant_id'     => $variantId,
                    'variant'        => $variant ? [
                        'id'         => $variant->id,
                        'sku'        => $variant->sku,
                        'price'      => $variant->price,
                        'sale_price' => $variant->sale_price,
                        'stock'      => $variant->stock,
                        'label'      => $variant->attributeValues->map(fn ($av) => $av->value)->join(' / '),
                    ] : null,
                    'cart_key'       => (string) $cartKey,
                    'quantity'       => $quantity,
                    'free_qty'       => $freeQty,
                    'total_qty'      => $totalQty,
                    'itemTotal'      => $itemTotal,
                    'min_order_qty'  => $product->min_order_qty,
                    'max_order_qty'  => $product->max_order_qty,
                    'deal_price'     => (! $variant && $deal) ? floatval($deal->deal_price) : null,
                    'original_price' => $variant ? floatval($variant->price) : floatval($product->sprice),
                    'deal'           => (! $variant && $deal) ? [
                        'id'          => $deal->id,
                        'title'       => $deal->title,
                        'badge_label' => $deal->badge_label,
                        'type'        => $deal->type,
                        'value'       => $deal->value,
                        'buy_qty'     => $deal->buy_qty ?? 1,
                        'get_qty'     => $deal->get_qty ?? 1,
                    ] : null,
                ];
            }
        }

        // Get delivery charge from default address if user is logged in
        $deliveryCharge = 0;
        if (Auth::check()) {
            $defaultAddress = DB::table('addresses')
                ->where('user_id', Auth::id())
                ->where('is_default', 1)
                ->first();

            if ($defaultAddress) {
                $deliveryInfo = DeliveryService::getDeliveryInfo($defaultAddress);

                if ($deliveryInfo) {
                    $deliveryCharge = floatval($deliveryInfo->delivery_charge);
                }
            }
        }

        $minOrderAmount   = OrderLimitService::minOrderAmount();
        $maxOrderAmount   = OrderLimitService::maxOrderAmount();
        $freeDeliveryAbove = floatval(Setting::get('free_delivery_above', 500));

        // Apply free delivery threshold
        if ($freeDeliveryAbove > 0 && $totalAmount >= $freeDeliveryAbove) {
            $deliveryCharge = 0;
        }

        return [
            'cart'               => $cartItems,
            'totalAmount'        => $totalAmount,
            'itemCount'          => count($cart),
            'deliveryCharge'     => $deliveryCharge,
            'min_order_amount'   => $minOrderAmount,
            'max_order_amount'   => $maxOrderAmount,
            'free_delivery_above' => $freeDeliveryAbove,
        ];
    }

    public function index()
    {
        return response()->json($this->getCartData());
    }

    public function add(Request $request)
    {
        $request->validate([
            'product_id' => 'required|integer|exists:product,id',
            'quantity'   => 'required|numeric|min:0.001',
            'variant_id' => 'nullable|integer|exists:product_variants,id',
        ]);

        $productId = (int) $request->product_id;
        $variantId = $request->variant_id ? (int) $request->variant_id : null;
        $quantity  = floatval($request->quantity);
        $cartKey   = self::cartKey($productId, $variantId);

        // Check product availability
        $product = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('id', $productId)
            ->where('status', 1)
            ->first();

        if (! $product) {
            return response()->json([
                'type' => 'error',
                'message' => 'Product not found or unavailable',
            ], 404);
        }

        // Variant stock check
        $variant = null;
        if ($variantId) {
            $variant = \App\Models\ProductVariant::find($variantId);
            if (! $variant || $variant->product_id !== $productId || ! $variant->status) {
                return response()->json(['type' => 'error', 'message' => 'Variant not found'], 404);
            }
            if ($variant->stock < $quantity) {
                return response()->json(['type' => 'warning', 'message' => 'Insufficient stock for this variant'], 400);
            }
        } elseif (! $product->is_weight_based && intval($product->stock) < $quantity) {
            return response()->json(['type' => 'error', 'message' => 'Insufficient stock available'], 400);
        }

        // Get current cart
        $cart = Session::get('cart', []);

        // First add: bump piece products up to the minimum order qty
        $minQty = OrderLimitService::effectiveMinQty($product);
        $isWeightBased = ! empty($product->is_weight_based);
        if (! $isWeightBased && ! isset($cart[$cartKey]) && $quantity < $minQty) {
            $quantity = (float) $minQty;
        }

        // Re-check stock after possible min-qty bump
        if ($variantId && $variant && $variant->stock < $quantity) {
            return response()->json([
                'type' => 'warning',
                'message' => $minQty > 1
                    ? "Minimum quantity is {$minQty}, but only {$variant->stock} available."
                    : 'Insufficient stock for this variant',
            ], 400);
        }
        if (! $variantId && ! $isWeightBased && intval($product->stock) < $quantity) {
            return response()->json([
                'type' => 'warning',
                'message' => $minQty > 1
                    ? "Minimum quantity is {$minQty}, but only {$product->stock} available."
                    : 'Insufficient stock available',
            ], 400);
        }

        // Add or update quantity
        if (isset($cart[$cartKey])) {
            $newQuantity = $cart[$cartKey] + $quantity;

            // Re-check stock for new cumulative quantity
            if ($variantId && $variant && $variant->stock < $newQuantity) {
                return response()->json([
                    'type' => 'warning',
                    'message' => 'Cannot add more. Only '.$variant->stock.' items available',
                ], 400);
            } elseif (! $variantId && ! $isWeightBased && intval($product->stock) < $newQuantity) {
                return response()->json([
                    'type' => 'warning',
                    'message' => 'Cannot add more. Only '.$product->stock.' items available',
                ], 400);
            }

            $qtyError = OrderLimitService::validateLineQty((float) $newQuantity, $product, $product->pname);
            if ($qtyError) {
                return response()->json(['type' => 'warning', 'message' => $qtyError], 400);
            }

            $cart[$cartKey] = $newQuantity;
            $finalQty = $newQuantity;
        } else {
            $qtyError = OrderLimitService::validateLineQty($quantity, $product, $product->pname);
            if ($qtyError) {
                return response()->json(['type' => 'warning', 'message' => $qtyError], 400);
            }
            $cart[$cartKey] = $quantity;
            $finalQty = $quantity;
        }

        Session::put('cart', $cart);

        return response()->json([
            'type' => 'success',
            'message' => 'Product added to cart successfully',
            'cartCount' => count($cart),
            'quantity' => $finalQty,
            'min_order_qty' => $minQty,
        ]);
    }

    public function update(Request $request)
    {
        $request->validate([
            'product_id' => 'required|integer|exists:product,id',
            'quantity'   => 'required|numeric|min:0',
            'variant_id' => 'nullable|integer|exists:product_variants,id',
        ]);

        $productId = (int) $request->product_id;
        $variantId = $request->variant_id ? (int) $request->variant_id : null;
        $quantity  = floatval($request->quantity);
        $cartKey   = self::cartKey($productId, $variantId);

        $cart = Session::get('cart', []);

        if ($quantity === 0.0) {
            unset($cart[$cartKey]);
        } else {
            if ($variantId) {
                $variant = \App\Models\ProductVariant::find($variantId);
                if ($variant && $variant->stock < $quantity) {
                    return response()->json(['type' => 'warning', 'message' => 'Only '.$variant->stock.' items available'], 400);
                }
                $product = DB::table('product')->where('store_id', $this->storeId())->where('id', $productId)->first();
            } else {
                $product = DB::table('product')->where('store_id', $this->storeId())->where('id', $productId)->where('status', 1)->first();
                if (! $product) {
                    return response()->json(['type' => 'error', 'message' => 'Product not found'], 404);
                }
                if (! $product->is_weight_based && intval($product->stock) < $quantity) {
                    return response()->json(['type' => 'warning', 'message' => 'Only '.$product->stock.' items available'], 400);
                }
            }
            if ($product) {
                $qtyError = OrderLimitService::validateLineQty($quantity, $product, $product->pname);
                if ($qtyError) {
                    return response()->json(['type' => 'warning', 'message' => $qtyError], 400);
                }
            }
            $cart[$cartKey] = $quantity;
        }

        Session::put('cart', $cart);

        $cartData = $this->getCartData();

        return response()->json([
            'type' => 'success',
            'message' => $quantity === 0.0 ? 'Product removed from cart' : 'Cart updated successfully',
            'cartCount' => $cartData['itemCount'],
            'cartData' => $cartData,
        ]);
    }

    public function remove(Request $request)
    {
        $request->validate([
            'product_id' => 'required|integer',
            'variant_id' => 'nullable|integer',
        ]);

        $productId = (int) $request->product_id;
        $variantId = $request->variant_id ? (int) $request->variant_id : null;
        $cartKey   = self::cartKey($productId, $variantId);

        $cart = Session::get('cart', []);
        unset($cart[$cartKey]);
        Session::put('cart', $cart);

        $cartData = $this->getCartData();

        return response()->json([
            'type' => 'success',
            'message' => 'Product removed from cart',
            'cartCount' => $cartData['itemCount'],
            'cartData' => $cartData,
        ]);
    }

    public function clear()
    {
        Session::forget('cart');

        $cartData = $this->getCartData();

        return response()->json([
            'type' => 'success',
            'message' => 'Cart cleared successfully',
            'cartCount' => 0,
            'cartData' => $cartData,
        ]);
    }

    public function count()
    {
        $cart = Session::get('cart', []);

        return response()->json([
            'cartCount' => count($cart),
        ]);
    }
}
