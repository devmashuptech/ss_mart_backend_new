<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Services\FirebaseService;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PosController extends Controller
{
    /**
     * GET /pos/products
     * Returns all active products with categories for the POS grid.
     */
    public function products(Request $request): JsonResponse
    {
        try {
            $query = DB::table('product')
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
                    'product.hsn_code',
                    'product.Barcode',
                    'product.cid',
                    'product.is_weight_based',
                    'product.weight_unit',
                    'product.price_per_unit',
                    'category.catname as category_name',
                );

            if ($request->filled('search')) {
                $s = $request->search;
                $query->where(function ($q) use ($s) {
                    $q->where('product.pname', 'like', "%{$s}%")
                        ->orWhere('product.sname', 'like', "%{$s}%")
                        ->orWhere('product.Barcode', 'like', "%{$s}%");
                });
            }

            if ($request->filled('category_id')) {
                $query->where('product.cid', $request->category_id);
            }

            $products = $query->orderBy('product.pname')->get()->map(fn ($p) => [
                'id'             => $p->id,
                'name'           => $p->pname,
                'short_name'     => $p->sname,
                'original_price' => (float) $p->pprice,
                'selling_price'  => (float) $p->sprice,
                'stock'          => (int) $p->stock,
                'image'          => $p->pimg ? url($p->pimg) : null,
                'weight'         => $p->pgms,
                'unit'           => $p->unit,
                'tax_rate'       => (float) $p->tax_percentage,
                'barcode'        => $p->Barcode,
                'category_id'    => $p->cid,
                'category_name'  => $p->category_name,
                'is_weight_based'=> (bool) $p->is_weight_based,
                'weight_unit'    => $p->weight_unit ?: 'kg',
                'price_per_unit' => (float) ($p->price_per_unit ?: $p->sprice),
            ]);

            $categories = DB::table('category')->orderBy('catname')->get(['id', 'catname', 'catimg'])->map(fn ($c) => [
                'id'    => $c->id,
                'name'  => $c->catname,
                'image' => $c->catimg ? url($c->catimg) : null,
            ]);

            return response()->json([
                'success' => true,
                'data'    => ['products' => $products, 'categories' => $categories],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load products.'], 500);
        }
    }

    /**
     * GET /pos/customer-lookup?phone=
     */
    public function customerLookup(Request $request): JsonResponse
    {
        $phone = trim($request->get('phone', ''));

        if (strlen($phone) < 6) {
            return response()->json(['found' => false, 'user' => null]);
        }

        $user = DB::table('users')
            ->where('phone', $phone)
            ->whereNull('deleted_at')
            ->select('id', 'name', 'phone', 'country_code', 'email')
            ->first();

        if ($user) {
            return response()->json(['found' => true, 'user' => (array) $user]);
        }

        return response()->json(['found' => false, 'user' => null]);
    }

    /**
     * POST /pos/order
     */
    public function placeOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'items'                  => 'required|array|min:1',
            'items.*.product_id'     => 'required|integer|exists:product,id',
            'items.*.quantity'       => 'required|numeric|min:0.001',
            'items.*.price'          => 'required|numeric|min:0',
            'payment_method'         => 'required|in:cash,upi,card,other',
            'discount_amount'        => 'nullable|numeric|min:-1',
            'customer_name'          => 'nullable|string|max:100',
            'customer_phone'         => 'nullable|string|max:20',
        ]);

        DB::beginTransaction();
        try {
            $userId = null;
            $phone  = $validated['customer_phone'] ?? null;
            $name   = $validated['customer_name'] ?? null;

            if ($phone) {
                $existing = DB::table('users')->where('phone', $phone)->whereNull('deleted_at')->first();
                if ($existing) {
                    $userId = $existing->id;
                    $name   = $name ?: $existing->name;
                } else {
                    $displayName = $name ?: ('Customer ' . $phone);
                    $userId = DB::table('users')->insertGetId([
                        'name'         => $displayName,
                        'email'        => 'pos_' . $phone . '@pos.local',
                        'phone'        => $phone,
                        'country_code' => '+91',
                        'password'     => null,
                        'role'         => 'customer',
                        'is_active'    => 1,
                        'created_at'   => now(),
                        'updated_at'   => now(),
                    ]);
                    $name = $displayName;
                }
            }

            $orderItems = [];
            $subtotal   = 0;

            foreach ($validated['items'] as $item) {
                $product = DB::table('product')->where('id', $item['product_id'])->first();

                if (! $product) {
                    DB::rollBack();
                    return response()->json(['type' => 'error', 'message' => "Product #{$item['product_id']} not found."], 422);
                }

                if (! $product->is_weight_based && (int) $product->stock < (int) $item['quantity']) {
                    DB::rollBack();
                    return response()->json(['type' => 'error', 'message' => "Insufficient stock for \"{$product->pname}\". Available: {$product->stock}."], 422);
                }

                $lineTotal  = $item['price'] * $item['quantity'];
                $subtotal  += $lineTotal;
                $taxRate    = (float) $product->tax_percentage;
                $taxAmount  = round($lineTotal * $taxRate / (100 + $taxRate), 2);

                $orderItems[] = [
                    'product_id'     => $product->id,
                    'quantity'       => $item['quantity'],
                    'price'          => $item['price'],
                    'original_price' => (float) $product->pprice,
                    'tax_rate'       => $taxRate,
                    'tax_amount'     => $taxAmount,
                ];
            }

            $discountAmount = (float) ($validated['discount_amount'] ?? 0);
            $totalAmount    = max(0, $subtotal - $discountAmount);
            $orderNo        = 'POS' . date('Ymd') . strtoupper(substr(uniqid(), -6));

            $orderId = DB::table('online_orders')->insertGetId([
                'order_no'            => $orderNo,
                'user_id'             => $userId,
                'address_id'          => null,
                'time_slot_id'        => null,
                'guest_phone'         => $phone,
                'pos_customer_name'   => $name,
                'total_amount'        => $totalAmount,
                'delivery_charge'     => 0,
                'discount_amount'     => $discountAmount,
                'payment_method'      => $validated['payment_method'],
                'payment_status'      => 'paid',
                'status'              => 'COMPLETED',
                'source'              => 'pos',
                'is_exported_to_pos'  => 0,
                'created_at'          => now(),
            ]);

            foreach ($orderItems as $item) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id'      => $item['product_id'],
                    'quantity'        => $item['quantity'],
                    'price'           => $item['price'],
                    'original_price'  => $item['original_price'],
                    'deal_id'         => null,
                    'tax_rate'        => $item['tax_rate'],
                    'tax_amount'      => $item['tax_amount'],
                ]);

                $prod = DB::table('product')->where('id', $item['product_id'])->first();
                if (! $prod->is_weight_based) {
                    $beforeStock = (float) $prod->stock;
                    DB::table('product')->where('id', $item['product_id'])->decrement('stock', (int) $item['quantity']);
                    $newStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');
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
                    if ($newStock <= 10) {
                        try { app(FirebaseService::class)->sendLowStockAlert($prod->pname, (int) $newStock); } catch (\Exception) {}
                    }
                }
            }

            DB::commit();

            $receiptItems = collect($orderItems)->map(function ($item) {
                $product = DB::table('product')->where('id', $item['product_id'])->first();
                return [
                    'name'  => $product->pname,
                    'qty'   => $item['quantity'],
                    'price' => $item['price'],
                    'total' => round($item['price'] * $item['quantity'], 2),
                ];
            });

            return response()->json([
                'type'    => 'success',
                'message' => 'Order placed successfully.',
                'data'    => [
                    'order_no'        => $orderNo,
                    'subtotal'        => $subtotal,
                    'discount_amount' => $discountAmount,
                    'total_amount'    => $totalAmount,
                    'payment_method'  => $validated['payment_method'],
                    'customer_name'   => $name,
                    'customer_phone'  => $phone,
                    'created_at'      => now()->format('d M Y, h:i A'),
                    'items'           => $receiptItems,
                ],
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json(['type' => 'error', 'message' => 'Failed to place order: ' . $e->getMessage()], 500);
        }
    }

    /**
     * GET /pos/recent-orders
     */
    public function recentOrders(): JsonResponse
    {
        try {
            $orders = DB::table('online_orders')
                ->where('source', 'pos')
                ->orderByDesc('created_at')
                ->limit(50)
                ->get(['id', 'order_no', 'total_amount', 'payment_method', 'pos_customer_name', 'guest_phone', 'created_at', 'discount_amount']);

            $orderIds = $orders->pluck('id')->toArray();
            $items    = collect();
            if (! empty($orderIds)) {
                $items = DB::table('online_order_items')
                    ->join('product', 'online_order_items.product_id', '=', 'product.id')
                    ->whereIn('online_order_id', $orderIds)
                    ->select('online_order_items.*', 'product.pname as name')
                    ->get();
            }

            $result = $orders->map(function ($order) use ($items) {
                $orderItems = $items->where('online_order_id', $order->id)->values();
                return [
                    'id'             => $order->id,
                    'order_no'       => $order->order_no,
                    'total_amount'   => (float) $order->total_amount,
                    'discount_amount'=> (float) $order->discount_amount,
                    'subtotal'       => (float) $order->total_amount + (float) $order->discount_amount,
                    'payment_method' => $order->payment_method,
                    'customer_name'  => $order->pos_customer_name,
                    'customer_phone' => $order->guest_phone,
                    'created_at'     => $order->created_at ? \Carbon\Carbon::parse($order->created_at)->format('d M Y, h:i A') : null,
                    'items'          => $orderItems->map(fn ($i) => [
                        'name'  => $i->name,
                        'qty'   => (float) $i->quantity,
                        'price' => (float) $i->price,
                        'total' => round($i->price * $i->quantity, 2),
                    ])->toArray(),
                ];
            });

            return response()->json(['success' => true, 'data' => $result]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load recent orders.'], 500);
        }
    }
}
