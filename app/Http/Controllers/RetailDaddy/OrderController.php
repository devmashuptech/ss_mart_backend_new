<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Services\DeliveryAssignmentService;
use App\Services\InventoryService;
use App\Services\LedgerService;
use App\Services\LoyaltyService;
use App\Support\OrderStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Razorpay\Api\Api;

class OrderController extends Controller
{
    /**
     * GET /orders
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = DB::table('online_orders')
                ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
                ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
                ->select(
                    'online_orders.id',
                    'online_orders.order_no',
                    'online_orders.total_amount',
                    'online_orders.delivery_charge',
                    'online_orders.discount_amount',
                    'online_orders.payment_method',
                    'online_orders.payment_status',
                    'online_orders.status',
                    'online_orders.source',
                    'online_orders.created_at',
                    'users.name as user_name',
                    'users.phone as user_phone',
                    'users.email as user_email',
                    DB::raw("CONCAT(time_slots.min_time, ' - ', time_slots.max_time) as time_slot"),
                );

            if ($request->filled('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('online_orders.order_no', 'like', "%{$search}%")
                        ->orWhere('users.name', 'like', "%{$search}%")
                        ->orWhere('users.phone', 'like', "%{$search}%")
                        ->orWhere('online_orders.guest_phone', 'like', "%{$search}%");
                });
            }

            if ($request->filled('status')) {
                $query->where('online_orders.status', $request->status);
            }

            if ($request->filled('source')) {
                if ($request->source === 'online') {
                    // 'online' is the legacy source; treat it as a group covering app, web, and old online orders
                    $query->whereIn('online_orders.source', ['app', 'web', 'online']);
                } else {
                    $query->where('online_orders.source', $request->source);
                }
            }

            if ($request->filled('date_from')) {
                $query->whereDate('online_orders.created_at', '>=', $request->date_from);
            }

            if ($request->filled('date_to')) {
                $query->whereDate('online_orders.created_at', '<=', $request->date_to);
            }

            $sortMap = ['order_no' => 'online_orders.order_no', 'total_amount' => 'online_orders.total_amount', 'created_at' => 'online_orders.created_at'];
            $sortBy = $sortMap[$request->get('sort', '')] ?? 'online_orders.id';
            $query->orderBy($sortBy, $request->get('order', 'desc') === 'asc' ? 'asc' : 'desc');

            $perPage = min((int) $request->get('per_page', 15), 100);
            $orders = $query->paginate($perPage);

            $stats = [
                'total' => DB::table('online_orders')->count(),
                'new' => DB::table('online_orders')->where('status', 'NEW')->count(),
                'confirmed' => DB::table('online_orders')->where('status', 'CONFIRMED')->count(),
                'processing' => DB::table('online_orders')->where('status', 'PROCESSING')->count(),
                'out_for_delivery' => DB::table('online_orders')->where('status', 'OUT_FOR_DELIVERY')->count(),
                'delivered' => DB::table('online_orders')->where('status', 'DELIVERED')->count(),
                'completed' => DB::table('online_orders')->where('status', 'COMPLETED')->count(),
                'cancelled' => DB::table('online_orders')->where('status', 'CANCELLED')->count(),
            ];

            return response()->json([
                'success' => true,
                'data' => ['orders' => $orders, 'stats' => $stats],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load orders.'], 500);
        }
    }

    /**
     * GET /orders/{id}
     */
    public function show(int $id): JsonResponse
    {
        try {
            $order = DB::table('online_orders')
                ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
                ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
                ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
                ->select(
                    'online_orders.*',
                    'users.name as user_name',
                    'users.email as user_email',
                    'users.phone as user_phone',
                    DB::raw("CONCAT(time_slots.min_time, ' - ', time_slots.max_time) as time_slot"),
                    'addresses.full_address',
                    'addresses.city',
                    'addresses.pincode',
                    'addresses.state',
                    'addresses.landmark',
                    'addresses.address_type',
                )
                ->where('online_orders.id', $id)
                ->first();

            if (! $order) {
                return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
            }

            $order->address = $order->full_address ? [
                'full_address' => $order->full_address,
                'city' => $order->city,
                'pincode' => $order->pincode,
                'state' => $order->state,
                'landmark' => $order->landmark,
                'address_type' => $order->address_type,
            ] : null;

            // ----- items -----
            $rawItems = DB::table('online_order_items')
                ->leftJoin('product', 'online_order_items.product_id', '=', 'product.id')
                ->select(
                    'online_order_items.id',
                    'online_order_items.product_id',
                    'online_order_items.quantity',
                    'online_order_items.price',
                    'online_order_items.original_price',
                    'online_order_items.tax_rate',
                    'online_order_items.tax_amount',
                    'product.pname as product_name',
                    'product.pimg as product_image',
                )
                ->where('online_order_items.online_order_id', $id)
                ->get();

            // Build a map of order_item_id → total qty_returned for REFUND_ISSUED returns
            $refundedQtyMap = DB::table('order_return_items')
                ->join('order_returns', 'order_return_items.order_return_id', '=', 'order_returns.id')
                ->where('order_returns.online_order_id', $id)
                ->where('order_returns.status', 'REFUND_ISSUED')
                ->select('order_return_items.order_item_id', DB::raw('SUM(order_return_items.quantity_returned) as qty_returned'))
                ->groupBy('order_return_items.order_item_id')
                ->pluck('qty_returned', 'order_item_id');

            $order->items = $rawItems->map(fn ($i) => [
                'id' => $i->id,
                'product_id' => $i->product_id,
                'product_name' => $i->product_name,
                'product_image' => $i->product_image,
                'quantity' => (float) $i->quantity,
                'price' => (float) $i->price,
                'original_price' => (float) $i->original_price,
                'tax_rate' => (float) $i->tax_rate,
                'tax_amount' => (float) $i->tax_amount,
                'qty_returned' => (float) ($refundedQtyMap[$i->id] ?? 0),
            ]);

            return response()->json(['success' => true, 'data' => $order]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load order.'], 500);
        }
    }

    /**
     * PUT /orders/{id}/status
     */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        try {
            $validated = $request->validate([
                'status' => OrderStatus::validationRule(),
            ]);

            $order = DB::table('online_orders')->where('id', $id)->first();
            if (! $order) {
                return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
            }

            $statusChanged = $order->status !== $validated['status'];
            $isCancelling = $statusChanged && $validated['status'] === 'CANCELLED';

            // Atomic: status update + inventory/wallet restore on cancellation
            DB::transaction(function () use ($order, $id, $validated, $isCancelling) {
                DB::table('online_orders')->where('id', $id)->update(['status' => $validated['status']]);

                if ($isCancelling) {
                    $this->processCancellationSideEffects($order);
                }
            });

            // Award loyalty on DELIVERED/COMPLETED (non-blocking)
            if (
                $statusChanged
                && in_array($validated['status'], ['DELIVERED', 'COMPLETED'])
                && $order->user_id
                && ! $order->loyalty_awarded
            ) {
                try {
                    $loyalty = app(LoyaltyService::class);
                    $orderTotal = floatval($order->total_amount);
                    $points = $loyalty->pointsForAmount($orderTotal);
                    if ($points > 0) {
                        $orderCount = DB::table('online_orders')
                            ->where('user_id', $order->user_id)
                            ->whereIn('status', ['DELIVERED', 'COMPLETED'])
                            ->where('id', '!=', $id)
                            ->count();
                        $event = $orderCount === 0 ? 'first_order' : 'purchase';
                        $loyalty->earn(
                            userId: (int) $order->user_id,
                            points: $points,
                            referenceType: 'online_order',
                            referenceId: (int) $id,
                            event: $event,
                            notes: "Points earned for order #{$order->order_no}",
                        );
                        DB::table('online_orders')->where('id', $id)->update(['loyalty_awarded' => 1]);
                    }
                } catch (\Exception $e) {
                    Log::warning('RetailDaddy: Failed to award loyalty points', [
                        'order_id' => $id,
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            return response()->json([
                'success' => true,
                'message' => "Order status updated to {$validated['status']}.",
                'data' => ['id' => $id, 'status' => $validated['status']],
            ]);
        } catch (ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        } catch (\Throwable $e) {
            Log::error('RetailDaddy: updateStatus failed', ['order_id' => $id, 'error' => $e->getMessage()]);

            return response()->json(['success' => false, 'message' => 'Failed to update order status.'], 500);
        }
    }

    /**
     * GET /orders/{id}/returns
     * List all return/refund records for an order.
     */
    public function returns(int $id): JsonResponse
    {
        try {
            $order = DB::table('online_orders')->where('id', $id)->first();
            if (! $order) {
                return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
            }

            $returns = DB::table('order_returns')
                ->where('online_order_id', $id)
                ->select('id', 'status', 'overall_note', 'admin_note', 'refund_method', 'refund_issued_at', 'created_at')
                ->orderByDesc('created_at')
                ->get()
                ->map(function ($r) {
                    $items = DB::table('order_return_items')
                        ->where('order_return_id', $r->id)
                        ->get(['id', 'product_id', 'product_name', 'quantity_returned', 'unit_price', 'return_reason']);

                    return array_merge((array) $r, [
                        'items' => $items,
                        'refund_total' => (float) $items->sum(fn ($i) => $i->unit_price * $i->quantity_returned),
                    ]);
                });

            return response()->json(['success' => true, 'data' => $returns]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load returns.'], 500);
        }
    }

    /**
     * POST /orders/{id}/refund
     *
     * Create a partial or full refund for an order.
     *
     * Body:
     *   items[]  – array of { order_item_id, product_id, product_name, quantity_returned, unit_price, return_reason? }
     *   overall_note?  – string
     *   refund_method  – wallet | cash | razorpay
     */
    public function createRefund(Request $request, int $id): JsonResponse
    {
        try {
            $validated = $request->validate([
                'items' => 'required|array|min:1',
                'items.*.order_item_id' => 'required|integer',
                'items.*.product_id' => 'required|integer',
                'items.*.product_name' => 'required|string|max:255',
                'items.*.quantity_returned' => 'required|numeric|min:0.01',
                'items.*.unit_price' => 'required|numeric|min:0',
                'items.*.return_reason' => 'nullable|string|max:255',
                'overall_note' => 'nullable|string|max:1000',
                'refund_method' => 'required|in:wallet,cash,razorpay',
            ]);
        } catch (ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        }

        $order = DB::table('online_orders')->where('id', $id)->first();
        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        if ($validated['refund_method'] === 'razorpay' && empty($order->razorpay_payment_id)) {
            return response()->json(['success' => false, 'message' => 'No Razorpay payment found for this order.'], 422);
        }

        $refundTotal = collect($validated['items'])
            ->sum(fn ($item) => $item['unit_price'] * $item['quantity_returned']);

        if ($refundTotal <= 0) {
            return response()->json(['success' => false, 'message' => 'Refund total must be greater than zero.'], 422);
        }

        DB::beginTransaction();
        try {
            // 1. Create the return record (starts PENDING, updated below)
            $returnId = DB::table('order_returns')->insertGetId([
                'online_order_id' => $id,
                'user_id' => $order->user_id,
                'status' => 'PENDING',
                'overall_note' => $validated['overall_note'] ?? null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // 2. Insert return items and restock products
            foreach ($validated['items'] as $item) {
                DB::table('order_return_items')->insert([
                    'order_return_id' => $returnId,
                    'order_item_id' => $item['order_item_id'],
                    'product_id' => $item['product_id'],
                    'product_name' => $item['product_name'],
                    'quantity_returned' => $item['quantity_returned'],
                    'unit_price' => $item['unit_price'],
                    'return_reason' => $item['return_reason'] ?? null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                // Restock (whole units only — skip weight-based products)
                $product = DB::table('product')->where('id', $item['product_id'])->first();
                if ($product && ! $product->is_weight_based) {
                    $beforeStock = (float) $product->stock;
                    $returnQty = (float) $item['quantity_returned'];
                    $afterStock = $beforeStock + $returnQty;

                    DB::table('product')->where('id', $item['product_id'])
                        ->update(['stock' => $afterStock]);

                    app(InventoryService::class)->logMovement(
                        productId: $item['product_id'],
                        variantId: null,
                        type: 'sale_return_in',
                        quantity: $returnQty,
                        beforeStock: $beforeStock,
                        afterStock: $afterStock,
                        referenceType: 'order_return',
                        referenceId: $returnId,
                        notes: "Restocked via RetailDaddy refund for order #{$order->order_no}",
                    );
                }
            }

            // 3. Process the refund by method
            $adminNote = null;

            if ($validated['refund_method'] === 'wallet') {
                app(LedgerService::class)->recordCustomerEntry(
                    userId: (int) $order->user_id,
                    type: 'refund',
                    debit: 0,
                    credit: $refundTotal,
                    refType: 'order_return',
                    refId: $returnId,
                    description: "Wallet refund for order #{$order->order_no}",
                    paymentMethod: null,
                );
            } elseif ($validated['refund_method'] === 'razorpay') {
                $api = new Api(
                    config('services.razorpay.key'),
                    config('services.razorpay.secret'),
                );
                $razorRefund = $api->payment->fetch($order->razorpay_payment_id)->refund([
                    'amount' => (int) round($refundTotal * 100), // paise
                    'notes' => [
                        'order_no' => $order->order_no,
                        'reason' => $validated['overall_note'] ?? 'Return',
                    ],
                ]);
                $adminNote = 'Razorpay refund ID: '.$razorRefund->id;
            }
            // cash — no additional processing needed

            // 4. Mark return as REFUND_ISSUED
            DB::table('order_returns')->where('id', $returnId)->update([
                'status' => 'REFUND_ISSUED',
                'refund_method' => $validated['refund_method'],
                'refund_issued_at' => now(),
                'admin_note' => $adminNote,
                'updated_at' => now(),
            ]);

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Refund processed successfully.',
                'data' => [
                    'return_id' => $returnId,
                    'refund_total' => $refundTotal,
                    'refund_method' => $validated['refund_method'],
                    'status' => 'REFUND_ISSUED',
                ],
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('createRefund failed', ['order_id' => $id, 'error' => $e->getMessage()]);

            return response()->json(['success' => false, 'message' => 'Failed to process refund: '.$e->getMessage()], 500);
        }
    }

    /**
     * Restore stock, wallet balance, and loyalty points when an order is cancelled.
     * Must be called inside a DB::transaction.
     */
    private function processCancellationSideEffects(object $order): void
    {
        app(DeliveryAssignmentService::class)->cancelAssignmentsForOrder(
            (int) $order->id,
            $order->order_no ?? null,
        );

        $inv = app(InventoryService::class);
        $ledger = app(LedgerService::class);

        $items = DB::table('online_order_items')
            ->where('online_order_id', $order->id)
            ->get();

        foreach ($items as $item) {
            $product = DB::table('product')->where('id', $item->product_id)->first();
            if ($product && ! $product->is_weight_based) {
                $before = (float) $product->stock;
                $qty = (float) $item->quantity;
                $after = $before + $qty;
                DB::table('product')->where('id', $item->product_id)->update(['stock' => $after]);
                $inv->logMovement(
                    productId: (int) $item->product_id,
                    variantId: null,
                    type: 'cancel_restock',
                    quantity: $qty,
                    beforeStock: $before,
                    afterStock: $after,
                    referenceType: 'online_order',
                    referenceId: (int) $order->id,
                    notes: 'Auto-restocked on order cancellation',
                );
            }
            if (! empty($item->variant_id)) {
                $beforeV = (float) DB::table('product_variants')->where('id', $item->variant_id)->value('stock');
                $qtyV = (float) $item->quantity;
                $afterV = $beforeV + $qtyV;
                DB::table('product_variants')->where('id', $item->variant_id)->update(['stock' => $afterV]);
                $inv->logMovement(
                    productId: (int) $item->product_id,
                    variantId: (int) $item->variant_id,
                    type: 'cancel_restock',
                    quantity: $qtyV,
                    beforeStock: $beforeV,
                    afterStock: $afterV,
                    referenceType: 'online_order',
                    referenceId: (int) $order->id,
                    notes: 'Variant auto-restocked on order cancellation',
                );
            }
        }

        if (! $order->user_id) {
            return;
        }

        $advanceUsed = (float) ($order->advance_balance_used ?? 0);
        if ($advanceUsed > 0) {
            $ledger->recordCustomerEntry(
                userId: (int) $order->user_id,
                type: 'refund',
                debit: 0,
                credit: $advanceUsed,
                refType: 'online_order',
                refId: (int) $order->id,
                description: "Wallet refund for cancelled order #{$order->order_no}",
            );
        }

        if ($order->payment_method !== 'COD' && ($order->payment_status ?? '') === 'PAID') {
            $paidAmount = (float) $order->total_amount - $advanceUsed;
            if ($paidAmount > 0) {
                $ledger->recordCustomerEntry(
                    userId: (int) $order->user_id,
                    type: 'refund',
                    debit: 0,
                    credit: $paidAmount,
                    refType: 'online_order',
                    refId: (int) $order->id,
                    description: "Online payment refund for cancelled order #{$order->order_no}",
                );
            }
        }

        $pointsUsed = (float) ($order->loyalty_points_used ?? 0);
        if ($pointsUsed > 0) {
            app(LoyaltyService::class)->earn(
                userId: (int) $order->user_id,
                points: $pointsUsed,
                referenceType: 'online_order',
                referenceId: (int) $order->id,
                event: 'cancellation_restore',
                notes: "Points restored for cancelled order #{$order->order_no}",
            );
        }
    }
}
