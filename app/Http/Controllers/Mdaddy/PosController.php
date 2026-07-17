<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\CustomerLedger;
use App\Models\ProductAttribute;
use App\Models\ProductAttributeValue;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Services\DeliveryAssignmentService;
use App\Services\DeliveryAutoAssignService;
use App\Services\FirebaseService;
use App\Services\LedgerService;
use App\Services\MSG91Service;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Razorpay\Api\Api;

class PosController extends BaseController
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
            ->get(['pva.variant_id', 'pa.name as attribute_name', 'pav.value as attribute_value', 'pav.color_code'])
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
            'tax_rate' => (float) ($p->tax_percentage ?? 0.0),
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
                            'color_code' => $a->color_code,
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
        try {
            $request->validate([
                'phone' => 'required|string|min:6|max:20',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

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

        // Wallet balance (store owes customer — negative ledger balance returned as positive)
        $walletBalance = app(LedgerService::class)->getCustomerBalance((int) $user->id);

        // Due amount (customer owes store — positive ledger balance)
        $ledgerBalance = (float) (CustomerLedger::where('user_id', $user->id)->latest('id')->value('balance') ?? 0);
        $dueAmount = $ledgerBalance > 0 ? $ledgerBalance : 0.0;

        // Loyalty points balance
        $loyaltyBalance = (float) (DB::table('loyalty_accounts')->where('user_id', $user->id)->value('balance') ?? 0);

        return response()->json([
            'success' => true,
            'found' => true,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'phone' => $user->phone,
                'country_code' => $user->country_code,
                'email' => $user->email,
                'due_amount' => round($dueAmount, 2),
                'wallet_balance' => round($walletBalance, 2),
                'loyalty_points' => round($loyaltyBalance, 2),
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
        try {
            $validated = $request->validate([
                'items' => 'required|array|min:1',
                'items.*.product_id' => 'required|integer|exists:product,id',
                'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
                'items.*.quantity' => 'required|numeric|min:0.001',
                'items.*.price' => 'required|numeric|min:0',
                'payment_method' => 'required|in:cash,upi,card,other',
                'discount_amount' => 'nullable|numeric|min:0',
                'amount_paid' => 'nullable|numeric|min:0',
                'customer_name' => 'nullable|string|max:100',
                'customer_phone' => 'nullable|string|max:20',
                'delivery_charge' => 'nullable|numeric|min:0',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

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
                    ->where('store_id', $this->storeId())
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
            $deliveryCharge = (float) ($validated['delivery_charge'] ?? 0);
            $totalAmount = max(0, $subtotal - $discountAmount + $deliveryCharge);

            // ── Partial payment / due logic ──────────────────────────────
            $amountPaid = isset($validated['amount_paid'])
                ? min((float) $validated['amount_paid'], $totalAmount)
                : $totalAmount;
            $balanceDue = max(0, round($totalAmount - $amountPaid, 2));

            if ($balanceDue > 0 && ! $phone) {
                DB::rollBack();

                return response()->json([
                    'success' => false,
                    'message' => 'Customer phone is required when placing an order with a balance due.',
                ], 422);
            }

            $paymentStatus = match (true) {
                $amountPaid <= 0 => 'unpaid',
                $balanceDue > 0 => 'partial',
                default => 'paid',
            };

            $orderPrefix = Setting::where('key', 'order_prefix')->value('value') ?? 'POS';
            // Financial year starts April 1 — e.g. Apr 2026 → FY 2627
            $fyStart = now()->month >= 4
                ? now()->format('y') . now()->addYear()->format('y')
                : now()->subYear()->format('y') . now()->format('y');
            $fyStartDate = now()->month >= 4
                ? now()->startOfYear()->addMonths(3)->startOfMonth()
                : now()->subYear()->startOfYear()->addMonths(3)->startOfMonth();
            $orderPattern = $orderPrefix . $fyStart . '-';
            $lastOrder = DB::table('online_orders')
                ->where('order_no', 'like', $orderPattern . '%')
                ->where('created_at', '>=', $fyStartDate)
                ->orderByDesc('id')
                ->value('order_no');
            $nextSeq = 1;
            if ($lastOrder) {
                $seqPart = substr($lastOrder, strlen($orderPattern)); // skip prefix + FYYY-storeId-
                $nextSeq = ((int) $seqPart) + 1;
            }
            $orderNo = $orderPattern . $nextSeq;

            $orderId = DB::table('online_orders')->insertGetId([
                'store_id' => $this->storeId(),
                'order_no' => $orderNo,
                'user_id' => $userId,
                'address_id' => null,
                'time_slot_id' => null,
                'guest_phone' => $phone,
                'pos_customer_name' => $name,
                'total_amount' => $totalAmount,
                'amount_paid' => $amountPaid,
                'balance_due' => $balanceDue,
                'delivery_charge' => $deliveryCharge,
                'discount_amount' => $discountAmount,
                'payment_method' => $validated['payment_method'],
                'payment_status' => $paymentStatus,
                'delivery_notes' => null,
                'status' => 'COMPLETED',
                'source' => 'pos',
                'is_exported_to_pos' => 0,
                'created_at' => now(),
            ]);

            // ── Record due in customer ledger ────────────────────────────
            if ($balanceDue > 0 && $userId) {
                app(LedgerService::class)->recordCustomerEntry(
                    userId: $userId,
                    type: 'sale',
                    debit: $balanceDue,
                    credit: 0,
                    refType: 'online_orders',
                    refId: $orderId,
                    description: "POS Order #{$orderNo} – balance due",
                    paymentMethod: null,
                );
            }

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
                            ->decrement('stock', $item['quantity']);
                    } else {
                        DB::table('product')
                            ->where('id', $item['product_id'])
                            ->decrement('stock', $item['quantity']);
                        // Low stock push alert (non-blocking)
                        $newStock = DB::table('product')->where('id', $item['product_id'])->value('stock');
                        if ($newStock <= 10) {
                            try {
                                app(FirebaseService::class)->sendLowStockAlert($item['product_name'], (int) $newStock);
                            } catch (\Exception $e) { /* non-blocking */
                            }
                        }
                    }
                }
            }

            DB::commit();

            // ── MSG91 WhatsApp notification ─────────────────────────────────
            if ($phone) {
                try {
                    $fullPhone = ltrim($countryCode, '+').$phone;
                    app(MSG91Service::class)->sendOrderCompleted($fullPhone, $orderNo);
                } catch (\Exception $e) {
                    Log::warning('POS: MSG91 notification failed', [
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
                    'delivery_charge' => round($deliveryCharge, 2),
                    'total_amount' => round($totalAmount, 2),
                    'amount_paid' => round($amountPaid, 2),
                    'balance_due' => round($balanceDue, 2),
                    'payment_status' => $paymentStatus,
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
    /**     * GET /mdaddy/v1/pos/orders
     *
     * Paginated list of all orders with date filters and search.
     *
     * Query params:
     *   search   - order_no or numeric order ID
     *   from     - YYYY-MM-DD  (created_at start)
     *   to       - YYYY-MM-DD  (created_at end, inclusive)
     *   status   - NEW | CONFIRMED | PROCESSING | OUT_FOR_DELIVERY | DELIVERED | COMPLETED | CANCELLED
     *   source   - pos | online  (omit for all)
     *   per_page - integer (default 20, max 100)
     *   page     - integer (default 1)
     */
    public function listOrders(Request $request)
    {
        $query = DB::table('online_orders')
            ->where('online_orders.store_id', $this->storeId())
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->orderByDesc('online_orders.created_at')
            ->select(
                'online_orders.id',
                'online_orders.order_no',
                'online_orders.total_amount',
                'online_orders.discount_amount',
                'online_orders.amount_paid',
                'online_orders.balance_due',
                'online_orders.payment_method',
                'online_orders.payment_status',
                'online_orders.status',
                'online_orders.source',
                'online_orders.pos_customer_name',
                'online_orders.guest_phone',
                'online_orders.created_at',
                'users.id as user_id',
                'users.name as user_name',
                'users.phone as user_phone',
            );

        // Search by order_no or numeric order ID
        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('online_orders.order_no', 'like', "%{$search}%")
                    ->orWhere('users.name', 'like', "%{$search}%")
                    ->orWhere('users.phone', 'like', "%{$search}%")
                    ->orWhere('online_orders.pos_customer_name', 'like', "%{$search}%")
                    ->orWhere('online_orders.guest_phone', 'like', "%{$search}%");
                if (is_numeric($search)) {
                    $q->orWhere('online_orders.id', (int) $search);
                }
            });
        }

        // Date range
        if ($from = $request->input('from')) {
            $query->whereDate('online_orders.created_at', '>=', $from);
        }
        if ($to = $request->input('to')) {
            $query->whereDate('online_orders.created_at', '<=', $to);
        }

        // Status filter
        if ($status = $request->input('status')) {
            $query->where('online_orders.status', strtoupper($status));
        }

        // Source filter
        if ($source = $request->input('source')) {
            $query->where('online_orders.source', strtolower($source));
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $paginator = $query->paginate($perPage);

        return response()->json([
            'success' => true,
            'data' => collect($paginator->items())->map(fn ($o) => [
                'id' => $o->id,
                'order_no' => $o->order_no,
                'status' => $o->status,
                'source' => $o->source,
                'payment_method' => $o->payment_method,
                'payment_status' => $o->payment_status,
                'total_amount' => (float) $o->total_amount,
                'discount_amount' => (float) ($o->discount_amount ?? 0),
                'amount_paid' => (float) ($o->amount_paid ?? $o->total_amount),
                'balance_due' => (float) ($o->balance_due ?? 0),
                'customer' => [
                    'id' => $o->user_id,
                    'name' => $o->user_name ?? $o->pos_customer_name,
                    'phone' => $o->user_phone ?? $o->guest_phone,
                ],
                'created_at' => $o->created_at,
            ]),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**     * GET /mdaddy/v1/pos/orders/{id}
     *
     * Full detail of a single POS order including all line items, product info, and payment summary.
     */
    public function showOrder(int $id)
    {
        $order = DB::table('online_orders')
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->where('online_orders.id', $id)
            ->where('online_orders.store_id', $this->storeId())
            ->select(
                'online_orders.id',
                'online_orders.order_no',
                'online_orders.total_amount',
                'online_orders.discount_amount',
                'online_orders.amount_paid',
                'online_orders.balance_due',
                'online_orders.delivery_charge',
                'online_orders.payment_method',
                'online_orders.payment_status',
                'online_orders.status',
                'online_orders.pos_customer_name',
                'online_orders.guest_phone',
                'online_orders.source',
                'online_orders.created_at',
                'users.id as user_id',
                'users.name as user_name',
                'users.phone as user_phone',
                'users.email as user_email',
            )
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found'], 404);
        }

        $items = DB::table('online_order_items')
            ->leftJoin('product', 'online_order_items.product_id', '=', 'product.id')
            ->leftJoin('product_variants', 'online_order_items.variant_id', '=', 'product_variants.id')
            ->where('online_order_items.online_order_id', $id)
            ->select(
                'online_order_items.id',
                'online_order_items.product_id',
                'online_order_items.variant_id',
                'online_order_items.quantity',
                'online_order_items.price',
                'online_order_items.original_price',
                'online_order_items.tax_rate',
                'online_order_items.tax_amount',
                'product.pname as product_name',
                'product.pimg as product_image',
                'product.unit',
                'product.is_weight_based',
                'product.weight_unit',
                'product_variants.sku as variant_sku',
                'product_variants.image as variant_image',
            )
            ->get()
            ->map(fn ($item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'product_name' => $item->product_name,
                'product_image' => $item->product_image,
                'variant_id' => $item->variant_id,
                'variant_sku' => $item->variant_sku,
                'variant_image' => $item->variant_image,
                'unit' => $item->unit,
                'is_weight_based' => (bool) $item->is_weight_based,
                'weight_unit' => $item->weight_unit,
                'quantity' => (float) $item->quantity,
                'price' => (float) $item->price,
                'original_price' => (float) ($item->original_price ?? $item->price),
                'tax_rate' => (float) ($item->tax_rate ?? 0),
                'tax_amount' => (float) ($item->tax_amount ?? 0),
                'subtotal' => round((float) $item->quantity * (float) $item->price, 2),
            ]);

        // Determine display name and phone
        $customerName = $order->user_name ?? $order->pos_customer_name;
        $customerPhone = $order->user_phone ?? $order->guest_phone;

        // Fetch returns with their items
        $returnsRaw = DB::table('order_returns')
            ->where('online_order_id', $id)
            ->orderBy('created_at')
            ->get();

        $returns = $returnsRaw->map(function ($ret) {
            $retItems = DB::table('order_return_items')
                ->where('order_return_id', $ret->id)
                ->get()
                ->map(fn ($ri) => [
                    'id'            => (int) $ri->id,
                    'order_item_id' => $ri->order_item_id ? (int) $ri->order_item_id : null,
                    'product_name'  => $ri->product_name,
                    'quantity'      => (float) $ri->quantity_returned,
                    'reason'        => $ri->return_reason ?? null,
                ])->all();

            return [
                'id'            => (int) $ret->id,
                'return_number' => 'RET' . str_pad($ret->id, 6, '0', STR_PAD_LEFT),
                'return_date'   => $ret->created_at,
                'status'        => $ret->status,
                'overall_note'  => $ret->overall_note,
                'items'         => $retItems,
                'created_at'    => $ret->created_at,
            ];
        })->all();

        // Fetch refunds (returns with REFUND_ISSUED)
        $refunds = $returnsRaw->filter(fn ($ret) => $ret->status === 'REFUND_ISSUED')
            ->map(function ($ret) {
                $itemsTotal = DB::table('order_return_items')
                    ->where('order_return_id', $ret->id)
                    ->selectRaw('SUM(quantity_returned * unit_price) as total')
                    ->value('total');

                return [
                    'id'            => (int) $ret->id,
                    'return_id'     => (int) $ret->id,
                    'refund_amount' => (float) ($ret->refund_amount ?? $itemsTotal ?? 0),
                    'refund_method' => $ret->refund_method ?? '',
                    'status'        => 'ISSUED',
                    'created_at'    => $ret->refund_issued_at ?? $ret->updated_at,
                ];
            })->values()->all();

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $order->id,
                'order_no' => $order->order_no,
                'status' => $order->status,
                'payment_method' => $order->payment_method,
                'payment_status' => $order->payment_status,
                'customer' => [
                    'id' => $order->user_id,
                    'name' => $customerName,
                    'phone' => $customerPhone,
                    'email' => $order->user_email,
                ],
                'totals' => [
                    'subtotal'        => round(collect($items)->sum('subtotal'), 2),
                    'discount_amount' => (float) ($order->discount_amount ?? 0),
                    'delivery_charge' => (float) ($order->delivery_charge ?? 0),
                    'total_amount'    => (float) $order->total_amount,
                    'amount_paid'     => (float) ($order->amount_paid ?? 0),
                    'balance_due'     => (float) ($order->balance_due ?? 0),
                ],
                'items'      => $items,
                'returns'    => $returns,
                'refunds'    => $refunds,
                'created_at' => $order->created_at,
            ],
        ]);
    }

    /**
     * POST /mdaddy/v1/pos/orders/{id}/payment
     *
     * Record a (partial) payment against a POS order.
     * Updates amount_paid, balance_due, and payment_status (PAID / PARTIAL / UNPAID).
     */
    public function recordPayment(Request $request, int $id)
    {
        $validated = $request->validate([
            'amount' => 'required|numeric|min:0.01',
            'method' => 'required|string|max:50',
        ]);

        $order = DB::table('online_orders')
            ->where('id', $id)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found'], 404);
        }

        $currentPaid  = (float) ($order->amount_paid ?? 0);
        $totalAmount  = (float) $order->total_amount;
        $newPaid      = $currentPaid + (float) $validated['amount'];

        if ($newPaid >= $totalAmount) {
            $newPaid      = $totalAmount;
            $newBalance   = 0.0;
            $paymentStatus = 'PAID';
        } elseif ($newPaid > 0) {
            $newBalance   = round($totalAmount - $newPaid, 2);
            $paymentStatus = 'PARTIAL';
        } else {
            $newBalance   = $totalAmount;
            $paymentStatus = 'UNPAID';
        }

        DB::table('online_orders')->where('id', $id)->update([
            'amount_paid'    => $newPaid,
            'balance_due'    => $newBalance,
            'payment_status' => $paymentStatus,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Payment recorded successfully.',
            'data' => [
                'payment_status' => $paymentStatus,
                'amount_paid'    => $newPaid,
                'balance_due'    => $newBalance,
            ],
        ]);
    }

    /**
     * PUT /mdaddy/v1/pos/orders/{id}/status
     *
     * Update the status of a POS order.
     *
     * Body: { "status": "COMPLETED" }
     */
    public function updateOrderStatus(Request $request, int $id)
    {
        $validated = $request->validate([
            'status' => \App\Support\OrderStatus::validationRule(),
        ]);

        $order = DB::table('online_orders')
            ->where('id', $id)
            ->where('store_id', $this->storeId())
            // ->where('source', 'pos')
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found'], 404);
        }

        $oldStatus = $order->status;
        $newStatus = $validated['status'];
        $statusChanged = $oldStatus !== $newStatus;
        $isCancelling = $statusChanged && $newStatus === 'CANCELLED';

        $updateData = ['status' => $newStatus];

        // Auto-mark PAID when COMPLETED
        if ($newStatus === 'COMPLETED' && strtoupper($order->payment_status ?? 'UNPAID') !== 'PAID') {
            $updateData['payment_status'] = 'PAID';
            $updateData['amount_paid']    = $order->total_amount;
            $updateData['balance_due']    = 0;
        }

        DB::transaction(function () use ($id, $updateData, $isCancelling, $order) {
            DB::table('online_orders')
                ->where('id', $id)
                ->update($updateData);

            if ($isCancelling) {
                app(DeliveryAssignmentService::class)->cancelAssignmentsForOrder(
                    (int) $order->id,
                    $order->order_no ?? null,
                );
            }
        });

        // Send notifications only when status actually changed and a customer exists
        if ($statusChanged) {
            $this->sendStatusNotification($order, $newStatus);
        }

        if ($statusChanged && $newStatus === 'PROCESSING') {
            app(DeliveryAutoAssignService::class)->broadcastToAvailableRiders(
                (int) $id,
                $request->user()?->id,
            );
        }

        return response()->json([
            'success' => true,
            'message' => 'Order status updated successfully.',
            'data' => [
                'id'             => $id,
                'order_no'       => $order->order_no,
                'status'         => $newStatus,
                'payment_status' => $updateData['payment_status'] ?? $order->payment_status,
                'amount_paid'    => (float) ($updateData['amount_paid'] ?? $order->amount_paid),
                'balance_due'    => (float) ($updateData['balance_due'] ?? $order->balance_due),
            ],
        ]);
    }

    /**
     * Send FCM push + WhatsApp notification on POS order status change.
     * Non-blocking — failures are logged but do not affect the response.
     */
    private function sendStatusNotification(object $order, string $newStatus): void
    {
        $statusMessages = [
            'NEW' => ['title' => 'Order Received',           'body' => "Your order #{$order->order_no} has been received."],
            'CONFIRMED' => ['title' => 'Order Confirmed ✅',        'body' => "Your order #{$order->order_no} has been confirmed."],
            'PROCESSING' => ['title' => 'Order Being Prepared 🛒',   'body' => "Your order #{$order->order_no} is being packed."],
            'OUT_FOR_DELIVERY' => ['title' => 'Out for Delivery 🚚',       'body' => "Your order #{$order->order_no} is on its way!"],
            'DELIVERED' => ['title' => 'Order Delivered 🎉',        'body' => "Your order #{$order->order_no} has been delivered."],
            'COMPLETED' => ['title' => 'Order Completed',           'body' => "Your order #{$order->order_no} is complete. Thank you!"],
            'CANCELLED' => ['title' => 'Order Cancelled',           'body' => "Your order #{$order->order_no} has been cancelled."],
        ];

        $msg = $statusMessages[$newStatus] ?? [
            'title' => 'Order Update',
            'body' => "Your order #{$order->order_no} status is now {$newStatus}.",
        ];

        // FCM push to registered user
        if ($order->user_id) {
            try {
                app(FirebaseService::class)->sendToUser(
                    $order->user_id,
                    $msg['title'],
                    $msg['body'],
                    ['order_id' => (string) $order->id, 'order_no' => $order->order_no, 'status' => $newStatus, 'type' => 'order_status']
                );
            } catch (\Throwable $e) {
                Log::warning('POS: FCM notification failed', ['order_id' => $order->id, 'error' => $e->getMessage()]);
            }
        }

        // WhatsApp via MSG91
        $phone = null;
        if ($order->user_id) {
            $user = DB::table('users')->where('id', $order->user_id)->select('phone', 'country_code')->first();
            if ($user?->phone) {
                $phone = ltrim($user->country_code ?: '+91', '+').$user->phone;
            }
        }
        if (! $phone && ! empty($order->guest_phone)) {
            $phone = $order->guest_phone;
        }

        if ($phone) {
            try {
                app(MSG91Service::class)->sendOrderStatusNotification($phone, $order->order_no, $newStatus);
            } catch (\Throwable $e) {
                Log::warning('POS: MSG91 status notification failed', ['order_id' => $order->id, 'error' => $e->getMessage()]);
            }
        }
    }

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

    /**
     * POST /api/mdaddy/v1/pos/orders/{id}/return
     * Process a return for an order (partial or full)
     */
    public function returnOrder(Request $request, int $id)
    {
        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.order_item_id' => 'required|integer|exists:online_order_items,id',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'items.*.reason' => 'required|string|max:255',
            'items.*.note' => 'nullable|string|max:500',
            'overall_note' => 'nullable|string|max:500',
        ]);

        DB::beginTransaction();
        try {
            $order = DB::table('online_orders')
                ->where('id', $id)
                ->where('store_id', $this->storeId())
                ->first();

            if (! $order) {
                return response()->json([
                    'success' => false,
                    'message' => 'Order not found',
                ], 404);
            }

            // Check if order can be returned
            if (in_array($order->status, ['CANCELLED', 'RETURNED'])) {
                return response()->json([
                    'success' => false,
                    'message' => 'Order cannot be returned',
                ], 400);
            }

            // Create return record
            $returnId = DB::table('order_returns')->insertGetId([
                'online_order_id' => $id,
                'user_id' => $order->user_id,
                'status' => 'PENDING',
                'overall_note' => $validated['overall_note'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            foreach ($validated['items'] as $item) {
                // Get order item details
                $orderItem = DB::table('online_order_items')
                    ->where('id', $item['order_item_id'])
                    ->where('online_order_id', $id)
                    ->first();

                if (! $orderItem) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => 'Order item not found',
                    ], 404);
                }

                if ($item['quantity'] > $orderItem->quantity) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => 'Return quantity exceeds ordered quantity',
                    ], 400);
                }

                // Get product name
                $product = DB::table('product')->where('id', $orderItem->product_id)->first();

                DB::table('order_return_items')->insert([
                    'order_return_id' => $returnId,
                    'order_item_id' => $item['order_item_id'],
                    'product_id' => $orderItem->product_id,
                    'variant_id' => $orderItem->variant_id,
                    'product_name' => $product->pname ?? 'Unknown Product',
                    'quantity_returned' => $item['quantity'],
                    'unit_price' => $orderItem->price,
                    'return_reason' => $item['reason'],
                    'return_note' => $item['note'] ?? null,
                ]);

                // Increase stock back
                if ($orderItem->variant_id) {
                    DB::table('product_variants')
                        ->where('id', $orderItem->variant_id)
                        ->increment('stock', $item['quantity']);
                } else {
                    DB::table('product')
                        ->where('id', $orderItem->product_id)
                        ->increment('stock', $item['quantity']);
                }
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Return request submitted successfully',
                'data' => [
                    'return_id' => $returnId,
                ],
            ]);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to process return',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /api/mdaddy/v1/pos/orders/{id}/refund
     * Process refund for a return
     */
    public function refundOrder(Request $request, int $id)
    {
        $validated = $request->validate([
            'return_id' => 'required|integer|exists:order_returns,id',
            'refund_amount' => 'required|numeric|min:0.01',
            'refund_method' => 'required|in:cash,upi,card,bank_transfer,razorpay,wallet,original',
        ]);

        DB::beginTransaction();
        try {
            $order = DB::table('online_orders')
                ->where('id', $id)
                ->where('store_id', $this->storeId())
                ->first();

            if (! $order) {
                return response()->json([
                    'success' => false,
                    'message' => 'Order not found',
                ], 404);
            }

            $return = DB::table('order_returns')
                ->where('id', $validated['return_id'])
                ->where('online_order_id', $id)
                ->first();

            if (! $return) {
                return response()->json([
                    'success' => false,
                    'message' => 'Return not found for this order',
                ], 404);
            }

            if ($return->status !== 'PENDING') {
                return response()->json([
                    'success' => false,
                    'message' => 'Return already processed',
                ], 400);
            }

            // Process refund based on method
            if ($validated['refund_method'] === 'razorpay' && $order->razorpay_payment_id) {
                // Process Razorpay refund
                $razorpayKey = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'razorpay_key')->value('value');
                $razorpaySecret = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'razorpay_secret')->value('value');

                if ($razorpayKey && $razorpaySecret) {
                    $api = new Api($razorpayKey, $razorpaySecret);
                    $refund = $api->payment->fetch($order->razorpay_payment_id)->refund([
                        'amount' => (int) ($validated['refund_amount'] * 100),
                        'speed' => 'normal',
                    ]);

                    DB::table('order_returns')->where('id', $validated['return_id'])->update([
                        'status' => 'REFUND_ISSUED',
                        'refund_method' => 'razorpay',
                        'refund_issued_at' => now(),
                        'updated_at' => now(),
                    ]);
                } else {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => 'Razorpay not configured',
                    ], 500);
                }
            } else {
                // Manual refund
                DB::table('order_returns')->where('id', $validated['return_id'])->update([
                    'status'          => 'REFUND_ISSUED',
                    'refund_method'   => $validated['refund_method'],
                    'refund_amount'   => $validated['refund_amount'],
                    'refund_issued_at' => now(),
                    'updated_at'      => now(),
                ]);
            }

            // Update customer ledger if applicable
            if ($order->user_id && $validated['refund_amount'] > 0) {
                app(LedgerService::class)->recordCustomerEntry(
                    userId: $order->user_id,
                    type: 'refund',
                    debit: 0,
                    credit: $validated['refund_amount'],
                    refType: 'order_returns',
                    refId: $validated['return_id'],
                    description: "Refund for order #{$order->order_no}",
                    paymentMethod: $validated['refund_method'],
                );
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Refund processed successfully',
            ]);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to process refund',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /api/mdaddy/v1/pos/razorpay/create-order
     * Create Razorpay order for POS payment
     */
    public function createRazorpayOrder(Request $request)
    {
        $validated = $request->validate([
            'order_id' => 'required|integer|exists:online_orders,id',
        ]);

        try {
            $order = DB::table('online_orders')
                ->where('id', $validated['order_id'])
                ->first();

            if ($order->payment_status === 'paid') {
                return response()->json([
                    'success' => false,
                    'message' => 'Order is already paid',
                ], 400);
            }

            $amount = $order->balance_due > 0 ? $order->balance_due : $order->total_amount;

            // Get Razorpay keys
            $razorpayKey = DB::table('settings')->where('key', 'razorpay_key')->value('value');
            $razorpaySecret = DB::table('settings')->where('key', 'razorpay_secret')->value('value');

            if (! $razorpayKey || ! $razorpaySecret) {
                return response()->json([
                    'success' => false,
                    'message' => 'Razorpay not configured',
                ], 500);
            }

            $api = new Api($razorpayKey, $razorpaySecret);

            $razorpayOrder = $api->order->create([
                'receipt' => $order->order_no,
                'amount' => (int) ($amount * 100),
                'currency' => 'INR',
                'notes' => [
                    'order_id' => $order->id,
                    'order_no' => $order->order_no,
                ],
            ]);

            return response()->json([
                'success' => true,
                'data' => [
                    'razorpay_order_id' => $razorpayOrder['id'],
                    'razorpay_key' => $razorpayKey,
                    'amount' => $amount,
                    'currency' => 'INR',
                    'order_no' => $order->order_no,
                ],
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create Razorpay order',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * POST /api/mdaddy/v1/pos/razorpay/verify-payment
     * Verify Razorpay payment for POS order
     */
    public function verifyRazorpayPayment(Request $request)
    {
        $validated = $request->validate([
            'order_id' => 'required|integer|exists:online_orders,id',
            'razorpay_payment_id' => 'required|string',
            'razorpay_order_id' => 'required|string',
            'razorpay_signature' => 'required|string',
        ]);

        DB::beginTransaction();
        try {
            $order = DB::table('online_orders')
                ->where('id', $validated['order_id'])
                ->first();

            // Get Razorpay keys
            $razorpayKey = DB::table('settings')->where('key', 'razorpay_key')->value('value');
            $razorpaySecret = DB::table('settings')->where('key', 'razorpay_secret')->value('value');

            if (! $razorpayKey || ! $razorpaySecret) {
                DB::rollBack();

                return response()->json([
                    'success' => false,
                    'message' => 'Razorpay not configured',
                ], 500);
            }

            $api = new Api($razorpayKey, $razorpaySecret);

            $attributes = [
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'razorpay_signature' => $validated['razorpay_signature'],
            ];

            $api->utility->verifyPaymentSignature($attributes);

            // Update order payment
            $amountPaid = $order->amount_paid + ($order->balance_due > 0 ? $order->balance_due : $order->total_amount);
            $balanceDue = max(0, $order->total_amount - $amountPaid);
            $paymentStatus = $balanceDue > 0 ? 'partial' : 'paid';

            DB::table('online_orders')->where('id', $validated['order_id'])->update([
                'amount_paid' => $amountPaid,
                'balance_due' => $balanceDue,
                'payment_status' => $paymentStatus,
                'payment_method' => 'razorpay',
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'razorpay_signature' => $validated['razorpay_signature'],
            ]);

            // Update customer ledger
            if ($order->user_id) {
                app(LedgerService::class)->recordCustomerEntry(
                    userId: $order->user_id,
                    type: 'payment',
                    debit: 0,
                    credit: $amountPaid - $order->amount_paid,
                    refType: 'online_orders',
                    refId: $order->id,
                    description: "Payment for order #{$order->order_no}",
                    paymentMethod: 'razorpay',
                );
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Payment verified successfully',
            ]);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Payment verification failed',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    // ─── POS Product Variants ───────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/pos/products/{productId}/variants
     *
     * Get detailed variants for a product when selected in POS interface.
     * This is used when a user clicks on a variant-based product in POS.
     */
    public function getProductVariantsForPos(int $productId)
    {
        $product = DB::table('product')
            ->where('id', $productId)
            ->first();

        if (! $product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found',
            ], 404);
        }

        $variants = DB::table('product_variants as pv')
            ->where('pv.product_id', $productId)
            ->where('pv.status', 1)
            ->get(['pv.id', 'pv.sku', 'pv.price', 'pv.sale_price', 'pv.stock', 'pv.image', 'pv.shipping_weight_grams']);

        // Fetch attribute labels for each variant
        $variantIds = $variants->pluck('id')->all();
        $variantAttributes = DB::table('product_variant_attributes as pva')
            ->join('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
            ->join('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
            ->whereIn('pva.variant_id', $variantIds)
            ->get(['pva.variant_id', 'pa.name as attribute_name', 'pav.value as attribute_value', 'pav.color_code'])
            ->groupBy('variant_id');

        // Fetch variant images
        $variantImages = DB::table('product_variant_images')
            ->whereIn('variant_id', $variantIds)
            ->orderBy('sort_order')
            ->get(['variant_id', 'id', 'url', 'sort_order'])
            ->groupBy('variant_id');

        $variants = $variants->map(function ($v) use ($variantAttributes, $variantImages) {
            return [
                'id' => $v->id,
                'sku' => $v->sku,
                'price' => (float) $v->price,
                'sale_price' => $v->sale_price !== null ? (float) $v->sale_price : null,
                'stock' => (int) $v->stock,
                'image' => $v->image ? url($v->image) : null,
                'shipping_weight_grams' => $v->shipping_weight_grams,
                'attributes' => isset($variantAttributes[$v->id])
                    ? $variantAttributes[$v->id]->map(fn ($a) => [
                        'name' => $a->attribute_name,
                        'value' => $a->attribute_value,
                        'color_code' => $a->color_code,
                    ])->values()
                    : [],
                'images' => isset($variantImages[$v->id])
                    ? $variantImages[$v->id]->map(fn ($img) => [
                        'id' => $img->id,
                        'url' => url($img->url),
                        'sort_order' => $img->sort_order,
                    ])->values()
                    : [],
            ];
        });

        return response()->json([
            'success' => true,
            'data' => [
                'product' => [
                    'id' => $product->id,
                    'name' => $product->pname,
                    'image' => $product->pimg ? url($product->pimg) : null,
                    'has_variants' => $variants->isNotEmpty(),
                ],
                'variants' => $variants,
            ],
        ]);
    }

    // ─── Attribute Management ──────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/pos/attributes
     *
     * List all product attributes with their values.
     */
    public function listAttributes()
    {
        $attributes = ProductAttribute::with('values')->orderBy('name')->get();

        return response()->json([
            'success' => true,
            'data' => $attributes->map(function ($attr) {
                return [
                    'id' => $attr->id,
                    'name' => $attr->name,
                    'type' => $attr->type,
                    'values' => $attr->values->map(function ($value) {
                        return [
                            'id' => $value->id,
                            'value' => $value->value,
                            'color_code' => $value->color_code,
                        ];
                    }),
                ];
            }),
        ]);
    }

    /**
     * POST /mdaddy/v1/pos/attributes
     *
     * Create a new product attribute.
     */
    public function createAttribute(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:100|unique:product_attributes,name',
            'type' => 'required|in:select,color,text',
            'values' => 'required|array|min:1',
            'values.*.value' => 'required|string|max:100',
            'values.*.color_code' => 'nullable|string|max:10',
        ]);

        DB::beginTransaction();
        try {
            $attribute = ProductAttribute::create([
                'name' => $validated['name'],
                'type' => $validated['type'],
            ]);

            foreach ($validated['values'] as $value) {
                $attribute->values()->create([
                    'value' => $value['value'],
                    'color_code' => $value['color_code'] ?? null,
                ]);
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Attribute created successfully',
                'data' => $attribute->load('values'),
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to create attribute',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * PUT /mdaddy/v1/pos/attributes/{id}
     *
     * Update an existing product attribute.
     */
    public function updateAttribute(Request $request, int $id)
    {
        $attribute = ProductAttribute::find($id);

        if (! $attribute) {
            return response()->json([
                'success' => false,
                'message' => 'Attribute not found',
            ], 404);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:100|unique:product_attributes,name,'.$id,
            'type' => 'required|in:select,color,text',
            'values' => 'required|array|min:1',
            'values.*.id' => 'nullable|integer',
            'values.*.value' => 'required|string|max:100',
            'values.*.color_code' => 'nullable|string|max:10',
        ]);

        DB::beginTransaction();
        try {
            $attribute->update([
                'name' => $validated['name'],
                'type' => $validated['type'],
            ]);

            $existingIds = collect($validated['values'])->pluck('id')->filter()->toArray();
            $attribute->values()->whereNotIn('id', $existingIds)->delete();

            foreach ($validated['values'] as $value) {
                if (! empty($value['id'])) {
                    ProductAttributeValue::where('id', $value['id'])->update([
                        'value' => $value['value'],
                        'color_code' => $value['color_code'] ?? null,
                    ]);
                } else {
                    $attribute->values()->create([
                        'value' => $value['value'],
                        'color_code' => $value['color_code'] ?? null,
                    ]);
                }
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Attribute updated successfully',
                'data' => $attribute->fresh()->load('values'),
            ]);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to update attribute',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * DELETE /mdaddy/v1/pos/attributes/{id}
     *
     * Delete a product attribute and all its values.
     */
    public function deleteAttribute(int $id)
    {
        $attribute = ProductAttribute::find($id);

        if (! $attribute) {
            return response()->json([
                'success' => false,
                'message' => 'Attribute not found',
            ], 404);
        }

        // Check if attribute is used in any variants
        $usedInVariants = DB::table('product_variant_attributes')
            ->join('product_attribute_values', 'product_variant_attributes.attribute_value_id', '=', 'product_attribute_values.id')
            ->where('product_attribute_values.attribute_id', $id)
            ->exists();

        if ($usedInVariants) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete attribute that is used in product variants',
            ], 400);
        }

        DB::beginTransaction();
        try {
            $attribute->values()->delete();
            $attribute->delete();

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Attribute deleted successfully',
            ]);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to delete attribute',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    // ─── Variant Management ────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/pos/products/{productId}/variants
     *
     * List all variants for a specific product.
     */
    public function listVariants(int $productId)
    {
        $product = DB::table('product')
            ->where('id', $productId)
            ->first();

        if (! $product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found',
            ], 404);
        }

        $variants = ProductVariant::where('product_id', $productId)
            ->with(['attributeValues.attribute', 'images'])
            ->orderBy('id')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $variants->map(function ($variant) {
                return [
                    'id' => $variant->id,
                    'sku' => $variant->sku,
                    'price' => (float) $variant->price,
                    'sale_price' => $variant->sale_price ? (float) $variant->sale_price : null,
                    'stock' => (int) $variant->stock,
                    'status' => (int) $variant->status,
                    'shipping_weight_grams' => $variant->shipping_weight_grams,
                    'attribute_values' => $variant->attributeValues->map(function ($av) {
                        return [
                            'id' => $av->id,
                            'value' => $av->value,
                            'color_code' => $av->color_code,
                            'attribute' => [
                                'id' => $av->attribute->id,
                                'name' => $av->attribute->name,
                                'type' => $av->attribute->type,
                            ],
                        ];
                    }),
                    'images' => $variant->images->map(function ($img) {
                        return [
                            'id' => $img->id,
                            'url' => url($img->url),
                            'sort_order' => $img->sort_order,
                        ];
                    }),
                ];
            }),
        ]);
    }

    /**
     * POST /mdaddy/v1/pos/products/{productId}/variants
     *
     * Create a new variant for a product.
     */
    public function createVariant(Request $request, int $productId)
    {
        $product = DB::table('product')
            ->where('id', $productId)
            ->first();

        if (! $product) {
            return response()->json([
                'success' => false,
                'message' => 'Product not found',
            ], 404);
        }

        $validated = $request->validate([
            'sku' => 'nullable|string|max:100|unique:product_variants,sku',
            'price' => 'required|numeric|min:0',
            'sale_price' => 'nullable|numeric|min:0',
            'stock' => 'required|integer|min:0',
            'status' => 'required|in:0,1',
            'shipping_weight_grams' => 'nullable|integer|min:0',
            'attribute_value_ids' => 'required|array|min:1',
            'attribute_value_ids.*' => 'integer|exists:product_attribute_values,id',
        ]);

        DB::beginTransaction();
        try {
            $variant = ProductVariant::create([
                'product_id' => $productId,
                'sku' => $validated['sku'] ?? null,
                'price' => $validated['price'],
                'sale_price' => $validated['sale_price'] ?? null,
                'stock' => $validated['stock'],
                'status' => $validated['status'],
                'shipping_weight_grams' => $validated['shipping_weight_grams'] ?? null,
            ]);

            $variant->attributeValues()->sync($validated['attribute_value_ids']);

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Variant created successfully',
                'data' => $variant->fresh()->load(['attributeValues.attribute', 'images']),
            ], 201);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to create variant',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * PUT /mdaddy/v1/pos/products/{productId}/variants/{variantId}
     *
     * Update an existing variant.
     */
    public function updateVariant(Request $request, int $productId, int $variantId)
    {
        $variant = ProductVariant::where('product_id', $productId)
            ->where('id', $variantId)
            ->first();

        if (! $variant) {
            return response()->json([
                'success' => false,
                'message' => 'Variant not found',
            ], 404);
        }

        $validated = $request->validate([
            'sku' => 'nullable|string|max:100|unique:product_variants,sku,'.$variantId,
            'price' => 'required|numeric|min:0',
            'sale_price' => 'nullable|numeric|min:0',
            'stock' => 'required|integer|min:0',
            'status' => 'required|in:0,1',
            'shipping_weight_grams' => 'nullable|integer|min:0',
            'attribute_value_ids' => 'required|array|min:1',
            'attribute_value_ids.*' => 'integer|exists:product_attribute_values,id',
        ]);

        DB::beginTransaction();
        try {
            $variant->update([
                'sku' => $validated['sku'] ?? null,
                'price' => $validated['price'],
                'sale_price' => $validated['sale_price'] ?? null,
                'stock' => $validated['stock'],
                'status' => $validated['status'],
                'shipping_weight_grams' => $validated['shipping_weight_grams'] ?? null,
            ]);

            $variant->attributeValues()->sync($validated['attribute_value_ids']);

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Variant updated successfully',
                'data' => $variant->fresh()->load(['attributeValues.attribute', 'images']),
            ]);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to update variant',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * DELETE /mdaddy/v1/pos/products/{productId}/variants/{variantId}
     *
     * Delete a variant.
     */
    public function deleteVariant(int $productId, int $variantId)
    {
        $variant = ProductVariant::where('product_id', $productId)
            ->where('id', $variantId)
            ->first();

        if (! $variant) {
            return response()->json([
                'success' => false,
                'message' => 'Variant not found',
            ], 404);
        }

        // Check if variant is used in any orders
        $usedInOrders = DB::table('online_order_items')
            ->where('variant_id', $variantId)
            ->exists();

        if ($usedInOrders) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete variant that is used in orders',
            ], 400);
        }

        DB::beginTransaction();
        try {
            // Delete associated images
            foreach ($variant->images as $image) {
                // Note: In a real implementation, you'd want to delete from S3/cloud storage too
                $image->delete();
            }

            $variant->attributeValues()->detach();
            $variant->delete();

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Variant deleted successfully',
            ]);

        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to delete variant',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}
