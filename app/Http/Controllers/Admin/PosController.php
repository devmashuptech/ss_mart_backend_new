<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\FirebaseService;
use App\Services\InventoryService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class PosController extends Controller
{
    /**
     * Render the POS page.
     */
    public function index()
    {
        $storeId = $this->storeId();

        $products = DB::table('product')
            ->leftJoin('category', 'product.cid', '=', 'category.id')
            ->where('product.store_id', $storeId)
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
            ->get()
            ->map(fn ($p) => [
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
            ]);

        $categories = DB::table('category')
            ->where('store_id', $storeId)
            ->orderBy('catname')
            ->get(['id', 'catname', 'catimg'])
            ->map(fn ($c) => [
                'id' => $c->id,
                'name' => $c->catname,
                'image' => $c->catimg ? url($c->catimg) : null,
            ]);

        return Inertia::render('Admin/POS/Index', [
            'products' => $products,
            'categories' => $categories,
        ]);
    }

    /**
     * Look up a customer by phone number.
     */
    public function customerLookup(Request $request)
    {
        $phone = trim($request->get('phone', ''));

        if (strlen($phone) < 6) {
            return response()->json(['found' => false, 'user' => null]);
        }

        // Strip leading country code digits for a flexible match
        $user = DB::table('users')
            ->where('store_id', $this->storeId())
            ->where('phone', $phone)
            ->whereNull('deleted_at')
            ->select('id', 'name', 'phone', 'country_code', 'email')
            ->first();

        if ($user) {
            return response()->json([
                'found' => true,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'phone' => $user->phone,
                    'email' => $user->email,
                ],
            ]);
        }

        return response()->json(['found' => false, 'user' => null]);
    }

    /**
     * Place a POS order.
     */
    public function placeOrder(Request $request)
    {
        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:product,id',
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

            if ($phone) {
                $existingUser = DB::table('users')
                    ->where('store_id', $this->storeId())
                    ->where('phone', $phone)
                    ->whereNull('deleted_at')
                    ->first();

                if ($existingUser) {
                    $userId = $existingUser->id;
                    // Use stored name if caller didn't send one
                    if (! $name) {
                        $name = $existingUser->name;
                    }
                } else {
                    // Create a new walk-in customer
                    $displayName = $name ?: ('Customer '.$phone);
                    $userId = DB::table('users')->insertGetId([
                        'name' => $displayName,
                        'email' => 'pos_'.$phone.'@pos.local',
                        'phone' => $phone,
                        'country_code' => '+91',
                        'password' => null,
                        'role' => 'customer',
                        'store_id' => $this->storeId(),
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
                $product = DB::table('product')->where('store_id', $this->storeId())->where('id', $item['product_id'])->first();

                if (! $product) {
                    DB::rollBack();

                    return response()->json(['type' => 'error', 'message' => "Product #{$item['product_id']} not found."], 422);
                }

                if (! $product->is_weight_based && (int) $product->stock < (int) $item['quantity']) {
                    DB::rollBack();

                    return response()->json(['type' => 'error', 'message' => "Insufficient stock for \"{$product->pname}\". Available: {$product->stock}."], 422);
                }

                $lineTotal = $item['price'] * $item['quantity'];
                $subtotal += $lineTotal;
                $taxRate = (float) $product->tax_percentage;
                $taxAmount = round($lineTotal * $taxRate / (100 + $taxRate), 2);

                $orderItems[] = [
                    'product_id' => $product->id,
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'original_price' => (float) $product->pprice,
                    'deal_id' => null,
                    'tax_rate' => $taxRate,
                    'tax_amount' => $taxAmount,
                ];
            }

            $discountAmount = (float) ($validated['discount_amount'] ?? 0);
            $totalAmount = max(0, $subtotal - $discountAmount);

            // Generate order number
            $orderNo = 'POS'.date('Ymd').strtoupper(substr(uniqid(), -6));

            $orderId = DB::table('online_orders')->insertGetId([
                'order_no' => $orderNo,
                'user_id' => $userId,
                'address_id' => null,
                'time_slot_id' => null,
                'store_id' => $this->storeId(),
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
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'original_price' => $item['original_price'],
                    'deal_id' => $item['deal_id'],
                    'tax_rate' => $item['tax_rate'],
                    'tax_amount' => $item['tax_amount'],
                ]);

                // Deduct stock (skip for weight-based products — stock is informational)
                $prod = DB::table('product')->where('id', $item['product_id'])->first();
                if (! $prod->is_weight_based) {
                    $beforeStock = (float) $prod->stock;
                    DB::table('product')
                        ->where('id', $item['product_id'])
                        ->decrement('stock', (int) $item['quantity']);
                    $newStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');
                    // Log inventory movement
                    app(InventoryService::class)->logMovement(
                        productId: $item['product_id'],
                        variantId: null,
                        type: 'sale_out',
                        quantity: (float) $item['quantity'],
                        beforeStock: $beforeStock,
                        afterStock: $newStock,
                        referenceType: 'pos_order',
                        referenceId: $orderId,
                    );
                    // Low stock push alert (non-blocking)
                    if ($newStock <= 10) {
                        try {
                            app(FirebaseService::class)->sendLowStockAlert($prod->pname, (int) $newStock);
                        } catch (\Exception $e) { /* non-blocking */
                        }
                    }
                }
            }

            DB::commit();

            // Build receipt data to return
            $order = DB::table('online_orders')->where('id', $orderId)->first();

            return response()->json([
                'type' => 'success',
                'message' => 'Order placed successfully.',
                'data' => [
                    'order_no' => $orderNo,
                    'total_amount' => $totalAmount,
                    'discount_amount' => $discountAmount,
                    'subtotal' => $subtotal,
                    'payment_method' => $validated['payment_method'],
                    'customer_name' => $name,
                    'customer_phone' => $phone,
                    'created_at' => now()->format('d M Y, h:i A'),
                    'items' => collect($orderItems)->map(function ($item) {
                        $product = DB::table('product')->where('id', $item['product_id'])->first();

                        return [
                            'name' => $product->pname,
                            'qty' => $item['quantity'],
                            'price' => $item['price'],
                            'total' => round($item['price'] * $item['quantity'], 2),
                        ];
                    }),
                ],
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json(['type' => 'error', 'message' => 'Failed to place order: '.$e->getMessage()], 500);
        }
    }

    /**
     * Get recent POS orders for the history panel.
     */
    public function recentOrders()
    {
        $orders = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->where('source', 'pos')
            ->orderByDesc('created_at')
            ->limit(50)
            ->get(['id', 'order_no', 'total_amount', 'payment_method', 'pos_customer_name', 'guest_phone', 'created_at', 'discount_amount']);

        $orderIds = $orders->pluck('id')->toArray();
        $items = collect();
        if (! empty($orderIds)) {
            $items = DB::table('online_order_items')
                ->join('product', 'online_order_items.product_id', '=', 'product.id')
                ->whereIn('online_order_id', $orderIds)
                ->select('online_order_items.*', 'product.pname as name')
                ->get();
        }

        foreach ($orders as $order) {
            $order->total_amount = (float) $order->total_amount;
            $order->discount_amount = (float) $order->discount_amount;

            $order->customer_name = $order->pos_customer_name;
            $order->customer_phone = $order->guest_phone;
            $order->subtotal = $order->total_amount + $order->discount_amount;

            if ($order->created_at) {
                // Return explicitly string format matches existing "placeOrder" format
                $order->created_at = \Carbon\Carbon::parse($order->created_at)->format('d M Y, h:i A');
            }

            $orderItems = $items->where('online_order_id', $order->id)->values();
            $order->items = $orderItems->map(function ($item) {
                return [
                    'name' => $item->name,
                    'qty' => (float) $item->quantity,
                    'price' => (float) $item->price,
                    'total' => round($item->price * $item->quantity, 2),
                ];
            })->toArray();
        }

        return response()->json(['type' => 'success', 'data' => $orders]);
    }
}
