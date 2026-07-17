<?php

namespace App\Http\Controllers;

use App\Concerns\ResolvesActiveLayout;
use App\Models\OrderReturn;
use App\Models\OrderReturnItem;
use App\Services\DeliveryService;
use App\Services\DeliveryAssignmentService;
use App\Services\InventoryService;
use App\Services\LedgerService;
use App\Services\LoyaltyService;
use App\Services\ReferralService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CustomerController extends Controller
{
    use ResolvesActiveLayout;

    public function profile()
    {
        $user = Auth::user();

        // Get user addresses
        $addresses = DB::table('addresses')
            ->where('user_id', $user->id)
            ->select('addresses.*')
            ->orderBy('is_default', 'desc')
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($address) {
                $deliveryInfo = DeliveryService::getDeliveryInfo($address);
                $address->area_name = $deliveryInfo->area_name ?? null;
                $address->delivery_charge = $deliveryInfo->delivery_charge ?? null;

                return $address;
            });

        // Get recent orders (last 20)
        $orders = $this->getUserOrders($user->id, 20);

        $wishlist = DB::table('wishlists')
            ->join('product', 'wishlists.product_id', '=', 'product.id')
            ->where('wishlists.user_id', $user->id)
            ->select(
                'product.id',
                'product.pname',
                'product.pprice',
                'product.sprice',
                'product.pimg',
                'product.discount',
                'product.stock',
                'product.pgms'
            )
            ->orderBy('wishlists.created_at', 'desc')
            ->get();

        // Referral code + stats
        $referralCode = app(ReferralService::class)->getOrCreateCode($user->id);
        $referralStats = DB::table('referral_transactions')
            ->where('referrer_id', $user->id)
            ->where('status', 'awarded')
            ->selectRaw('COUNT(*) as total_referrals, COALESCE(SUM(reward_value), 0) as total_reward')
            ->first();
        $referralTransactions = DB::table('referral_transactions as rt')
            ->join('users as u', 'u.id', '=', 'rt.referred_id')
            ->where('rt.referrer_id', $user->id)
            ->orderByDesc('rt.awarded_at')
            ->limit(10)
            ->get(['u.name as referred_name', 'rt.reward_type', 'rt.reward_value', 'rt.awarded_at']);

        return Inertia::render("layouts/{$this->activeLayout()}/Customer/Profile", [
            'user' => $user,
            'addresses' => $addresses,
            'orders' => $orders,
            'wishlist' => $wishlist,
            'cartCount' => array_sum(session('cart', [])),
            'delivery_mode' => DeliveryService::getMode(),
            'custom_delivery_charge_mode' => DeliveryService::isRiderDeliveryActive(),
            'advance_balance' => app(\App\Services\LedgerService::class)->getCustomerBalance($user->id),
            'recent_wallet_credits' => \App\Models\CustomerLedger::where('user_id', $user->id)
                ->where('credit', '>', 0)
                ->orderByDesc('id')
                ->limit(3)
                ->get(['id', 'type', 'credit', 'description', 'transaction_date']),
            'referral_code'         => $referralCode->code,
            'referral_total'        => (int) ($referralStats->total_referrals ?? 0),
            'referral_reward'       => (float) ($referralStats->total_reward ?? 0),
            'referral_transactions' => $referralTransactions,
        ]);
    }

    public function loyalty()
    {
        $user = Auth::user();

        $loyaltyService = app(\App\Services\LoyaltyService::class);
        $ledgerService = app(\App\Services\LedgerService::class);

        $account = $loyaltyService->account($user->id);

        $loyaltyTransactions = \App\Models\LoyaltyTransaction::where('user_id', $user->id)
            ->orderByDesc('created_at')
            ->paginate(20);

        $advanceBalance = $ledgerService->getCustomerBalance($user->id);

        $advanceTransactions = \App\Models\CustomerLedger::where('user_id', $user->id)
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->paginate(15);

        $rupeeValue = floatval(DB::table('loyalty_rules')->where('store_id', $this->storeId())->where('type', 'redeem')->value('rupee_value') ?? 0.25);

        return Inertia::render("layouts/{$this->activeLayout()}/Customer/Loyalty", [
            'cartCount' => array_sum(session('cart', [])),
            'loyalty_balance' => $account->balance,
            'total_earned' => $account->total_earned,
            'total_redeemed' => $account->total_redeemed,
            'loyalty_transactions' => $loyaltyTransactions,
            'advance_balance' => $advanceBalance,
            'advance_transactions' => $advanceTransactions,
            'loyalty_rupee_value' => $rupeeValue,
        ]);
    }

    public function validatePincode(Request $request)
    {
        $mode = DeliveryService::getMode();

        if ($mode === 'state') {
            $request->validate(['state' => 'required|string|max:100']);
            $row = DB::table('delivery_states')
                ->where('store_id', $this->storeId())
                ->where('state_name', $request->state)
                ->where('status', 1)
                ->first();

            if ($row) {
                return response()->json([
                    'valid' => true,
                    'area_name' => $row->state_name,
                    'delivery_charge' => $row->delivery_charge,
                ]);
            }

            return response()->json([
                'valid' => false,
                'message' => 'Sorry, we do not deliver to this state yet.',
            ]);
        }

        // pincode mode
        $request->validate(['pincode' => 'required|string|max:10']);

        $pincodeData = DB::table('delivery_pincodes')
            ->where('store_id', $this->storeId())
            ->where('pincode', $request->pincode)
            ->where('status', 1)
            ->first();

        if ($pincodeData) {
            return response()->json([
                'valid' => true,
                'area_name' => $pincodeData->area_name,
                'delivery_charge' => $pincodeData->delivery_charge,
            ]);
        }

        return response()->json([
            'valid' => false,
            'message' => 'Sorry, we do not deliver to this pincode yet.',
        ]);
    }

    public function addAddress(Request $request)
    {
        $validated = $request->validate([
            'full_address' => 'required|string',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'pincode' => 'required|string|max:10',
            'landmark' => 'nullable|string|max:150',
            'address_type' => 'required|in:home,work,other',
            'is_default' => 'boolean',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        // Check deliverability (informational — address is always saved)
        $tempAddress = (object) array_merge([
            'pincode' => $validated['pincode'],
            'state' => $validated['state'],
        ], array_filter([
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
        ], fn ($value) => $value !== null));
        $deliveryInfo = DeliveryService::getDeliveryInfo($tempAddress);
        $isDeliverable = $deliveryInfo !== null;

        // If setting as default, unset other defaults
        if ($validated['is_default'] ?? false) {
            DB::table('addresses')
                ->where('user_id', Auth::id())
                ->update(['is_default' => 0]);
        }

        DB::table('addresses')->insert([
            'user_id' => Auth::id(),
            'full_address' => $validated['full_address'],
            'city' => $validated['city'],
            'state' => $validated['state'],
            'pincode' => $validated['pincode'],
            'landmark' => $validated['landmark'] ?? '',
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
            'is_default' => $validated['is_default'] ?? 0,
            'address_type' => $validated['address_type'],
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'type' => $isDeliverable ? 'success' : 'warning',
            'message' => $isDeliverable
                ? 'Address added successfully!'
                : 'Address saved, but we do not deliver to this area yet.',
        ]);
    }

    public function updateAddress(Request $request, $id)
    {
        $validated = $request->validate([
            'full_address' => 'required|string',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'pincode' => 'required|string|max:10',
            'landmark' => 'nullable|string|max:150',
            'address_type' => 'required|in:home,work,other',
            'is_default' => 'boolean',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        // Verify address belongs to user
        $address = DB::table('addresses')
            ->where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (! $address) {
            return response()->json([
                'type' => 'error',
                'message' => 'Address not found.',
            ], 404);
        }

        // Check deliverability (informational — address is always saved)
        $tempAddress = (object) array_merge([
            'pincode' => $validated['pincode'],
            'state' => $validated['state'],
        ], array_filter([
            'latitude' => $validated['latitude'] ?? null,
            'longitude' => $validated['longitude'] ?? null,
        ], fn ($value) => $value !== null));
        $deliveryInfo = DeliveryService::getDeliveryInfo($tempAddress);
        $isDeliverable = $deliveryInfo !== null;

        // If setting as default, unset other defaults
        if ($validated['is_default'] ?? false) {
            DB::table('addresses')
                ->where('user_id', Auth::id())
                ->where('id', '!=', $id)
                ->update(['is_default' => 0]);
        }

        DB::table('addresses')
            ->where('id', $id)
            ->update([
                'full_address' => $validated['full_address'],
                'city' => $validated['city'],
                'state' => $validated['state'],
                'pincode' => $validated['pincode'],
                'landmark' => $validated['landmark'] ?? '',
                'latitude' => $validated['latitude'] ?? null,
                'longitude' => $validated['longitude'] ?? null,
                'is_default' => $validated['is_default'] ?? 0,
                'address_type' => $validated['address_type'],
                'updated_at' => now(),
            ]);

        return response()->json([
            'type' => $isDeliverable ? 'success' : 'warning',
            'message' => $isDeliverable
                ? 'Address updated successfully!'
                : 'Address saved, but we do not deliver to this area yet.',
        ]);
    }

    public function deleteAddress($id)
    {
        $deleted = DB::table('addresses')
            ->where('id', $id)
            ->where('user_id', Auth::id())
            ->delete();

        if ($deleted) {
            return response()->json([
                'type' => 'success',
                'message' => 'Address deleted successfully!',
            ]);
        }

        return response()->json([
            'type' => 'error',
            'message' => 'Address not found.',
        ], 404);
    }

    public function setDefaultAddress($id)
    {
        // Verify address belongs to user
        $address = DB::table('addresses')
            ->where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (! $address) {
            return response()->json([
                'type' => 'error',
                'message' => 'Address not found.',
            ], 404);
        }

        // Unset all defaults
        DB::table('addresses')
            ->where('user_id', Auth::id())
            ->update(['is_default' => 0]);

        // Set new default
        DB::table('addresses')
            ->where('id', $id)
            ->update(['is_default' => 1]);

        return response()->json([
            'type' => 'success',
            'message' => 'Default address updated!',
        ]);
    }

    public function updateProfile(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'required|string|max:20',
        ]);

        DB::table('users')
            ->where('id', Auth::id())
            ->update([
                'name' => $validated['name'],
                'phone' => $validated['phone'],
                'updated_at' => now(),
            ]);

        return response()->json([
            'type' => 'success',
            'message' => 'Profile updated successfully!',
        ]);
    }

    public function toggleWishlist(Request $request)
    {
        $validated = $request->validate([
            'product_id' => 'required|integer',
        ]);

        $product = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('id', $validated['product_id'])
            ->first();

        if (! $product) {
            return response()->json([
                'type' => 'error',
                'message' => 'Product not found.',
            ], 404);
        }

        $existing = DB::table('wishlists')
            ->where('user_id', Auth::id())
            ->where('product_id', $validated['product_id'])
            ->first();

        if ($existing) {
            DB::table('wishlists')
                ->where('id', $existing->id)
                ->delete();

            return response()->json([
                'type' => 'success',
                'message' => 'Removed from wishlist.',
                'wishlisted' => false,
            ]);
        }

        DB::table('wishlists')->insert([
            'user_id' => Auth::id(),
            'product_id' => $validated['product_id'],
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'type' => 'success',
            'message' => 'Added to wishlist.',
            'wishlisted' => true,
        ]);
    }

    /**
     * Get user's orders with items and delivery details
     */
    private function getUserOrders($userId, $limit = 20)
    {
        $orders = DB::table('online_orders')
            ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->where('online_orders.store_id', $this->storeId())
            ->where('online_orders.user_id', $userId)
            ->select(
                'online_orders.*',
                'time_slots.min_time',
                'time_slots.max_time',
                'addresses.full_address',
                'addresses.city',
                'addresses.state',
                'addresses.pincode',
                'addresses.landmark',
                'addresses.latitude',
                'addresses.longitude'
            )
            ->orderBy('online_orders.created_at', 'desc')
            ->limit($limit)
            ->get();

        // Get items for each order
        foreach ($orders as $order) {
            $order->items = DB::table('online_order_items')
                ->join('product', 'online_order_items.product_id', '=', 'product.id')
                ->where('online_order_items.online_order_id', $order->id)
                ->select(
                    'online_order_items.*',
                    'product.pname',
                    'product.sname',
                    'product.pimg',
                    'product.pgms'
                )
                ->get();

            $order->return_request = DB::table('order_returns')
                ->where('online_order_id', $order->id)
                ->orderBy('created_at', 'desc')
                ->select('id', 'status', 'overall_note', 'admin_note', 'refund_issued_at', 'created_at')
                ->first();

            if ($order->return_request) {
                $order->return_request->items = DB::table('order_return_items')
                    ->where('order_return_id', $order->return_request->id)
                    ->select('id', 'product_name', 'quantity_returned', 'unit_price', 'return_reason', 'return_note')
                    ->get();
            }

            $order->delivery_partner = app(\App\Services\RiderRatingService::class)->isRiderOrder($order)
                ? app(DeliveryAssignmentService::class)->resolveDeliveryPartnerForOrder((int) $order->id)
                : null;
        }

        return $orders;
    }

    /**
     * Get single order details
     */
    public function getOrderDetails($orderNo)
    {
        $order = DB::table('online_orders')
            ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->where('online_orders.store_id', $this->storeId())
            ->where('online_orders.order_no', $orderNo)
            ->where('online_orders.user_id', Auth::id())
            ->select(
                'online_orders.*',
                'time_slots.min_time',
                'time_slots.max_time',
                'addresses.full_address',
                'addresses.city',
                'addresses.pincode',
                'addresses.landmark'
            )
            ->first();

        if (! $order) {
            return response()->json([
                'type' => 'error',
                'message' => 'Order not found',
            ], 404);
        }

        // Get order items
        $order->items = DB::table('online_order_items')
            ->join('product', 'online_order_items.product_id', '=', 'product.id')
            ->where('online_order_items.online_order_id', $order->id)
            ->select(
                'online_order_items.*',
                'product.pname',
                'product.sname',
                'product.pimg',
                'product.pgms'
            )
            ->get();

        return response()->json([
            'order' => $order,
        ]);
    }

    /**
     * Cancel an order (only NEW orders)
     */
    public function cancelOrder(Request $request, $orderNo)
    {
        $request->validate([
            'cancel_reason' => 'required|string|max:255',
            'cancel_note' => 'nullable|string|max:1000',
        ]);

        $order = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->where('order_no', $orderNo)
            ->where('user_id', Auth::id())
            ->first();

        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }

        if ($order->status !== 'NEW') {
            return response()->json([
                'type' => 'error',
                'message' => 'Only new orders can be cancelled.',
            ], 422);
        }

        DB::transaction(function () use ($order, $request) {
            DB::table('online_orders')
                ->where('id', $order->id)
                ->update([
                    'status' => 'CANCELLED',
                    'cancel_reason' => $request->cancel_reason,
                    'cancel_note' => $request->cancel_note,
                    'cancelled_at' => now(),
                ]);

            $this->processCancellationRefunds($order);
        });

        return response()->json([
            'type' => 'success',
            'message' => 'Order cancelled successfully.',
        ]);
    }

    /**
     * Restore inventory, wallet balance, and loyalty points on order cancellation.
     */
    private function processCancellationRefunds(object $order): void
    {
        $ledger = app(LedgerService::class);
        $loyalty = app(LoyaltyService::class);
        $inv = app(InventoryService::class);

        // ── 1. Restock inventory ──────────────────────────────────────────
        $items = DB::table('online_order_items')
            ->where('online_order_id', $order->id)
            ->get();

        foreach ($items as $item) {
            $product = DB::table('product')->where('id', $item->product_id)->first();
            if ($product && ! $product->is_weight_based) {
                $before = (float) $product->stock;
                $qty = (float) $item->quantity;
                $after = $before + $qty;
                DB::table('product')->where('id', $item->product_id)
                    ->update(['stock' => $after]);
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
            // Restock variant if applicable
            if (! empty($item->variant_id)) {
                $beforeV = (float) DB::table('product_variants')->where('id', $item->variant_id)->value('stock');
                $qtyV    = (float) $item->quantity;
                $afterV  = $beforeV + $qtyV;
                DB::table('product_variants')->where('id', $item->variant_id)
                    ->update(['stock' => $afterV]);
                $inv->logMovement(
                    productId:     (int) $item->product_id,
                    variantId:     (int) $item->variant_id,
                    type:          'cancel_restock',
                    quantity:      $qtyV,
                    beforeStock:   $beforeV,
                    afterStock:    $afterV,
                    referenceType: 'online_order',
                    referenceId:   (int) $order->id,
                    notes:         'Variant auto-restocked on order cancellation',
                );
            }
        }

        // ── 2. Restore wallet balance (advance_balance_used) ──────────────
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

        // ── 3. Credit online payment back to wallet if already paid via Razorpay ──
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

        // ── 4. Restore redeemed loyalty points ───────────────────────────
        $pointsUsed = (float) ($order->loyalty_points_used ?? 0);
        if ($pointsUsed > 0) {
            $loyalty->earn(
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
     * Request a return for a delivered order
     */
    public function requestReturn(Request $request, $orderNo)
    {
        $request->validate([
            'overall_note' => 'nullable|string|max:1000',
            'items' => 'required|array|min:1',
            'items.*.order_item_id' => 'required|integer',
            'items.*.product_id' => 'required|integer',
            'items.*.product_name' => 'required|string|max:255',
            'items.*.quantity_returned' => 'required|numeric|min:1',
            'items.*.unit_price' => 'required|numeric|min:0',
            'items.*.return_reason' => 'required|string|max:255',
            'items.*.return_note' => 'nullable|string|max:1000',
        ]);

        $order = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->where('order_no', $orderNo)
            ->where('user_id', Auth::id())
            ->first();

        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }

        if (! in_array($order->status, ['DELIVERED', 'COMPLETED'])) {
            return response()->json([
                'type' => 'error',
                'message' => 'Returns can only be requested for delivered or completed orders.',
            ], 422);
        }

        // Check for existing pending/approved return
        $existing = DB::table('order_returns')
            ->where('online_order_id', $order->id)
            ->whereIn('status', ['PENDING', 'APPROVED'])
            ->first();

        if ($existing) {
            return response()->json([
                'type' => 'error',
                'message' => 'A return request already exists for this order.',
            ], 422);
        }

        $returnRequest = OrderReturn::create([
            'online_order_id' => $order->id,
            'user_id' => Auth::id(),
            'status' => 'PENDING',
            'overall_note' => $request->overall_note,
        ]);

        foreach ($request->items as $item) {
            OrderReturnItem::create([
                'order_return_id' => $returnRequest->id,
                'order_item_id' => $item['order_item_id'],
                'product_id' => $item['product_id'],
                'product_name' => $item['product_name'],
                'quantity_returned' => (int) $item['quantity_returned'],
                'unit_price' => $item['unit_price'],
                'return_reason' => $item['return_reason'],
                'return_note' => $item['return_note'] ?? null,
            ]);
        }

        return response()->json([
            'type' => 'success',
            'message' => 'Return request submitted successfully.',
            'return' => $returnRequest,
        ]);
    }

    /**
     * Get return request status for an order
     */
    public function getReturnStatus($orderNo)
    {
        $order = DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->where('order_no', $orderNo)
            ->where('user_id', Auth::id())
            ->first();

        if (! $order) {
            return response()->json(['type' => 'error', 'message' => 'Order not found.'], 404);
        }

        $returnRequest = DB::table('order_returns')
            ->where('online_order_id', $order->id)
            ->orderBy('created_at', 'desc')
            ->first();

        if (! $returnRequest) {
            return response()->json(['return' => null]);
        }

        $returnRequest->items = DB::table('order_return_items')
            ->where('order_return_id', $returnRequest->id)
            ->get();

        return response()->json(['return' => $returnRequest]);
    }

    public function trackOrder(Request $request, $id)
    {
        return app(\App\Http\Controllers\Api\OrderController::class)->trackOrder($request, (int) $id);
    }

    public function trackingRealtimeConfig(Request $request, $id)
    {
        return app(\App\Http\Controllers\Api\OrderController::class)->trackingRealtimeConfig($request, (int) $id);
    }

    public function getDeliveryOtp(Request $request, $id)
    {
        return app(\App\Http\Controllers\Api\OrderController::class)->getDeliveryOtp($request, (int) $id);
    }
}
