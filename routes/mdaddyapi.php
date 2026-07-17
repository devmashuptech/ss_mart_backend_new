<?php

use App\Http\Controllers\Mdaddy\AuthController;
use App\Http\Controllers\Mdaddy\BrandController;
use App\Http\Controllers\Mdaddy\CategoryController;
use App\Http\Controllers\Mdaddy\CustomerController;
use App\Http\Controllers\Mdaddy\CustomerDueController;
use App\Http\Controllers\Mdaddy\DeliveryController;
use App\Http\Controllers\Mdaddy\DashboardController;
use App\Http\Controllers\Mdaddy\ExpenseController;
use App\Http\Controllers\Mdaddy\GstController;
use App\Http\Controllers\Mdaddy\InventoryController;
use App\Http\Controllers\Mdaddy\PartyController;
use App\Http\Controllers\Mdaddy\PosController;
use App\Http\Controllers\Mdaddy\PurchaseController;
use App\Http\Controllers\Mdaddy\ReportController;
use App\Http\Controllers\Mdaddy\StaffController;
use App\Http\Controllers\Mdaddy\StoreController;
use App\Http\Controllers\Mdaddy\SubscriptionController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MDaddy Handheld Device API Routes
|--------------------------------------------------------------------------
|
| Routes for the MDaddy Flutter app used by store staff on handheld devices.
| All routes are prefixed with /mdaddy and versioned at /v1.
|
| Authentication uses Laravel Sanctum tokens persisted inside the device.
| Public routes (no token needed): login
| Protected routes: everything else (require sanctum token via Bearer header)
|
*/

Route::prefix('mdaddy/v1')->name('mdaddy.')->group(function () {

    // ── Public ─────────────────────────────────────────────────────────────
    Route::prefix('auth')->name('auth.')->group(function () {
        Route::post('login', [AuthController::class, 'login'])->name('login');
        Route::post('register/send-otp', [AuthController::class, 'sendRegistrationOtp'])->name('register.send-otp');
        Route::post('register/verify-otp', [AuthController::class, 'verifyRegistrationOtp'])->name('register.verify-otp');
        Route::post('register', [AuthController::class, 'register'])->name('register');
        Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->name('forgot-password');
        Route::post('reset-password', [AuthController::class, 'resetPassword'])->name('reset-password');
    });

    // ── Protected (valid Sanctum token required) ────────────────────────────
    Route::middleware('auth:sanctum')->group(function () {

        // Auth / session
        Route::prefix('auth')->name('auth.')->group(function () {
            Route::post('logout', [AuthController::class, 'logout'])->name('logout');
            Route::get('me', [AuthController::class, 'me'])->name('me');
            Route::post('change-password', [AuthController::class, 'changePassword'])->name('change-password');
            Route::get('profile', [AuthController::class, 'profile'])->name('profile');
            Route::put('profile', [AuthController::class, 'updateProfile'])->name('profile.update');
        });

        // Dashboard
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
        Route::get('dashboard/sample', [DashboardController::class, 'sampleIndex'])->name('dashboard.sample');

        // POS
        Route::prefix('pos')->name('pos.')->group(function () {
            Route::get('products', [PosController::class, 'products'])->name('products');
            Route::get('customer-lookup', [PosController::class, 'customerLookup'])->name('customer-lookup');
            Route::post('order', [PosController::class, 'placeOrder'])->name('order');
            Route::get('recent-orders', [PosController::class, 'recentOrders'])->name('recent-orders');
            Route::get('orders', [PosController::class, 'listOrders'])->name('orders.index');
            Route::get('orders/{id}', [PosController::class, 'showOrder'])->name('orders.show');
            Route::put('orders/{id}/status', [PosController::class, 'updateOrderStatus'])->name('orders.status');
            Route::post('orders/{id}/payment', [PosController::class, 'recordPayment'])->name('orders.payment');
            Route::post('orders/{id}/return', [PosController::class, 'returnOrder'])->name('orders.return');
            Route::post('orders/{id}/refund', [PosController::class, 'refundOrder'])->name('orders.refund');
            // Razorpay
            Route::post('razorpay/create-order', [PosController::class, 'createRazorpayOrder'])->name('razorpay.create-order');
            Route::post('razorpay/verify-payment', [PosController::class, 'verifyRazorpayPayment'])->name('razorpay.verify-payment');

            // Product variants for POS selection
            Route::get('products/{productId}/variants', [PosController::class, 'getProductVariantsForPos'])->name('products.variants');
        });

        // Inventory — products + variants + attributes + image + stock adjustments + movements
        Route::prefix('inventory')->name('inventory.')->group(function () {
            Route::get('categories', [InventoryController::class, 'categories'])->name('categories');
            // Category management
            Route::post('categories', [CategoryController::class, 'storeCategory'])->name('categories.store');
            Route::put('categories/{id}', [CategoryController::class, 'updateCategory'])->name('categories.update');
            Route::delete('categories/{id}', [CategoryController::class, 'destroyCategory'])->name('categories.destroy');
            Route::post('categories/{id}/image', [CategoryController::class, 'uploadCategoryImage'])->name('categories.image');
            // Subcategory management
            Route::get('subcategories', [CategoryController::class, 'indexSubcategories'])->name('subcategories.index');
            Route::post('subcategories', [CategoryController::class, 'storeSubcategory'])->name('subcategories.store');
            Route::put('subcategories/{id}', [CategoryController::class, 'updateSubcategory'])->name('subcategories.update');
            Route::delete('subcategories/{id}', [CategoryController::class, 'destroySubcategory'])->name('subcategories.destroy');
            Route::post('subcategories/{id}/image', [CategoryController::class, 'uploadSubcategoryImage'])->name('subcategories.image');

            // Attributes management
            Route::get('attributes', [PosController::class, 'listAttributes'])->name('attributes.index');
            Route::post('attributes', [PosController::class, 'createAttribute'])->name('attributes.store');
            Route::put('attributes/{id}', [PosController::class, 'updateAttribute'])->name('attributes.update');
            Route::delete('attributes/{id}', [PosController::class, 'deleteAttribute'])->name('attributes.destroy');

            // ↓ static sub-paths must come before {id} wildcard
            Route::get('products/all', [InventoryController::class, 'allProducts'])->name('products.all');
            Route::get('products/search', [InventoryController::class, 'searchProducts'])->name('products.search');
            Route::post('products/bulk-upload', [InventoryController::class, 'bulkUpload'])->name('products.bulk-upload');
            Route::get('products', [InventoryController::class, 'products'])->name('products');
            Route::post('products', [InventoryController::class, 'storeProduct'])->name('products.store');
            Route::get('products/{id}', [InventoryController::class, 'showProduct'])->name('products.show');
            Route::put('products/{id}', [InventoryController::class, 'updateProduct'])->name('products.update');
            Route::delete('products/{id}', [InventoryController::class, 'destroyProduct'])->name('products.destroy');
            Route::patch('products/{id}/toggle-status', [InventoryController::class, 'toggleProductStatus'])->name('products.toggle-status');
            Route::post('products/{id}/image', [InventoryController::class, 'uploadProductImage'])->name('products.image');
            // Variant CRUD
            Route::post('products/{id}/variants', [InventoryController::class, 'storeVariant'])->name('products.variants.store');
            Route::put('products/{id}/variants/{variantId}', [InventoryController::class, 'updateVariant'])->name('products.variants.update');
            Route::delete('products/{id}/variants/{variantId}', [InventoryController::class, 'destroyVariant'])->name('products.variants.destroy');
            Route::post('adjustment', [InventoryController::class, 'adjust'])->name('adjustment');
            Route::get('movements', [InventoryController::class, 'movements'])->name('movements');
        });

        // Brands
        Route::prefix('brands')->name('brands.')->group(function () {
            Route::get('/', [BrandController::class, 'index'])->name('index');
            Route::post('/', [BrandController::class, 'store'])->name('store');
            Route::get('{id}', [BrandController::class, 'show'])->name('show');
            Route::put('{id}', [BrandController::class, 'update'])->name('update');
            Route::delete('{id}', [BrandController::class, 'destroy'])->name('destroy');
        });

        // Expenses
        Route::prefix('expenses')->name('expenses.')->group(function () {
            Route::get('categories', [ExpenseController::class, 'categories'])->name('categories');
            Route::get('/', [ExpenseController::class, 'index'])->name('index');
            Route::post('/', [ExpenseController::class, 'store'])->name('store');
            Route::get('{id}', [ExpenseController::class, 'show'])->name('show');
            Route::put('{id}', [ExpenseController::class, 'update'])->name('update');
            Route::delete('{id}', [ExpenseController::class, 'destroy'])->name('destroy');
        });

        // Parties / Suppliers / Customers
        Route::prefix('parties')->name('parties.')->group(function () {
            Route::get('suppliers', [PartyController::class, 'suppliers'])->name('suppliers'); // dropdown
            Route::get('dues', [PartyController::class, 'dues'])->name('dues'); // dues summary — before {id}
            Route::get('/', [PartyController::class, 'index'])->name('index');
            Route::post('/', [PartyController::class, 'store'])->name('store');
            Route::get('{id}', [PartyController::class, 'show'])->name('show');
            Route::put('{id}', [PartyController::class, 'update'])->name('update');
            Route::delete('{id}', [PartyController::class, 'destroy'])->name('destroy');
            Route::get('{id}/purchases', [PartyController::class, 'purchases'])->name('purchases');
        });

        // Purchases
        Route::prefix('purchases')->name('purchases.')->group(function () {
            Route::get('returns', [PurchaseController::class, 'returns'])->name('returns'); // before {id}
            Route::get('/', [PurchaseController::class, 'index'])->name('index');
            Route::post('/', [PurchaseController::class, 'store'])->name('store');
            Route::get('{id}', [PurchaseController::class, 'show'])->name('show');
            Route::put('{id}', [PurchaseController::class, 'update'])->name('update');
            Route::post('{id}/payment', [PurchaseController::class, 'recordPayment'])->name('payment');
            Route::post('{id}/returns', [PurchaseController::class, 'storeReturn'])->name('returns.store');
        });

        // Store settings
        Route::get('store/settings', [StoreController::class, 'settings'])->name('store.settings');
        Route::put('store/settings', [StoreController::class, 'updateSettings'])->name('store.settings.update');
        Route::patch('store/upi-id', [StoreController::class, 'updateUpiId'])->name('store.upi-id.update');
        Route::get('razorpay/keys', [StoreController::class, 'getRazorpayKeys'])->name('razorpay.keys');
        Route::put('razorpay/keys', [StoreController::class, 'updateRazorpayKeys'])->name('razorpay.keys.update');

        // Staff management (owner / super-admin only — enforced in controller)
        Route::prefix('staff')->name('staff.')->group(function () {
            Route::get('/', [StaffController::class, 'index'])->name('index');
            Route::post('/', [StaffController::class, 'store'])->name('store');
            Route::put('{id}', [StaffController::class, 'update'])->name('update');
            Route::delete('{id}', [StaffController::class, 'destroy'])->name('destroy');
            Route::post('{id}/toggle-active', [StaffController::class, 'toggleActive'])->name('toggle-active');
        });

        // GST rate lookup (for product create/edit pickers)
        Route::get('gst-rates', [GstController::class, 'index'])->name('gst-rates');

        // Customers
        Route::prefix('customers')->name('customers.')->group(function () {
            Route::get('/', [CustomerController::class, 'index'])->name('index');
            Route::post('/', [CustomerController::class, 'store'])->name('store');
            Route::get('{id}', [CustomerController::class, 'show'])->name('show');
            Route::put('{id}', [CustomerController::class, 'update'])->name('update');
            Route::get('{id}/ledger', [CustomerDueController::class, 'ledger'])->name('ledger');
            Route::get('{id}/orders', [CustomerDueController::class, 'orders'])->name('orders');
            Route::post('{id}/payment', [CustomerDueController::class, 'recordPayment'])->name('payment');
        });

        // Reports
        Route::prefix('reports')->name('reports.')->group(function () {
            Route::get('profit-loss', [ReportController::class, 'profitLoss'])->name('profit-loss');
            Route::get('tax', [ReportController::class, 'tax'])->name('tax');
            Route::get('ledger/customers', [ReportController::class, 'customerLedger'])->name('ledger.customers');
            Route::get('ledger/suppliers', [ReportController::class, 'supplierLedger'])->name('ledger.suppliers');
        });

        // Delivery partner management (owner / super-admin only; requires subscription module)
        Route::prefix('delivery')->name('delivery.')->middleware('delivery_partner_module')->group(function () {
            Route::get('riders', [DeliveryController::class, 'listRiders'])->name('riders.index');
            Route::get('riders/{riderId}', [DeliveryController::class, 'showRider'])->name('riders.show');
            Route::post('riders', [DeliveryController::class, 'storeRider'])->name('riders.store');
            Route::put('riders/{riderId}/review', [DeliveryController::class, 'reviewRider'])->name('riders.review');
            Route::get('settlements/cod', [DeliveryController::class, 'codSummaries'])->name('settlements.cod');
            Route::post('settlements/cod/{id}/receive', [DeliveryController::class, 'markCodReceived'])->name('settlements.cod.receive');
            Route::post('settlements/cod/{id}/receive-all', [DeliveryController::class, 'markCodReceivedAll'])->name('settlements.cod.receive-all');
            Route::get('settlements/payouts', [DeliveryController::class, 'paySettlements'])->name('settlements.payouts');
            Route::post('settlements/payouts/{id}/mark-paid', [DeliveryController::class, 'markPaySettlementPaid'])->name('settlements.payouts.mark-paid');
            Route::get('issues', [DeliveryController::class, 'listIssues'])->name('issues.index');
            Route::post('issues/{id}/resolve', [DeliveryController::class, 'resolveIssue'])->name('issues.resolve');
        });

        // Subscriptions
        Route::prefix('subscriptions')->name('subscriptions.')->group(function () {
            Route::get('plans', [SubscriptionController::class, 'plans'])->name('plans');
            Route::get('current', [SubscriptionController::class, 'current'])->name('current');
            Route::post('create-order', [SubscriptionController::class, 'createOrder'])->name('create-order');
            Route::post('verify-payment', [SubscriptionController::class, 'verifyPayment'])->name('verify-payment');
        });
    });
});
