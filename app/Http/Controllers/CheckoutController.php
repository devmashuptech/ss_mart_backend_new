<?php

namespace App\Http\Controllers;

use App\Concerns\ResolvesActiveLayout;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Services\CouponService;
use App\Services\DealService;
use App\Services\DeliveryAssignmentService;
use App\Services\DeliveryService;
use App\Services\DeliveryTipService;
use App\Services\FirebaseService;
use App\Services\InventoryService;
use App\Services\LedgerService;
use App\Services\LoyaltyService;
use App\Services\MSG91Service;
use App\Services\OrderLimitService;
use App\Services\ProductAvailabilityService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Session;
use Inertia\Inertia;
use Razorpay\Api\Api;
use Razorpay\Api\Errors\SignatureVerificationError;

class CheckoutController extends Controller
{
    use ResolvesActiveLayout;

    protected MSG91Service $msg91;

    protected FirebaseService $firebase;

    protected InventoryService $inventory;

    protected CouponService $coupon;

    protected LoyaltyService $loyalty;

    protected LedgerService $ledger;

    public function __construct(
        MSG91Service $msg91,
        FirebaseService $firebase,
        InventoryService $inventory,
        CouponService $coupon,
        LoyaltyService $loyalty,
        LedgerService $ledger,
    ) {
        $this->msg91 = $msg91;
        $this->firebase = $firebase;
        $this->inventory = $inventory;
        $this->coupon = $coupon;
        $this->loyalty = $loyalty;
        $this->ledger = $ledger;
    }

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
     * Calculate total shipping weight in grams for the cart.
     * Uses variant shipping_weight_grams first; falls back to product shipping_weight_grams.
     */
    private function calculateCartWeightGrams(array $cart): int
    {
        $totalGrams = 0;
        foreach ($cart as $key => $qty) {
            [$pid, $vid] = self::parseCartKey($key);
            $itemGrams = 0;

            if ($vid) {
                $variantWeight = DB::table('product_variants')
                    ->where('id', $vid)
                    ->value('shipping_weight_grams');
                // Only use variant weight if explicitly set (non-null, non-zero)
                if ($variantWeight !== null && (int) $variantWeight > 0) {
                    $itemGrams = (int) $variantWeight;
                }
            }

            if ($itemGrams === 0) {
                $product = DB::table('product')
                    ->where('store_id', $this->storeId())
                    ->where('id', $pid)
                    ->select('shipping_weight_grams', 'pgms', 'unit')
                    ->first();
                // Prefer explicit shipping_weight_grams; fall back to pgms+unit
                $itemGrams = (int) ($product->shipping_weight_grams ?? 0);
                if ($itemGrams === 0 && $product && (int) ($product->pgms ?? 0) > 0) {
                    $pgms = (float) $product->pgms;
                    $itemGrams = match (strtolower($product->unit ?? 'g')) {
                        'kg' => (int) round($pgms * 1000),
                        'mg' => (int) round($pgms / 1000),
                        'l' => (int) round($pgms * 1000), // treat litre ≈ gram
                        'ml' => (int) round($pgms),
                        default => (int) round($pgms),        // 'g'
                    };
                }
            }

            $totalGrams += $itemGrams * (int) $qty;
        }

        return $totalGrams;
    }

    /**
     * Resolve cart to order items applying DealService pricing.
     * Returns array of items with effective price, deal_id, original_price.
     */
    private function buildOrderItems(array $cart): array
    {
        if (empty($cart)) {
            return [];
        }

        // Parse composite keys to extract unique product and variant IDs
        $productIds = [];
        $variantIds = [];
        foreach (array_keys($cart) as $key) {
            [$pid, $vid] = self::parseCartKey($key);
            $productIds[] = $pid;
            if ($vid) {
                $variantIds[] = $vid;
            }
        }

        $products = DB::table('product')
            ->where('store_id', $this->storeId())
            ->whereIn('id', array_unique($productIds))
            ->where('status', 1)
            ->get()
            ->keyBy('id');

        $variantMap = count($variantIds) > 0
            ? ProductVariant::whereIn('id', array_unique($variantIds))->get()->keyBy('id')
            : collect();

        $dealMap = DealService::getDealMapForProducts($products->values()->all());

        $items = [];
        foreach ($cart as $cartKey => $quantity) {
            [$productId, $variantId] = self::parseCartKey($cartKey);
            $product = $products[$productId] ?? null;
            if (! $product) {
                continue;
            }

            $variant = $variantId ? ($variantMap[$variantId] ?? null) : null;
            $deal = $dealMap[$productId] ?? null;

            $freeQty = 0;
            if ($variant) {
                $effectivePrice = floatval($variant->sale_price ?? $variant->price);
            } else {
                $effectivePrice = $deal ? floatval($deal->deal_price) : floatval($product->sprice);
                // Buy X Get Y: compute free units; dispatch total_qty but charge only paid qty
                if ($deal && $deal->type === 'buy_x_get_y') {
                    $buyQty = max(1, intval($deal->buy_qty ?? 1));
                    $getQty = max(0, intval($deal->get_qty ?? 1));
                    $freeQty = (int) floor($quantity / $buyQty) * $getQty;
                }
            }

            $dispatchQty = $quantity + $freeQty;
            $variantLabel = $variant ? (' ('.implode(', ', $variantMap[$variantId]->attributeValues?->pluck('value')->toArray() ?? []).')') : '';

            $items[] = [
                'product_id' => (int) $productId,
                'variant_id' => $variantId,
                'product_name' => $product->pname.$variantLabel,
                'product' => $product,
                'variant' => $variant,
                'quantity' => $dispatchQty,   // includes free units
                'paid_qty' => $quantity,      // units the customer is charged for
                'free_qty' => $freeQty,
                'price' => $effectivePrice,
                'original_price' => $variant ? floatval($variant->price) : floatval($product->sprice),
                'deal_id' => (! $variant && $deal) ? $deal->id : null,
                'tax_rate' => floatval($product->tax_percentage ?? 0),
                'itemTotal' => $effectivePrice * $quantity, // charge for paid qty only
            ];
        }

        return $items;
    }

    public function index()
    {
        $cart = Session::get('cart', []);

        if (empty($cart)) {
            return redirect()->route('cart.show')->with('error', 'Your cart is empty');
        }

        // Fetch cart items with product details and deal pricing
        $orderItems = $this->buildOrderItems($cart);
        $cartItems = [];
        $totalAmount = 0;

        foreach ($orderItems as $item) {
            $totalAmount += $item['itemTotal'];
            $cartItems[] = [
                'product' => $item['product'],
                'quantity' => $item['paid_qty'],   // shown qty (what customer adds)
                'free_qty' => $item['free_qty'],
                'total_qty' => $item['quantity'],   // dispatch qty
                'itemTotal' => $item['itemTotal'],
                'deal_price' => $item['deal_id'] ? $item['price'] : null,
                'original_price' => $item['original_price'],
                'deal_id' => $item['deal_id'],
            ];
        }

        // Fetch time slots
        $timeSlots = DB::table('time_slots')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->get();

        // Fetch user's saved addresses if logged in with delivery info
        $savedAddresses = [];
        if (Auth::check()) {
            $addresses = DB::table('addresses')
                ->where('user_id', Auth::id())
                ->orderBy('is_default', 'desc')
                ->orderBy('created_at', 'desc')
                ->get();

            // Pre-calculate cart weight for weight-based delivery mode
            $cartWeightGrams = $this->calculateCartWeightGrams($cart);

            // Collect product IDs from cart for restriction checks
            $cartProductIds = collect(array_keys($cart))->map(function ($key) {
                return self::parseCartKey($key)[0];
            })->unique()->values()->all();

            // Check each address for deliverability
            foreach ($addresses as $address) {
                $deliveryInfo = DeliveryService::getDeliveryInfo($address, $cartWeightGrams);

                // Check per-product restrictions for this address
                $restrictedProducts = [];
                if ($deliveryInfo) {
                    foreach ($cartProductIds as $productId) {
                        $check = ProductAvailabilityService::checkProductAvailability((int) $productId, $address);
                        if (! $check['available']) {
                            $pname = DB::table('product')->where('id', $productId)->value('pname') ?? 'Product';
                            $restrictedProducts[] = ['product_id' => $productId, 'product_name' => $pname, 'reason' => $check['message']];
                        }
                    }
                }

                $fulfillmentType = $deliveryInfo ? DeliveryService::resolveFulfillmentType($address) : 'courier';

                $savedAddresses[] = [
                    'id' => $address->id,
                    'full_address' => $address->full_address,
                    'city' => $address->city,
                    'state' => $address->state ?? null,
                    'pincode' => $address->pincode,
                    'landmark' => $address->landmark,
                    'latitude' => $address->latitude ? (float) $address->latitude : null,
                    'longitude' => $address->longitude ? (float) $address->longitude : null,
                    'address_type' => $address->address_type,
                    'is_default' => (int) $address->is_default,
                    'is_deliverable' => $deliveryInfo ? true : false,
                    'delivery_charge' => $deliveryInfo ? floatval($deliveryInfo->delivery_charge) : 0,
                    'distance_km' => ($deliveryInfo && isset($deliveryInfo->distance_km)) ? (float) $deliveryInfo->distance_km : null,
                    'per_km_fee' => ($deliveryInfo && isset($deliveryInfo->per_km_fee)) ? (float) $deliveryInfo->per_km_fee : null,
                    'is_delivery_charge_pending' => ($deliveryInfo && ($deliveryInfo->is_pending ?? false)) ? true : false,
                    'delivery_area_id' => $deliveryInfo ? $deliveryInfo->id : null,
                    'delivery_area_name' => $deliveryInfo ? $deliveryInfo->area_name : null,
                    'fulfillment_type' => $fulfillmentType,
                    'fulfillment_label' => DeliveryService::fulfillmentLabel($fulfillmentType),
                    'restricted_products' => $restrictedProducts,
                ];
            }
        }

        return Inertia::render("layouts/{$this->activeLayout()}/Checkout/Index", [
            'cartItems' => $cartItems,
            'totalAmount' => $totalAmount,
            'itemCount' => array_sum($cart),
            'timeSlots' => $timeSlots,
            'savedAddresses' => $savedAddresses,
            'cartCount' => array_sum($cart),
            'user' => Auth::user(),
            'delivery_mode' => DeliveryService::getMode(),
            'enable_cod' => (bool) Setting::get('enable_cod', true),
            'enable_online_payment' => (bool) Setting::get('enable_online_payment', true),
            'enable_cashfree' => (bool) Setting::get('enable_cashfree', false),
            'enable_ccavenue' => (bool) Setting::get('enable_ccavenue', false),
            'enable_wallet' => (bool) Setting::get('enable_wallet', false),
            'min_order_amount' => OrderLimitService::minOrderAmount(),
            'max_order_amount' => OrderLimitService::maxOrderAmount(),
            'free_delivery_above' => floatval(Setting::get('free_delivery_above', 500)),
            'custom_delivery_charge_mode' => DeliveryService::isRiderDeliveryActive(),
            'per_km_fee' => DeliveryService::getPerKmFee(),
            'loyalty_balance' => Auth::check() ? $this->loyalty->account(Auth::id())->balance : 0,
            'advance_balance' => Auth::check() ? $this->ledger->getCustomerBalance(Auth::id()) : 0,
            'loyalty_rupee_value' => floatval(DB::table('loyalty_rules')->where('store_id', $this->storeId())->where('type', 'redeem')->value('rupee_value') ?? 0.25),
            'referral_code_prefill' => session()->pull('referral_code_prefill', ''),
            'delivery_tip_settings' => app(DeliveryTipService::class)->settingsForFrontend(),
        ]);
    }

    /**
     * Preview checkout totals including distance-based delivery charge.
     * POST /checkout/preview
     */
    public function preview(Request $request)
    {
        if (! Auth::check()) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 401);
        }

        $validated = $request->validate([
            'address_id' => 'required|integer',
            'coupon_code' => 'nullable|string|max:50',
            'wallet_amount' => 'nullable|numeric|min:0',
            'loyalty_points' => 'nullable|numeric|min:0',
            'delivery_tip' => 'nullable|numeric|min:0',
        ]);

        $cart = Session::get('cart', []);
        $orderItems = $this->buildOrderItems($cart);
        $cartTotal = collect($orderItems)->sum('itemTotal');

        $items = collect($orderItems)->map(fn ($item) => [
            'product_id' => $item['product_id'],
            'variant_id' => $item['variant_id'],
            'quantity' => $item['paid_qty'],
        ])->values()->all();

        $request->merge([
            'cart_total' => $cartTotal,
            'items' => $items,
            'address_id' => $validated['address_id'],
            'coupon_code' => $validated['coupon_code'] ?? null,
            'wallet_amount' => $validated['wallet_amount'] ?? null,
            'loyalty_points' => $validated['loyalty_points'] ?? null,
            'delivery_tip' => $validated['delivery_tip'] ?? null,
        ]);

        return app(\App\Http\Controllers\Api\OrderController::class)->checkoutPreview($request);
    }

    /**
     * Validate and preview a coupon discount without committing it.
     * GET /checkout/apply-coupon
     */
    public function applyCoupon(Request $request)
    {
        if (! Auth::check()) {
            return response()->json(['valid' => false, 'message' => 'Please log in first.'], 401);
        }

        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'order_total' => 'required|numeric|min:0',
        ]);

        $userId = Auth::id();
        $isFirstOrder = ! DB::table('online_orders')
            ->where('store_id', $this->storeId())
            ->where('user_id', $userId)
            ->whereNotIn('status', ['CANCELLED'])
            ->exists();

        $result = $this->coupon->apply(
            code: $validated['code'],
            orderTotal: (float) $validated['order_total'],
            userId: $userId,
            isFirstOrder: $isFirstOrder
        );

        return response()->json($result);
    }

    /**
     * Check if a pincode/state is deliverable
     */
    public function checkPincode(Request $request)
    {
        $mode = DeliveryService::getMode();

        if ($mode === 'weight') {
            $validated = $request->validate([
                'state' => 'required|string|max:100',
                'total_weight_grams' => 'nullable|integer|min:0',
            ]);
            $address = (object) ['state' => $validated['state']];
            $totalWeightGrams = (int) ($validated['total_weight_grams'] ?? 0);
            $deliveryInfo = DeliveryService::getDeliveryInfo($address, $totalWeightGrams);

            if ($deliveryInfo) {
                return response()->json([
                    'is_deliverable' => true,
                    'delivery_charge' => floatval($deliveryInfo->delivery_charge),
                    'delivery_area_name' => $deliveryInfo->area_name,
                ]);
            }

            return response()->json([
                'is_deliverable' => false,
                'message' => DeliveryService::getNotDeliverableMessage(),
            ]);
        }

        if ($mode === 'state') {
            $validated = $request->validate(['state' => 'required|string|max:100']);
            $row = DB::table('delivery_states')
                ->where('store_id', $this->storeId())
                ->where('state_name', $validated['state'])
                ->where('status', 1)
                ->first();

            if ($row) {
                return response()->json([
                    'is_deliverable' => true,
                    'delivery_charge' => floatval($row->delivery_charge),
                    'delivery_area_name' => $row->state_name,
                ]);
            }

            return response()->json([
                'is_deliverable' => false,
                'message' => 'Sorry, we do not deliver to this state yet.',
            ]);
        }

        $validated = $request->validate(['pincode' => 'required|string|max:10']);

        $deliveryInfo = DB::table('delivery_pincodes')
            ->where('store_id', $this->storeId())
            ->where('pincode', $validated['pincode'])
            ->where('status', 1)
            ->first();

        if ($deliveryInfo) {
            return response()->json([
                'is_deliverable' => true,
                'delivery_charge' => floatval($deliveryInfo->delivery_charge),
                'delivery_area_name' => $deliveryInfo->area_name,
            ]);
        }

        return response()->json([
            'is_deliverable' => false,
            'message' => 'Sorry, we do not deliver to this pincode yet.',
        ]);
    }

    public function placeOrder(Request $request)
    {
        // User must be authenticated (via OTP verification)
        if (! Auth::check()) {
            return response()->json([
                'type' => 'error',
                'message' => 'Please verify your phone number first.',
            ], 401);
        }

        $storeId = $this->storeId();

        $timeslotRequired = (bool) Setting::get('timeslot_required', '0');
        $validated = $request->validate([
            'time_slot_id' => ($timeslotRequired ? 'required' : 'nullable').'|integer|exists:time_slots,id',
            'payment_method' => 'required|in:COD,RAZORPAY,CASHFREE',
            'notes' => 'nullable|string|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'redeem_loyalty' => 'nullable|boolean',
            'use_advance' => 'nullable|boolean',
            'delivery_tip' => 'nullable|numeric|min:0',
        ]);

        // Enforce payment method availability from settings
        $codEnabled = (bool) Setting::get('enable_cod', true);
        $onlineEnabled = (bool) Setting::get('enable_online_payment', true);
        $cashfreeEnabled = (bool) Setting::get('enable_cashfree', false);

        if ($validated['payment_method'] === 'COD' && ! $codEnabled) {
            return response()->json([
                'type' => 'error',
                'message' => 'Cash on Delivery is currently not available.',
            ], 400);
        }

        if ($validated['payment_method'] === 'RAZORPAY' && ! $onlineEnabled) {
            return response()->json([
                'type' => 'error',
                'message' => 'Online payment is currently not available.',
            ], 400);
        }

        if ($validated['payment_method'] === 'CASHFREE' && ! $cashfreeEnabled) {
            return response()->json([
                'type' => 'error',
                'message' => 'Cashfree payment is currently not available.',
            ], 400);
        }

        $cart = Session::get('cart', []);

        if (empty($cart)) {
            return response()->json([
                'type' => 'error',
                'message' => 'Your cart is empty',
            ], 400);
        }

        // Get user's default address
        $address = DB::table('addresses')
            ->where('user_id', Auth::id())
            ->where('is_default', 1)
            ->first();

        if (! $address) {
            return response()->json([
                'type' => 'error',
                'message' => 'No delivery address found. Please add an address.',
            ], 400);
        }

        // Check if address is deliverable
        $cartWeightGrams = $this->calculateCartWeightGrams($cart);
        $deliveryInfo = DeliveryService::getDeliveryInfo($address, $cartWeightGrams);

        if (! $deliveryInfo) {
            return response()->json([
                'type' => 'error',
                'message' => DeliveryService::getNotDeliverableMessage(),
            ], 400);
        }

        try {
            DB::beginTransaction();

            // Calculate total amount using deal-aware pricing
            $orderItems = $this->buildOrderItems($cart);
            $totalAmount = 0;

            foreach ($orderItems as $item) {
                if (! $item['product']) {
                    DB::rollBack();

                    return response()->json([
                        'type' => 'error',
                        'message' => 'Some products are no longer available',
                    ], 400);
                }

                // Check product-specific delivery restrictions
                $availabilityCheck = ProductAvailabilityService::checkProductAvailability((int) $item['product']->id, $address);
                if (! $availabilityCheck['available']) {
                    DB::rollBack();

                    return response()->json([
                        'type' => 'error',
                        'message' => $availabilityCheck['message'],
                    ], 400);
                }

                // Check stock
                if ($item['quantity'] > intval($item['product']->stock)) {
                    DB::rollBack();

                    return response()->json([
                        'type' => 'error',
                        'message' => "Insufficient stock for {$item['product']->pname}",
                    ], 400);
                }

                $qtyError = OrderLimitService::validateLineQty((float) $item['quantity'], $item['product'], $item['product']->pname);
                if ($qtyError) {
                    DB::rollBack();

                    return response()->json([
                        'type' => 'error',
                        'message' => $qtyError,
                    ], 400);
                }

                $totalAmount += $item['itemTotal'];
            }

            // Enforce min/max order amount
            $orderLimits = OrderLimitService::validateOrderTotal($totalAmount);
            if (! $orderLimits['ok']) {
                DB::rollBack();

                return response()->json([
                    'type' => 'error',
                    'message' => $orderLimits['message'],
                ], 400);
            }

            // --- Coupon discount ---
            $couponDiscount = 0.0;
            $couponCode = null;
            $couponId = null;
            if (! empty($validated['coupon_code'])) {
                $isFirstOrder = ! DB::table('online_orders')
                    ->where('store_id', $this->storeId())
                    ->where('user_id', Auth::id())
                    ->whereNotIn('status', ['CANCELLED'])
                    ->exists();
                $couponResult = $this->coupon->apply(
                    code: $validated['coupon_code'],
                    orderTotal: $totalAmount,
                    userId: Auth::id(),
                    isFirstOrder: $isFirstOrder
                );
                if ($couponResult['valid']) {
                    $couponDiscount = (float) $couponResult['discount'];
                    $couponCode = strtoupper($validated['coupon_code']);
                    $couponId = $couponResult['coupon']->id;
                }
            }

            // --- Loyalty point redemption ---
            $loyaltyPointsUsed = 0.0;
            $loyaltyDiscount = 0.0;
            if (! empty($validated['redeem_loyalty'])) {
                $account = $this->loyalty->account(Auth::id());
                if ($account->balance > 0) {
                    // Compute how much cash the points are worth (capped at discountable amount)
                    $rupeeValue = floatval(DB::table('loyalty_rules')->where('store_id', $this->storeId())->where('type', 'redeem')->value('rupee_value') ?? 0.25);
                    $maxDiscount = round($account->balance * $rupeeValue, 2);
                    $discountable = max(0, $totalAmount - $couponDiscount);
                    $loyaltyDiscount = min($maxDiscount, $discountable);
                    $loyaltyPointsUsed = $discountable > 0
                        ? round($loyaltyDiscount / $rupeeValue, 2)
                        : 0;
                }
            }

            // --- Advance / wallet balance ---
            $advanceUsed = 0.0;
            if (! empty($validated['use_advance'])) {
                $advanceBalance = $this->ledger->getCustomerBalance(Auth::id());
                if ($advanceBalance > 0) {
                    $remaining = max(0, $totalAmount - $couponDiscount - $loyaltyDiscount);
                    $advanceUsed = min($advanceBalance, $remaining);
                }
            }

            $discountTotal = $couponDiscount + $loyaltyDiscount + $advanceUsed;
            $discountedAmount = max(0, $totalAmount - $discountTotal);

            $deliveryResolved = $this->resolveOrderDeliveryCharge($address, $totalAmount, $cartWeightGrams);
            $deliveryCharge = $deliveryResolved['charge'];
            $isDeliveryChargePending = $deliveryResolved['pending'] ? 1 : 0;
            $fulfillmentType = $deliveryResolved['fulfillment_type'];
            $finalAmount = $discountedAmount + $deliveryCharge;
            $tipApplied = $this->applyDeliveryTip($finalAmount, $validated['delivery_tip'] ?? 0, $fulfillmentType);
            $finalAmount = $tipApplied['final_amount'];

            // Generate order number
            $orderNo = 'ORD'.date('Ymd').strtoupper(substr(uniqid(), -6));

            // Create order
            $orderPayload = [
                'store_id' => $storeId,
                'order_no' => $orderNo,
                'user_id' => Auth::id(),
                'address_id' => $address->id,
                'total_amount' => $finalAmount,
                'delivery_charge' => $deliveryCharge,
                'is_delivery_charge_pending' => $isDeliveryChargePending,
                'discount_amount' => $discountTotal,
                'coupon_code' => $couponCode,
                'coupon_discount' => $couponDiscount,
                'loyalty_points_used' => $loyaltyPointsUsed,
                'loyalty_discount' => $loyaltyDiscount,
                'advance_balance_used' => $advanceUsed,
                'payment_method' => $validated['payment_method'],
                'time_slot_id' => $validated['time_slot_id'],
                'delivery_notes' => $validated['notes'],
                'fulfillment_type' => $fulfillmentType,
                'status' => 'NEW',
                'source' => 'web',
                'is_exported_to_pos' => 0,
                'created_at' => now(),
                ...$this->deliveryTipOrderFields($tipApplied),
            ];

            if ($validated['payment_method'] === 'COD') {
                $orderPayload = array_merge(
                    $orderPayload,
                    DeliveryAssignmentService::codPaymentFieldsAtPlacement($finalAmount, $advanceUsed)
                );
            }

            $orderId = DB::table('online_orders')->insertGetId($orderPayload);

            $this->recordDeliveryTip($orderId, $tipApplied['delivery_tip_amount'], $validated['payment_method']);

            // Insert order items and track inventory movements
            foreach ($orderItems as $item) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id' => $item['product_id'],
                    'variant_id' => $item['variant_id'] ?? null,
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'original_price' => $item['original_price'],
                    'deal_id' => $item['deal_id'],
                    'tax_rate' => $item['tax_rate'],
                    'tax_amount' => round($item['itemTotal'] * $item['tax_rate'] / (100 + $item['tax_rate']), 2),
                ]);

                // Update product stock (deduct full dispatch qty including free units)
                $beforeProductStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');
                DB::table('product')
                    ->where('id', $item['product_id'])
                    ->decrement('stock', $item['quantity']);
                $newStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');

                $this->inventory->logMovement(
                    productId: (int) $item['product_id'],
                    variantId: null,
                    type: 'sale_out',
                    quantity: (float) $item['quantity'],
                    beforeStock: $beforeProductStock,
                    afterStock: $newStock,
                    referenceType: 'online_order',
                    referenceId: $orderId,
                );

                // Low stock push alert (non-blocking)
                if ($newStock <= 10) {
                    try {
                        $this->firebase->sendLowStockAlert($item['product']->pname, (int) $newStock);
                    } catch (\Exception $e) { /* non-blocking */
                    }
                }

                // Also decrement variant stock if applicable
                if (! empty($item['variant_id'])) {
                    $beforeVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    DB::table('product_variants')
                        ->where('id', $item['variant_id'])
                        ->decrement('stock', $item['quantity']);
                    $afterVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    $this->inventory->logMovement(
                        productId: (int) $item['product_id'],
                        variantId: (int) $item['variant_id'],
                        type: 'sale_out',
                        quantity: (float) $item['quantity'],
                        beforeStock: $beforeVariantStock,
                        afterStock: $afterVariantStock,
                        referenceType: 'online_order',
                        referenceId: $orderId,
                    );
                }
            }

            // Clear cart
            Session::forget('cart');

            // --- Record coupon usage ---
            if ($couponId) {
                $this->coupon->recordUsage($couponId, Auth::id(), $orderId, $couponDiscount);
            }

            // --- Deduct loyalty points ---
            if ($loyaltyPointsUsed > 0) {
                $this->loyalty->redeem(Auth::id(), $loyaltyPointsUsed, $orderId);
            }

            // --- Deduct advance balance ---
            if ($advanceUsed > 0) {
                $this->ledger->recordCustomerEntry(
                    userId: Auth::id(),
                    type: 'advance_used',
                    debit: $advanceUsed,
                    credit: 0,
                    refType: 'online_order',
                    refId: $orderId,
                    description: "Advance balance applied to order #{$orderNo}",
                    paymentMethod: $validated['payment_method']
                );
            }

            DB::commit();

            // Send WhatsApp order confirmation
            $user = Auth::user();
            $timeSlot = DB::table('time_slots')->where('store_id', $storeId)->where('id', $validated['time_slot_id'])->first();
            $deliveryTime = $timeSlot ? "{$timeSlot->min_time} - {$timeSlot->max_time}" : 'as per selected slot';

            // Get contact info from settings or use default
            $contactInfo = DB::table('settings')
                ->where('store_id', $storeId)
                ->where('key', 'whatsapp_number')
                ->value('value') ?? '+91 81119 50463';

            // Send confirmation to customer (don't block if it fails)
            try {
                $phoneNumber = ltrim($user->country_code, '+').$user->phone;
                $this->msg91->sendOrderConfirmation(
                    $phoneNumber,
                    $orderNo,
                    $deliveryTime,
                    $contactInfo
                );
            } catch (\Exception $e) {
                // Log but don't fail the order
                Log::warning('Failed to send order confirmation WhatsApp', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                ]);
            }

            // Send order notification to admin
            try {
                // Get admin phone from settings — strip all non-digits so stored
                // values like "+94 628…" or "0094628…" are handled correctly.
                $adminPhone = preg_replace('/[^0-9]/', '', DB::table('settings')
                    ->where('store_id', $storeId)
                    ->where('key', 'whatsapp_number')
                    ->value('value') ?? '918111950463'
                );

                // Format delivery address (limit to 100 chars to avoid template issues)
                $deliveryAddress = "{$address->full_address}, {$address->city}, {$address->pincode}";
                if (strlen($deliveryAddress) > 100) {
                    $deliveryAddress = substr($deliveryAddress, 0, 97).'...';
                }

                // Format payment mode (simple text without special chars)
                $paymentMode = $validated['payment_method'] === 'COD' ? 'Cash on Delivery' : 'Online Payment';

                // Format amount (use Rs instead of â‚¹ symbol)
                $amountFormatted = 'Rs '.number_format($finalAmount, 2);

                // Customer contact (ensure consistent format)
                $customerContact = ltrim($user->country_code, '+').' '.$user->phone;

                $this->msg91->sendAdminOrderNotification(
                    $adminPhone,
                    $orderNo,
                    $amountFormatted,
                    $paymentMode,
                    $deliveryAddress,
                    $deliveryTime,
                    $customerContact
                );
            } catch (\Exception $e) {
                // Log but don't fail the order
                Log::warning('Failed to send admin order notification WhatsApp', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                    'trace' => $e->getTraceAsString(),
                ]);
            }

            // Send Firebase notifications
            try {
                // Send order confirmation to customer
                $this->firebase->sendOrderNotification(
                    Auth::id(),
                    $orderNo,
                    'NEW',
                    $finalAmount
                );

                // Send new order notification to admins
                $this->firebase->sendNewOrderToAdmins(
                    $orderNo,
                    $finalAmount,
                    $user->name,
                    $validated['payment_method'],
                    (int) $this->storeId(),
                    (int) $orderId
                );
            } catch (\Exception $e) {
                // Log but don't fail the order
                Log::warning('Failed to send Firebase notifications', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                ]);
            }

            return response()->json([
                'type' => 'success',
                'message' => 'Order placed successfully!',
                'order_no' => $orderNo,
                'order_id' => $orderId,
            ]);

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Failed to place order', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'type' => 'error',
                'message' => 'Failed to place order. Please try again.',
            ], 500);
        }
    }

    /**
     * Create Razorpay order
     */
    public function createRazorpayOrder(Request $request)
    {
        // User must be authenticated
        if (! Auth::check()) {
            return response()->json([
                'type' => 'error',
                'message' => 'Please verify your phone number first.',
            ], 401);
        }

        // Check if online payment is enabled
        if (! (bool) Setting::get('enable_online_payment', true)) {
            return response()->json([
                'type' => 'error',
                'message' => 'Online payment is currently not available.',
            ], 400);
        }

        $timeslotRequired = (bool) Setting::get('timeslot_required', '0');
        $validated = $request->validate([
            'time_slot_id' => ($timeslotRequired ? 'required' : 'nullable').'|integer|exists:time_slots,id',
            'notes' => 'nullable|string|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'redeem_loyalty' => 'nullable|boolean',
            'use_advance' => 'nullable|boolean',
            'delivery_tip' => 'nullable|numeric|min:0',
        ]);

        $cart = Session::get('cart', []);

        if (empty($cart)) {
            return response()->json([
                'type' => 'error',
                'message' => 'Your cart is empty',
            ], 400);
        }

        // Get user's default address
        $address = DB::table('addresses')
            ->where('user_id', Auth::id())
            ->where('is_default', 1)
            ->first();

        if (! $address) {
            return response()->json([
                'type' => 'error',
                'message' => 'No delivery address found. Please add an address.',
            ], 400);
        }

        // Check if address is deliverable
        $cartWeightGrams = $this->calculateCartWeightGrams($cart);
        $deliveryInfo = DeliveryService::getDeliveryInfo($address, $cartWeightGrams);

        if (! $deliveryInfo) {
            return response()->json([
                'type' => 'error',
                'message' => DeliveryService::getNotDeliverableMessage(),
            ], 400);
        }

        try {
            // Calculate total amount using deal-aware pricing
            $rzpItems = $this->buildOrderItems($cart);
            $totalAmount = 0;

            foreach ($rzpItems as $item) {
                if (! $item['product']) {
                    return response()->json([
                        'type' => 'error',
                        'message' => 'Some products are no longer available',
                    ], 400);
                }

                // Check product-specific delivery restrictions
                $availabilityCheck = ProductAvailabilityService::checkProductAvailability((int) $item['product']->id, $address);
                if (! $availabilityCheck['available']) {
                    return response()->json([
                        'type' => 'error',
                        'message' => $availabilityCheck['message'],
                    ], 400);
                }

                if ($item['quantity'] > intval($item['product']->stock)) {
                    return response()->json([
                        'type' => 'error',
                        'message' => "Insufficient stock for {$item['product']->pname}",
                    ], 400);
                }

                $totalAmount += $item['itemTotal'];
            }

            // Enforce minimum order amount
            $orderLimits = OrderLimitService::validateOrderTotal($totalAmount);
            if (! $orderLimits['ok']) {
                return response()->json([
                    'type' => 'error',
                    'message' => $orderLimits['message'],
                ], 400);
            }

            $deliveryResolved = $this->resolveOrderDeliveryCharge($address, $totalAmount, $cartWeightGrams);
            $deliveryCharge = $deliveryResolved['charge'];
            $fulfillmentType = $deliveryResolved['fulfillment_type'];

            // Apply coupon / loyalty / advance discounts to Razorpay amount
            $couponDiscount = 0.0;
            $couponCode = null;
            $couponId = null;
            if (! empty($validated['coupon_code'])) {
                $isFirstOrder = ! DB::table('online_orders')
                    ->where('store_id', $this->storeId())
                    ->where('user_id', Auth::id())
                    ->whereNotIn('status', ['CANCELLED'])
                    ->exists();
                $couponResult = $this->coupon->apply(
                    code: $validated['coupon_code'],
                    orderTotal: $totalAmount,
                    userId: Auth::id(),
                    isFirstOrder: $isFirstOrder
                );
                if ($couponResult['valid']) {
                    $couponDiscount = (float) $couponResult['discount'];
                    $couponCode = strtoupper($validated['coupon_code']);
                    $couponId = $couponResult['coupon']->id;
                }
            }

            $loyaltyDiscount = 0.0;
            $loyaltyPointsUsed = 0.0;
            if (! empty($validated['redeem_loyalty'])) {
                $account = $this->loyalty->account(Auth::id());
                if ($account->balance > 0) {
                    $rupeeValue = floatval(DB::table('loyalty_rules')->where('store_id', $this->storeId())->where('type', 'redeem')->value('rupee_value') ?? 0.25);
                    $maxDiscount = round($account->balance * $rupeeValue, 2);
                    $discountable = max(0, $totalAmount - $couponDiscount);
                    $loyaltyDiscount = min($maxDiscount, $discountable);
                    $loyaltyPointsUsed = $discountable > 0 ? round($loyaltyDiscount / $rupeeValue, 2) : 0;
                }
            }

            $advanceUsed = 0.0;
            if (! empty($validated['use_advance'])) {
                $advanceBalance = $this->ledger->getCustomerBalance(Auth::id());
                if ($advanceBalance > 0) {
                    $remaining = max(0, $totalAmount - $couponDiscount - $loyaltyDiscount);
                    $advanceUsed = min($advanceBalance, $remaining);
                }
            }

            $discountTotal = $couponDiscount + $loyaltyDiscount + $advanceUsed;
            $finalAmount = max(1, $totalAmount - $discountTotal) + $deliveryCharge; // min ₹1 for Razorpay
            $tipApplied = $this->applyDeliveryTip($finalAmount, $validated['delivery_tip'] ?? 0, $fulfillmentType);
            $finalAmount = max(1, $tipApplied['final_amount']);

            // Store discount params in session for use in verifyRazorpayPayment
            Session::put('rzp_discount', [
                'coupon_code' => $couponCode,
                'coupon_id' => $couponId,
                'coupon_discount' => $couponDiscount,
                'loyalty_points_used' => $loyaltyPointsUsed,
                'loyalty_discount' => $loyaltyDiscount,
                'advance_used' => $advanceUsed,
                'discount_total' => $discountTotal,
                'delivery_tip' => $tipApplied['delivery_tip_amount'],
            ]);

            // Generate order number
            $orderNo = 'ORD'.date('Ymd').strtoupper(substr(uniqid(), -6));

            // Get Razorpay keys from settings
            $razorpayKey = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'razorpay_key')->value('value');
            $razorpaySecret = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'razorpay_secret')->value('value');

            if (! $razorpayKey || ! $razorpaySecret) {
                return response()->json([
                    'type' => 'error',
                    'message' => 'Payment gateway not configured. Please contact support.',
                ], 500);
            }

            // Create Razorpay order
            $api = new Api($razorpayKey, $razorpaySecret);

            $razorpayOrder = $api->order->create([
                'receipt' => $orderNo,
                'amount' => $finalAmount * 100, // Amount in paise
                'currency' => 'INR',
                'notes' => [
                    'user_id' => Auth::id(),
                    'time_slot_id' => $validated['time_slot_id'],
                    'delivery_notes' => $validated['notes'] ?? '',
                ],
            ]);

            return response()->json([
                'type' => 'success',
                'razorpay_order_id' => $razorpayOrder['id'],
                'razorpay_key' => $razorpayKey,
                'amount' => $finalAmount,
                'order_no' => $orderNo,
                'user_name' => Auth::user()->name,
                'user_email' => Auth::user()->email,
                'user_phone' => Auth::user()->phone,
            ]);

        } catch (\Exception $e) {
            Log::error('Razorpay order creation failed', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'type' => 'error',
                'message' => 'Failed to create payment order. Please try again.',
            ], 500);
        }
    }

    /**
     * Verify Razorpay payment and place order
     */
    public function verifyRazorpayPayment(Request $request)
    {
        // User must be authenticated
        if (! Auth::check()) {
            return response()->json([
                'type' => 'error',
                'message' => 'Please verify your phone number first.',
            ], 401);
        }

        $storeId = $this->storeId();

        $timeslotRequired = (bool) Setting::get('timeslot_required', '0');
        $validated = $request->validate([
            'razorpay_payment_id' => 'required|string',
            'razorpay_order_id' => 'required|string',
            'razorpay_signature' => 'required|string',
            'time_slot_id' => ($timeslotRequired ? 'required' : 'nullable').'|integer|exists:time_slots,id',
            'notes' => 'nullable|string|max:500',
        ]);

        try {
            // Get Razorpay keys from settings
            $razorpayKey = DB::table('settings')->where('store_id', $storeId)->where('key', 'razorpay_key')->value('value');
            $razorpaySecret = DB::table('settings')->where('store_id', $storeId)->where('key', 'razorpay_secret')->value('value');

            if (! $razorpayKey || ! $razorpaySecret) {
                return response()->json([
                    'type' => 'error',
                    'message' => 'Payment gateway not configured. Please contact support.',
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
            $cart = Session::get('cart', []);

            if (empty($cart)) {
                return response()->json([
                    'type' => 'error',
                    'message' => 'Your cart is empty',
                ], 400);
            }

            // Get user's default address
            $address = DB::table('addresses')
                ->where('user_id', Auth::id())
                ->where('is_default', 1)
                ->first();

            if (! $address) {
                return response()->json([
                    'type' => 'error',
                    'message' => 'No delivery address found. Please add an address.',
                ], 400);
            }

            // Check if address is deliverable
            $cartWeightGrams = $this->calculateCartWeightGrams($cart);
            $deliveryInfo = DeliveryService::getDeliveryInfo($address, $cartWeightGrams);

            if (! $deliveryInfo) {
                return response()->json([
                    'type' => 'error',
                    'message' => DeliveryService::getNotDeliverableMessage(),
                ], 400);
            }

            DB::beginTransaction();

            // Calculate total amount using deal-aware pricing
            $orderItems = $this->buildOrderItems($cart);
            $totalAmount = 0;

            foreach ($orderItems as $item) {
                if (! $item['product']) {
                    DB::rollBack();

                    return response()->json([
                        'type' => 'error',
                        'message' => 'Some products are no longer available',
                    ], 400);
                }

                // Check product-specific delivery restrictions
                $availabilityCheck = ProductAvailabilityService::checkProductAvailability((int) $item['product']->id, $address);
                if (! $availabilityCheck['available']) {
                    DB::rollBack();

                    return response()->json([
                        'type' => 'error',
                        'message' => $availabilityCheck['message'],
                    ], 400);
                }

                // Check stock
                if ($item['quantity'] > intval($item['product']->stock)) {
                    DB::rollBack();

                    return response()->json([
                        'type' => 'error',
                        'message' => "Insufficient stock for {$item['product']->pname}",
                    ], 400);
                }

                $totalAmount += $item['itemTotal'];
            }
            $deliveryResolved = $this->resolveOrderDeliveryCharge($address, $totalAmount, $cartWeightGrams);
            $deliveryCharge = $deliveryResolved['charge'];
            $isDeliveryChargePending = $deliveryResolved['pending'] ? 1 : 0;
            $fulfillmentType = $deliveryResolved['fulfillment_type'];

            // Retrieve stored discount data from session
            $rzpDiscount = Session::get('rzp_discount', []);
            $couponCode = $rzpDiscount['coupon_code'] ?? null;
            $couponId = $rzpDiscount['coupon_id'] ?? null;
            $couponDiscount = (float) ($rzpDiscount['coupon_discount'] ?? 0);
            $loyaltyPointsUsed = (float) ($rzpDiscount['loyalty_points_used'] ?? 0);
            $loyaltyDiscount = (float) ($rzpDiscount['loyalty_discount'] ?? 0);
            $advanceUsed = (float) ($rzpDiscount['advance_used'] ?? 0);
            $discountTotal = (float) ($rzpDiscount['discount_total'] ?? 0);
            $deliveryTip = (float) ($rzpDiscount['delivery_tip'] ?? 0);
            Session::forget('rzp_discount');

            $finalAmount = max(0, $totalAmount - $discountTotal) + $deliveryCharge;
            $tipApplied = $this->applyDeliveryTip($finalAmount, $deliveryTip, $fulfillmentType);
            $finalAmount = $tipApplied['final_amount'];

            // Generate order number
            $orderNo = 'ORD'.date('Ymd').strtoupper(substr(uniqid(), -6));

            // Create order with payment details
            $orderId = DB::table('online_orders')->insertGetId([
                'store_id' => $storeId,
                'order_no' => $orderNo,
                'user_id' => Auth::id(),
                'address_id' => $address->id,
                'total_amount' => $finalAmount,
                'delivery_charge' => $deliveryCharge,
                'is_delivery_charge_pending' => $isDeliveryChargePending,
                'discount_amount' => $discountTotal,
                'coupon_code' => $couponCode,
                'coupon_discount' => $couponDiscount,
                'loyalty_points_used' => $loyaltyPointsUsed,
                'loyalty_discount' => $loyaltyDiscount,
                'advance_balance_used' => $advanceUsed,
                'payment_method' => 'RAZORPAY',
                'payment_status' => 'PAID',
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'time_slot_id' => $validated['time_slot_id'],
                'delivery_notes' => $validated['notes'],
                'fulfillment_type' => $fulfillmentType,
                'status' => 'NEW',
                'source' => 'web',
                'is_exported_to_pos' => 0,
                'created_at' => now(),
                ...$this->deliveryTipOrderFields($tipApplied),
            ]);

            $this->recordDeliveryTip($orderId, $tipApplied['delivery_tip_amount'], 'RAZORPAY');

            // Insert order items and track inventory movements
            foreach ($orderItems as $item) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id' => $item['product_id'],
                    'variant_id' => $item['variant_id'] ?? null,
                    'quantity' => $item['quantity'],   // dispatch qty (includes free)
                    'price' => $item['price'],
                    'original_price' => $item['original_price'],
                    'deal_id' => $item['deal_id'],
                    'tax_rate' => $item['tax_rate'],
                    'tax_amount' => round($item['itemTotal'] * $item['tax_rate'] / (100 + $item['tax_rate']), 2),
                ]);

                // Update product stock (deduct full dispatch qty including free units)
                $beforeProductStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');
                DB::table('product')
                    ->where('id', $item['product_id'])
                    ->decrement('stock', $item['quantity']);
                $newStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');

                $this->inventory->logMovement(
                    productId: (int) $item['product_id'],
                    variantId: null,
                    type: 'sale_out',
                    quantity: (float) $item['quantity'],
                    beforeStock: $beforeProductStock,
                    afterStock: $newStock,
                    referenceType: 'online_order',
                    referenceId: $orderId,
                );

                // Low stock push alert (non-blocking)
                if ($newStock <= 10) {
                    try {
                        $this->firebase->sendLowStockAlert($item['product']->pname, (int) $newStock);
                    } catch (\Exception $e) { /* non-blocking */
                    }
                }

                // Also decrement variant stock if applicable
                if (! empty($item['variant_id'])) {
                    $beforeVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    DB::table('product_variants')
                        ->where('id', $item['variant_id'])
                        ->decrement('stock', $item['quantity']);
                    $afterVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    $this->inventory->logMovement(
                        productId: (int) $item['product_id'],
                        variantId: (int) $item['variant_id'],
                        type: 'sale_out',
                        quantity: (float) $item['quantity'],
                        beforeStock: $beforeVariantStock,
                        afterStock: $afterVariantStock,
                        referenceType: 'online_order',
                        referenceId: $orderId,
                    );
                }
            }

            // Clear cart
            Session::forget('cart');

            // --- Record coupon usage ---
            if ($couponId) {
                $this->coupon->recordUsage($couponId, Auth::id(), $orderId, $couponDiscount);
            }

            // --- Deduct loyalty points ---
            if ($loyaltyPointsUsed > 0) {
                $this->loyalty->redeem(Auth::id(), $loyaltyPointsUsed, $orderId);
            }

            // --- Deduct advance balance ---
            if ($advanceUsed > 0) {
                $this->ledger->recordCustomerEntry(
                    userId: Auth::id(),
                    type: 'advance_used',
                    debit: $advanceUsed,
                    credit: 0,
                    refType: 'online_order',
                    refId: $orderId,
                    description: "Advance balance applied to order #{$orderNo}",
                    paymentMethod: 'RAZORPAY'
                );
            }

            DB::commit();

            // Send WhatsApp order confirmation
            $user = Auth::user();
            $timeSlot = DB::table('time_slots')->where('store_id', $storeId)->where('id', $validated['time_slot_id'])->first();
            $deliveryTime = $timeSlot ? "{$timeSlot->min_time} - {$timeSlot->max_time}" : 'as per selected slot';

            // Get contact info from settings or use default
            $contactInfo = DB::table('settings')
                ->where('store_id', $storeId)
                ->where('key', 'whatsapp_number')
                ->value('value') ?? '+91 81119 50463';

            // Send confirmation to customer (don't block if it fails)
            try {
                $phoneNumber = ltrim($user->country_code, '+').$user->phone;
                $this->msg91->sendOrderConfirmation(
                    $phoneNumber,
                    $orderNo,
                    $deliveryTime,
                    $contactInfo
                );
            } catch (\Exception $e) {
                // Log but don't fail the order
                Log::warning('Failed to send order confirmation WhatsApp', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                ]);
            }

            // Send order notification to admin
            try {
                // Get admin phone from settings — strip all non-digits
                $adminPhone = preg_replace('/[^0-9]/', '', DB::table('settings')
                    ->where('store_id', $storeId)
                    ->where('key', 'whatsapp_number')
                    ->value('value') ?? '918111950463'
                );

                // Format delivery address
                $deliveryAddress = "{$address->full_address}, {$address->city}, {$address->pincode}";
                if (strlen($deliveryAddress) > 100) {
                    $deliveryAddress = substr($deliveryAddress, 0, 97).'...';
                }

                // Format payment mode
                $paymentMode = 'Online Payment (Razorpay)';

                // Format amount
                $amountFormatted = 'Rs '.number_format($finalAmount, 2);

                // Customer contact
                $customerContact = ltrim($user->country_code, '+').' '.$user->phone;

                $this->msg91->sendAdminOrderNotification(
                    $adminPhone,
                    $orderNo,
                    $amountFormatted,
                    $paymentMode,
                    $deliveryAddress,
                    $deliveryTime,
                    $customerContact
                );
            } catch (\Exception $e) {
                // Log but don't fail the order
                Log::warning('Failed to send admin order notification WhatsApp', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                ]);
            }

            // Send Firebase notifications
            try {
                // Send order confirmation to customer
                $this->firebase->sendOrderNotification(
                    Auth::id(),
                    $orderNo,
                    'NEW',
                    $finalAmount
                );

                // Send payment success notification
                $this->firebase->sendPaymentNotification(
                    Auth::id(),
                    $orderNo,
                    $finalAmount,
                    'PAID'
                );

                // Send new order notification to admins
                $this->firebase->sendNewOrderToAdmins(
                    $orderNo,
                    $finalAmount,
                    $user->name,
                    'RAZORPAY',
                    (int) $this->storeId(),
                    (int) $orderId
                );
            } catch (\Exception $e) {
                // Log but don't fail the order
                Log::warning('Failed to send Firebase notifications', [
                    'order_no' => $orderNo,
                    'error' => $e->getMessage(),
                ]);
            }

            return response()->json([
                'type' => 'success',
                'message' => 'Payment successful! Order placed.',
                'order_no' => $orderNo,
                'order_id' => $orderId,
            ]);

        } catch (SignatureVerificationError $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Payment verification failed. Please contact support.',
            ], 400);
        } catch (\Exception $e) {
            DB::rollBack();

            Log::error('Razorpay payment verification failed', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'type' => 'error',
                'message' => 'Failed to process payment. Please try again.',
            ], 500);
        }
    }

    // -------------------------------------------------------------------------
    // Cashfree Payment Gateway
    // -------------------------------------------------------------------------

    /**
     * Create a Cashfree order and return the payment_session_id to the frontend.
     */
    public function createCashfreeOrder(Request $request)
    {
        if (! Auth::check()) {
            return response()->json(['type' => 'error', 'message' => 'Please verify your phone number first.'], 401);
        }

        if (! (bool) Setting::get('enable_cashfree', false)) {
            return response()->json(['type' => 'error', 'message' => 'Cashfree payment is currently not available.'], 400);
        }

        $timeslotRequired = (bool) Setting::get('timeslot_required', '0');
        $validated = $request->validate([
            'time_slot_id' => ($timeslotRequired ? 'required' : 'nullable').'|integer|exists:time_slots,id',
            'notes' => 'nullable|string|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'redeem_loyalty' => 'nullable|boolean',
            'use_advance' => 'nullable|boolean',
            'delivery_tip' => 'nullable|numeric|min:0',
        ]);

        $cart = Session::get('cart', []);
        if (empty($cart)) {
            return response()->json(['type' => 'error', 'message' => 'Your cart is empty.'], 400);
        }

        $address = DB::table('addresses')
            ->where('user_id', Auth::id())
            ->where('is_default', 1)
            ->first();

        if (! $address) {
            return response()->json(['type' => 'error', 'message' => 'No delivery address found. Please add an address.'], 400);
        }

        $cartWeightGrams = $this->calculateCartWeightGrams($cart);
        $deliveryInfo = DeliveryService::getDeliveryInfo($address, $cartWeightGrams);

        if (! $deliveryInfo) {
            return response()->json(['type' => 'error', 'message' => DeliveryService::getNotDeliverableMessage()], 400);
        }

        try {
            $cfItems = $this->buildOrderItems($cart);
            $totalAmount = 0;

            foreach ($cfItems as $item) {
                if (! $item['product']) {
                    return response()->json(['type' => 'error', 'message' => 'Some products are no longer available.'], 400);
                }

                // Check product-specific delivery restrictions
                $availabilityCheck = ProductAvailabilityService::checkProductAvailability((int) $item['product']->id, $address);
                if (! $availabilityCheck['available']) {
                    return response()->json(['type' => 'error', 'message' => $availabilityCheck['message']], 400);
                }

                if ($item['quantity'] > intval($item['product']->stock)) {
                    return response()->json(['type' => 'error', 'message' => "Insufficient stock for {$item['product']->pname}"], 400);
                }
                $totalAmount += $item['itemTotal'];
            }

            $orderLimits = OrderLimitService::validateOrderTotal($totalAmount);
            if (! $orderLimits['ok']) {
                return response()->json(['type' => 'error', 'message' => $orderLimits['message']], 400);
            }

            $deliveryResolved = $this->resolveOrderDeliveryCharge($address, $totalAmount, $cartWeightGrams);
            $deliveryCharge = $deliveryResolved['charge'];
            $fulfillmentType = $deliveryResolved['fulfillment_type'];

            // --- Coupon ---
            $couponDiscount = 0.0;
            $couponCode = null;
            $couponId = null;
            if (! empty($validated['coupon_code'])) {
                $isFirstOrder = ! DB::table('online_orders')
                    ->where('store_id', $this->storeId())
                    ->where('user_id', Auth::id())
                    ->whereNotIn('status', ['CANCELLED'])
                    ->exists();
                $couponResult = $this->coupon->apply(
                    code: $validated['coupon_code'],
                    orderTotal: $totalAmount,
                    userId: Auth::id(),
                    isFirstOrder: $isFirstOrder
                );
                if ($couponResult['valid']) {
                    $couponDiscount = (float) $couponResult['discount'];
                    $couponCode = strtoupper($validated['coupon_code']);
                    $couponId = $couponResult['coupon']->id;
                }
            }

            // --- Loyalty ---
            $loyaltyDiscount = 0.0;
            $loyaltyPointsUsed = 0.0;
            if (! empty($validated['redeem_loyalty'])) {
                $account = $this->loyalty->account(Auth::id());
                if ($account->balance > 0) {
                    $rupeeValue = floatval(DB::table('loyalty_rules')->where('store_id', $this->storeId())->where('type', 'redeem')->value('rupee_value') ?? 0.25);
                    $maxDiscount = round($account->balance * $rupeeValue, 2);
                    $discountable = max(0, $totalAmount - $couponDiscount);
                    $loyaltyDiscount = min($maxDiscount, $discountable);
                    $loyaltyPointsUsed = $discountable > 0 ? round($loyaltyDiscount / $rupeeValue, 2) : 0;
                }
            }

            // --- Advance ---
            $advanceUsed = 0.0;
            if (! empty($validated['use_advance'])) {
                $advanceBalance = $this->ledger->getCustomerBalance(Auth::id());
                if ($advanceBalance > 0) {
                    $remaining = max(0, $totalAmount - $couponDiscount - $loyaltyDiscount);
                    $advanceUsed = min($advanceBalance, $remaining);
                }
            }

            $discountTotal = $couponDiscount + $loyaltyDiscount + $advanceUsed;
            $finalAmount = max(1, $totalAmount - $discountTotal) + $deliveryCharge;
            $tipApplied = $this->applyDeliveryTip($finalAmount, $validated['delivery_tip'] ?? 0, $fulfillmentType);
            $finalAmount = max(1, $tipApplied['final_amount']);

            $orderNo = 'ORD'.date('Ymd').strtoupper(substr(uniqid(), -6));

            $appId = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'cashfree_app_id')->value('value');
            $secretKey = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'cashfree_secret_key')->value('value');
            $cfMode = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'cashfree_mode')->value('value') ?? 'production';

            if (! $appId || ! $secretKey) {
                return response()->json(['type' => 'error', 'message' => 'Cashfree payment gateway not configured. Please contact support.'], 500);
            }

            $baseUrl = $cfMode === 'sandbox'
                ? 'https://sandbox.cashfree.com/pg'
                : 'https://api.cashfree.com/pg';

            $user = Auth::user();

            $cfResponse = Http::withHeaders([
                'x-api-version' => '2023-08-01',
                'x-client-id' => $appId,
                'x-client-secret' => $secretKey,
                'Content-Type' => 'application/json',
            ])->post("{$baseUrl}/orders", [
                'order_id' => $orderNo,
                'order_amount' => round($finalAmount, 2),
                'order_currency' => 'INR',
                'customer_details' => [
                    'customer_id' => (string) $user->id,
                    'customer_name' => $user->name,
                    'customer_email' => $user->email ?: 'noreply@store.com',
                    'customer_phone' => ltrim($user->country_code ?? '+91', '+').$user->phone,
                ],
                'order_meta' => [
                    'return_url' => url('/checkout/cashfree-return?order_no={order_id}'),
                ],
            ]);

            if (! $cfResponse->successful()) {
                Log::error('Cashfree order creation failed', ['response' => $cfResponse->body()]);

                return response()->json(['type' => 'error', 'message' => 'Failed to initiate Cashfree payment. Please try again.'], 500);
            }

            $cfData = $cfResponse->json();

            // Store discount data in session for use in cashfreeReturn
            Session::put('cf_payment', [
                'order_no' => $orderNo,
                'coupon_code' => $couponCode,
                'coupon_id' => $couponId,
                'coupon_discount' => $couponDiscount,
                'loyalty_points_used' => $loyaltyPointsUsed,
                'loyalty_discount' => $loyaltyDiscount,
                'advance_used' => $advanceUsed,
                'discount_total' => $discountTotal,
                'delivery_tip' => $tipApplied['delivery_tip_amount'],
                'time_slot_id' => $validated['time_slot_id'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]);

            return response()->json([
                'type' => 'success',
                'payment_session_id' => $cfData['payment_session_id'],
                'cashfree_mode' => $cfMode,
                'order_no' => $orderNo,
            ]);

        } catch (\Exception $e) {
            Log::error('Cashfree order creation exception', ['error' => $e->getMessage(), 'trace' => $e->getTraceAsString()]);

            return response()->json(['type' => 'error', 'message' => 'Failed to create payment order. Please try again.'], 500);
        }
    }

    /**
     * Handle Cashfree return redirect, verify payment, and place the order.
     */
    public function cashfreeReturn(Request $request)
    {
        $cfOrderId = $request->query('order_no') ?? $request->query('order_id');

        if (! $cfOrderId || ! Auth::check()) {
            return redirect('/checkout')->with('error', 'Payment could not be verified. Please try again.');
        }

        $storeId = $this->storeId();

        $cfData = Session::get('cf_payment', []);
        if (empty($cfData) || ($cfData['order_no'] ?? '') !== $cfOrderId) {
            return redirect('/checkout')->with('error', 'Payment session expired. Please try again.');
        }

        $appId = DB::table('settings')->where('store_id', $storeId)->where('key', 'cashfree_app_id')->value('value');
        $secretKey = DB::table('settings')->where('store_id', $storeId)->where('key', 'cashfree_secret_key')->value('value');
        $cfMode = DB::table('settings')->where('store_id', $storeId)->where('key', 'cashfree_mode')->value('value') ?? 'production';

        $baseUrl = $cfMode === 'sandbox'
            ? 'https://sandbox.cashfree.com/pg'
            : 'https://api.cashfree.com/pg';

        try {
            $orderStatus = Http::withHeaders([
                'x-api-version' => '2023-08-01',
                'x-client-id' => $appId,
                'x-client-secret' => $secretKey,
            ])->get("{$baseUrl}/orders/{$cfOrderId}");

            if (! $orderStatus->successful()) {
                Log::error('Cashfree order status check failed', ['response' => $orderStatus->body()]);

                return redirect('/checkout')->with('error', 'Payment verification failed. Please contact support.');
            }

            $statusData = $orderStatus->json();

            if (($statusData['order_status'] ?? '') !== 'PAID') {
                return redirect('/checkout')->with('error', 'Payment was not completed. Please try again.');
            }

            // Reconstruct cart and address for order placement
            $cart = Session::get('cart', []);
            if (empty($cart)) {
                return redirect('/checkout')->with('error', 'Cart is empty. Cannot place order.');
            }

            $address = DB::table('addresses')
                ->where('user_id', Auth::id())
                ->where('is_default', 1)
                ->first();

            if (! $address) {
                return redirect('/checkout')->with('error', 'No delivery address found.');
            }

            $cartWeightGrams = $this->calculateCartWeightGrams($cart);
            $deliveryInfo = DeliveryService::getDeliveryInfo($address, $cartWeightGrams);

            DB::beginTransaction();

            $orderItems = $this->buildOrderItems($cart);
            $totalAmount = 0;
            foreach ($orderItems as $item) {
                $totalAmount += $item['itemTotal'];
            }

            $deliveryResolved = $this->resolveOrderDeliveryCharge($address, $totalAmount, $cartWeightGrams);
            $deliveryCharge = $deliveryResolved['charge'];
            $isDeliveryChargePending = $deliveryResolved['pending'] ? 1 : 0;
            $fulfillmentType = $deliveryResolved['fulfillment_type'];

            $couponCode = $cfData['coupon_code'];
            $couponId = $cfData['coupon_id'];
            $couponDiscount = (float) ($cfData['coupon_discount'] ?? 0);
            $loyaltyPointsUsed = (float) ($cfData['loyalty_points_used'] ?? 0);
            $loyaltyDiscount = (float) ($cfData['loyalty_discount'] ?? 0);
            $advanceUsed = (float) ($cfData['advance_used'] ?? 0);
            $discountTotal = (float) ($cfData['discount_total'] ?? 0);
            $timeSlotId = $cfData['time_slot_id'] ?? null;
            $notes = $cfData['notes'] ?? null;
            $deliveryTip = (float) ($cfData['delivery_tip'] ?? 0);

            $finalAmount = max(0, $totalAmount - $discountTotal) + $deliveryCharge;
            $tipApplied = $this->applyDeliveryTip($finalAmount, $deliveryTip, $fulfillmentType);
            $finalAmount = $tipApplied['final_amount'];
            $orderNo = $cfData['order_no'];

            $cfPaymentId = $statusData['cf_order_id'] ?? $cfOrderId;

            $orderId = DB::table('online_orders')->insertGetId([
                'store_id' => $storeId,
                'order_no' => $orderNo,
                'user_id' => Auth::id(),
                'address_id' => $address->id,
                'total_amount' => $finalAmount,
                'delivery_charge' => $deliveryCharge,
                'is_delivery_charge_pending' => $isDeliveryChargePending,
                'discount_amount' => $discountTotal,
                'coupon_code' => $couponCode,
                'coupon_discount' => $couponDiscount,
                'loyalty_points_used' => $loyaltyPointsUsed,
                'loyalty_discount' => $loyaltyDiscount,
                'advance_balance_used' => $advanceUsed,
                'payment_method' => 'CASHFREE',
                'payment_status' => 'PAID',
                'razorpay_payment_id' => $cfPaymentId, // reuse column to store Cashfree payment ID
                'time_slot_id' => $timeSlotId,
                'delivery_notes' => $notes,
                'fulfillment_type' => $fulfillmentType,
                'status' => 'NEW',
                'source' => 'web',
                'is_exported_to_pos' => 0,
                'created_at' => now(),
                ...$this->deliveryTipOrderFields($tipApplied),
            ]);

            $this->recordDeliveryTip($orderId, $tipApplied['delivery_tip_amount'], 'CASHFREE');

            foreach ($orderItems as $item) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id' => $item['product_id'],
                    'variant_id' => $item['variant_id'] ?? null,
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'original_price' => $item['original_price'],
                    'deal_id' => $item['deal_id'],
                    'tax_rate' => $item['tax_rate'],
                    'tax_amount' => round($item['itemTotal'] * $item['tax_rate'] / (100 + $item['tax_rate']), 2),
                ]);

                $beforeProductStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');
                DB::table('product')->where('id', $item['product_id'])->decrement('stock', $item['quantity']);
                $newStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');

                $this->inventory->logMovement(
                    productId: (int) $item['product_id'],
                    variantId: null,
                    type: 'sale_out',
                    quantity: (float) $item['quantity'],
                    beforeStock: $beforeProductStock,
                    afterStock: $newStock,
                    referenceType: 'online_order',
                    referenceId: $orderId,
                );

                if ($newStock <= 10) {
                    try {
                        $this->firebase->sendLowStockAlert($item['product']->pname, (int) $newStock);
                    } catch (\Exception $e) {
                    }
                }

                if (! empty($item['variant_id'])) {
                    $beforeVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    DB::table('product_variants')->where('id', $item['variant_id'])->decrement('stock', $item['quantity']);
                    $afterVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    $this->inventory->logMovement(
                        productId: (int) $item['product_id'],
                        variantId: (int) $item['variant_id'],
                        type: 'sale_out',
                        quantity: (float) $item['quantity'],
                        beforeStock: $beforeVariantStock,
                        afterStock: $afterVariantStock,
                        referenceType: 'online_order',
                        referenceId: $orderId,
                    );
                }
            }

            Session::forget('cart');
            Session::forget('cf_payment');

            if ($couponId) {
                $this->coupon->recordUsage($couponId, Auth::id(), $orderId, $couponDiscount);
            }
            if ($loyaltyPointsUsed > 0) {
                $this->loyalty->redeem(Auth::id(), $loyaltyPointsUsed, $orderId);
            }
            if ($advanceUsed > 0) {
                $this->ledger->recordCustomerEntry(
                    userId: Auth::id(),
                    type: 'advance_used',
                    debit: $advanceUsed,
                    credit: 0,
                    refType: 'online_order',
                    refId: $orderId,
                    description: "Advance balance applied to order #{$orderNo}",
                    paymentMethod: 'CASHFREE'
                );
            }

            DB::commit();

            // Notifications (non-blocking)
            $user = Auth::user();
            $timeSlot = $timeSlotId ? DB::table('time_slots')->where('store_id', $storeId)->where('id', $timeSlotId)->first() : null;
            $deliveryTime = $timeSlot ? "{$timeSlot->min_time} - {$timeSlot->max_time}" : 'as per selected slot';
            $contactInfo = DB::table('settings')->where('store_id', $storeId)->where('key', 'whatsapp_number')->value('value') ?? '';

            try {
                $this->msg91->sendOrderConfirmation(
                    ltrim($user->country_code, '+').$user->phone,
                    $orderNo, $deliveryTime, $contactInfo
                );
            } catch (\Exception $e) {
                Log::warning('Cashfree: WhatsApp confirmation failed', ['order_no' => $orderNo, 'error' => $e->getMessage()]);
            }

            try {
                $adminPhone = preg_replace('/[^0-9]/', '', $contactInfo ?: '918111950463');
                $deliveryAddress = "{$address->full_address}, {$address->city}, {$address->pincode}";
                if (strlen($deliveryAddress) > 100) {
                    $deliveryAddress = substr($deliveryAddress, 0, 97).'...';
                }
                $this->msg91->sendAdminOrderNotification(
                    $adminPhone, $orderNo,
                    'Rs '.number_format($finalAmount, 2),
                    'Online Payment (Cashfree)',
                    $deliveryAddress, $deliveryTime,
                    ltrim($user->country_code, '+').' '.$user->phone
                );
            } catch (\Exception $e) {
                Log::warning('Cashfree: WhatsApp admin notification failed', ['order_no' => $orderNo, 'error' => $e->getMessage()]);
            }

            try {
                $this->firebase->sendOrderNotification(Auth::id(), $orderNo, 'NEW', $finalAmount);
                $this->firebase->sendPaymentNotification(Auth::id(), $orderNo, $finalAmount, 'PAID');
                $this->firebase->sendNewOrderToAdmins($orderNo, $finalAmount, $user->name, 'CASHFREE', (int) $this->storeId(), (int) $orderId);
            } catch (\Exception $e) {
                Log::warning('Cashfree: Firebase notification failed', ['order_no' => $orderNo, 'error' => $e->getMessage()]);
            }

            return redirect("/order/confirmation/{$orderNo}");

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Cashfree return/order placement failed', ['error' => $e->getMessage(), 'trace' => $e->getTraceAsString()]);

            return redirect('/checkout')->with('error', 'Payment verified but order placement failed. Please contact support.');
        }
    }

    // ─── CC Avenue helpers ────────────────────────────────────────────────────

    private function encryptCCAvenue(string $plainText, string $workingKey): string
    {
        $key = hex2bin(md5($workingKey));
        $iv = pack('C*', 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F);
        $encrypted = openssl_encrypt($plainText, 'AES-128-CBC', $key, OPENSSL_RAW_DATA, $iv);

        return $encrypted !== false ? bin2hex($encrypted) : '';
    }

    private function decryptCCAvenue(string $cipherText, string $workingKey): string
    {
        $key = hex2bin(md5($workingKey));
        $iv = pack('C*', 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F);

        return (string) openssl_decrypt(hex2bin($cipherText), 'AES-128-CBC', $key, OPENSSL_RAW_DATA, $iv);
    }

    /**
     * Create a CC Avenue payment request (encrypted) and return it to the frontend.
     */
    public function createCcavenueOrder(Request $request)
    {
        if (! Auth::check()) {
            return response()->json(['type' => 'error', 'message' => 'Please verify your phone number first.'], 401);
        }

        if (! (bool) Setting::get('enable_ccavenue', false)) {
            return response()->json(['type' => 'error', 'message' => 'CC Avenue payment is currently not available.'], 400);
        }

        $timeslotRequired = (bool) Setting::get('timeslot_required', '0');
        $validated = $request->validate([
            'time_slot_id' => ($timeslotRequired ? 'required' : 'nullable').'|integer|exists:time_slots,id',
            'notes' => 'nullable|string|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'redeem_loyalty' => 'nullable|boolean',
            'use_advance' => 'nullable|boolean',
            'delivery_tip' => 'nullable|numeric|min:0',
        ]);

        $cart = Session::get('cart', []);
        if (empty($cart)) {
            return response()->json(['type' => 'error', 'message' => 'Your cart is empty.'], 400);
        }

        $address = DB::table('addresses')
            ->where('user_id', Auth::id())
            ->where('is_default', 1)
            ->first();

        if (! $address) {
            return response()->json(['type' => 'error', 'message' => 'No delivery address found. Please add an address.'], 400);
        }

        $cartWeightGrams = $this->calculateCartWeightGrams($cart);
        $deliveryInfo = DeliveryService::getDeliveryInfo($address, $cartWeightGrams);

        if (! $deliveryInfo) {
            return response()->json(['type' => 'error', 'message' => DeliveryService::getNotDeliverableMessage()], 400);
        }

        try {
            $orderItems = $this->buildOrderItems($cart);
            $totalAmount = 0;

            foreach ($orderItems as $item) {
                if (! $item['product']) {
                    return response()->json(['type' => 'error', 'message' => 'Some products are no longer available.'], 400);
                }

                // Check product-specific delivery restrictions
                $availabilityCheck = ProductAvailabilityService::checkProductAvailability((int) $item['product']->id, $address);
                if (! $availabilityCheck['available']) {
                    return response()->json(['type' => 'error', 'message' => $availabilityCheck['message']], 400);
                }

                if ($item['quantity'] > intval($item['product']->stock)) {
                    return response()->json(['type' => 'error', 'message' => "Insufficient stock for {$item['product']->pname}"], 400);
                }
                $totalAmount += $item['itemTotal'];
            }

            $orderLimits = OrderLimitService::validateOrderTotal($totalAmount);
            if (! $orderLimits['ok']) {
                return response()->json(['type' => 'error', 'message' => $orderLimits['message']], 400);
            }

            $deliveryResolved = $this->resolveOrderDeliveryCharge($address, $totalAmount, $cartWeightGrams);
            $deliveryCharge = $deliveryResolved['charge'];
            $fulfillmentType = $deliveryResolved['fulfillment_type'];

            // --- Coupon ---
            $couponDiscount = 0.0;
            $couponCode = null;
            $couponId = null;
            if (! empty($validated['coupon_code'])) {
                $isFirstOrder = ! DB::table('online_orders')
                    ->where('store_id', $this->storeId())
                    ->where('user_id', Auth::id())
                    ->whereNotIn('status', ['CANCELLED'])
                    ->exists();
                $couponResult = $this->coupon->apply(
                    code: $validated['coupon_code'],
                    orderTotal: $totalAmount,
                    userId: Auth::id(),
                    isFirstOrder: $isFirstOrder
                );
                if ($couponResult['valid']) {
                    $couponDiscount = (float) $couponResult['discount'];
                    $couponCode = strtoupper($validated['coupon_code']);
                    $couponId = $couponResult['coupon']->id;
                }
            }

            // --- Loyalty ---
            $loyaltyDiscount = 0.0;
            $loyaltyPointsUsed = 0.0;
            if (! empty($validated['redeem_loyalty'])) {
                $account = $this->loyalty->account(Auth::id());
                if ($account->balance > 0) {
                    $rupeeValue = floatval(DB::table('loyalty_rules')->where('store_id', $this->storeId())->where('type', 'redeem')->value('rupee_value') ?? 0.25);
                    $maxDiscount = round($account->balance * $rupeeValue, 2);
                    $discountable = max(0, $totalAmount - $couponDiscount);
                    $loyaltyDiscount = min($maxDiscount, $discountable);
                    $loyaltyPointsUsed = $discountable > 0 ? round($loyaltyDiscount / $rupeeValue, 2) : 0;
                }
            }

            // --- Advance ---
            $advanceUsed = 0.0;
            if (! empty($validated['use_advance'])) {
                $advanceBalance = $this->ledger->getCustomerBalance(Auth::id());
                if ($advanceBalance > 0) {
                    $remaining = max(0, $totalAmount - $couponDiscount - $loyaltyDiscount);
                    $advanceUsed = min($advanceBalance, $remaining);
                }
            }

            $discountTotal = $couponDiscount + $loyaltyDiscount + $advanceUsed;
            $finalAmount = max(1, $totalAmount - $discountTotal) + $deliveryCharge;
            $tipApplied = $this->applyDeliveryTip($finalAmount, $validated['delivery_tip'] ?? 0, $fulfillmentType);
            $finalAmount = max(1, $tipApplied['final_amount']);

            $orderNo = 'ORD'.date('Ymd').strtoupper(substr(uniqid(), -6));

            $merchantId = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'ccavenue_merchant_id')->value('value');
            $accessCode = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'ccavenue_access_code')->value('value');
            $workingKey = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'ccavenue_working_key')->value('value');
            $ccaMode = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'ccavenue_mode')->value('value') ?? 'production';

            if (! $merchantId || ! $accessCode || ! $workingKey) {
                return response()->json(['type' => 'error', 'message' => 'CC Avenue payment gateway not configured. Please contact support.'], 500);
            }

            $user = Auth::user();

            $params = http_build_query([
                'merchant_id' => $merchantId,
                'order_id' => $orderNo,
                'currency' => 'INR',
                'amount' => number_format($finalAmount, 2, '.', ''),
                'redirect_url' => url('/checkout/ccavenue-return'),
                'cancel_url' => url('/checkout/ccavenue-return'),
                'language' => 'EN',
                'billing_name' => $user->name,
                'billing_address' => $address->full_address,
                'billing_city' => $address->city,
                'billing_state' => $address->state ?? 'India',
                'billing_zip' => $address->pincode ?? '000000',
                'billing_country' => 'India',
                'billing_tel' => $user->phone,
                'billing_email' => $user->email ?: 'noreply@store.com',
                'delivery_name' => $user->name,
                'delivery_address' => $address->full_address,
                'delivery_city' => $address->city,
                'delivery_state' => $address->state ?? 'India',
                'delivery_zip' => $address->pincode ?? '000000',
                'delivery_country' => 'India',
                'delivery_tel' => $user->phone,
            ]);

            $encRequest = $this->encryptCCAvenue($params, $workingKey);

            $paymentUrl = $ccaMode === 'production'
                ? 'https://secure.ccavenue.com/transaction/transaction.do?command=initiateTransaction'
                : 'https://test.ccavenue.com/transaction/transaction.do?command=initiateTransaction';

            // Persist discount data for order placement on return
            Session::put('cca_payment', [
                'order_no' => $orderNo,
                'coupon_code' => $couponCode,
                'coupon_id' => $couponId,
                'coupon_discount' => $couponDiscount,
                'loyalty_points_used' => $loyaltyPointsUsed,
                'loyalty_discount' => $loyaltyDiscount,
                'advance_used' => $advanceUsed,
                'discount_total' => $discountTotal,
                'delivery_tip' => $tipApplied['delivery_tip_amount'],
                'time_slot_id' => $validated['time_slot_id'] ?? null,
                'notes' => $validated['notes'] ?? null,
            ]);

            return response()->json([
                'type' => 'success',
                'enc_request' => $encRequest,
                'access_code' => $accessCode,
                'payment_url' => $paymentUrl,
                'order_no' => $orderNo,
            ]);

        } catch (\Exception $e) {
            Log::error('CC Avenue order creation exception', ['error' => $e->getMessage(), 'trace' => $e->getTraceAsString()]);

            return response()->json(['type' => 'error', 'message' => 'Failed to create payment order. Please try again.'], 500);
        }
    }

    /**
     * Handle CC Avenue POST return, decrypt response, verify payment, place order.
     */
    public function ccavenueReturn(Request $request)
    {
        $encResp = $request->input('encResp');
        $workingKey = DB::table('settings')->where('store_id', $this->storeId())->where('key', 'ccavenue_working_key')->value('value');

        if (! $encResp || ! $workingKey) {
            return redirect('/checkout')->with('error', 'Payment could not be verified. Please try again.');
        }

        if (! Auth::check()) {
            return redirect('/checkout')->with('error', 'Session expired. Please log in and try again.');
        }

        $storeId = $this->storeId();

        $decrypted = $this->decryptCCAvenue($encResp, $workingKey);
        parse_str(str_replace('&amp;', '&', $decrypted), $responseData);

        $ccaOrderId = $responseData['order_id'] ?? null;
        $orderStatus = $responseData['order_status'] ?? '';
        $trackingId = $responseData['tracking_id'] ?? $ccaOrderId;

        if ($orderStatus !== 'Success') {
            Log::warning('CC Avenue payment not successful', ['order_id' => $ccaOrderId, 'status' => $orderStatus]);

            return redirect('/checkout')->with('error', 'Payment was not completed. Please try again.');
        }

        $ccaData = Session::get('cca_payment', []);
        if (empty($ccaData) || ($ccaData['order_no'] ?? '') !== $ccaOrderId) {
            Log::error('CC Avenue session mismatch', ['session_order' => $ccaData['order_no'] ?? null, 'returned_order' => $ccaOrderId]);

            return redirect('/checkout')->with('error', 'Payment session mismatch. Please contact support.');
        }

        $cart = Session::get('cart', []);
        if (empty($cart)) {
            return redirect('/checkout')->with('error', 'Cart is empty. Cannot place order.');
        }

        $address = DB::table('addresses')
            ->where('user_id', Auth::id())
            ->where('is_default', 1)
            ->first();

        if (! $address) {
            return redirect('/checkout')->with('error', 'No delivery address found.');
        }

        $cartWeightGrams = $this->calculateCartWeightGrams($cart);
        $deliveryInfo = DeliveryService::getDeliveryInfo($address, $cartWeightGrams);

        try {
            DB::beginTransaction();

            $orderItems = $this->buildOrderItems($cart);
            $totalAmount = 0;
            foreach ($orderItems as $item) {
                $totalAmount += $item['itemTotal'];
            }

            $deliveryResolved = $this->resolveOrderDeliveryCharge($address, $totalAmount, $cartWeightGrams);
            $deliveryCharge = $deliveryResolved['charge'];
            $isDeliveryChargePending = $deliveryResolved['pending'] ? 1 : 0;
            $fulfillmentType = $deliveryResolved['fulfillment_type'];

            $couponCode = $ccaData['coupon_code'];
            $couponId = $ccaData['coupon_id'];
            $couponDiscount = (float) ($ccaData['coupon_discount'] ?? 0);
            $loyaltyPointsUsed = (float) ($ccaData['loyalty_points_used'] ?? 0);
            $loyaltyDiscount = (float) ($ccaData['loyalty_discount'] ?? 0);
            $advanceUsed = (float) ($ccaData['advance_used'] ?? 0);
            $discountTotal = (float) ($ccaData['discount_total'] ?? 0);
            $timeSlotId = $ccaData['time_slot_id'] ?? null;
            $notes = $ccaData['notes'] ?? null;
            $deliveryTip = (float) ($ccaData['delivery_tip'] ?? 0);

            $finalAmount = max(0, $totalAmount - $discountTotal) + $deliveryCharge;
            $tipApplied = $this->applyDeliveryTip($finalAmount, $deliveryTip, $fulfillmentType);
            $finalAmount = $tipApplied['final_amount'];
            $orderNo = $ccaData['order_no'];

            $orderId = DB::table('online_orders')->insertGetId([
                'store_id' => $storeId,
                'order_no' => $orderNo,
                'user_id' => Auth::id(),
                'address_id' => $address->id,
                'total_amount' => $finalAmount,
                'delivery_charge' => $deliveryCharge,
                'is_delivery_charge_pending' => $isDeliveryChargePending,
                'discount_amount' => $discountTotal,
                'coupon_code' => $couponCode,
                'coupon_discount' => $couponDiscount,
                'loyalty_points_used' => $loyaltyPointsUsed,
                'loyalty_discount' => $loyaltyDiscount,
                'advance_balance_used' => $advanceUsed,
                'payment_method' => 'CCAVENUE',
                'payment_status' => 'PAID',
                'razorpay_payment_id' => $trackingId,
                'time_slot_id' => $timeSlotId,
                'delivery_notes' => $notes,
                'fulfillment_type' => $fulfillmentType,
                'status' => 'NEW',
                'source' => 'web',
                'is_exported_to_pos' => 0,
                'created_at' => now(),
                ...$this->deliveryTipOrderFields($tipApplied),
            ]);

            $this->recordDeliveryTip($orderId, $tipApplied['delivery_tip_amount'], 'CCAVENUE');

            foreach ($orderItems as $item) {
                DB::table('online_order_items')->insert([
                    'online_order_id' => $orderId,
                    'product_id' => $item['product_id'],
                    'variant_id' => $item['variant_id'] ?? null,
                    'quantity' => $item['quantity'],
                    'price' => $item['price'],
                    'original_price' => $item['original_price'],
                    'deal_id' => $item['deal_id'],
                    'tax_rate' => $item['tax_rate'],
                    'tax_amount' => round($item['itemTotal'] * $item['tax_rate'] / (100 + $item['tax_rate']), 2),
                ]);

                $beforeProductStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');
                DB::table('product')->where('id', $item['product_id'])->decrement('stock', $item['quantity']);
                $newStock = (float) DB::table('product')->where('id', $item['product_id'])->value('stock');

                $this->inventory->logMovement(
                    productId: (int) $item['product_id'],
                    variantId: null,
                    type: 'sale_out',
                    quantity: (float) $item['quantity'],
                    beforeStock: $beforeProductStock,
                    afterStock: $newStock,
                    referenceType: 'online_order',
                    referenceId: $orderId,
                );

                if ($newStock <= 10) {
                    try {
                        $this->firebase->sendLowStockAlert($item['product']->pname, (int) $newStock);
                    } catch (\Exception $e) {
                    }
                }

                if (! empty($item['variant_id'])) {
                    $beforeVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    DB::table('product_variants')->where('id', $item['variant_id'])->decrement('stock', $item['quantity']);
                    $afterVariantStock = (float) DB::table('product_variants')->where('id', $item['variant_id'])->value('stock');
                    $this->inventory->logMovement(
                        productId: (int) $item['product_id'],
                        variantId: (int) $item['variant_id'],
                        type: 'sale_out',
                        quantity: (float) $item['quantity'],
                        beforeStock: $beforeVariantStock,
                        afterStock: $afterVariantStock,
                        referenceType: 'online_order',
                        referenceId: $orderId,
                    );
                }
            }

            Session::forget('cart');
            Session::forget('cca_payment');

            if ($couponId) {
                $this->coupon->recordUsage($couponId, Auth::id(), $orderId, $couponDiscount);
            }
            if ($loyaltyPointsUsed > 0) {
                $this->loyalty->redeem(Auth::id(), $loyaltyPointsUsed, $orderId);
            }
            if ($advanceUsed > 0) {
                $this->ledger->recordCustomerEntry(
                    userId: Auth::id(),
                    type: 'advance_used',
                    debit: $advanceUsed,
                    credit: 0,
                    refType: 'online_order',
                    refId: $orderId,
                    description: "Advance balance applied to order #{$orderNo}",
                    paymentMethod: 'CCAVENUE'
                );
            }

            DB::commit();

            // Notifications (non-blocking)
            $user = Auth::user();
            $timeSlot = $timeSlotId ? DB::table('time_slots')->where('store_id', $storeId)->where('id', $timeSlotId)->first() : null;
            $deliveryTime = $timeSlot ? "{$timeSlot->min_time} - {$timeSlot->max_time}" : 'as per selected slot';
            $contactInfo = DB::table('settings')->where('store_id', $storeId)->where('key', 'whatsapp_number')->value('value') ?? '';

            try {
                $this->msg91->sendOrderConfirmation(
                    ltrim($user->country_code, '+').$user->phone,
                    $orderNo, $deliveryTime, $contactInfo
                );
            } catch (\Exception $e) {
                Log::warning('CC Avenue: WhatsApp confirmation failed', ['order_no' => $orderNo, 'error' => $e->getMessage()]);
            }

            try {
                $adminPhone = preg_replace('/[^0-9]/', '', $contactInfo ?: '918111950463');
                $deliveryAddress = "{$address->full_address}, {$address->city}, {$address->pincode}";
                if (strlen($deliveryAddress) > 100) {
                    $deliveryAddress = substr($deliveryAddress, 0, 97).'...';
                }
                $this->msg91->sendAdminOrderNotification(
                    $adminPhone, $orderNo,
                    'Rs '.number_format($finalAmount, 2),
                    'Online Payment (CC Avenue)',
                    $deliveryAddress, $deliveryTime,
                    ltrim($user->country_code, '+').' '.$user->phone
                );
            } catch (\Exception $e) {
                Log::warning('CC Avenue: WhatsApp admin notification failed', ['order_no' => $orderNo, 'error' => $e->getMessage()]);
            }

            try {
                $this->firebase->sendOrderNotification(Auth::id(), $orderNo, 'NEW', $finalAmount);
                $this->firebase->sendPaymentNotification(Auth::id(), $orderNo, $finalAmount, 'PAID');
                $this->firebase->sendNewOrderToAdmins($orderNo, $finalAmount, $user->name, 'CCAVENUE', (int) $this->storeId(), (int) $orderId);
            } catch (\Exception $e) {
                Log::warning('CC Avenue: Firebase notification failed', ['order_no' => $orderNo, 'error' => $e->getMessage()]);
            }

            return redirect("/order/confirmation/{$orderNo}");

        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('CC Avenue return/order placement failed', ['error' => $e->getMessage(), 'trace' => $e->getTraceAsString()]);

            return redirect('/checkout')->with('error', 'Payment verified but order placement failed. Please contact support.');
        }
    }

    /**
     * @return array{charge: float, pending: bool, info: ?object, distance_km: ?float, per_km_fee: ?float}
     */
    private function resolveOrderDeliveryCharge(object $address, float $orderSubtotal, int $weightGrams = 0): array
    {
        return DeliveryService::resolveCheckoutDeliveryCharge($address, $orderSubtotal, $weightGrams);
    }

    /**
     * @return array{final_amount: float, delivery_tip_amount: float, delivery_tip_status: string}
     */
    private function applyDeliveryTip(float $finalAmount, mixed $tipInput, string $fulfillmentType): array
    {
        return app(DeliveryTipService::class)->applyToCheckoutTotal($finalAmount, $tipInput, $fulfillmentType);
    }

    /**
     * @return array{delivery_tip_amount: float, delivery_tip_status: string}
     */
    private function deliveryTipOrderFields(array $tipApplied): array
    {
        return app(DeliveryTipService::class)->orderFields($tipApplied['delivery_tip_amount']);
    }

    private function recordDeliveryTip(int $orderId, float $tipAmount, string $paymentMethod): void
    {
        if ($tipAmount <= 0 || ! Auth::check()) {
            return;
        }

        app(DeliveryTipService::class)->recordCheckoutTip(
            $orderId,
            (int) Auth::id(),
            $tipAmount,
            $paymentMethod,
        );
    }
}
