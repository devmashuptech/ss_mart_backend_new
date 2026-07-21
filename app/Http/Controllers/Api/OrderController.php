<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use App\Models\Setting;
use App\Services\CouponService;
use App\Services\DeliveryAssignmentService;
use App\Services\DeliveryProximityService;
use App\Services\DeliveryService;
use App\Services\DeliveryTipService;
use App\Services\FirebaseService;
use App\Services\InventoryService;
use App\Services\LedgerService;
use App\Services\LoyaltyService;
use App\Services\MSG91Service;
use App\Services\OrderLimitService;
use App\Services\ProductAvailabilityService;
use App\Support\DeliveryBroadcastConfig;
use App\Support\OrderStatus;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;
use Razorpay\Api\Api;
use Razorpay\Api\Errors\SignatureVerificationError;

class OrderController extends Controller
{
    protected MSG91Service $msg91;

    public function __construct(MSG91Service $msg91)
    {
        $this->msg91 = $msg91;
    }

    /**
     * Checkout options — returns the user's available coupons, wallet balance,
     * and loyalty points so the Flutter checkout page can render discount selectors.
     *
     * GET /api/checkout/options?cart_total=<float>
     */
    public function checkoutOptions(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $cartTotal = max(0, floatval($request->query('cart_total', 0)));
        $isFirstOrder = ! DB::table('online_orders')->where('user_id', $user->id)->exists();

        // ── Wallet ────────────────────────────────────────────────────────
        $walletEnabled = (bool) Setting::get('enable_wallet', '0');
        $walletBalance = $walletEnabled
            ? app(LedgerService::class)->getCustomerBalance($user->id)
            : 0.0;

        // ── Loyalty ───────────────────────────────────────────────────────
        $loyaltyEnabled = (bool) Setting::get('enable_loyalty', '1');
        $loyaltyBalance = 0.0;
        $rupeeValuePerPoint = 0.0;
        $maxLoyaltyDiscount = 0.0;

        if ($loyaltyEnabled) {
            $account = app(LoyaltyService::class)->account($user->id);
            $loyaltyBalance = (float) $account->balance;
            $rupeeValuePerPoint = (float) (DB::table('loyalty_rules')
                ->where('type', 'redeem')
                ->where('is_active', true)
                ->value('rupee_value') ?? 0.25);
            $maxLoyaltyDiscount = round($loyaltyBalance * $rupeeValuePerPoint, 2);
        }

        // ── Coupons ───────────────────────────────────────────────────────
        $coupons = [];

        $activeCoupons = Coupon::where('is_active', true)
            ->where(function ($q) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', now());
            })
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->where(function ($q) {
                $q->whereNull('usage_limit')->orWhereColumn('used_count', '<', 'usage_limit');
            })
            ->orderBy('type')
            ->orderByDesc('value')
            ->get();

        // Fetch per-user usage counts in bulk
        $couponIds = $activeCoupons->pluck('id')->all();
        $userUsageCounts = DB::table('coupon_usages')
            ->where('user_id', $user->id)
            ->whereIn('coupon_id', $couponIds)
            ->selectRaw('coupon_id, COUNT(*) as cnt')
            ->groupBy('coupon_id')
            ->pluck('cnt', 'coupon_id');

        foreach ($activeCoupons as $coupon) {
            $usable = true;
            $reason = null;

            if ($coupon->first_order_only && ! $isFirstOrder) {
                $usable = false;
                $reason = 'Valid on first order only';
            } elseif ($coupon->per_user_limit && ($userUsageCounts[$coupon->id] ?? 0) >= $coupon->per_user_limit) {
                $usable = false;
                $reason = 'Already used';
            } elseif ($coupon->min_order_value && $cartTotal > 0 && $cartTotal < $coupon->min_order_value) {
                $usable = false;
                $reason = 'Minimum order ₹'.number_format($coupon->min_order_value, 0).' required';
            }

            // Calculate potential discount for display
            $potentialDiscount = null;
            if ($usable && $cartTotal > 0) {
                $couponResult = app(CouponService::class)->apply($coupon->code, $cartTotal, $user->id, $isFirstOrder);
                $potentialDiscount = $couponResult['valid'] ? $couponResult['discount'] : null;
            }

            $coupons[] = [
                'id' => $coupon->id,
                'code' => $coupon->code,
                'name' => $coupon->name,
                'description' => $coupon->description,
                'type' => $coupon->type,
                'value' => (float) $coupon->value,
                'max_discount' => $coupon->max_discount ? (float) $coupon->max_discount : null,
                'min_order_value' => $coupon->min_order_value ? (float) $coupon->min_order_value : null,
                'first_order_only' => (bool) $coupon->first_order_only,
                'expires_at' => $coupon->expires_at?->toDateString(),
                'usable' => $usable,
                'reason' => $reason,
                'potential_discount' => $potentialDiscount,
            ];
        }

        return response()->json([
            'success' => true,
            'data' => [
                'wallet' => [
                    'enabled' => $walletEnabled,
                    'balance' => round($walletBalance, 2),
                ],
                'loyalty' => [
                    'enabled' => $loyaltyEnabled,
                    'balance' => $loyaltyBalance,
                    'rupee_value_per_point' => $rupeeValuePerPoint,
                    'max_discount' => $maxLoyaltyDiscount,
                ],
                'coupons' => $coupons,
            ],
        ]);
    }

    /**
     * Checkout preview — validates delivery, applies free-delivery threshold,
     * checks minimum order amount, and returns a full order summary.
     * Call this when the Flutter checkout page opens, before placing the order.
     *
     * POST /api/checkout/preview
     * Body: { address_id: int, cart_total: float, coupon_code?: string, items?: [{product_id: int, quantity: float}] }
     */
    public function checkoutPreview(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $validated = $request->validate([
            'address_id' => 'required|integer',
            'cart_total' => 'required|numeric|min:0',
            'coupon_code' => 'nullable|string|max:50',
            'wallet_amount' => 'nullable|numeric|min:0',
            'loyalty_points' => 'nullable|numeric|min:0',
            'delivery_tip' => 'nullable|numeric|min:0',
            'items' => 'nullable|array',
            'items.*.product_id' => 'required_with:items|integer|exists:product,id',
            'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
            'items.*.quantity' => 'required_with:items|numeric|min:0.01',
        ]);

        $cartTotal = floatval($validated['cart_total']);

        // --- Price-level discount (MRP vs sale price) ---
        $mrpTotal = 0.0;
        $priceDiscount = 0.0;
        $actualCartTotal = 0.0; // Recalculate from database prices

        if (! empty($validated['items'])) {
            $productIds = array_column($validated['items'], 'product_id');
            $products = DB::table('product')
                ->whereIn('id', $productIds)
                ->get(['id', 'pprice', 'sprice'])
                ->keyBy('id');

            // Fetch variant prices if any variants are specified
            $variantIds = array_filter(array_column($validated['items'], 'variant_id'));
            $variants = [];
            if (! empty($variantIds)) {
                $variants = DB::table('product_variants')
                    ->whereIn('id', $variantIds)
                    ->get(['id', 'product_id', 'price', 'sale_price'])
                    ->keyBy('id');
            }

            foreach ($validated['items'] as $item) {
                $product = $products->get($item['product_id']);
                if ($product) {
                    $qty = floatval($item['quantity']);

                    // Use variant price if variant_id is provided, otherwise use product price
                    if (! empty($item['variant_id']) && isset($variants[$item['variant_id']])) {
                        $variant = $variants[$item['variant_id']];
                        // Use sale_price if set, otherwise use regular price
                        $sellingPrice = $variant->sale_price ? floatval($variant->sale_price) : floatval($variant->price);
                        $mrp = floatval($product->pprice);

                        $actualCartTotal += $sellingPrice * $qty;
                        $mrpTotal += $mrp * $qty;
                    } else {
                        $sellingPrice = floatval($product->sprice);
                        $mrp = floatval($product->pprice);

                        $actualCartTotal += $sellingPrice * $qty;
                        $mrpTotal += $mrp * $qty;
                    }
                }
            }

            // Use the recalculated total instead of the client-provided one
            $cartTotal = round($actualCartTotal, 2);

            // priceDiscount is MRP total minus what the customer actually pays (sprice total = cart_total)
            $priceDiscount = max(0.0, round($mrpTotal - $cartTotal, 2));
        }

        // Verify address belongs to user
        $address = DB::table('addresses')
            ->where('id', $validated['address_id'])
            ->where('user_id', $user->id)
            ->first();

        if (! $address) {
            return response()->json(['success' => false, 'message' => 'Invalid address'], 400);
        }

        // Check deliverability
        $deliveryInfo = DeliveryService::getDeliveryInfo($address);

        $isDeliverable = (bool) $deliveryInfo;
        $deliveryCharge = $isDeliverable ? floatval($deliveryInfo->delivery_charge) : 0.0;
        $deliveryAreaName = $isDeliverable ? ($deliveryInfo->area_name ?? null) : null;

        // Per-product delivery restriction checks (when items are provided)
        $unavailableItems = [];
        if ($isDeliverable && ! empty($validated['items'])) {
            foreach ($validated['items'] as $item) {
                $check = ProductAvailabilityService::checkProductAvailability(
                    (int) $item['product_id'],
                    $address
                );
                if (! $check['available']) {
                    $product = DB::table('product')->where('id', $item['product_id'])->value('pname');
                    $unavailableItems[] = [
                        'product_id' => $item['product_id'],
                        'product_name' => $product ?? 'Product',
                        'reason' => $check['message'],
                    ];
                }
            }
        }
        $hasUnavailableItems = ! empty($unavailableItems);

        // Custom delivery charge mode uses distance × per-km fee (via DeliveryService).
        $orderLimits = OrderLimitService::validateOrderTotal($cartTotal);
        $minOrderAmount = $orderLimits['min_order_amount'];
        $maxOrderAmount = $orderLimits['max_order_amount'];
        $freeDeliveryAbove = floatval(Setting::get('free_delivery_above', 0));
        $customChargeMode = DeliveryService::isRiderDeliveryActive();
        $resolved = DeliveryService::resolveCheckoutDeliveryCharge($address, $cartTotal);
        $deliveryCharge = $resolved['charge'];
        $isDeliveryChargePending = $resolved['pending'];
        $fulfillmentType = $resolved['fulfillment_type'];
        $fulfillmentLabel = DeliveryService::fulfillmentLabel($fulfillmentType);
        $isFreeDelivery = ! $customChargeMode && $freeDeliveryAbove > 0 && $cartTotal >= $freeDeliveryAbove;
        $freeDeliveryGap = (! $customChargeMode && $freeDeliveryAbove > 0 && ! $isFreeDelivery)
            ? max(0, round($freeDeliveryAbove - $cartTotal, 2))
            : 0.0;

        // Min/max order check
        $isBelowMinOrder = $orderLimits['is_below_min_order'];
        $isAboveMaxOrder = $orderLimits['is_above_max_order'];
        $minOrderGap = $orderLimits['min_order_gap'];
        $maxOrderGap = $orderLimits['max_order_gap'];

        // Coupon discount
        $couponCode = ! empty($validated['coupon_code']) ? trim($validated['coupon_code']) : null;
        $couponDiscount = 0.0;
        $couponValid = false;
        $couponMessage = null;

        if ($couponCode) {
            $isFirstOrder = ! DB::table('online_orders')->where('user_id', $user->id)->exists();
            $couponResult = app(CouponService::class)->apply($couponCode, $cartTotal, $user->id, $isFirstOrder);
            $couponValid = $couponResult['valid'];
            $couponDiscount = $couponResult['discount'];
            $couponMessage = $couponResult['message'];
        }

        // Wallet discount
        $walletEnabled = (bool) Setting::get('enable_wallet', '0');
        $walletAmountApplied = 0.0;
        $walletBalance = $walletEnabled ? app(LedgerService::class)->getCustomerBalance($user->id) : 0.0;

        if ($walletEnabled && ! empty($validated['wallet_amount']) && $validated['wallet_amount'] > 0) {
            $walletAmountApplied = min(floatval($validated['wallet_amount']), $walletBalance);
        }

        // Loyalty points discount
        $loyaltyEnabled = (bool) Setting::get('enable_loyalty', '1');
        $loyaltyPointsApplied = 0.0;
        $loyaltyDiscount = 0.0;

        if ($loyaltyEnabled && ! empty($validated['loyalty_points']) && $validated['loyalty_points'] > 0) {
            $loyaltyAccount = app(LoyaltyService::class)->account($user->id);
            $rupeeValuePerPoint = (float) (DB::table('loyalty_rules')
                ->where('type', 'redeem')
                ->where('is_active', true)
                ->value('rupee_value') ?? 0.25);
            $loyaltyPointsApplied = min(floatval($validated['loyalty_points']), (float) $loyaltyAccount->balance);
            $loyaltyDiscount = round($loyaltyPointsApplied * $rupeeValuePerPoint, 2);
        }

        // When charge is pending the displayed final amount excludes it (admin will add later)
        $totalDiscount = round($priceDiscount + $couponDiscount + $walletAmountApplied + $loyaltyDiscount, 2);
        $finalAmount = max(0, $cartTotal + ($isDeliveryChargePending ? 0.0 : $deliveryCharge) - $couponDiscount - $walletAmountApplied - $loyaltyDiscount);
        $tipApplied = app(DeliveryTipService::class)->applyToCheckoutTotal(
            $finalAmount,
            $validated['delivery_tip'] ?? 0,
            $fulfillmentType
        );
        $finalAmount = $tipApplied['final_amount'];
        $tipSettings = app(DeliveryTipService::class)->settingsForFrontend();

        return response()->json([
            'success' => true,
            'data' => [
                // Delivery
                'is_deliverable' => $isDeliverable,
                'delivery_area_name' => $deliveryAreaName,
                'delivery_charge' => $deliveryCharge,
                'distance_km' => $resolved['distance_km'],
                'per_km_fee' => $resolved['per_km_fee'],
                'is_free_delivery' => $isFreeDelivery,
                'free_delivery_above' => $freeDeliveryAbove,
                'free_delivery_gap' => $freeDeliveryGap,
                // Custom charge mode
                'custom_delivery_charge_mode' => $customChargeMode,
                'is_delivery_charge_pending' => $isDeliveryChargePending,
                'fulfillment_type' => $fulfillmentType,
                'fulfillment_label' => $fulfillmentLabel,
                'delivery_tip_amount' => $tipApplied['delivery_tip_amount'],
                'delivery_tip_enabled' => $tipSettings['enabled'] && $fulfillmentType === 'rider',
                'tip_settings' => $tipSettings,
                // Min/max order
                'min_order_amount' => $minOrderAmount,
                'max_order_amount' => $maxOrderAmount,
                'is_below_min_order' => $isBelowMinOrder,
                'is_above_max_order' => $isAboveMaxOrder,
                'min_order_gap' => $minOrderGap,
                'max_order_gap' => $maxOrderGap,
                // Coupon
                'coupon_code' => $couponCode,
                'coupon_valid' => $couponValid,
                'coupon_discount' => $couponDiscount,
                'coupon_message' => $couponMessage,
                // Wallet
                'wallet_enabled' => $walletEnabled,
                'wallet_balance' => round($walletBalance, 2),
                'wallet_amount_applied' => $walletAmountApplied,
                // Loyalty
                'loyalty_enabled' => $loyaltyEnabled,
                'loyalty_points_applied' => $loyaltyPointsApplied,
                'loyalty_discount' => $loyaltyDiscount,
                // Discount breakdown
                'mrp_total' => $mrpTotal > 0 ? round($mrpTotal, 2) : null,
                'price_discount' => $priceDiscount,
                'total_discount' => $totalDiscount,
                // Totals
                'cart_total' => $cartTotal,
                'final_amount' => $finalAmount,
                // Can proceed?
                'can_place_order' => $isDeliverable && ! $isBelowMinOrder && ! $isAboveMaxOrder && ! $hasUnavailableItems,
                'unavailable_items' => $unavailableItems,
            ],
        ]);
    }

    /**
     * Place/confirm a new order
     */
    public function placeOrder(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.product_id' => [
                'required',
                'integer',
                Rule::exists('product', 'id')->where(function ($query) {
                    $query->where('status', 1);
                }),
            ],
            'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'address_id' => 'required|integer',
            'time_slot_id' => ((bool) Setting::get('timeslot_required', '0') ? 'required' : 'nullable').'|integer|exists:time_slots,id',
            'payment_method' => 'required|in:COD,ONLINE',
            'delivery_notes' => 'nullable|string|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'wallet_amount' => 'nullable|numeric|min:0',
            'loyalty_points' => 'nullable|numeric|min:0',
            'delivery_tip' => 'nullable|numeric|min:0',
        ]);

        try {
            DB::beginTransaction();

            // Verify address belongs to user
            $address = DB::table('addresses')
                ->where('id', $validated['address_id'])
                ->where('user_id', $user->id)
                ->first();

            if (! $address) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid address',
                ], 400);
            }

            // Get delivery charge (pincode OR state mode)
            $deliveryInfo = DeliveryService::getDeliveryInfo($address);

            if (! $deliveryInfo) {
                return response()->json([
                    'success' => false,
                    'message' => DeliveryService::getNotDeliverableMessage(),
                ], 400);
            }

            $deliveryCharge = floatval($deliveryInfo->delivery_charge);
            $totalAmount = 0;
            $orderItems = [];

            // Validate products and calculate total
            foreach ($validated['items'] as $item) {
                $product = DB::table('product')
                    ->where('id', $item['product_id'])
                    ->first();

                if (! $product) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => 'Product not found',
                    ], 404);
                }

                if ($product->status != 1) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => "Product {$product->pname} is not available",
                    ], 400);
                }

                // Check product delivery restrictions
                $availabilityCheck = ProductAvailabilityService::checkProductAvailability($item['product_id'], $address);
                if (! $availabilityCheck['available']) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => $availabilityCheck['message'],
                    ], 400);
                }

                // Determine price and stock based on whether variant is selected
                $finalPrice = floatval($product->sprice);
                $availableStock = intval($product->stock);
                $variantId = $item['variant_id'] ?? null;

                if ($variantId) {
                    $variant = DB::table('product_variants')
                        ->where('id', $variantId)
                        ->where('product_id', $item['product_id'])
                        ->first();

                    if (! $variant) {
                        DB::rollBack();

                        return response()->json([
                            'success' => false,
                            'message' => 'Product variant not found',
                        ], 404);
                    }

                    // Use sale_price if set, otherwise use regular price
                    $finalPrice = $variant->sale_price ? floatval($variant->sale_price) : floatval($variant->price);
                    $availableStock = intval($variant->stock ?? 0);
                }

                if ($availableStock < $item['quantity']) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => "Insufficient stock for {$product->pname}",
                    ], 400);
                }

                $qtyError = OrderLimitService::validateLineQty((float) $item['quantity'], $product, $product->pname);
                if ($qtyError) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => $qtyError,
                    ], 400);
                }

                $itemTotal = $finalPrice * $item['quantity'];
                $totalAmount += $itemTotal;

                $orderItems[] = [
                    'product_id' => $item['product_id'],
                    'variant_id' => $variantId,
                    'product_name' => $product->pname,
                    'quantity' => $item['quantity'],
                    'price' => $finalPrice,
                    'tax_rate' => floatval($product->tax_percentage ?? 0),
                ];
            }

            // Enforce min/max order amount
            $orderLimits = OrderLimitService::validateOrderTotal($totalAmount);
            if (! $orderLimits['ok']) {
                DB::rollBack();

                return response()->json([
                    'success' => false,
                    'message' => $orderLimits['message'],
                ], 400);
            }

            // Apply delivery charge (distance × per-km when custom mode is enabled)
            $resolvedDelivery = DeliveryService::resolveCheckoutDeliveryCharge($address, $totalAmount);
            $deliveryCharge = $resolvedDelivery['charge'];
            $isDeliveryChargePending = $resolvedDelivery['pending'] ? 1 : 0;
            $fulfillmentType = $resolvedDelivery['fulfillment_type'];

            // Apply coupon discount
            $couponCode = null;
            $couponDiscount = 0.0;
            if (! empty($validated['coupon_code'])) {
                $couponCode = trim($validated['coupon_code']);
                $isFirstOrder = ! DB::table('online_orders')->where('user_id', $user->id)->exists();
                $couponResult = app(CouponService::class)->apply($couponCode, $totalAmount, $user->id, $isFirstOrder);
                if ($couponResult['valid']) {
                    $couponDiscount = $couponResult['discount'];
                } else {
                    $couponCode = null;
                }
            }

            // Apply wallet discount
            $walletEnabled = (bool) Setting::get('enable_wallet', '0');
            $walletAmountApplied = 0.0;
            if ($walletEnabled && ! empty($validated['wallet_amount']) && $validated['wallet_amount'] > 0) {
                $walletBalance = app(LedgerService::class)->getCustomerBalance($user->id);
                $walletAmountApplied = min(floatval($validated['wallet_amount']), $walletBalance);
            }

            // Apply loyalty discount
            $loyaltyEnabled = (bool) Setting::get('enable_loyalty', '1');
            $loyaltyPointsApplied = 0.0;
            $loyaltyDiscount = 0.0;
            if ($loyaltyEnabled && ! empty($validated['loyalty_points']) && $validated['loyalty_points'] > 0) {
                $loyaltyAccount = app(LoyaltyService::class)->account($user->id);
                $rupeeValuePerPoint = (float) (DB::table('loyalty_rules')
                    ->where('type', 'redeem')
                    ->where('is_active', true)
                    ->value('rupee_value') ?? 0.25);
                $loyaltyPointsApplied = min(floatval($validated['loyalty_points']), (float) $loyaltyAccount->balance);
                $loyaltyDiscount = round($loyaltyPointsApplied * $rupeeValuePerPoint, 2);
            }

            $finalAmount = max(0, $totalAmount + $deliveryCharge - $couponDiscount - $walletAmountApplied - $loyaltyDiscount);
            $tipApplied = app(DeliveryTipService::class)->applyToCheckoutTotal(
                $finalAmount,
                $validated['delivery_tip'] ?? 0,
                $fulfillmentType
            );
            $finalAmount = $tipApplied['final_amount'];

            // Generate order number
            $orderNo = 'ORD'.date('Ymd').strtoupper(substr(uniqid(), -6));

            $orderPayload = [
                'store_id' => $this->storeId(),
                'order_no' => $orderNo,
                'user_id' => $user->id,
                'address_id' => $validated['address_id'],
                'total_amount' => $finalAmount,
                'delivery_charge' => $deliveryCharge,
                'is_delivery_charge_pending' => $isDeliveryChargePending,
                'coupon_code' => $couponCode,
                'coupon_discount' => $couponDiscount,
                'advance_balance_used' => $walletAmountApplied,
                'loyalty_points_used' => $loyaltyPointsApplied,
                'loyalty_discount' => $loyaltyDiscount,
                'discount_amount' => round($couponDiscount + $walletAmountApplied + $loyaltyDiscount, 2),
                'payment_method' => $validated['payment_method'],
                'time_slot_id' => $validated['time_slot_id'],
                'delivery_notes' => $validated['delivery_notes'] ?? null,
                'fulfillment_type' => $fulfillmentType,
                'status' => 'NEW',
                'source' => 'app',
                'is_exported_to_pos' => 0,
                'created_at' => now(),
                ...app(DeliveryTipService::class)->orderFields($tipApplied['delivery_tip_amount']),
            ];

            if ($validated['payment_method'] === 'COD') {
                $orderPayload = array_merge(
                    $orderPayload,
                    DeliveryAssignmentService::codPaymentFieldsAtPlacement($finalAmount, $walletAmountApplied)
                );
            }

            // Create order
            $orderId = DB::table('online_orders')->insertGetId($orderPayload);

            app(DeliveryTipService::class)->recordCheckoutTip(
                $orderId,
                (int) $user->id,
                $tipApplied['delivery_tip_amount'],
                $validated['payment_method'] === 'COD' ? 'COD' : 'ONLINE',
            );

            // Insert order items and update stock
            foreach ($orderItems as $item) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id' => $item['product_id'],
                    'variant_id' => $item['variant_id'],
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'tax_rate' => $item['tax_rate'],
                    'tax_amount' => round($item['price'] * $item['quantity'] * $item['tax_rate'] / (100 + $item['tax_rate']), 2),
                ]);

                // Update stock (variant or product)
                if ($item['variant_id']) {
                    DB::table('product_variants')
                        ->where('id', $item['variant_id'])
                        ->decrement('stock', $item['quantity']);

                    // Low stock alert for variant
                    $newStock = DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    if ($newStock <= 10) {
                        try {
                            app(FirebaseService::class)->sendLowStockAlert($item['product_name'].' (Variant)', (int) $newStock);
                        } catch (\Exception $e) { /* non-blocking */
                        }
                    }
                } else {
                    DB::table('product')
                        ->where('id', $item['product_id'])
                        ->decrement('stock', $item['quantity']);

                    // Low stock alert for product
                    $newStock = DB::table('product')->where('id', $item['product_id'])->value('stock');
                    if ($newStock <= 10) {
                        try {
                            app(FirebaseService::class)->sendLowStockAlert($item['product_name'], (int) $newStock);
                        } catch (\Exception $e) { /* non-blocking */
                        }
                    }
                }
            }

            // Debit wallet balance if used
            if ($walletAmountApplied > 0) {
                app(LedgerService::class)->recordCustomerEntry(
                    userId: $user->id,
                    type: 'order_payment',
                    debit: $walletAmountApplied,
                    credit: 0.0,
                    refType: 'online_orders',
                    refId: $orderId,
                    description: "Wallet used for order #{$orderNo}",
                );
            }

            // Redeem loyalty points if used
            if ($loyaltyPointsApplied > 0) {
                app(LoyaltyService::class)->redeem($user->id, $loyaltyPointsApplied, $orderId);
            }

            // Record coupon usage if coupon was applied
            if ($couponCode) {
                $coupon = DB::table('coupons')->where('code', $couponCode)->first();
                if ($coupon) {
                    DB::table('coupon_usages')->insert([
                        'coupon_id' => $coupon->id,
                        'user_id' => $user->id,
                        'order_id' => $orderId,
                        'discount_applied' => $couponDiscount,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    DB::table('coupons')->where('id', $coupon->id)->increment('used_count');
                }
            }

            DB::commit();

            // Get time slot details
            $timeSlot = ! empty($validated['time_slot_id'])
                ? DB::table('time_slots')->where('id', $validated['time_slot_id'])->first()
                : null;
            $deliveryTime = $timeSlot ? "{$timeSlot->min_time} - {$timeSlot->max_time}" : 'Not specified';

            // Get admin phone from settings

            $adminPhone = preg_replace('/[^0-9]/', '', DB::table('settings')
                ->where('key', 'whatsapp_number')
                ->value('value') ?? '918111950463'
            );
            // Send WhatsApp order confirmation to customer
            $fullPhone = ltrim($user->country_code, '+').$user->phone;
            $contactInfo = $adminPhone; // Or use a support phone number

            $this->msg91->sendOrderConfirmation($fullPhone, $orderNo, $deliveryTime, $contactInfo);

            // Send admin notification
            $addressFormatted = "{$address->full_address}, {$address->city} - {$address->pincode}";
            if ($address->landmark) {
                $addressFormatted .= " (Near {$address->landmark})";
            }

            $this->msg91->sendAdminOrderNotification(
                $adminPhone,
                $orderNo,
                "₹{$finalAmount}",
                $validated['payment_method'],
                $addressFormatted,
                $deliveryTime,
                $user->country_code.$user->phone
            );

            // Push notifications: customer + store admins
            try {
                app(FirebaseService::class)->sendOrderNotification(
                    (int) $user->id,
                    $orderNo,
                    'NEW',
                    (float) $finalAmount
                );
                app(FirebaseService::class)->sendNewOrderToAdmins(
                    $orderNo,
                    (float) $finalAmount,
                    $user->name ?? 'Customer',
                    $validated['payment_method'] ?? 'COD',
                    (int) $this->storeId(),
                    (int) $orderId
                );
            } catch (\Exception $e) {
                Log::warning('Failed to send Firebase notifications for API order', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                ]);
            }

            Log::info('Order placed via API', [
                'order_id' => $orderId,
                'order_no' => $orderNo,
                'user_id' => $user->id,
                'total_amount' => $finalAmount,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Order placed successfully',
                'order' => [
                    'id' => $orderId,
                    'order_no' => $orderNo,
                    'total_amount' => $finalAmount,
                    'delivery_charge' => $deliveryCharge,
                    'delivery_tip_amount' => $tipApplied['delivery_tip_amount'],
                    'payment_method' => $validated['payment_method'],
                    'status' => 'NEW',
                    'created_at' => now()->toISOString(),
                ],
            ], 201);
        } catch (\Exception $e) {
            DB::rollBack();

            Log::error('Order placement failed', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to place order. Please try again.',
            ], 500);
        }
    }

    /**
     * Get user's orders
     */
    public function getOrders(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $limit = $request->input('limit', 10);
        $status = $request->input('status');

        $query = DB::table('online_orders')
            ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->where('online_orders.user_id', $user->id)
            ->select(
                'online_orders.*',
                'time_slots.min_time',
                'time_slots.max_time',
                'addresses.full_address',
                'addresses.city',
                'addresses.state',
                'addresses.pincode',
                'addresses.landmark',
                'addresses.address_type'
            );

        if ($status) {
            $query->where('online_orders.status', $status);
        }

        $orders = $query->orderBy('online_orders.created_at', 'desc')
            ->limit($limit)
            ->get();

        // Get items for each order
        foreach ($orders as $order) {
            $items = DB::table('online_order_items')
                ->join('product', 'online_order_items.product_id', '=', 'product.id')
                ->leftJoin('product_variants', 'online_order_items.variant_id', '=', 'product_variants.id')
                ->where('online_order_items.online_order_id', $order->id)
                ->select(
                    'online_order_items.*',
                    'product.pname',
                    'product.sname',
                    'product.pimg',
                    'product.pgms',
                    'product.unit',
                    'product_variants.sku as variant_sku',
                    'product_variants.price as variant_price',
                    'product_variants.sale_price as variant_sale_price'
                )
                ->get();

            // Attach variant attribute label for each item
            foreach ($items as $item) {
                if ($item->variant_id) {
                    $avLabels = DB::table('product_variant_attributes as pva')
                        ->join('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
                        ->join('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
                        ->where('pva.variant_id', $item->variant_id)
                        ->pluck('pav.value')
                        ->implode(' / ');
                    $item->variant_label = $avLabels ?: null;
                } else {
                    $item->variant_label = null;
                }
            }

            $order->items = $items;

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

        return response()->json([
            'success' => true,
            'orders' => $orders,
        ]);
    }

    /**
     * Get single order details
     */
    public function getOrderDetails(Request $request, $orderNo)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $order = DB::table('online_orders')
            ->leftJoin('time_slots', 'online_orders.time_slot_id', '=', 'time_slots.id')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->where('online_orders.order_no', $orderNo)
            ->where('online_orders.user_id', $user->id)
            ->select(
                'online_orders.*',
                'time_slots.min_time',
                'time_slots.max_time',
                'addresses.full_address',
                'addresses.city',
                'addresses.state',
                'addresses.pincode',
                'addresses.landmark',
                'addresses.address_type',
                'addresses.latitude',
                'addresses.longitude'
            )
            ->first();

        if (! $order) {
            return response()->json([
                'success' => false,
                'message' => 'Order not found',
            ], 404);
        }

        // Get order items with variant details
        $items = DB::table('online_order_items')
            ->join('product', 'online_order_items.product_id', '=', 'product.id')
            ->leftJoin('product_variants', 'online_order_items.variant_id', '=', 'product_variants.id')
            ->where('online_order_items.online_order_id', $order->id)
            ->select(
                'online_order_items.*',
                'product.pname',
                'product.sname',
                'product.pimg',
                'product.pgms',
                'product.unit',
                'product.is_weight_based',
                'product.weight_unit',
                'product_variants.sku as variant_sku',
                'product_variants.price as variant_price',
                'product_variants.sale_price as variant_sale_price',
                'product_variants.image as variant_image'
            )
            ->get();

        // Attach full variant attribute values for each item
        foreach ($items as $item) {
            if ($item->variant_id) {
                $item->variant_image = $item->variant_image ? url($item->variant_image) : null;
                $item->variant_attributes = DB::table('product_variant_attributes as pva')
                    ->join('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
                    ->join('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
                    ->where('pva.variant_id', $item->variant_id)
                    ->get(['pav.id', 'pav.value', 'pav.color_code', 'pa.id as attribute_id', 'pa.name as attribute_name', 'pa.type as attribute_type'])
                    ->map(fn ($av) => [
                        'id' => $av->id,
                        'value' => $av->value,
                        'color_code' => $av->color_code,
                        'attribute' => [
                            'id' => $av->attribute_id,
                            'name' => $av->attribute_name,
                            'type' => $av->attribute_type,
                        ],
                    ]);
                $item->variant_label = $item->variant_attributes->pluck('value')->implode(' / ');
            } else {
                $item->variant_attributes = [];
                $item->variant_label = null;
            }
        }

        $order->items = $items;

        // Get return/refund details if any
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

        // Cancellation info (already in online_orders.* — expose explicitly for clarity)
        $order->cancellation = ($order->status === 'CANCELLED') ? [
            'cancel_reason' => $order->cancel_reason,
            'cancel_note' => $order->cancel_note,
            'cancelled_at' => $order->cancelled_at,
        ] : null;

        $orderArray = json_decode(json_encode($order), true) ?? [];
        $orderArray['delivery_partner'] = app(\App\Services\RiderRatingService::class)->isRiderOrder($order)
            ? app(DeliveryAssignmentService::class)->resolveDeliveryPartnerForOrder((int) $order->id)
            : null;
        $orderArray['rider_rating'] = app(\App\Services\RiderRatingService::class)->isRiderOrder($order)
            ? app(\App\Services\RiderRatingService::class)->formatForOrder((int) $order->id, (int) $request->user()->id)
            : null;

        return response()->json([
            'success' => true,
            'order' => $orderArray,
        ]);
    }

    /**
     * Get all available delivery pincodes
     */
    public function getPinCodes()
    {
        try {
            $pincodes = DB::table('delivery_pincodes')
                ->where('status', 1)
                ->select('id', 'pincode', 'area_name', 'delivery_charge')
                ->orderBy('area_name')
                ->orderBy('pincode')
                ->get()
                ->map(function ($pincode) {
                    return [
                        'id' => $pincode->id,
                        'pincode' => $pincode->pincode,
                        'area_name' => $pincode->area_name,
                        'delivery_charge' => (float) $pincode->delivery_charge,
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => $pincodes,
                'total' => $pincodes->count(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch pincodes',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get all active time slots
     */
    public function getActiveTimeSlots()
    {
        try {
            $timeSlots = DB::table('time_slots')
                ->where('status', 1)
                ->select('id', 'min_time', 'max_time')
                ->orderBy('min_time')
                ->get()
                ->map(function ($slot) {
                    return [
                        'id' => $slot->id,
                        'min_time' => $slot->min_time,
                        'max_time' => $slot->max_time,
                        'label' => $slot->min_time.' - '.$slot->max_time,
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => $timeSlots,
                'total' => $timeSlots->count(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch time slots',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get Razorpay key for payment processing
     */
    public function getRazorpayKey(Request $request)
    {
        try {
            // Check if user is authenticated
            if (! $request->user()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            // Get Razorpay key from settings table
            $razorpayKey = DB::table('settings')
                ->where('store_id', $this->storeId())
                ->where('key', 'razorpay_key')
                ->value('value');

            if (! $razorpayKey) {
                return response()->json([
                    'success' => false,
                    'message' => 'Razorpay key not configured',
                ], 500);
            }

            return response()->json([
                'success' => true,
                'data' => [
                    'key' => $razorpayKey,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch Razorpay key',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get Razorpay key and secret for admin/internal use
     */
    public function getAdminRazorpayKey(Request $request)
    {
        try {
            // Check if user is authenticated and is admin
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            // Get Razorpay credentials from config
            $razorpayKey = config('services.razorpay.key');
            $razorpaySecret = config('services.razorpay.secret');

            if (! $razorpayKey || ! $razorpaySecret) {
                return response()->json([
                    'success' => false,
                    'message' => 'Razorpay credentials not configured',
                ], 500);
            }

            return response()->json([
                'success' => true,
                'data' => [
                    'key' => $razorpayKey,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch Razorpay credentials',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Create Razorpay order for cart checkout
     */
    public function createRazorpayOrder(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.product_id' => [
                'required',
                'integer',
                Rule::exists('product', 'id')->where(function ($query) {
                    $query->where('status', 1);
                }),
            ],
            'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'address_id' => 'required|integer',
            'time_slot_id' => ((bool) Setting::get('timeslot_required', '0') ? 'required' : 'nullable').'|integer|exists:time_slots,id',
            'delivery_notes' => 'nullable|string|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'wallet_amount' => 'nullable|numeric|min:0',
            'loyalty_points' => 'nullable|numeric|min:0',
        ]);

        try {
            // Verify address belongs to user
            $address = DB::table('addresses')
                ->where('id', $validated['address_id'])
                ->where('user_id', $user->id)
                ->first();

            if (! $address) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid address',
                ], 400);
            }

            // Get delivery charge (pincode OR state mode)
            $deliveryInfo = DeliveryService::getDeliveryInfo($address);

            if (! $deliveryInfo) {
                return response()->json([
                    'success' => false,
                    'message' => DeliveryService::getNotDeliverableMessage(),
                ], 400);
            }

            $deliveryCharge = floatval($deliveryInfo->delivery_charge);
            $totalAmount = 0;

            // Validate products and calculate total
            foreach ($validated['items'] as $item) {
                $product = DB::table('product')
                    ->where('id', $item['product_id'])
                    ->where('status', 1)
                    ->first();

                if (! $product) {
                    return response()->json([
                        'success' => false,
                        'message' => 'Product not found',
                    ], 404);
                }

                // Determine price and stock based on variant
                $finalPrice = floatval($product->sprice);
                $availableStock = intval($product->stock);
                $variantId = $item['variant_id'] ?? null;

                if ($variantId) {
                    $variant = DB::table('product_variants')
                        ->where('id', $variantId)
                        ->where('product_id', $item['product_id'])
                        ->first();

                    if (! $variant) {
                        return response()->json([
                            'success' => false,
                            'message' => 'Product variant not found',
                        ], 404);
                    }

                    // Use sale_price if set, otherwise use regular price
                    $finalPrice = $variant->sale_price ? floatval($variant->sale_price) : floatval($variant->price);
                    $availableStock = intval($variant->stock ?? 0);
                }

                // Check stock
                if ($item['quantity'] > $availableStock) {
                    return response()->json([
                        'success' => false,
                        'message' => "Insufficient stock for {$product->pname}",
                    ], 400);
                }

                $qtyError = OrderLimitService::validateLineQty((float) $item['quantity'], $product, $product->pname);
                if ($qtyError) {
                    return response()->json([
                        'success' => false,
                        'message' => $qtyError,
                    ], 400);
                }

                $itemTotal = $finalPrice * $item['quantity'];
                $totalAmount += $itemTotal;
            }

            // Enforce min/max order amount
            $orderLimits = OrderLimitService::validateOrderTotal($totalAmount);
            if (! $orderLimits['ok']) {
                return response()->json([
                    'success' => false,
                    'message' => $orderLimits['message'],
                ], 400);
            }

            // Apply free delivery threshold
            $freeDeliveryAbove = floatval(Setting::get('free_delivery_above', 500));
            if ($freeDeliveryAbove > 0 && $totalAmount >= $freeDeliveryAbove) {
                $deliveryCharge = 0.0;
            }

            // Apply coupon discount
            $couponDiscount = 0.0;
            if (! empty($validated['coupon_code'])) {
                $couponCode = trim($validated['coupon_code']);
                $isFirstOrder = ! DB::table('online_orders')->where('user_id', $user->id)->exists();
                $couponResult = app(CouponService::class)->apply($couponCode, $totalAmount, $user->id, $isFirstOrder);
                if ($couponResult['valid']) {
                    $couponDiscount = $couponResult['discount'];
                }
            }

            // Apply wallet discount
            $walletEnabled = (bool) Setting::get('enable_wallet', '0');
            $walletAmountApplied = 0.0;
            if ($walletEnabled && ! empty($validated['wallet_amount']) && $validated['wallet_amount'] > 0) {
                $walletBalance = app(LedgerService::class)->getCustomerBalance($user->id);
                $walletAmountApplied = min(floatval($validated['wallet_amount']), $walletBalance);
            }

            // Apply loyalty discount
            $loyaltyEnabled = (bool) Setting::get('enable_loyalty', '1');
            $loyaltyDiscount = 0.0;
            if ($loyaltyEnabled && ! empty($validated['loyalty_points']) && $validated['loyalty_points'] > 0) {
                $loyaltyAccount = app(LoyaltyService::class)->account($user->id);
                $rupeeValuePerPoint = (float) (DB::table('loyalty_rules')
                    ->where('type', 'redeem')
                    ->where('is_active', true)
                    ->value('rupee_value') ?? 0.25);
                $loyaltyPointsApplied = min(floatval($validated['loyalty_points']), (float) $loyaltyAccount->balance);
                $loyaltyDiscount = round($loyaltyPointsApplied * $rupeeValuePerPoint, 2);
            }

            $finalAmount = max(0, $totalAmount + $deliveryCharge - $couponDiscount - $walletAmountApplied - $loyaltyDiscount);

            // Generate order number
            $orderNo = 'ORD'.date('Ymd').strtoupper(substr(uniqid(), -6));

            // Get Razorpay keys from settings
            $razorpayKey = DB::table('settings')->where('key', 'razorpay_key')->value('value');
            $razorpaySecret = DB::table('settings')->where('key', 'razorpay_secret')->value('value');

            if (! $razorpayKey || ! $razorpaySecret) {
                return response()->json([
                    'success' => false,
                    'message' => 'Payment gateway not configured',
                ], 500);
            }

            // Create Razorpay order
            $api = new Api($razorpayKey, $razorpaySecret);

            $razorpayOrder = $api->order->create([
                'receipt' => $orderNo,
                'amount' => (int) ($finalAmount * 100), // Amount in paise (must be integer)
                'currency' => 'INR',
                'notes' => [
                    'user_id' => $user->id,
                    'address_id' => $validated['address_id'],
                    'time_slot_id' => $validated['time_slot_id'],
                    'delivery_notes' => $validated['delivery_notes'] ?? '',
                ],
            ]);

            Log::info('Razorpay order created', [
                'order_no' => $orderNo,
                'razorpay_order_id' => $razorpayOrder['id'],
                'amount' => $finalAmount,
            ]);

            return response()->json([
                'success' => true,
                'data' => [
                    'razorpay_order_id' => $razorpayOrder['id'],
                    'razorpay_key' => $razorpayKey,
                    'amount' => $finalAmount,
                    'currency' => 'INR',
                    'order_no' => $orderNo,
                    'user' => [
                        'name' => $user->name,
                        'email' => $user->email ?? '',
                        'phone' => $user->phone,
                    ],
                ],
            ]);

        } catch (\Exception $e) {
            Log::error('Razorpay order creation failed', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to create payment order',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Verify Razorpay payment and place order
     */
    public function verifyRazorpayPayment(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $validated = $request->validate([
            'razorpay_payment_id' => 'required|string',
            'razorpay_order_id' => 'required|string',
            'razorpay_signature' => 'required|string',
            'items' => 'required|array|min:1',
            'items.*.product_id' => [
                'required',
                'integer',
                Rule::exists('product', 'id')->where(function ($query) {
                    $query->where('status', 1);
                }),
            ],
            'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'address_id' => 'required|integer',
            'time_slot_id' => ((bool) Setting::get('timeslot_required', '0') ? 'required' : 'nullable').'|integer|exists:time_slots,id',
            'delivery_notes' => 'nullable|string|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'wallet_amount' => 'nullable|numeric|min:0',
            'loyalty_points' => 'nullable|numeric|min:0',
        ]);

        try {
            // Get Razorpay keys from settings
            $razorpayKey = DB::table('settings')->where('key', 'razorpay_key')->value('value');
            $razorpaySecret = DB::table('settings')->where('key', 'razorpay_secret')->value('value');

            if (! $razorpayKey || ! $razorpaySecret) {
                return response()->json([
                    'success' => false,
                    'message' => 'Payment gateway not configured',
                ], 500);
            }

            // Verify signature
            $api = new Api($razorpayKey, $razorpaySecret);

            $attributes = [
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'razorpay_signature' => $validated['razorpay_signature'],
            ];

            $api->utility->verifyPaymentSignature($attributes);

            // Payment verified successfully, now place the order
            DB::beginTransaction();

            // Verify address belongs to user
            $address = DB::table('addresses')
                ->where('id', $validated['address_id'])
                ->where('user_id', $user->id)
                ->first();

            if (! $address) {
                DB::rollBack();

                return response()->json([
                    'success' => false,
                    'message' => 'Invalid address',
                ], 400);
            }

            // Get delivery charge (pincode OR state mode)
            $deliveryInfo = DeliveryService::getDeliveryInfo($address);

            if (! $deliveryInfo) {
                DB::rollBack();

                return response()->json([
                    'success' => false,
                    'message' => DeliveryService::getNotDeliverableMessage(),
                ], 400);
            }

            $deliveryCharge = floatval($deliveryInfo->delivery_charge);
            $totalAmount = 0;
            $orderItems = [];

            // Validate products and calculate total
            foreach ($validated['items'] as $item) {
                $product = DB::table('product')
                    ->where('id', $item['product_id'])
                    ->where('status', 1)
                    ->first();

                if (! $product) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => 'Product not found',
                    ], 404);
                }

                // Determine price and stock based on variant
                $finalPrice = floatval($product->sprice);
                $availableStock = intval($product->stock);
                $variantId = $item['variant_id'] ?? null;

                if ($variantId) {
                    $variant = DB::table('product_variants')
                        ->where('id', $variantId)
                        ->where('product_id', $item['product_id'])
                        ->first();

                    if (! $variant) {
                        DB::rollBack();

                        return response()->json([
                            'success' => false,
                            'message' => 'Product variant not found',
                        ], 404);
                    }

                    // Use sale_price if set, otherwise use regular price
                    $finalPrice = $variant->sale_price ? floatval($variant->sale_price) : floatval($variant->price);
                    $availableStock = intval($variant->stock ?? 0);
                }

                // Check stock
                if ($item['quantity'] > $availableStock) {
                    DB::rollBack();

                    return response()->json([
                        'success' => false,
                        'message' => "Insufficient stock for {$product->pname}",
                    ], 400);
                }

                $itemTotal = $finalPrice * $item['quantity'];
                $totalAmount += $itemTotal;

                $orderItems[] = [
                    'product_id' => $item['product_id'],
                    'variant_id' => $variantId,
                    'product_name' => $product->pname,
                    'quantity' => $item['quantity'],
                    'price' => $finalPrice,
                    'tax_rate' => floatval($product->tax_percentage ?? 0),
                ];

                // Update stock (variant or product)
                if ($variantId) {
                    DB::table('product_variants')
                        ->where('id', $variantId)
                        ->decrement('stock', $item['quantity']);

                    $newStock = DB::table('product_variants')->where('id', $variantId)->value('stock');
                    if ($newStock <= 10) {
                        try {
                            app(FirebaseService::class)->sendLowStockAlert($product->pname.' (Variant)', (int) $newStock);
                        } catch (\Exception $e) { /* non-blocking */
                        }
                    }
                } else {
                    DB::table('product')
                        ->where('id', $item['product_id'])
                        ->decrement('stock', $item['quantity']);

                    $newStock = DB::table('product')->where('id', $item['product_id'])->value('stock');
                    if ($newStock <= 10) {
                        try {
                            app(FirebaseService::class)->sendLowStockAlert($product->pname, (int) $newStock);
                        } catch (\Exception $e) { /* non-blocking */
                        }
                    }
                }
            }

            // Apply delivery charge (distance × per-km when custom mode is enabled)
            $resolvedDelivery = DeliveryService::resolveCheckoutDeliveryCharge($address, $totalAmount);
            $deliveryCharge = $resolvedDelivery['charge'];
            $isDeliveryChargePending = $resolvedDelivery['pending'] ? 1 : 0;
            $fulfillmentType = $resolvedDelivery['fulfillment_type'];

            // Apply coupon discount
            $couponCode = null;
            $couponDiscount = 0.0;
            if (! empty($validated['coupon_code'])) {
                $couponCode = trim($validated['coupon_code']);
                $isFirstOrder = ! DB::table('online_orders')->where('user_id', $user->id)->exists();
                $couponResult = app(CouponService::class)->apply($couponCode, $totalAmount, $user->id, $isFirstOrder);
                if ($couponResult['valid']) {
                    $couponDiscount = $couponResult['discount'];
                } else {
                    $couponCode = null;
                }
            }

            // Apply wallet discount
            $walletEnabled = (bool) Setting::get('enable_wallet', '0');
            $walletAmountApplied = 0.0;
            if ($walletEnabled && ! empty($validated['wallet_amount']) && $validated['wallet_amount'] > 0) {
                $walletBalance = app(LedgerService::class)->getCustomerBalance($user->id);
                $walletAmountApplied = min(floatval($validated['wallet_amount']), $walletBalance);
            }

            // Apply loyalty discount
            $loyaltyEnabled = (bool) Setting::get('enable_loyalty', '1');
            $loyaltyPointsApplied = 0.0;
            $loyaltyDiscount = 0.0;
            if ($loyaltyEnabled && ! empty($validated['loyalty_points']) && $validated['loyalty_points'] > 0) {
                $loyaltyAccount = app(LoyaltyService::class)->account($user->id);
                $rupeeValuePerPoint = (float) (DB::table('loyalty_rules')
                    ->where('type', 'redeem')
                    ->where('is_active', true)
                    ->value('rupee_value') ?? 0.25);
                $loyaltyPointsApplied = min(floatval($validated['loyalty_points']), (float) $loyaltyAccount->balance);
                $loyaltyDiscount = round($loyaltyPointsApplied * $rupeeValuePerPoint, 2);
            }

            $finalAmount = max(0, $totalAmount + $deliveryCharge - $couponDiscount - $walletAmountApplied - $loyaltyDiscount);

            // Generate order number
            $orderNo = 'ORD'.date('Ymd').strtoupper(substr(uniqid(), -6));

            // Get time slot name
            $timeSlot = ! empty($validated['time_slot_id'])
                ? DB::table('time_slots')->where('id', $validated['time_slot_id'])->first()
                : null;

            // Create order
            $orderId = DB::table('online_orders')->insertGetId([
                'store_id' => $this->storeId(),
                'order_no' => $orderNo,
                'user_id' => $user->id,
                'total_amount' => $finalAmount,
                'delivery_charge' => $deliveryCharge,
                'is_delivery_charge_pending' => $isDeliveryChargePending,
                'coupon_code' => $couponCode,
                'coupon_discount' => $couponDiscount,
                'advance_balance_used' => $walletAmountApplied,
                'loyalty_points_used' => $loyaltyPointsApplied,
                'loyalty_discount' => $loyaltyDiscount,
                'discount_amount' => round($couponDiscount + $walletAmountApplied + $loyaltyDiscount, 2),
                'payment_method' => 'RAZORPAY',
                'payment_status' => 'PAID',
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'address_id' => $validated['address_id'],
                'time_slot_id' => $validated['time_slot_id'],
                'delivery_notes' => $validated['delivery_notes'] ?? null,
                'fulfillment_type' => $fulfillmentType,
                'status' => 'NEW',
                'source' => 'app',
                'is_exported_to_pos' => 0,
                'created_at' => now(),
            ]);

            // Insert order items
            foreach ($orderItems as $orderItem) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id' => $orderItem['product_id'],
                    'variant_id' => $orderItem['variant_id'],
                    'quantity' => $orderItem['quantity'],
                    'price' => $orderItem['price'],
                    'tax_rate' => $orderItem['tax_rate'],
                    'tax_amount' => round($orderItem['price'] * $orderItem['quantity'] * $orderItem['tax_rate'] / (100 + $orderItem['tax_rate']), 2),
                ]);
            }

            // Debit wallet balance if used
            if ($walletAmountApplied > 0) {
                app(LedgerService::class)->recordCustomerEntry(
                    userId: $user->id,
                    type: 'order_payment',
                    debit: $walletAmountApplied,
                    credit: 0.0,
                    refType: 'online_orders',
                    refId: $orderId,
                    description: "Wallet used for order #{$orderNo}",
                );
            }

            // Redeem loyalty points if used
            if ($loyaltyPointsApplied > 0) {
                app(LoyaltyService::class)->redeem($user->id, $loyaltyPointsApplied, $orderId);
            }

            // Record coupon usage if coupon was applied
            if ($couponCode) {
                $coupon = DB::table('coupons')->where('code', $couponCode)->first();
                if ($coupon) {
                    DB::table('coupon_usages')->insert([
                        'coupon_id' => $coupon->id,
                        'user_id' => $user->id,
                        'order_id' => $orderId,
                        'discount_applied' => $couponDiscount,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    DB::table('coupons')->where('id', $coupon->id)->increment('used_count');
                }
            }

            DB::commit();

            // Get time slot details for WhatsApp notification
            $deliveryTime = $timeSlot ? "{$timeSlot->min_time} - {$timeSlot->max_time}" : 'Not specified';

            // Get admin phone from settings
            $adminPhone = preg_replace('/[^0-9]/', '', DB::table('settings')
                ->where('key', 'whatsapp_number')
                ->value('value') ?? '918111950463'
            );

            // Send WhatsApp notifications
            try {
                // Send confirmation to customer
                $fullPhone = ltrim($user->country_code, '+').$user->phone;
                $contactInfo = $adminPhone;
                $this->msg91->sendOrderConfirmation($fullPhone, $orderNo, $deliveryTime, $contactInfo);

                // Send admin notification
                $addressFormatted = "{$address->full_address}, {$address->city} - {$address->pincode}";
                if ($address->landmark) {
                    $addressFormatted .= " (Near {$address->landmark})";
                }

                $this->msg91->sendAdminOrderNotification(
                    $adminPhone,
                    $orderNo,
                    "₹{$finalAmount}",
                    'RAZORPAY',
                    $addressFormatted,
                    $deliveryTime,
                    $user->country_code.$user->phone
                );
            } catch (\Exception $e) {
                Log::error('WhatsApp notification failed', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                ]);
            }

            // Push notifications: customer + store admins
            try {
                app(FirebaseService::class)->sendOrderNotification(
                    (int) $user->id,
                    $orderNo,
                    'NEW',
                    (float) $finalAmount
                );
                app(FirebaseService::class)->sendNewOrderToAdmins(
                    $orderNo,
                    (float) $finalAmount,
                    $user->name ?? 'Customer',
                    'RAZORPAY',
                    (int) $this->storeId(),
                    (int) $orderId
                );
            } catch (\Exception $e) {
                Log::warning('Failed to send Firebase notifications for Razorpay order', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                ]);
            }

            Log::info('Order placed successfully', [
                'order_no' => $orderNo,
                'order_id' => $orderId,
                'payment_id' => $validated['razorpay_payment_id'],
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Order placed successfully',
                'data' => [
                    'order_no' => $orderNo,
                    'order_id' => $orderId,
                    'total_amount' => $finalAmount,
                    'delivery_charge' => $deliveryCharge,
                    'payment_status' => 'PAID',
                    'status' => 'NEW',
                    'time_slot' => $timeSlot ? [
                        'id' => $timeSlot->id,
                        'min_time' => $timeSlot->min_time,
                        'max_time' => $timeSlot->max_time,
                    ] : null,
                ],
            ]);

        } catch (SignatureVerificationError $e) {
            DB::rollBack();
            Log::error('Razorpay signature verification failed', [
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Payment verification failed',
                'error' => 'Invalid payment signature',
            ], 400);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Order placement failed after payment', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to place order',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Cancel a NEW order
     */
    public function cancelOrder(Request $request, string $orderNo)
    {
        $user = $request->user();

        $request->validate([
            'cancel_reason' => 'required|string|max:255',
            'cancel_note' => 'nullable|string|max:1000',
        ]);

        $order = DB::table('online_orders')
            ->where('order_no', $orderNo)
            ->where('user_id', $user->id)
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        if ($order->status !== 'NEW') {
            return response()->json([
                'success' => false,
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
            app(DeliveryAssignmentService::class)->cancelAssignmentsForOrder(
                (int) $order->id,
                $order->order_no ?? null,
            );
        });

        return response()->json(['success' => true, 'message' => 'Order cancelled successfully.']);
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
            if (! empty($item->variant_id)) {
                $beforeV = (float) DB::table('product_variants')->where('id', $item->variant_id)->value('stock');
                $qtyV = (float) $item->quantity;
                $afterV = $beforeV + $qtyV;
                DB::table('product_variants')->where('id', $item->variant_id)
                    ->update(['stock' => $afterV]);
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
    public function requestReturn(Request $request, string $orderNo)
    {
        $user = $request->user();

        $request->validate([
            'overall_note' => 'nullable|string|max:1000',
            'items' => 'required|array|min:1',
            'items.*.order_item_id' => 'required|integer',
            'items.*.product_id' => 'required|integer',
            'items.*.product_name' => 'required|string|max:255',
            'items.*.quantity_returned' => 'required|numeric|min:0.01',
            'items.*.unit_price' => 'required|numeric|min:0',
            'items.*.return_reason' => 'required|string|max:255',
            'items.*.return_note' => 'nullable|string|max:1000',
        ]);

        $order = DB::table('online_orders')
            ->where('order_no', $orderNo)
            ->where('user_id', $user->id)
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        if (! in_array($order->status, ['DELIVERED', 'COMPLETED'])) {
            return response()->json([
                'success' => false,
                'message' => 'Only delivered or completed orders can be returned.',
            ], 422);
        }

        $existing = DB::table('order_returns')
            ->where('online_order_id', $order->id)
            ->where('status', '!=', 'REJECTED')
            ->first();

        if ($existing) {
            return response()->json([
                'success' => false,
                'message' => 'A return request already exists for this order.',
            ], 422);
        }

        DB::beginTransaction();
        try {
            $returnId = DB::table('order_returns')->insertGetId([
                'online_order_id' => $order->id,
                'user_id' => $user->id,
                'status' => 'PENDING',
                'overall_note' => $request->overall_note,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            foreach ($request->items as $item) {
                DB::table('order_return_items')->insert([
                    'order_return_id' => $returnId,
                    'order_item_id' => $item['order_item_id'],
                    'product_id' => $item['product_id'],
                    'product_name' => $item['product_name'],
                    'quantity_returned' => (int) $item['quantity_returned'],
                    'unit_price' => $item['unit_price'],
                    'return_reason' => $item['return_reason'],
                    'return_note' => $item['return_note'] ?? null,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Return request submitted successfully.',
                'return_id' => $returnId,
            ], 201);
        } catch (\Exception $e) {
            DB::rollBack();

            Log::error('Order return request failed', [
                'order_no' => $orderNo,
                'user_id' => $user->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json(['success' => false, 'message' => 'Failed to submit return request.'], 500);
        }
    }

    /**
     * Get return status for an order
     */
    public function getReturnStatus(Request $request, string $orderNo)
    {
        $user = $request->user();

        $order = DB::table('online_orders')
            ->where('order_no', $orderNo)
            ->where('user_id', $user->id)
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        $returnRequest = DB::table('order_returns')
            ->where('online_order_id', $order->id)
            ->orderBy('created_at', 'desc')
            ->first();

        if (! $returnRequest) {
            return response()->json(['success' => true, 'return' => null]);
        }

        $returnRequest->items = DB::table('order_return_items')
            ->where('order_return_id', $returnRequest->id)
            ->get();

        return response()->json(['success' => true, 'return' => $returnRequest]);
    }

    /**
     * Check product availability for given address
     * Used by Flutter app before adding to cart or during checkout
     *
     * POST /api/products/check-availability
     */
    public function checkProductsAvailability(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $validated = $request->validate([
            'product_ids' => 'required|array|min:1',
            'product_ids.*' => 'required|integer|exists:product,id',
            'address_id' => 'required|integer',
        ]);

        // Get address
        $address = DB::table('addresses')
            ->where('id', $validated['address_id'])
            ->where('user_id', $user->id)
            ->first();

        if (! $address) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid address',
            ], 404);
        }

        // Check each product
        $result = ProductAvailabilityService::checkMultipleProducts($validated['product_ids'], $address);

        // Get courier info for the address
        $courier = ProductAvailabilityService::getCourierForLocation($address);

        return response()->json([
            'success' => true,
            'data' => [
                'all_available' => $result['available'],
                'unavailable_products' => $result['unavailable_products'],
                'courier' => $courier ? [
                    'name' => $courier->name,
                    'contact_number' => $courier->contact_number,
                ] : null,
            ],
        ]);
    }

    /**
     * Get courier information for user's current address
     * GET /api/delivery/courier-info?address_id=<int>
     */
    public function getCourierInfo(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthenticated',
            ], 401);
        }

        $validated = $request->validate([
            'address_id' => 'required|integer',
        ]);

        $address = DB::table('addresses')
            ->where('id', $validated['address_id'])
            ->where('user_id', $user->id)
            ->first();

        if (! $address) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid address',
            ], 404);
        }

        $courier = ProductAvailabilityService::getCourierForLocation($address);

        return response()->json([
            'success' => true,
            'data' => [
                'courier' => $courier ? [
                    'id' => $courier->id,
                    'name' => $courier->name,
                    'tracking_url' => $courier->tracking_url,
                    'contact_number' => $courier->contact_number,
                ] : null,
            ],
        ]);
    }

    /**
     * GET /api/orders/{id}/tracking
     *
     * Route map for active orders: store + destination (dotted line), and live rider when out for delivery.
     */
    public function trackOrder(Request $request, int $id)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $order = DB::table('online_orders')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->leftJoin('stores', 'online_orders.store_id', '=', 'stores.id')
            ->where('online_orders.id', $id)
            ->where('online_orders.user_id', $user->id)
            ->select(
                'online_orders.id',
                'online_orders.store_id',
                'online_orders.status',
                'online_orders.order_no',
                'online_orders.fulfillment_type',
                'addresses.latitude',
                'addresses.longitude',
                'addresses.full_address',
                'addresses.city',
                'addresses.pincode',
                'stores.name as store_name',
                'stores.address as store_address',
                'stores.city as store_city',
                'stores.pincode as store_pincode',
                'stores.latitude as store_latitude',
                'stores.longitude as store_longitude'
            )
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        if (! DeliveryService::orderShowsLiveTracking($order)) {
            return response()->json([
                'success' => false,
                'message' => 'Live rider tracking is not available for this order.',
                'fulfillment_type' => $order->fulfillment_type ?? 'courier',
            ], 422);
        }

        if (! in_array($order->status, OrderStatus::TRACKABLE, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Tracking is not available for this order status.',
            ], 422);
        }

        $assignments = app(DeliveryAssignmentService::class);
        [$storeLat, $storeLng] = $assignments->resolveStoreCoordinates((int) $order->store_id);

        $assignment = DB::table('order_assignments')
            ->where('order_id', $id)
            ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
            ->orderByDesc('id')
            ->first();

        $location = DB::table('rider_location_logs')
            ->where('order_id', $id)
            ->orderByDesc('recorded_at')
            ->first();

        $riderLat = null;
        $riderLng = null;
        $riderUpdatedAt = null;

        if ($location) {
            $riderLat = (float) $location->latitude;
            $riderLng = (float) $location->longitude;
            $riderUpdatedAt = $location->recorded_at;
        } elseif ($assignment) {
            $profile = DB::table('delivery_profiles')
                ->where('user_id', $assignment->rider_id)
                ->first();

            if ($profile?->last_latitude !== null && $profile?->last_longitude !== null) {
                $riderLat = (float) $profile->last_latitude;
                $riderLng = (float) $profile->last_longitude;
                $riderUpdatedAt = $profile->last_location_at;
            }
        }

        $routeMode = $assignments->resolveTrackingRouteMode(
            $assignment?->status,
            (string) $order->status,
        );

        $riderActiveCount = 0;
        $multipleOrdersMessage = null;
        $showEta = ($assignment?->status === 'out_for_delivery')
            || $order->status === 'OUT_FOR_DELIVERY';

        if ($assignment) {
            $riderActiveCount = (int) DB::table('order_assignments')
                ->where('rider_id', $assignment->rider_id)
                ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
                ->count();

            if ($riderActiveCount > 1 && $showEta) {
                $multipleOrdersMessage = 'Your delivery partner is completing multiple orders on this route. Delivery may be slightly delayed.';
            }
        }

        $showRider = $assignment !== null
            && in_array($assignment->status, ['accepted', 'picked_up', 'out_for_delivery'], true)
            && $riderLat !== null
            && $riderLng !== null;

        $locationStale = false;
        $locationAgeSeconds = null;
        if ($showRider && $riderUpdatedAt !== null) {
            $updatedAt = \Illuminate\Support\Carbon::parse($riderUpdatedAt);
            $locationAgeSeconds = max(0, $updatedAt->diffInSeconds(now()));
            // Hide misleading "live" pin when GPS updates stopped (e.g. rider turned location off).
            $locationStale = $locationAgeSeconds > 120;
        }

        $deliveryPartner = $assignments->resolveDeliveryPartnerForOrder($id);

        $nearbyRadiusMeters = (int) config('delivery.rider_nearby_radius_meters', 100);
        $riderNearby = false;
        if ($showRider && ! $locationStale && $order->latitude && $order->longitude) {
            $proximity = app(DeliveryProximityService::class);
            $riderNearby = $proximity->isWithinNearbyRadius(
                $riderLat,
                $riderLng,
                (float) $order->latitude,
                (float) $order->longitude,
            );
        }

        return response()->json([
            'success' => true,
            'data' => [
                'order_id' => $order->id,
                'order_no' => $order->order_no,
                'status' => $order->status,
                'status_label' => OrderStatus::label($order->status),
                'assignment_status' => $assignment?->status,
                'route_mode' => $routeMode,
                'show_eta' => $showEta,
                'rider_active_delivery_count' => $riderActiveCount,
                'multiple_orders_message' => $multipleOrdersMessage,
                'nearby_radius_meters' => $nearbyRadiusMeters,
                'rider_nearby' => $riderNearby,
                'store' => [
                    'lat' => $storeLat,
                    'lng' => $storeLng,
                    'name' => $order->store_name,
                    'address' => trim("{$order->store_address}, {$order->store_city} {$order->store_pincode}"),
                ],
                'destination' => [
                    'lat' => $order->latitude ? (float) $order->latitude : null,
                    'lng' => $order->longitude ? (float) $order->longitude : null,
                    'address' => trim("{$order->full_address}, {$order->city} {$order->pincode}"),
                ],
                'rider' => $showRider ? [
                    'lat' => $riderLat,
                    'lng' => $riderLng,
                    'updated_at' => $riderUpdatedAt,
                    'is_stale' => $locationStale,
                    'age_seconds' => $locationAgeSeconds,
                ] : null,
                'delivery_partner' => $deliveryPartner,
            ],
        ]);
    }

    /**
     * GET /api/orders/{id}/tracking/realtime-config
     *
     * WebSocket connection details for live order tracking (Pusher Channels).
     */
    public function trackingRealtimeConfig(Request $request, int $id)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $order = DB::table('online_orders')
            ->where('id', $id)
            ->where('user_id', $user->id)
            ->select('id', 'store_id', 'status', 'fulfillment_type')
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        if (! DeliveryService::orderShowsLiveTracking($order)) {
            return response()->json([
                'success' => false,
                'message' => 'Realtime tracking is not available for this order.',
                'fulfillment_type' => $order->fulfillment_type ?? 'courier',
            ], 422);
        }

        if (! in_array($order->status, OrderStatus::TRACKABLE, true)) {
            return response()->json([
                'success' => false,
                'message' => 'Realtime tracking is not available for this order status.',
            ], 422);
        }

        $payload = DeliveryBroadcastConfig::clientPayload(
            $request,
            'private-order.'.$order->id,
            [
                'rider_location' => 'RiderLocationUpdated',
                'order_status' => 'OrderTrackingUpdated',
            ],
        );

        return response()->json([
            'success' => true,
            'data' => $payload,
        ]);
    }

    /**
     * GET /api/orders/{id}/delivery-otp
     *
     * In-app backup OTP display for the order owner while delivery is active.
     */
    public function getDeliveryOtp(Request $request, int $id)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $order = DB::table('online_orders')
            ->where('id', $id)
            ->where('user_id', $user->id)
            ->select('id', 'status', 'order_no')
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        if (! in_array($order->status, ['OUT_FOR_DELIVERY', 'ORDER_PICKED_UP', 'PROCESSING'], true)) {
            return response()->json([
                'success' => true,
                'data' => ['otp' => null, 'expires_at' => null],
            ]);
        }

        $otpRecord = DB::table('delivery_otps')
            ->where('order_id', $id)
            ->whereNull('verified_at')
            ->where('expires_at', '>', now())
            ->orderByDesc('created_at')
            ->first();

        if (! $otpRecord) {
            return response()->json([
                'success' => true,
                'data' => ['otp' => null, 'expires_at' => null],
            ]);
        }

        $otp = Cache::get("delivery_otp:{$id}");

        return response()->json([
            'success' => true,
            'data' => [
                'otp' => $otp,
                'expires_at' => $otpRecord->expires_at,
            ],
        ]);
    }

    /**
     * GET /api/orders/{id}/rider-rating
     */
    public function getRiderRating(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $rating = app(\App\Services\RiderRatingService::class)
            ->formatForOrder($id, (int) $user->id);

        return response()->json([
            'success' => true,
            'data' => $rating,
        ]);
    }

    /**
     * POST /api/orders/{id}/rider-rating
     */
    public function submitRiderRating(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Unauthenticated'], 401);
        }

        $validated = $request->validate([
            'rating' => 'required|integer|min:1|max:5',
            'comment' => 'nullable|string|max:500',
        ]);

        try {
            $data = app(\App\Services\RiderRatingService::class)->submit(
                $id,
                (int) $user->id,
                (int) $validated['rating'],
                $validated['comment'] ?? null,
            );
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage() ?: 'Unable to submit rating.',
            ], $e->getStatusCode());
        }

        return response()->json([
            'success' => true,
            'message' => 'Thank you for rating your delivery partner.',
            'data' => $data,
        ]);
    }
}
