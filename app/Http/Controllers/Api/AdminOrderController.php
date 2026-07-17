<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DeliveryAssignmentService;
use App\Services\DeliveryAutoAssignService;
use App\Services\FirebaseService;
use App\Services\InventoryService;
use App\Services\LedgerService;
use App\Services\LoyaltyService;
use App\Services\MSG91Service;
use App\Support\OrderStatus;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class AdminOrderController extends Controller
{
    // ──────────────────────────────────────────────────────────────────────────
    // GET /api/admin/orders
    // ──────────────────────────────────────────────────────────────────────────

    /**
     * List orders with search, status filter, sorting, and pagination.
     *
     * Query params:
     *   search     - order_no / customer name / email / phone
     *   status     - NEW | CONFIRMED | PROCESSING | OUT_FOR_DELIVERY | DELIVERED | COMPLETED | CANCELLED
     *   source     - pos | app  (optional filter)
     *   sort       - id (default) | order_no | total_amount | created_at
     *   order      - asc | desc (default desc)
     *   per_page   - integer (default 15)
     *   page       - integer (default 1)
     */
    public function index(Request $request)
    {
        $storeId = $this->storeId();
        $query = DB::table('online_orders')
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
            ->where('online_orders.store_id', $storeId)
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
                'online_orders.guest_phone',
                'online_orders.pos_customer_name',
                'online_orders.created_at',
                'users.name as user_name',
                'users.email as user_email',
                'users.phone as user_phone',
                DB::raw("CONCAT(time_slots.min_time, ' - ', time_slots.max_time) as time_slot")
            );

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('online_orders.order_no', 'like', "%{$search}%")
                    ->orWhere('users.name', 'like', "%{$search}%")
                    ->orWhere('users.email', 'like', "%{$search}%")
                    ->orWhere('online_orders.guest_phone', 'like', "%{$search}%")
                    ->orWhere('online_orders.pos_customer_name', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status')) {
            $query->where('online_orders.status', strtoupper($request->status));
        }

        if ($request->filled('source')) {
            $query->where('online_orders.source', $request->source);
        }

        $sortMap = [
            'order_no' => 'online_orders.order_no',
            'total_amount' => 'online_orders.total_amount',
            'created_at' => 'online_orders.created_at',
            'id' => 'online_orders.id',
        ];
        $sortCol = $sortMap[$request->get('sort', 'id')] ?? 'online_orders.id';
        $sortOrder = in_array(strtolower($request->get('order', 'desc')), ['asc', 'desc'])
            ? strtolower($request->get('order', 'desc'))
            : 'desc';

        $query->orderBy($sortCol, $sortOrder);

        $perPage = min((int) $request->get('per_page', 15), 100);
        $orders = $query->paginate($perPage);

        $baseStats = DB::table('online_orders')->where('store_id', $storeId);
        $stats = [
            'total' => (clone $baseStats)->count(),
            'new' => (clone $baseStats)->where('status', 'NEW')->count(),
            'confirmed' => (clone $baseStats)->where('status', 'CONFIRMED')->count(),
            'processing' => (clone $baseStats)->where('status', 'PROCESSING')->count(),
            'out_for_delivery' => (clone $baseStats)->where('status', 'OUT_FOR_DELIVERY')->count(),
            'delivered' => (clone $baseStats)->where('status', 'DELIVERED')->count(),
            'completed' => (clone $baseStats)->where('status', 'COMPLETED')->count(),
            'cancelled' => (clone $baseStats)->where('status', 'CANCELLED')->count(),
        ];

        return response()->json([
            'success' => true,
            'stats' => $stats,
            'orders' => $orders,
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // GET /api/admin/orders/{id}
    // ──────────────────────────────────────────────────────────────────────────

    /**
     * Full order detail including items, variant info, address, and deal info.
     */
    public function show($id)
    {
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
                'addresses.address_type'
            )
            ->where('online_orders.id', $id)
            ->where('online_orders.store_id', $this->storeId())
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

        $items = DB::table('online_order_items')
            ->leftJoin('product', 'online_order_items.product_id', '=', 'product.id')
            ->leftJoin('deals', 'online_order_items.deal_id', '=', 'deals.id')
            ->leftJoin('product_variants', 'online_order_items.variant_id', '=', 'product_variants.id')
            ->select(
                'online_order_items.*',
                'product.pname as product_name',
                'product.pimg as product_image',
                'deals.type as deal_type',
                'deals.title as deal_title',
                'deals.buy_qty as deal_buy_qty',
                'deals.get_qty as deal_get_qty',
                'product_variants.sku as variant_sku',
                'product_variants.price as variant_price',
                'product_variants.sale_price as variant_sale_price',
                'product_variants.image as variant_image_raw'
            )
            ->where('online_order_items.online_order_id', $id)
            ->get()
            ->map(function ($item) {
                if ($item->deal_id && $item->deal_type === 'buy_x_get_y') {
                    $buyQty = max(1, intval($item->deal_buy_qty ?? 1));
                    $getQty = max(0, intval($item->deal_get_qty ?? 1));
                    $cycle = $buyQty + $getQty;
                    $cycles = $cycle > 0 ? intdiv(intval($item->quantity), $cycle) : 0;
                    $item->paid_qty = $cycles * $buyQty;
                    $item->free_qty = $cycles * $getQty;
                } else {
                    $item->paid_qty = intval($item->quantity);
                    $item->free_qty = 0;
                }

                if ($item->variant_id) {
                    $attrValues = DB::table('product_variant_attributes as pva')
                        ->join('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
                        ->where('pva.variant_id', $item->variant_id)
                        ->pluck('pav.value')
                        ->toArray();
                    $item->variant_label = implode(' / ', $attrValues);
                } else {
                    $item->variant_label = null;
                }

                $item->product_image = $item->product_image ? url($item->product_image) : null;
                $item->variant_image = $item->variant_image_raw ? url($item->variant_image_raw) : null;
                unset($item->variant_image_raw);

                return $item;
            });

        $order->items = $items;

        return response()->json(['success' => true, 'data' => $order]);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // PUT /api/admin/orders/{id}/status
    // ──────────────────────────────────────────────────────────────────────────

    /**
     * Update order status and optionally fire FCM + WhatsApp notifications.
     *
     * Body: { "status": "DELIVERED" }
     */
    public function updateStatus(Request $request, $id)
    {
        $validated = $request->validate([
            'status' => OrderStatus::validationRule(),
        ]);

        $order = DB::table('online_orders')
            ->where('id', $id)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        $statusChanged = $order->status !== $validated['status'];
        $isCancelling = $statusChanged && $validated['status'] === 'CANCELLED';

        // Atomic: status update + inventory/wallet restore on cancellation
        DB::transaction(function () use ($order, $id, $validated, $isCancelling) {
            DB::table('online_orders')
                ->where('id', $id)
                ->update(['status' => $validated['status']]);

            if ($isCancelling) {
                $this->processCancellationSideEffects($order);
            }
        });

        // Award loyalty points on DELIVERED/COMPLETED (non-blocking, outside transaction)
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
                Log::warning('Admin API: Failed to award loyalty points', [
                    'order_id' => $id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        if ($statusChanged && $order->user_id) {
            $this->sendOrderStatusNotification($order, $validated['status']);
        }

        if ($statusChanged && $validated['status'] === 'PROCESSING') {
            app(DeliveryAutoAssignService::class)->broadcastToAvailableRiders(
                (int) $id,
                $request->user()?->id,
            );
        }

        return response()->json([
            'success' => true,
            'message' => 'Order status updated successfully.',
            'data' => [
                'id' => (int) $id,
                'status' => $validated['status'],
            ],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // DELETE /api/admin/orders/{id}
    // ──────────────────────────────────────────────────────────────────────────

    public function destroy($id)
    {
        $order = DB::table('online_orders')
            ->where('id', $id)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        DB::table('online_orders')->where('id', $id)->delete();

        return response()->json(['success' => true, 'message' => 'Order deleted successfully.']);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // Private helpers
    // ──────────────────────────────────────────────────────────────────────────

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
                    notes: 'Auto-restocked on admin cancellation',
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
                    notes: 'Variant auto-restocked on admin cancellation',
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

    private function sendOrderStatusNotification($order, string $newStatus): void
    {
        try {
            $statusMessages = [
                'NEW' => ['title' => 'Order Received',          'body' => "Your order #{$order->order_no} has been received and is being processed."],
                'CONFIRMED' => ['title' => 'Order Confirmed ✅',       'body' => "Great news! Your order #{$order->order_no} has been confirmed."],
                'PROCESSING' => ['title' => 'Order Being Prepared 🛒',  'body' => "Your order #{$order->order_no} is now being packed."],
                'OUT_FOR_DELIVERY' => ['title' => 'Out for Delivery 🚚',      'body' => "Your order #{$order->order_no} is on its way!"],
                'DELIVERED' => ['title' => 'Order Delivered 🎉',       'body' => "Your order #{$order->order_no} has been delivered."],
                'COMPLETED' => ['title' => 'Order Completed',          'body' => "Your order #{$order->order_no} has been completed. Thank you!"],
                'CANCELLED' => ['title' => 'Order Cancelled',          'body' => "Your order #{$order->order_no} has been cancelled."],
            ];

            $message = $statusMessages[$newStatus] ?? [
                'title' => 'Order Update',
                'body' => "Your order #{$order->order_no} status is now {$newStatus}.",
            ];

            $data = [
                'order_id' => (string) $order->id,
                'order_no' => $order->order_no,
                'status' => $newStatus,
                'type' => 'order_status',
            ];

            app(FirebaseService::class)->sendToUser($order->user_id, $message['title'], $message['body'], $data);

            $fullPhone = null;
            if ($order->user_id) {
                $user = DB::table('users')->where('id', $order->user_id)->select('phone', 'country_code')->first();
                if ($user && $user->phone) {
                    $fullPhone = ltrim($user->country_code ?: '+91', '+').$user->phone;
                }
            }
            if (! $fullPhone && ! empty($order->guest_phone)) {
                $fullPhone = $order->guest_phone;
            }

            if ($fullPhone) {
                app(MSG91Service::class)->sendOrderStatusNotification($fullPhone, $order->order_no, $newStatus);
            }
        } catch (\Exception $e) {
            Log::error('Admin API: order status notification failed', [
                'order_id' => $order->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

    // ──────────────────────────────────────────────────────────────────────────
    // WhatsApp-only manual trigger actions (no DB status change)
    // ──────────────────────────────────────────────────────────────────────────

    /** POST /api/admin/orders/{id}/notify-picked-up */
    public function notifyPickedUp($id)
    {
        $order = DB::table('online_orders')->where('id', $id)->where('store_id', $this->storeId())->first();
        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }
        $result = $this->sendWhatsAppTrigger($order, 'sendPickedUp', [$order->order_no]);

        return response()->json(['success' => $result['type'] === 'success', 'message' => $result['message']]);
    }

    /** POST /api/admin/orders/{id}/notify-arriving-early  body: { eta: "10 mins" } */
    public function notifyArrivingEarly(Request $request, $id)
    {
        $order = DB::table('online_orders')->where('id', $id)->where('store_id', $this->storeId())->first();
        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }
        $eta = $request->input('eta', '');
        $result = $this->sendWhatsAppTrigger($order, 'sendArrivingEarly', [$order->order_no, $eta]);

        return response()->json(['success' => $result['type'] === 'success', 'message' => $result['message']]);
    }

    /** POST /api/admin/orders/{id}/notify-delivery-delayed  body: { reason: "..." } */
    public function notifyDeliveryDelayed(Request $request, $id)
    {
        $order = DB::table('online_orders')->where('id', $id)->where('store_id', $this->storeId())->first();
        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }
        $reason = $request->input('reason', '');
        $result = $this->sendWhatsAppTrigger($order, 'sendDeliveryDelayed', [$order->order_no, $reason]);

        return response()->json(['success' => $result['type'] === 'success', 'message' => $result['message']]);
    }

    /** POST /api/admin/orders/{id}/notify-cod-to-prepaid  body: { payment_link: "https://..." } */
    public function notifyCodToPrepaid(Request $request, $id)
    {
        $request->validate(['payment_link' => 'required|url']);
        $order = DB::table('online_orders')->where('id', $id)->where('store_id', $this->storeId())->first();
        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }
        $result = $this->sendWhatsAppTrigger($order, 'sendCodToPrepaid', [$order->order_no, $request->payment_link]);

        return response()->json(['success' => $result['type'] === 'success', 'message' => $result['message']]);
    }

    private function sendWhatsAppTrigger($order, string $method, array $args): array
    {
        try {
            $fullPhone = null;
            if ($order->user_id) {
                $user = DB::table('users')->where('id', $order->user_id)->select('phone', 'country_code')->first();
                if ($user && $user->phone) {
                    $fullPhone = ltrim($user->country_code ?: '+91', '+').$user->phone;
                }
            }
            if (! $fullPhone && ! empty($order->guest_phone)) {
                $fullPhone = $order->guest_phone;
            }
            if (! $fullPhone) {
                return ['type' => 'error', 'message' => 'No phone number found for this order.'];
            }
            $result = app(MSG91Service::class)->{$method}($fullPhone, ...$args);

            return ['type' => $result['success'] ? 'success' : 'error', 'message' => $result['message']];
        } catch (\Exception $e) {
            return ['type' => 'error', 'message' => 'Error: '.$e->getMessage()];
        }
    }
}
