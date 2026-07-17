<?php

use App\Http\Controllers\Api\AdminOrderController;
use App\Http\Controllers\Api\DeliveryBoyAdminController;
use App\Http\Controllers\Api\AiSearchController;
use App\Http\Controllers\Api\AppInfoController;
use App\Http\Controllers\Api\CartController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\CheckoutAuthController;
use App\Http\Controllers\Api\CreditController;
use App\Http\Controllers\Api\DealController;
use App\Http\Controllers\Api\HomeController;
use App\Http\Controllers\Api\OrderController;
use App\Http\Controllers\Api\PosController;
use App\Http\Controllers\Api\ProductController;
use App\Http\Controllers\Api\SubscriptionController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application.
| These routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "api" middleware group.
|
*/

// Public Routes (No Authentication Required)

// App Info
Route::get('/app-info', AppInfoController::class);

// App Settings
Route::get('/settings/payment', function () {
    $storeId = \App\Services\StoreService::currentId();
    $settings = \App\Models\Setting::where('store_id', $storeId)
        ->whereIn('key', ['enable_cod', 'enable_online_payment', 'razorpay_key'])
        ->get()
        ->pluck('value', 'key');

    return response()->json([
        'cod_enabled' => (bool) ($settings['enable_cod'] ?? false),
        'online_payment_enabled' => (bool) ($settings['enable_online_payment'] ?? false),
        'razorpay_key' => $settings['razorpay_key'] ?? '',
    ]);
});

Route::get('/settings/timeslot', function () {
    return response()->json([
        'timeslot_required' => (bool) \App\Models\Setting::get('timeslot_required', '0'),
    ]);
});

// Home Page Data
Route::get('/home', [HomeController::class, 'index']);

// Categories
Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/categories/{id}', [CategoryController::class, 'show']);

// POS - Customer Lookup by Phone
Route::post('/pos/lookup-customer', function (\Illuminate\Http\Request $request) {
    $request->validate([
        'phone' => 'required|string|max:15',
        'country_code' => 'nullable|string|max:5',
    ]);

    $query = \App\Models\User::where('phone', $request->phone)
        ->where('role', 'customer')
        ->where('store_id', \App\Services\StoreService::currentId());

    if ($request->filled('country_code')) {
        $query->where('country_code', $request->country_code);
    }

    $user = $query->select('id', 'name', 'phone', 'country_code', 'email')->first();

    if (! $user) {
        return response()->json(['found' => false]);
    }

    return response()->json([
        'found' => true,
        'user_id' => $user->id,
        'name' => $user->name,
        'phone' => $user->phone,
        'country_code' => $user->country_code,
        'email' => $user->email,
    ]);
});

// Products
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/all', [ProductController::class, 'getAllForPOS']);
Route::get('/products/all-products', [ProductController::class, 'allProducts']);
Route::get('/products/search', [ProductController::class, 'search']);

// AI-powered search
Route::post('/search/ai', [AiSearchController::class, 'search']);
Route::get('/products/{id}', [ProductController::class, 'show']);
Route::get('/products/{id}/reviews', [\App\Http\Controllers\ReviewController::class, 'index']);
Route::get('/products/featured/list', [ProductController::class, 'featured']);
Route::get('/products/popular/list', [ProductController::class, 'popular']);

// Deals
Route::get('/deals', [DealController::class, 'index']);
Route::get('/deals/{id}', [DealController::class, 'show']);

// Authentication
Route::post('/check-phone', [CheckoutAuthController::class, 'checkPhone']);
Route::post('/send-otp', [CheckoutAuthController::class, 'sendOTP']);
Route::post('/verify-otp', [CheckoutAuthController::class, 'verifyOTP']);

// Registration
Route::post('/register/send-otp', [CheckoutAuthController::class, 'sendRegistrationOTP']);
Route::post('/register', [CheckoutAuthController::class, 'register']);

// Delivery Check
Route::get('/check-delivery/{pincode}', [UserController::class, 'checkDelivery']);
Route::get('/check-delivery-state/{state}', [UserController::class, 'checkDeliveryState']);
Route::get('/delivery-mode', [UserController::class, 'getDeliveryMode']);
// Note: /api/delivery-states is served by web.php (AddressController@getDeliveryStates)

// Get available pincodes and time slots
Route::get('/pincodes', [OrderController::class, 'getPinCodes']);
Route::get('/time-slots', [OrderController::class, 'getActiveTimeSlots']);

// Firebase Cloud Messaging (FCM) - Public routes for guest users
Route::post('/fcm/register-token', [\App\Http\Controllers\NotificationController::class, 'registerToken']);
Route::post('/fcm/unregister-token', [\App\Http\Controllers\NotificationController::class, 'unregisterToken']);

// Protected Routes (Require Authentication)
Route::middleware('auth:sanctum')->group(function () {
    // User Auth Check
    Route::get('/me', [UserController::class, 'me']);
    Route::post('/logout', [UserController::class, 'logout']);

    // User Profile
    Route::get('/user/profile', [UserController::class, 'profile']);
    Route::put('/user/profile', [UserController::class, 'updateProfile']);

    // User Addresses
    Route::get('/user/addresses', [UserController::class, 'getAddresses']);
    Route::post('/user/addresses', [UserController::class, 'addAddress']);
    Route::put('/user/addresses/{id}', [UserController::class, 'updateAddress']);
    Route::delete('/user/addresses/{id}', [UserController::class, 'deleteAddress']);

    // Wishlist
    Route::get('/wishlist', [UserController::class, 'getWishlist']);
    Route::post('/wishlist/toggle', [UserController::class, 'toggleWishlist']);

    // Product Reviews
    Route::post('/products/{id}/reviews', [\App\Http\Controllers\ReviewController::class, 'store']);

    // Loyalty Points
    Route::get('/loyalty/balance', function () {
        $loyalty = app(\App\Services\LoyaltyService::class)->account(Auth::id());

        return response()->json([
            'balance' => $loyalty->balance,
            'total_earned' => $loyalty->total_earned,
            'total_redeemed' => $loyalty->total_redeemed,
        ]);
    });
    Route::get('/loyalty/transactions', function (\Illuminate\Http\Request $request) {
        $transactions = \App\Models\LoyaltyTransaction::where('user_id', Auth::id())
            ->orderByDesc('created_at')
            ->paginate(20);

        return response()->json($transactions);
    });

    // Cart Management
    Route::get('/cart', [CartController::class, 'index']);
    Route::post('/cart/add', [CartController::class, 'addToCart']);
    Route::post('/cart/validate', [CartController::class, 'validateCart']);
    Route::put('/cart/{id}', [CartController::class, 'updateCart']);
    Route::delete('/cart/{id}', [CartController::class, 'removeFromCart']);
    Route::delete('/cart', [CartController::class, 'clearCart']);
    Route::get('/cart/count', [CartController::class, 'getCartCount']);

    // Orders
    Route::get('/checkout/options', [OrderController::class, 'checkoutOptions']);
    Route::post('/checkout/preview', [OrderController::class, 'checkoutPreview']);
    Route::post('/orders', [OrderController::class, 'placeOrder']);
    Route::get('/orders', [OrderController::class, 'getOrders']);
    Route::get('/orders/{id}/tracking', [OrderController::class, 'trackOrder'])->whereNumber('id');
    Route::get('/orders/{id}/tracking/realtime-config', [OrderController::class, 'trackingRealtimeConfig'])->whereNumber('id');
    Route::get('/orders/{id}/delivery-otp', [OrderController::class, 'getDeliveryOtp'])->whereNumber('id');
    Route::post('/orders/{id}/rider-rating', [OrderController::class, 'submitRiderRating'])->whereNumber('id');
    Route::get('/orders/{id}/rider-rating', [OrderController::class, 'getRiderRating'])->whereNumber('id');
    Route::get('/orders/{orderNo}', [OrderController::class, 'getOrderDetails']);
    Route::post('/orders/{orderNo}/cancel', [OrderController::class, 'cancelOrder']);
    Route::post('/orders/{orderNo}/return', [OrderController::class, 'requestReturn']);
    Route::get('/orders/{orderNo}/return', [OrderController::class, 'getReturnStatus']);

    // Product Availability & Courier Info
    Route::post('/products/check-availability', [OrderController::class, 'checkProductsAvailability']);
    Route::get('/delivery/courier-info', [OrderController::class, 'getCourierInfo']);

    // Payment - Razorpay
    Route::get('/razorpay/key', [OrderController::class, 'getRazorpayKey']);
    Route::post('/razorpay/create-order', [OrderController::class, 'createRazorpayOrder']);
    Route::post('/razorpay/verify-payment', [OrderController::class, 'verifyRazorpayPayment']);

    // Payment settings
    Route::get('/settings/payment-methods', function () {
        $storeId = \App\Services\StoreService::currentId();
        $settings = \App\Models\Setting::where('store_id', $storeId)
            ->whereIn('key', ['enable_cod', 'enable_online_payment', 'enable_wallet'])
            ->get()
            ->pluck('value', 'key');

        return response()->json([
            'cod' => (bool) ($settings['enable_cod'] ?? false),
            'razorpay' => (bool) ($settings['enable_online_payment'] ?? false),
            'wallet' => (bool) ($settings['enable_wallet'] ?? false),
        ]);
    });

    // Firebase Cloud Messaging (FCM) - Authenticated user routes
    Route::post('/fcm/register', [\App\Http\Controllers\NotificationController::class, 'registerAuthenticatedToken']);
    Route::get('/fcm/devices', [\App\Http\Controllers\NotificationController::class, 'getUserDevices']);
    Route::delete('/fcm/devices/{id}', [\App\Http\Controllers\NotificationController::class, 'removeDevice']);
    Route::post('/fcm/test', [\App\Http\Controllers\NotificationController::class, 'sendTest']);

    // POS API
    Route::prefix('pos')->name('api.pos.')->group(function () {
        Route::get('products', [PosController::class, 'products'])->name('products');
        Route::get('customer-lookup', [PosController::class, 'customerLookup'])->name('customer-lookup');
        Route::post('order', [PosController::class, 'placeOrder'])->name('order');
        Route::get('recent-orders', [PosController::class, 'recentOrders'])->name('recent-orders');
    });

});

// Admin API Routes (Sanctum Authentication)
Route::middleware('auth:sanctum')->prefix('admin')->group(function () {
    // Subscription Management
    Route::get('/subscription/current', [SubscriptionController::class, 'current']);
    Route::get('/subscription/plans', [SubscriptionController::class, 'plans']);
    Route::post('/subscription/create-order', [SubscriptionController::class, 'createOrder']);
    Route::post('/subscription/verify-payment', [SubscriptionController::class, 'verifyPayment']);

    // Credit Management
    Route::get('/credits/balance', [CreditController::class, 'balance']);
    Route::get('/credits/history', [CreditController::class, 'history']);
    Route::post('/credits/create-order', [CreditController::class, 'createOrder']);
    Route::post('/credits/verify-payment', [CreditController::class, 'verifyPayment']);

    Route::get('/razorpay/admin-key', [OrderController::class, 'getAdminRazorpayKey']);
});

// Admin Order Management API (Sanctum + admin role)
Route::middleware(['auth:sanctum', 'admin'])->prefix('admin')->group(function () {
    // Order listing & detail
    Route::get('orders', [AdminOrderController::class, 'index']);
    Route::get('orders/{id}', [AdminOrderController::class, 'show']);

    // Status update & delete
    Route::put('orders/{id}/status', [AdminOrderController::class, 'updateStatus']);
    Route::delete('orders/{id}', [AdminOrderController::class, 'destroy']);

    // Manual WhatsApp-only notification triggers (no DB status change)
    Route::post('orders/{id}/notify-picked-up', [AdminOrderController::class, 'notifyPickedUp']);
    Route::post('orders/{id}/notify-arriving-early', [AdminOrderController::class, 'notifyArrivingEarly']);
    Route::post('orders/{id}/notify-delivery-delayed', [AdminOrderController::class, 'notifyDeliveryDelayed']);
    Route::post('orders/{id}/notify-cod-to-prepaid', [AdminOrderController::class, 'notifyCodToPrepaid']);

    // Delivery partner management
    Route::get('delivery-boys', [DeliveryBoyAdminController::class, 'listDeliveryBoys']);
    Route::post('orders/{id}/assign-rider', [DeliveryBoyAdminController::class, 'assignRider']);
    Route::delete('orders/{id}/assignment', [DeliveryBoyAdminController::class, 'unassignRider']);
    Route::get('delivery-documents', [DeliveryBoyAdminController::class, 'pendingDocuments']);
    Route::put('delivery-documents/{riderId}', [DeliveryBoyAdminController::class, 'reviewDocuments']);
    Route::put('delivery-boys/{riderId}/unblock', [DeliveryBoyAdminController::class, 'unblockRider']);
});
