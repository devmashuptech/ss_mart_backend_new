<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\FirebaseService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PosController extends Controller
{
    /**
     * GET /api/pos/products
     *
     * Returns all active products with categories for the POS screen.
     * Identical data shape to the admin POS page.
     */
    public function products()
    {
        $products = DB::table('product')
            ->leftJoin('category', 'product.cid', '=', 'category.id')
            ->where('product.status', 1)
            ->select(
                'product.id',
                'product.pname',
                'product.sname',
                'product.pprice',
                'product.sprice',
                'product.stock',
                'product.pimg',
                'product.pgms',
                'product.unit',
                'product.tax_percentage',
                'product.Barcode',
                'product.cid',
                'product.is_weight_based',
                'product.weight_unit',
                'product.price_per_unit',
                'category.catname as category_name',
            )
            ->orderBy('product.pname')
            ->get();

        // Fetch active variants for all products in a single query
        $productIds = $products->pluck('id')->all();

        $variantRows = DB::table('product_variants as pv')
            ->where('pv.status', 1)
            ->whereIn('pv.product_id', $productIds)
            ->get(['pv.id', 'pv.product_id', 'pv.sku', 'pv.price', 'pv.sale_price', 'pv.stock', 'pv.image']);

        // Fetch attribute labels for each variant
        $variantIds = $variantRows->pluck('id')->all();
        $variantAttributes = DB::table('product_variant_attributes as pva')
            ->join('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
            ->join('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
            ->whereIn('pva.variant_id', $variantIds)
            ->get(['pva.variant_id', 'pa.name as attribute_name', 'pav.value as attribute_value'])
            ->groupBy('variant_id');

        $variantsByProduct = $variantRows->groupBy('product_id');

        $products = $products->map(fn ($p) => [
            'id' => $p->id,
            'name' => $p->pname,
            'short_name' => $p->sname,
            'original_price' => (float) $p->pprice,
            'selling_price' => (float) $p->sprice,
            'stock' => (int) $p->stock,
            'image' => $p->pimg ? url($p->pimg) : null,
            'weight' => $p->pgms,
            'unit' => $p->unit,
            'tax_rate' => (float) $p->tax_percentage,
            'barcode' => $p->Barcode,
            'category_id' => $p->cid,
            'category_name' => $p->category_name,
            'is_weight_based' => (bool) $p->is_weight_based,
            'weight_unit' => $p->weight_unit ?: 'kg',
            'price_per_unit' => (float) ($p->price_per_unit ?: $p->sprice),
            'variants' => isset($variantsByProduct[$p->id])
                ? $variantsByProduct[$p->id]->map(fn ($v) => [
                    'id' => $v->id,
                    'sku' => $v->sku,
                    'price' => (float) $v->price,
                    'sale_price' => $v->sale_price !== null ? (float) $v->sale_price : null,
                    'stock' => (int) $v->stock,
                    'image' => $v->image ? url($v->image) : null,
                    'attributes' => isset($variantAttributes[$v->id])
                        ? $variantAttributes[$v->id]->map(fn ($a) => [
                            'name' => $a->attribute_name,
                            'value' => $a->attribute_value,
                        ])->values()
                        : [],
                ])->values()
                : [],
        ]);

        $categories = DB::table('category')
            ->orderBy('catname')
            ->get(['id', 'catname', 'catimg'])
            ->map(fn ($c) => [
                'id' => $c->id,
                'name' => $c->catname,
                'image' => $c->catimg ? url($c->catimg) : null,
            ]);

        return response()->json([
            'success' => true,
            'products' => $products,
            'categories' => $categories,
        ]);
    }

    /**
     * GET /api/pos/customer-lookup?phone=9999999999
     *
     * Look up an existing customer by phone number.
     */
    public function customerLookup(Request $request)
    {
        $request->validate([
            'phone' => 'required|string|min:6|max:20',
        ]);

        $phone = trim($request->get('phone'));

        $user = DB::table('users')
            ->where('phone', $phone)
            ->where('role', 'customer')
            ->where('store_id', $this->storeId())
            ->whereNull('deleted_at')
            ->select('id', 'name', 'phone', 'country_code', 'email')
            ->first();

        if (! $user) {
            return response()->json(['success' => true, 'found' => false, 'user' => null]);
        }

        return response()->json([
            'success' => true,
            'found' => true,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'phone' => $user->phone,
                'country_code' => $user->country_code,
                'email' => $user->email,
            ],
        ]);
    }

    /**
     * POST /api/pos/order
     *
     * Place a POS order. Resolves or auto-creates a customer, validates stock,
     * inserts the order and items, decrements stock, and returns a receipt.
     */
    public function placeOrder(Request $request)
    {
        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:product,id',
            'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|numeric|min:0.001',
            'items.*.price' => 'required|numeric|min:0',
            'payment_method' => 'required|in:cash,upi,card,other',
            'discount_amount' => 'nullable|numeric|min:0',
            'customer_name' => 'nullable|string|max:100',
            'customer_phone' => 'nullable|string|max:20',
        ]);

        DB::beginTransaction();
        try {
            // ── Resolve or create customer ──────────────────────────────────
            $userId = null;
            $phone = $validated['customer_phone'] ?? null;
            $name = $validated['customer_name'] ?? null;
            $countryCode = '91';

            if ($phone) {
                $existingUser = DB::table('users')
                    ->where('phone', $phone)
                    ->whereNull('deleted_at')
                    ->first();

                if ($existingUser) {
                    $userId = $existingUser->id;
                    if (! $name) {
                        $name = $existingUser->name;
                    }
                    if ($existingUser->country_code) {
                        $countryCode = $existingUser->country_code;
                    }
                } else {
                    $displayName = $name ?: ('Customer '.$phone);
                    $userId = DB::table('users')->insertGetId([
                        'store_id' => $this->storeId(),
                        'name' => $displayName,
                        'email' => 'pos_'.$phone.'@pos.local',
                        'phone' => $phone,
                        'country_code' => $countryCode,
                        'password' => null,
                        'role' => 'customer',
                        'is_active' => 1,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    $name = $displayName;
                }
            }

            // ── Validate stock & build items ────────────────────────────────
            $orderItems = [];
            $subtotal = 0;

            foreach ($validated['items'] as $item) {
                $product = DB::table('product')->where('id', $item['product_id'])->first();

                if (! $product) {
                    DB::rollBack();

                    return response()->json(['success' => false, 'message' => "Product #{$item['product_id']} not found."], 422);
                }

                // ── Resolve variant ─────────────────────────────────────────
                $variant = null;
                $variantId = ! empty($item['variant_id']) ? (int) $item['variant_id'] : null;

                if ($variantId) {
                    $variant = DB::table('product_variants')
                        ->where('id', $variantId)
                        ->where('product_id', $product->id)
                        ->where('status', 1)
                        ->first();

                    if (! $variant) {
                        DB::rollBack();

                        return response()->json([
                            'success' => false,
                            'message' => "Variant #{$variantId} not found or inactive for \"{$product->pname}\".",
                        ], 422);
                    }
                }

                // ── Stock check ─────────────────────────────────────────────
                if (! $product->is_weight_based) {
                    $availableStock = $variant ? (int) $variant->stock : (int) $product->stock;
                    if ($availableStock < (int) $item['quantity']) {
                        DB::rollBack();
                        $label = $variant ? "{$product->pname} (variant #{$variantId})" : $product->pname;

                        return response()->json([
                            'success' => false,
                            'message' => "Insufficient stock for \"{$label}\". Available: {$availableStock}.",
                        ], 422);
                    }
                }

                // ── Pricing ──────────────────────────────────────────────────
                $originalPrice = $variant ? (float) $variant->price : (float) $product->pprice;

                $lineTotal = $item['price'] * $item['quantity'];
                $subtotal += $lineTotal;
                $taxRate = (float) $product->tax_percentage;
                $taxAmount = round($lineTotal * $taxRate / (100 + $taxRate), 2);

                $orderItems[] = [
                    'product_id' => $product->id,
                    'product_name' => $product->pname,
                    'variant_id' => $variantId,
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'original_price' => $originalPrice,
                    'tax_rate' => $taxRate,
                    'tax_amount' => $taxAmount,
                    'is_weight_based' => (bool) $product->is_weight_based,
                ];
            }

            $discountAmount = (float) ($validated['discount_amount'] ?? 0);
            $totalAmount = max(0, $subtotal - $discountAmount);

            $orderPrefix = Setting::get('order_prefix', 'POS');
            $orderNo = $orderPrefix.date('Ymd').strtoupper(substr(uniqid(), -6));

            $orderId = DB::table('online_orders')->insertGetId([
                'store_id' => $this->storeId(),
                'order_no' => $orderNo,
                'user_id' => $userId,
                'address_id' => null,
                'time_slot_id' => null,
                'guest_phone' => $phone,
                'pos_customer_name' => $name,
                'total_amount' => $totalAmount,
                'delivery_charge' => 0,
                'discount_amount' => $discountAmount,
                'payment_method' => $validated['payment_method'],
                'payment_status' => 'paid',
                'delivery_notes' => null,
                'status' => 'COMPLETED',
                'source' => 'pos',
                'is_exported_to_pos' => 0,
                'created_at' => now(),
            ]);

            foreach ($orderItems as $item) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id' => $item['product_id'],
                    'variant_id' => $item['variant_id'],
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'original_price' => $item['original_price'],
                    'deal_id' => null,
                    'tax_rate' => $item['tax_rate'],
                    'tax_amount' => $item['tax_amount'],
                ]);

                if (! $item['is_weight_based']) {
                    if ($item['variant_id']) {
                        DB::table('product_variants')
                            ->where('id', $item['variant_id'])
                            ->decrement('stock', (int) $item['quantity']);
                    } else {
                        DB::table('product')
                            ->where('id', $item['product_id'])
                            ->decrement('stock', (int) $item['quantity']);
                        // Low stock push alert (non-blocking)
                        $newStock = DB::table('product')->where('id', $item['product_id'])->value('stock');
                        if ($newStock <= 10) {
                            try {
                                app(FirebaseService::class)->sendLowStockAlert($item['product_name'], (int) $newStock);
                            } catch (\Exception $e) { /* non-blocking */ }
                        }
                    }
                }
            }

            DB::commit();

            // ── MSG91 WhatsApp notification ─────────────────────────────────
            if ($phone) {
                try {
                    $fullPhone = ltrim($countryCode, '+').$phone;
                    app(\App\Services\MSG91Service::class)->sendOrderCompleted($fullPhone, $orderNo);
                } catch (\Exception $e) {
                    \Illuminate\Support\Facades\Log::warning('POS: MSG91 notification failed', [
                        'order_no' => $orderNo,
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Order placed successfully.',
                'data' => [
                    'order_no' => $orderNo,
                    'subtotal' => round($subtotal, 2),
                    'discount_amount' => round($discountAmount, 2),
                    'total_amount' => round($totalAmount, 2),
                    'payment_method' => $validated['payment_method'],
                    'customer_name' => $name,
                    'customer_phone' => $phone,
                    'created_at' => now()->format('d M Y, h:i A'),
                    'items' => collect($orderItems)->map(fn ($i) => [
                        'name' => $i['product_name'],
                        'qty' => $i['quantity'],
                        'price' => $i['price'],
                        'total' => round($i['price'] * $i['quantity'], 2),
                    ]),
                ],
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to place order: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * GET /api/pos/recent-orders
     *
     * Returns the 50 most recent POS orders.
     */
    /**
     * GET /api/pos/recent-orders
     *
     * Query params:
     *   per_page  - integer (default 15, max 100)
     *   page      - integer (default 1)
     *   search    - order_no / customer name / phone
     *   status    - order status filter
     */
    public function recentOrders(Request $request)
    {
        $query = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->where('source', 'pos')
            ->orderByDesc('created_at');

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('order_no', 'like', "%{$search}%")
                    ->orWhere('pos_customer_name', 'like', "%{$search}%")
                    ->orWhere('guest_phone', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status')) {
            $query->where('status', strtoupper($request->status));
        }

        $perPage = min((int) $request->get('per_page', 15), 100);

        $orders = $query->paginate($perPage, [
            'id',
            'order_no',
            'total_amount',
            'discount_amount',
            'payment_method',
            'payment_status',
            'pos_customer_name',
            'guest_phone',
            'status',
            'created_at',
        ]);

        return response()->json([
            'success' => true,
            'data' => $orders,
        ]);
    }
}
