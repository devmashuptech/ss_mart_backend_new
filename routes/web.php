<?php

use App\Http\Controllers\CartController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\DealController;
use App\Http\Controllers\ProductController;
use App\Models\Layout;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Session;
use Inertia\Inertia;

// Helper to get the active layout slug for the current store (cached per request)
if (! function_exists('activeLayout')) {
    function activeLayout(): string
    {
        static $slug = null;
        if ($slug === null) {
            $storeId = \App\Services\StoreService::currentId();
            $layoutId = \Illuminate\Support\Facades\DB::table('store_layout_settings')
                ->where('store_id', $storeId)
                ->where('is_active', true)
                ->value('layout_id');
            $slug = $layoutId
                ? (\Illuminate\Support\Facades\DB::table('layouts')->where('id', $layoutId)->value('slug') ?? 'general')
                : 'general';
        }

        return $slug;
    }
}

// Helper that resolves a layout page path, falling back to general if not implemented.
if (! function_exists('layoutPage')) {
    function layoutPage(string $page): string
    {
        $slug = activeLayout();
        if ($slug === 'general') {
            return "layouts/general/{$page}";
        }
        $file = resource_path("js/pages/layouts/{$slug}/{$page}.tsx");

        return file_exists($file)
            ? "layouts/{$slug}/{$page}"
            : "layouts/general/{$page}";
    }
}

// Helper function to get cart count
if (! function_exists('getCartCount')) {
    function getCartCount()
    {
        $cart = Session::get('cart', []);

        return count($cart);
    }
}

Route::get('/', function () {
    $storeId = \App\Services\StoreService::currentId();

    // Fetch active banners
    $banners = DB::table('banners')
        ->where('store_id', $storeId)
        ->where('status', 1)
        ->orderBy('id', 'desc')
        ->limit(5)
        ->get();

    // Fetch all categories
    $categories = DB::table('category')
        ->where('store_id', $storeId)
        ->limit(12)
        ->get();

    // Fetch featured products (manually marked as featured / popular)
    $featuredCount = (int) (\App\Models\Setting::get('featured_products_count', 8));
    $featuredCount = max(1, min(50, $featuredCount));
    $featuredProducts = DB::table('product')
        ->where('store_id', $storeId)
        ->where('status', 1)
        ->where('featured', 1)
        ->orderBy('id', 'desc')
        ->limit($featuredCount)
        ->get();

    // Fetch popular products (by popularity score)
    $popularProducts = DB::table('product')
        ->where('store_id', $storeId)
        ->where('status', 1)
        ->where('popularity_score', '>', 0)
        ->orderBy('popularity_score', 'desc')
        ->orderBy('id', 'desc')
        ->limit(10)
        ->get();

    // Fetch active deals (up to 6 for home section)
    $now = now();
    $activeDeals = DB::table('deals')
        ->where('store_id', $storeId)
        ->where('is_active', true)
        ->where(function ($q) use ($now) {
            $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now);
        })
        ->where(function ($q) use ($now) {
            $q->whereNull('ends_at')->orWhere('ends_at', '>', $now);
        })
        ->orderByDesc('priority')
        ->limit(6)
        ->get()
        ->map(function ($deal) {
            $deal->image_url = $deal->image ?? null;
            $deal->product_count = DB::table('deal_products')->where('deal_id', $deal->id)->count();
            $deal->category_count = DB::table('deal_categories')->where('deal_id', $deal->id)->count();

            // Preview image: deal banner first, then first linked product image
            if (! $deal->image_url) {
                $firstProductImg = null;
                if ($deal->scope === 'product' || $deal->scope === 'bundle') {
                    $pid = DB::table('deal_products')->where('deal_id', $deal->id)->value('product_id');
                    if ($pid) {
                        $firstProductImg = DB::table('product')->where('id', $pid)->value('pimg');
                    }
                } elseif ($deal->scope === 'category') {
                    $cid = DB::table('deal_categories')->where('deal_id', $deal->id)->value('category_id');
                    if ($cid) {
                        $firstProductImg = DB::table('product')->where('cid', $cid)->where('status', 1)->value('pimg');
                    }
                }
                $deal->preview_image = $firstProductImg
                    ? (str_starts_with($firstProductImg, 'http') ? $firstProductImg : url($firstProductImg))
                    : null;
            } else {
                $deal->preview_image = $deal->image_url;
            }

            return $deal;
        });

    $wishlistIds = Auth::check()
        ? DB::table('wishlists')->where('user_id', Auth::id())->pluck('product_id')->toArray()
        : [];

    return Inertia::render(layoutPage('Home'), [
        'cartCount' => getCartCount(),
        'banners' => $banners,
        'categories' => $categories,
        'featuredProducts' => $featuredProducts,
        'popularProducts' => $popularProducts,
        'activeDeals' => $activeDeals,
        'wishlistIds' => $wishlistIds,
    ]);
})->name('home');

Route::get('/deals', [DealController::class, 'index'])->name('deals.index');
Route::get('/deals/{id}', [DealController::class, 'show'])->name('deals.show');

Route::get('/category', function () {
    $storeId = \App\Services\StoreService::currentId();
    $categories = DB::table('category')
        ->where('store_id', $storeId)
        ->orderBy('catname')
        ->get()
        ->map(function ($category) use ($storeId) {
            $category->product_count = DB::table('product')
                ->where('store_id', $storeId)
                ->where('cid', $category->id)
                ->where('status', 1)
                ->count();

            return $category;
        });

    return Inertia::render('layouts/'.activeLayout().'/Categories/Index', [
        'categories' => $categories,
        'cartCount' => getCartCount(),
    ]);
})->name('categories.index');

Route::get('/category/{id}', [CategoryController::class, 'show'])->name('category.show');
Route::get('/category/{categoryId}/subcategory/{subcategoryId}', [CategoryController::class, 'subcategory'])->name('category.subcategory');
Route::get('/products', [ProductController::class, 'index'])->name('products.index');
Route::get('/products/featured', function () {
    $storeId = \App\Services\StoreService::currentId();
    $wishlistIds = Auth::check()
        ? DB::table('wishlists')->where('user_id', Auth::id())->pluck('product_id')->toArray()
        : [];

    $products = DB::table('product')
        ->where('store_id', $storeId)
        ->where('status', 1)
        ->where('featured', 1)
        ->orderByDesc('id')
        ->paginate(24);

    return Inertia::render('layouts/'.activeLayout().'/Products/Featured', [
        'products' => $products,
        'cartCount' => getCartCount(),
        'wishlistIds' => $wishlistIds,
    ]);
})->name('products.featured');
Route::get('/product/{id}', [ProductController::class, 'show'])->name('product.show');

// Cart routes
Route::get('/cart', function () {
    $storeId = \App\Services\StoreService::currentId();
    // Fetch active banners
    $banners = DB::table('banners')
        ->where('store_id', $storeId)
        ->where('status', 1)
        ->orderBy('id', 'desc')
        ->limit(5)
        ->get();

    $customDeliveryChargeMode = \App\Services\DeliveryService::isRiderDeliveryActive();

    return Inertia::render('layouts/'.activeLayout().'/Cart/Index', [
        'cartCount' => getCartCount(),
        'banners' => $banners,
        'custom_delivery_charge_mode' => $customDeliveryChargeMode,
    ]);
})->name('cart.show');
Route::get('/api/cart', [CartController::class, 'index'])->name('cart.index');
Route::post('/cart/add', [CartController::class, 'add'])->name('cart.add');
Route::post('/cart/update', [CartController::class, 'update'])->name('cart.update');
Route::delete('/cart/remove', [CartController::class, 'remove'])->name('cart.remove');
Route::delete('/cart/clear', [CartController::class, 'clear'])->name('cart.clear');
Route::get('/cart/count', [CartController::class, 'count'])->name('cart.count');

// Checkout routes
Route::get('/checkout', [\App\Http\Controllers\CheckoutController::class, 'index'])->name('checkout.index');
Route::post('/checkout/check-pincode', [\App\Http\Controllers\CheckoutController::class, 'checkPincode'])->name('checkout.check.pincode');
Route::post('/checkout/apply-coupon', [\App\Http\Controllers\CheckoutController::class, 'applyCoupon'])->name('checkout.apply.coupon');
Route::post('/checkout/preview', [\App\Http\Controllers\CheckoutController::class, 'preview'])->middleware('auth')->name('checkout.preview');
Route::post('/checkout/place-order', [\App\Http\Controllers\CheckoutController::class, 'placeOrder'])->name('checkout.place');
Route::post('/checkout/create-razorpay-order', [\App\Http\Controllers\CheckoutController::class, 'createRazorpayOrder'])->name('checkout.razorpay.create');
Route::post('/checkout/verify-razorpay-payment', [\App\Http\Controllers\CheckoutController::class, 'verifyRazorpayPayment'])->name('checkout.razorpay.verify');
Route::post('/checkout/create-cashfree-order', [\App\Http\Controllers\CheckoutController::class, 'createCashfreeOrder'])->name('checkout.cashfree.create');
Route::get('/checkout/cashfree-return', [\App\Http\Controllers\CheckoutController::class, 'cashfreeReturn'])->name('checkout.cashfree.return');
Route::post('/checkout/create-ccavenue-order', [\App\Http\Controllers\CheckoutController::class, 'createCcavenueOrder'])->name('checkout.ccavenue.create');
Route::post('/checkout/ccavenue-return', [\App\Http\Controllers\CheckoutController::class, 'ccavenueReturn'])->name('checkout.ccavenue.return');

// Checkout OTP verification routes
Route::post('/checkout/check-phone', [\App\Http\Controllers\CheckoutOTPController::class, 'checkPhone'])->name('checkout.check.phone');
Route::post('/checkout/send-otp', [\App\Http\Controllers\CheckoutOTPController::class, 'sendCheckoutOTP'])->name('checkout.send.otp');
Route::post('/checkout/verify-otp', [\App\Http\Controllers\CheckoutOTPController::class, 'verifyOTP'])->name('checkout.verify.otp');
Route::post('/checkout/complete-registration', [\App\Http\Controllers\CheckoutOTPController::class, 'completeRegistration'])->name('checkout.complete.registration');
Route::post('/checkout/verify-and-register', [\App\Http\Controllers\CheckoutOTPController::class, 'verifyAndRegister'])->name('checkout.verify.register');

// Product reviews (web)
Route::get('/products/{id}/reviews', [\App\Http\Controllers\ReviewController::class, 'index'])->name('reviews.index');
Route::middleware(['auth'])->group(function () {
    Route::post('/products/{id}/reviews', [\App\Http\Controllers\ReviewController::class, 'store'])->name('reviews.store');
});

// Address management routes (for checkout)
Route::get('/api/delivery-pincodes', [\App\Http\Controllers\AddressController::class, 'getDeliveryPincodes'])->name('delivery.pincodes');
Route::get('/api/delivery-states', [\App\Http\Controllers\AddressController::class, 'getDeliveryStates'])->name('delivery.states');
Route::middleware(['auth'])->group(function () {
    Route::post('/address/add', [\App\Http\Controllers\AddressController::class, 'store'])->name('address.store');
    Route::post('/address/{id}/update', [\App\Http\Controllers\AddressController::class, 'update'])->name('address.update');
    Route::post('/address/{id}/set-default', [\App\Http\Controllers\AddressController::class, 'setDefault'])->name('address.set.default');
});

// Password setup routes (for users who want traditional login)
Route::post('/user/setup-password', [\App\Http\Controllers\CheckoutOTPController::class, 'setupPassword'])->middleware('auth')->name('user.setup.password');

// Password setup pages
Route::get('/set-password', function () {
    if (! Auth::check() || Auth::user()?->password) {
        return redirect('/');
    }

    return Inertia::render('Auth/SetPassword', [
        'cartCount' => getCartCount(),
    ]);
})->middleware('auth')->name('set.password.page');

Route::get('/password-setup', function () {
    return Inertia::render('Auth/PasswordSetup', [
        'cartCount' => getCartCount(),
    ]);
})->name('password.setup.page');

// Customer profile routes (protected)
Route::middleware(['auth'])->group(function () {
    Route::get('/customer/profile', [CustomerController::class, 'profile'])->name('customer.profile');
    Route::get('/customer/loyalty', [CustomerController::class, 'loyalty'])->name('customer.loyalty');
    Route::post('/customer/profile/update', [CustomerController::class, 'updateProfile'])->name('customer.profile.update');
    Route::post('/customer/validate-pincode', [CustomerController::class, 'validatePincode'])->name('customer.validate.pincode');
    Route::post('/customer/address/add', [CustomerController::class, 'addAddress'])->name('customer.address.add');
    Route::post('/customer/address/{id}/update', [CustomerController::class, 'updateAddress'])->name('customer.address.update');
    Route::delete('/customer/address/{id}/delete', [CustomerController::class, 'deleteAddress'])->name('customer.address.delete');
    Route::post('/customer/address/{id}/set-default', [CustomerController::class, 'setDefaultAddress'])->name('customer.address.setDefault');
    Route::get('/customer/orders/{id}/tracking/realtime-config', [CustomerController::class, 'trackingRealtimeConfig'])
        ->whereNumber('id')
        ->name('customer.order.tracking.config');
    Route::get('/customer/orders/{id}/tracking', [CustomerController::class, 'trackOrder'])
        ->whereNumber('id')
        ->name('customer.order.tracking');
    Route::get('/customer/orders/{id}/delivery-otp', [CustomerController::class, 'getDeliveryOtp'])
        ->whereNumber('id')
        ->name('customer.order.delivery-otp');
    Route::post('/customer/wishlist/toggle', [CustomerController::class, 'toggleWishlist'])->name('customer.wishlist.toggle');
    Route::get('/customer/order/{orderNo}', [CustomerController::class, 'getOrderDetails'])->name('customer.order.details');
    Route::patch('/customer/orders/{orderNo}/cancel', [CustomerController::class, 'cancelOrder'])->name('customer.order.cancel');
    Route::post('/customer/orders/{orderNo}/return', [CustomerController::class, 'requestReturn'])->name('customer.order.return');
    Route::get('/customer/orders/{orderNo}/return', [CustomerController::class, 'getReturnStatus'])->name('customer.order.return.status');
});

// Referral link — store code in session and redirect to home
Route::get('/ref/{code}', function ($code) {
    session(['referral_code_prefill' => strtoupper(trim($code))]);
    return redirect('/');
})->name('referral.link');

// Order confirmation
Route::get('/order/confirmation/{orderNo}', function ($orderNo) {
    $order = DB::table('online_orders')
        ->where('order_no', $orderNo)
        ->first(['total_amount', 'delivery_charge', 'delivery_tip_amount']);

    return Inertia::render('layouts/'.activeLayout().'/Order/Confirmation', [
        'orderNo'        => $orderNo,
        'cartCount'      => count(Session::get('cart', [])),
        'orderTotal'     => $order ? (float) $order->total_amount : 0,
        'deliveryCharge' => $order ? (float) $order->delivery_charge : 0,
        'deliveryTip'    => $order ? (float) ($order->delivery_tip_amount ?? 0) : 0,
    ]);
})->name('order.confirmation');

Route::get('/verify/rider/{token}', [\App\Http\Controllers\RiderIdCardVerifyController::class, 'show'])
    ->name('rider-id.verify');

// Static pages
Route::get('/about-us', function () {
    $setting = \App\Models\WebSetting::where('key', 'about_us')->where('is_active', true)->first();

    return Inertia::render('shared/AboutUs', [
        'cartCount' => getCartCount(),
        'content' => $setting?->content ?? '<p>Content coming soon...</p>',
        'title' => $setting?->title ?? 'About Us',
    ]);
})->name('about-us');

Route::get('/contact-us', function () {
    $setting = \App\Models\WebSetting::where('key', 'contact_us')->where('is_active', true)->first();

    return Inertia::render('shared/ContactUs', [
        'cartCount' => getCartCount(),
        'content' => $setting?->content ?? '<p>Content coming soon...</p>',
        'title' => $setting?->title ?? 'Contact Us',
    ]);
})->name('contact-us');

Route::get('/policies', function () {
    $setting = \App\Models\WebSetting::where('key', 'policies')->where('is_active', true)->first();

    return Inertia::render('shared/Policies', [
        'cartCount' => getCartCount(),
        'content' => $setting?->content ?? '<p>Content coming soon...</p>',
        'title' => $setting?->title ?? 'Policies',
    ]);
})->name('policies');

Route::get('/privacy-policy', function () {
    $setting = \App\Models\WebSetting::where('key', 'privacy_policy')->where('is_active', true)->first();

    return Inertia::render('shared/PrivacyPolicy', [
        'cartCount' => getCartCount(),
        'content' => $setting?->content ?? '<p>Content coming soon...</p>',
        'title' => $setting?->title ?? 'Privacy Policy',
    ]);
})->name('privacy-policy');

Route::get('/terms-and-conditions', function () {
    $setting = \App\Models\WebSetting::where('key', 'terms_conditions')->where('is_active', true)->first();

    return Inertia::render('shared/TermsAndConditions', [
        'cartCount' => getCartCount(),
        'content' => $setting?->content ?? '<p>Content coming soon...</p>',
        'title' => $setting?->title ?? 'Terms & Conditions',
    ]);
})->name('terms-and-conditions');

Route::get('/refund-policy', function () {
    $setting = \App\Models\WebSetting::where('key', 'refund_policy')->where('is_active', true)->first();

    return Inertia::render('shared/RefundPolicy', [
        'cartCount' => getCartCount(),
        'content' => $setting?->content ?? '<p>Content coming soon...</p>',
        'title' => $setting?->title ?? 'Refund Policy',
    ]);
})->name('refund-policy');

Route::get('/cancellation-policy', function () {
    $setting = \App\Models\WebSetting::where('key', 'cancellation_policy')->where('is_active', true)->first();

    return Inertia::render('shared/CancellationPolicy', [
        'cartCount' => getCartCount(),
        'content' => $setting?->content ?? '<p>Content coming soon...</p>',
        'title' => $setting?->title ?? 'Cancellation Policy',
    ]);
})->name('cancellation-policy');

// Dynamic web setting pages (custom pages created via admin)
Route::get('/{slug}', function ($slug) {
    try {
        $setting = \App\Models\WebSetting::where('slug', $slug)->where('is_active', true)->first();
    } catch (\Exception $e) {
        abort(404);
    }

    if (! $setting) {
        abort(404);
    }

    return Inertia::render('shared/WebPage', [
        'cartCount' => getCartCount(),
        'content' => $setting->content,
        'title' => $setting->title,
    ]);
})->where('slug', '(?!install$|setup$)[a-zA-Z0-9\-_]+')->name('web-page.show');

// Firebase Cloud Messaging (FCM) Notifications - Web Routes for Session Auth
Route::middleware('auth')->group(function () {
    Route::post('/fcm/register-token', [\App\Http\Controllers\NotificationController::class, 'registerToken'])->name('fcm.register');
    Route::post('/fcm/unregister-token', [\App\Http\Controllers\NotificationController::class, 'unregisterToken'])->name('fcm.unregister');
    Route::get('/fcm/devices', [\App\Http\Controllers\NotificationController::class, 'getUserDevices'])->name('fcm.devices');
    Route::delete('/fcm/devices/{id}', [\App\Http\Controllers\NotificationController::class, 'removeDevice'])->name('fcm.remove');
    Route::post('/fcm/test', [\App\Http\Controllers\NotificationController::class, 'sendTest'])->name('fcm.test');
});

require __DIR__.'/admin.php';
require __DIR__.'/settings.php';

// ─── AI Chatbot (public, rate-limited) ────────────────────────────────
Route::post('/chatbot/message', [\App\Http\Controllers\ChatbotController::class, 'message'])
    ->middleware('throttle:30,1')
    ->name('chatbot.message');
