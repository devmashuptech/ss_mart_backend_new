<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\OnlineOrder;
use App\Models\User;
use App\Services\DeliveryAssignmentService;
use App\Services\DeliveryAutoAssignService;
use App\Services\FirebaseService;
use App\Services\InventoryService;
use App\Services\LedgerService;
use App\Services\LoyaltyService;
use App\Services\MSG91Service;
use App\Support\OrderStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class OrderController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $this->storeId();

        $query = DB::table('online_orders')
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->where('online_orders.store_id', $storeId)
            ->select(
                'online_orders.*',
                'users.name as user_name',
                'users.email as user_email',
                'users.phone as user_phone',
                'users.country_code as user_country_code',
                'addresses.full_address',
                'addresses.city',
                'addresses.pincode',
                'addresses.state',
                DB::raw("CONCAT(time_slots.min_time, ' - ', time_slots.max_time) as time_slot")
            );

        // Search functionality
        if ($request->has('search') && $request->search) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('online_orders.order_no', 'like', "%{$search}%")
                    ->orWhere('users.name', 'like', "%{$search}%")
                    ->orWhere('users.email', 'like', "%{$search}%")
                    ->orWhere('online_orders.guest_phone', 'like', "%{$search}%");
            });
        }

        // Status filter
        if ($request->has('status') && $request->status) {
            $query->where('online_orders.status', $request->status);
        }

        // Sorting
        $sortBy = $request->get('sort', 'id');
        $sortOrder = $request->get('order', 'desc');

        if ($sortBy === 'order_no') {
            $query->orderBy('online_orders.order_no', $sortOrder);
        } elseif ($sortBy === 'total_amount') {
            $query->orderBy('online_orders.total_amount', $sortOrder);
        } elseif ($sortBy === 'created_at') {
            $query->orderBy('online_orders.created_at', $sortOrder);
        } else {
            $query->orderBy('online_orders.id', $sortOrder);
        }

        // Pagination
        $perPage = $request->get('per_page', 10);
        $orders = $query->paginate($perPage);

        // Calculate stats
        $stats = [
            'total' => DB::table('online_orders')->where('store_id', $storeId)->count(),
            'new' => DB::table('online_orders')->where('store_id', $storeId)->where('status', 'NEW')->count(),
            'confirmed' => DB::table('online_orders')->where('store_id', $storeId)->where('status', 'CONFIRMED')->count(),
            'processing' => DB::table('online_orders')->where('store_id', $storeId)->where('status', 'PROCESSING')->count(),
            'out_for_delivery' => DB::table('online_orders')->where('store_id', $storeId)->where('status', 'OUT_FOR_DELIVERY')->count(),
            'delivered' => DB::table('online_orders')->where('store_id', $storeId)->where('status', 'DELIVERED')->count(),
            'completed' => DB::table('online_orders')->where('store_id', $storeId)->where('status', 'COMPLETED')->count(),
            'cancelled' => DB::table('online_orders')->where('store_id', $storeId)->where('status', 'CANCELLED')->count(),
        ];

        return Inertia::render('Admin/Orders/Index', [
            'orders' => $orders,
            'stats' => $stats,
        ]);
    }

    public function show($id)
    {
        $storeId = $this->storeId();
        $order = DB::table('online_orders')
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->where('online_orders.store_id', $storeId)
            ->where('online_orders.id', $id)
            ->select(
                'online_orders.*',
                'users.name as user_name',
                'users.email as user_email',
                'users.phone as user_phone',
                'users.country_code as user_country_code',
                DB::raw("CONCAT(time_slots.min_time, ' - ', time_slots.max_time) as time_slot"),
                'addresses.full_address',
                'addresses.city',
                'addresses.pincode',
                'addresses.state',
                'addresses.landmark',
                'addresses.address_type'
            )
            ->first();

        if (! $order) {
            abort(404, 'Order not found');
        }

        // Build address object
        if ($order->full_address) {
            $order->address = [
                'full_address' => $order->full_address,
                'city' => $order->city,
                'pincode' => $order->pincode,
                'state' => $order->state,
                'landmark' => $order->landmark,
                'address_type' => $order->address_type,
            ];
        } else {
            $order->address = null;
        }

        // Get order items with product details, variant details and deal info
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
                // Compute paid_qty / free_qty for Buy X Get Y deals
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

                // Build variant label from attribute values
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

                $item->variant_image = $item->variant_image_raw ? url($item->variant_image_raw) : null;

                return $item;
            });

        $order->items = $items;

        $orderIsCancelled = $order->status === 'CANCELLED';
        $order->delivery_assignment = $this->buildDeliveryAssignmentPayload((int) $id, $order->status, $orderIsCancelled);
        $order->auto_assign_enabled = config('delivery.auto_assign_enabled');
        $order->awaiting_auto_assign = $order->delivery_assignment['broadcast_pending'] ?? false;

        return response()->json($order);
    }

    /**
     * @return array<string, mixed>
     */
    private function buildDeliveryAssignmentPayload(int $orderId, string $orderStatus, bool $orderIsCancelled): array
    {
        $acceptedAssignment = DB::table('order_assignments')
            ->leftJoin('users', 'order_assignments.rider_id', '=', 'users.id')
            ->where('order_assignments.order_id', $orderId)
            ->whereIn('order_assignments.status', ['accepted', 'picked_up', 'out_for_delivery', 'delivered'])
            ->orderByDesc('order_assignments.id')
            ->select(
                'order_assignments.id',
                'order_assignments.status',
                'order_assignments.rider_id',
                'users.name as rider_name',
                'users.phone as rider_phone',
            )
            ->first();

        if ($acceptedAssignment) {
            return [
                'id' => $acceptedAssignment->id,
                'status' => $acceptedAssignment->status,
                'rider_id' => $acceptedAssignment->rider_id,
                'rider_name' => $acceptedAssignment->rider_name,
                'rider_phone' => $acceptedAssignment->rider_phone,
                'can_assign' => false,
                'can_manual_assign' => false,
                'broadcast_pending' => false,
                'broadcast_attempted' => true,
                'pending_offer_count' => 0,
                'pending_rider_names' => [],
            ];
        }

        $pendingOffers = DB::table('order_assignments')
            ->leftJoin('users', 'order_assignments.rider_id', '=', 'users.id')
            ->where('order_assignments.order_id', $orderId)
            ->where('order_assignments.status', 'offered')
            ->where('order_assignments.expires_at', '>', now())
            ->select('users.name as rider_name')
            ->get();

        $pendingCount = $pendingOffers->count();
        $broadcastPending = $pendingCount > 0;
        $pendingRiderName = $pendingCount === 1 ? ($pendingOffers->first()->rider_name ?? null) : null;

        $canManualAssign = ! $orderIsCancelled
            && $orderStatus === 'PROCESSING'
            && ! $broadcastPending;

        $broadcastAttempted = app(DeliveryAutoAssignService::class)->orderHadBroadcastAttempt($orderId);

        return [
            'id' => null,
            'status' => $broadcastPending ? 'offered' : null,
            'rider_id' => null,
            'rider_name' => null,
            'rider_phone' => null,
            'can_assign' => $canManualAssign,
            'can_manual_assign' => $canManualAssign,
            'broadcast_pending' => $broadcastPending,
            'broadcast_attempted' => $broadcastAttempted,
            'pending_offer_count' => $pendingCount,
            'pending_rider_name' => $pendingRiderName,
            'pending_rider_names' => $pendingOffers->pluck('rider_name')->filter()->values()->all(),
        ];
    }

    public function updateStatus(Request $request, $id)
    {
        $validated = $request->validate([
            'status' => OrderStatus::validationRule(),
        ]);

        // Get order details before updating
        $order = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->where('id', $id)
            ->first();

        if (! $order) {
            return back()->with('error', 'Order not found');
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
                    // Check if first order to award bonus
                    $orderCount = DB::table('online_orders')
                        ->where('store_id', $order->store_id)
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
                // Non-blocking — log but don't fail status update
                Log::warning('Failed to award loyalty points', [
                    'order_id' => $id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        // Send FCM notification to user if status changed
        if ($statusChanged && $order->user_id) {
            $this->sendOrderStatusNotification($order, $validated['status']);
        }

        if ($statusChanged && $validated['status'] === 'PROCESSING') {
            app(DeliveryAutoAssignService::class)->broadcastToAvailableRiders(
                (int) $id,
                $request->user()?->id,
            );
        }

        return back()->with('success', 'Order status updated successfully');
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

        // 1. Restock inventory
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
            return; // Guest order — no wallet/loyalty to restore
        }

        // 2. Restore wallet balance (advance balance used)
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

        // 3. Credit online payment back to wallet if already paid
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

        // 4. Restore redeemed loyalty points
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

    /**
     * Send FCM notification to user about order status change
     */
    private function sendOrderStatusNotification($order, $newStatus)
    {
        try {
            $firebaseService = app(FirebaseService::class);

            // Prepare notification content based on status
            $statusMessages = [
                'NEW' => [
                    'title' => 'Order Received',
                    'body' => "Your order #{$order->order_no} has been received and is being processed.",
                ],
                'CONFIRMED' => [
                    'title' => 'Order Confirmed ✅',
                    'body' => "Great news! Your order #{$order->order_no} has been confirmed and will be prepared shortly.",
                ],
                'PROCESSING' => [
                    'title' => 'Order Being Prepared 🛒',
                    'body' => "Your order #{$order->order_no} is now being packed and prepared for dispatch.",
                ],
                'OUT_FOR_DELIVERY' => [
                    'title' => 'Out for Delivery 🚚',
                    'body' => "Your order #{$order->order_no} is on its way! Our delivery partner will arrive soon.",
                ],
                'DELIVERED' => [
                    'title' => 'Order Delivered 🎉',
                    'body' => "Your order #{$order->order_no} has been delivered. Enjoy your purchase!",
                ],
                'COMPLETED' => [
                    'title' => 'Order Completed',
                    'body' => "Your order #{$order->order_no} has been completed successfully. Thank you for shopping with us!",
                ],
                'CANCELLED' => [
                    'title' => 'Order Cancelled',
                    'body' => "Your order #{$order->order_no} has been cancelled. If you have any questions, please contact support.",
                ],
            ];

            $message = $statusMessages[$newStatus] ?? [
                'title' => 'Order Update',
                'body' => "Your order #{$order->order_no} status has been updated to {$newStatus}.",
            ];

            // Additional data to send with notification
            $data = [
                'order_id' => (string) $order->id,
                'order_no' => $order->order_no,
                'status' => $newStatus,
                'type' => 'order_status',
            ];

            // Send notification to user
            $firebaseService->sendToUser(
                $order->user_id,
                $message['title'],
                $message['body'],
                $data
            );

            // Send WhatsApp notification via MSG91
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
                $msg91 = app(MSG91Service::class);
                $msg91->sendOrderStatusNotification($fullPhone, $order->order_no, $newStatus);
            }
        } catch (\Exception $e) {
            // Log error but don't fail the status update
            Log::error('Failed to send order status notification', [
                'order_id' => $order->id,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function destroy($id)
    {
        DB::table('online_orders')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return back()->with('success', 'Order deleted successfully');
    }

    /**
     * Set a custom delivery charge for an order that was placed with pending delivery charge.
     * Updates delivery_charge, adjusts total_amount, clears the pending flag, and sends FCM.
     */
    public function updateDeliveryCharge(Request $request, $id)
    {
        $validated = $request->validate([
            'delivery_charge' => 'required|numeric|min:0',
        ]);

        $order = DB::table('online_orders')->where('store_id', $this->storeId())->where('id', $id)->first();

        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }

        $newCharge = floatval($validated['delivery_charge']);

        // Recalculate total: strip old delivery charge from total, add new one
        $itemsTotal = floatval($order->total_amount) - floatval($order->delivery_charge);
        $newTotal = $itemsTotal + $newCharge;

        DB::table('online_orders')->where('id', $id)->update([
            'delivery_charge' => $newCharge,
            'total_amount' => $newTotal,
            'is_delivery_charge_pending' => 0,
        ]);

        // Send FCM push notification to customer
        if ($order->user_id) {
            try {
                $firebaseService = app(FirebaseService::class);
                $firebaseService->sendToUser(
                    $order->user_id,
                    'Delivery Charge Updated 🚚',
                    'A delivery charge of ₹'.number_format($newCharge, 2)." has been added to your order #{$order->order_no}. Please keep it ready.",
                    [
                        'order_id' => (string) $order->id,
                        'order_no' => $order->order_no,
                        'type' => 'delivery_charge',
                    ]
                );
            } catch (\Exception $e) {
                Log::error('Failed to send delivery charge FCM notification', [
                    'order_id' => $order->id,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $updatedOrder = DB::table('online_orders')->where('id', $id)->first();

        return response()->json([
            'type' => 'success',
            'message' => 'Delivery charge updated successfully.',
            'data' => [
                'id' => (int) $id,
                'delivery_charge' => (string) $updatedOrder->delivery_charge,
                'total_amount' => (string) $updatedOrder->total_amount,
                'is_delivery_charge_pending' => (int) $updatedOrder->is_delivery_charge_pending,
            ],
        ]);
    }

    // ─── Manual WhatsApp trigger actions ───────────────────────────────────────

    public function notifyPickedUp($id)
    {
        $order = DB::table('online_orders')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }
        $result = $this->sendWhatsAppTrigger($order, 'sendPickedUp', [$order->order_no]);

        return response()->json($result);
    }

    public function notifyArrivingEarly(Request $request, $id)
    {
        $order = DB::table('online_orders')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }
        $eta = $request->input('eta', '');
        $result = $this->sendWhatsAppTrigger($order, 'sendArrivingEarly', [$order->order_no, $eta]);

        return response()->json($result);
    }

    public function notifyDeliveryDelayed(Request $request, $id)
    {
        $order = DB::table('online_orders')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }
        $reason = $request->input('reason', '');
        $result = $this->sendWhatsAppTrigger($order, 'sendDeliveryDelayed', [$order->order_no, $reason]);

        return response()->json($result);
    }

    public function notifyCodToPrepaid(Request $request, $id)
    {
        $request->validate(['payment_link' => 'required|url']);
        $order = DB::table('online_orders')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }
        $result = $this->sendWhatsAppTrigger($order, 'sendCodToPrepaid', [$order->order_no, $request->payment_link]);

        return response()->json($result);
    }

    /** Resolve phone, instantiate MSG91Service, call $method with $args. */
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
            $msg91 = app(MSG91Service::class);
            $result = $msg91->{$method}($fullPhone, ...$args);

            return [
                'type' => $result['success'] ? 'success' : 'error',
                'message' => $result['message'],
            ];
        } catch (\Exception $e) {
            return ['type' => 'error', 'message' => 'Error: '.$e->getMessage()];
        }
    }

    public function listOnlineDeliveryBoys(): JsonResponse
    {
        $storeId = $this->storeId();

        $riders = DB::table('delivery_profiles')
            ->join('users', 'delivery_profiles.user_id', '=', 'users.id')
            ->where('delivery_profiles.store_id', $storeId)
            ->where('users.role', 'deliver_boy')
            ->whereNull('users.deleted_at')
            ->where('delivery_profiles.is_online', true)
            ->select(
                'users.id',
                'users.name',
                'users.phone',
                'delivery_profiles.documents_status'
            )
            ->orderBy('users.name')
            ->get()
            ->filter(fn ($rider) => app(DeliveryAutoAssignService::class)->riderCanAcceptMoreOrders((int) $rider->id))
            ->values();

        return response()->json(['success' => true, 'data' => $riders]);
    }

    public function assignRider(Request $request, int $id): JsonResponse
    {
        $request->validate(['rider_id' => 'required|integer|exists:users,id']);

        $order = OnlineOrder::where('id', $id)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }

        $rider = User::where('id', $request->rider_id)
            ->where('role', 'deliver_boy')
            ->where('store_id', $this->storeId())
            ->first();

        if (! $rider) {
            return response()->json(['type' => 'error', 'message' => 'Delivery partner not found.'], 404);
        }

        if ($order->status !== 'PROCESSING') {
            return response()->json(['type' => 'error', 'message' => 'Order must be in Processing status to assign a rider.'], 422);
        }

        $autoAssign = app(DeliveryAutoAssignService::class);
        if (! $autoAssign->riderCanAcceptMoreOrders((int) $rider->id)) {
            return response()->json([
                'type' => 'error',
                'message' => 'This rider already has the maximum number of active orders.',
            ], 422);
        }

        if ($autoAssign->riderBlocksNewAssignments((int) $rider->id)) {
            return response()->json([
                'type' => 'error',
                'message' => 'This rider is out for delivery. Wait until all deliveries are completed.',
            ], 422);
        }

        if ($autoAssign->hasActiveAssignment((int) $order->id)) {
            return response()->json([
                'type' => 'error',
                'message' => 'This order still has pending offers or an accepted rider. Wait for offers to expire first.',
            ], 422);
        }

        $profile = $rider->deliveryProfile;
        if (! $profile?->is_online) {
            return response()->json(['type' => 'error', 'message' => 'Rider is not online.'], 422);
        }

        $assignments = app(DeliveryAssignmentService::class);
        $assignment = $assignments->offerToRider($order, $rider, $request->user()->id);

        return response()->json([
            'type' => 'success',
            'message' => "Waiting for {$rider->name}'s response.",
            'data' => $assignments->formatOrderDetail($assignment),
        ]);
    }
}
