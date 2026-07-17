<?php

use App\Http\Controllers\Admin\AdminAuthController;
use App\Http\Controllers\Admin\BannerController;
use App\Http\Controllers\Admin\BillTemplateApiController;
use App\Http\Controllers\Admin\BillTemplateController;
use App\Http\Controllers\Admin\BrandController;
use App\Http\Controllers\Admin\CashBookController;
use App\Http\Controllers\Admin\CategoryController;
use App\Http\Controllers\Admin\CouponController;
use App\Http\Controllers\Admin\CourierServiceController;
use App\Http\Controllers\Admin\CreditController;
use App\Http\Controllers\Admin\CustomerController;
use App\Http\Controllers\Admin\CustomerDuesController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\DealController;
use App\Http\Controllers\Admin\DeliveryAreaController;
use App\Http\Controllers\Admin\DeliveryCriteriaController;
use App\Http\Controllers\Admin\RiderAttendanceController;
use App\Http\Controllers\Admin\RiderContactController;
use App\Http\Controllers\Admin\RiderDeliveryController;
use App\Http\Controllers\Admin\RiderSettlementController;
use App\Http\Controllers\Admin\DeliveryDocumentController;
use App\Http\Controllers\Admin\DeliveryIssueController;
use App\Http\Controllers\Admin\DeliveryPincodeController;
use App\Http\Controllers\Admin\DeliveryStateController;
use App\Http\Controllers\Admin\ExpenseController;
use App\Http\Controllers\Admin\GstController;
use App\Http\Controllers\Admin\InventoryController;
use App\Http\Controllers\Admin\LayoutController;
use App\Http\Controllers\Admin\LoyaltyController;
use App\Http\Controllers\Admin\MessageSettingsController;
use App\Http\Controllers\Admin\MigrationController;
use App\Http\Controllers\Admin\OrderController;
use App\Http\Controllers\Admin\PartyController;
use App\Http\Controllers\Admin\PosController;
use App\Http\Controllers\Admin\ProductAiController;
use App\Http\Controllers\Admin\ProductController;
use App\Http\Controllers\Admin\ProductDeliveryController;
use App\Http\Controllers\Admin\ProductImportController;
use App\Http\Controllers\Admin\ProductVariantController;
use App\Http\Controllers\Admin\PurchaseBillScanController;
use App\Http\Controllers\Admin\PurchaseController;
use App\Http\Controllers\Admin\PushNotificationController;
use App\Http\Controllers\Admin\ReferralController;
use App\Http\Controllers\Admin\ReportController;
use App\Http\Controllers\Admin\ReturnController;
use App\Http\Controllers\Admin\ReviewController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Admin\SiteConfigController;
use App\Http\Controllers\Admin\StoreManagementController;
use App\Http\Controllers\Admin\StoreSwitchController;
use App\Http\Controllers\Admin\StoreUserController;
use App\Http\Controllers\Admin\SubcategoryController;
use App\Http\Controllers\Admin\SubscriptionController;
use App\Http\Controllers\Admin\SubscriptionPlanController;
use App\Http\Controllers\Admin\SuperAdminUserController;
use App\Http\Controllers\Admin\TimeSlotController;
use App\Http\Controllers\Admin\UploadController;
use App\Http\Controllers\Admin\WarehouseController;
use App\Http\Controllers\Admin\WarehouseTransferController;
use App\Http\Controllers\Admin\WebSettingController;
use App\Http\Controllers\Admin\WeightDeliveryRateController;
use App\Http\Controllers\Admin\WhatsAppCampaignController;
use App\Http\Controllers\Admin\WhatsAppTemplateController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Admin Routes
|--------------------------------------------------------------------------
|
| Here is where you can register admin routes for your application.
| These routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "web" middleware group with 'admin' prefix.
|
*/

// Admin Login Routes (Guest only)
Route::prefix('admin')->name('admin.')->middleware('guest')->group(function () {
    Route::get('login', [AdminAuthController::class, 'showLoginForm'])->name('login');
    Route::post('login', [AdminAuthController::class, 'login']);
});

// Admin Protected Routes
Route::middleware(['auth', 'admin'])->prefix('admin')->name('admin.')->group(function () {

    // Subscription routes (before subscription middleware)
    Route::get('subscribe', [SubscriptionController::class, 'subscribe'])->name('subscribe');
    Route::post('subscription/create-order', [SubscriptionController::class, 'createOrder'])->name('subscription.create-order');
    Route::post('subscription/verify-payment', [SubscriptionController::class, 'verifyPayment'])->name('subscription.verify-payment');
    Route::get('subscription/expired', [SubscriptionController::class, 'expired'])->name('subscription.expired');

    // Super Admin - Manual Subscription Management
    Route::post('subscription/manual-subscribe', [SubscriptionController::class, 'manualSubscribe'])->name('subscription.manual-subscribe');
    Route::post('subscription/manual-renew', [SubscriptionController::class, 'manualRenew'])->name('subscription.manual-renew');
    Route::post('subscription/update-plan-modules', [SubscriptionController::class, 'updatePlanModules'])->name('subscription.update-plan-modules');

    // Super Admin Only - Subscription Plans Management
    Route::get('subscription-plans', [SubscriptionPlanController::class, 'index'])->name('subscription-plans.index');
    Route::get('subscription-plans/create', [SubscriptionPlanController::class, 'create'])->name('subscription-plans.create');
    Route::post('subscription-plans', [SubscriptionPlanController::class, 'store'])->name('subscription-plans.store');
    Route::get('subscription-plans/{subscriptionPlan}/edit', [SubscriptionPlanController::class, 'edit'])->name('subscription-plans.edit');
    Route::put('subscription-plans/{subscriptionPlan}', [SubscriptionPlanController::class, 'update'])->name('subscription-plans.update');
    Route::delete('subscription-plans/{subscriptionPlan}', [SubscriptionPlanController::class, 'destroy'])->name('subscription-plans.destroy');
    Route::post('subscription-plans/{subscriptionPlan}/toggle-status', [SubscriptionPlanController::class, 'toggleStatus'])->name('subscription-plans.toggle-status');

    Route::get('subscriptions', [SubscriptionController::class, 'index'])->name('subscriptions.index');
    Route::post('subscriptions/{subscription}/activate', [SubscriptionController::class, 'manualActivate'])->name('subscriptions.activate');
    Route::post('subscriptions/{subscription}/suspend', [SubscriptionController::class, 'suspend'])->name('subscriptions.suspend');
    Route::post('subscriptions/{subscription}/cancel', [SubscriptionController::class, 'cancel'])->name('subscriptions.cancel');

    // Store Management (Super Admin only)
    Route::get('stores', [StoreManagementController::class, 'index'])->name('stores.index');
    Route::get('stores/create', [StoreManagementController::class, 'create'])->name('stores.create');
    Route::post('stores', [StoreManagementController::class, 'store'])->name('stores.store');
    Route::get('stores/{id}/edit', [StoreManagementController::class, 'edit'])->name('stores.edit');
    Route::put('stores/{id}', [StoreManagementController::class, 'update'])->name('stores.update');
    Route::post('stores/{id}/toggle-active', [StoreManagementController::class, 'toggleActive'])->name('stores.toggle-active');

    // Super Admin Users Management
    Route::get('super-admin-users', [SuperAdminUserController::class, 'index'])->name('super-admin-users.index');
    Route::get('super-admin-users/create', [SuperAdminUserController::class, 'create'])->name('super-admin-users.create');
    Route::post('super-admin-users', [SuperAdminUserController::class, 'store'])->name('super-admin-users.store');
    Route::get('super-admin-users/{id}/edit', [SuperAdminUserController::class, 'edit'])->name('super-admin-users.edit');
    Route::put('super-admin-users/{id}', [SuperAdminUserController::class, 'update'])->name('super-admin-users.update');
    Route::post('super-admin-users/{id}/toggle-active', [SuperAdminUserController::class, 'toggleActive'])->name('super-admin-users.toggle-active');
    Route::delete('super-admin-users/{id}', [SuperAdminUserController::class, 'destroy'])->name('super-admin-users.destroy');

    // Super Admin Store Switching
    Route::post('switch-store', [StoreSwitchController::class, 'switch'])->name('switch-store');
    Route::post('switch-store/clear', [StoreSwitchController::class, 'clear'])->name('switch-store.clear');

    // Web Settings Management (Super Admin)
    Route::get('web-settings', [WebSettingController::class, 'index'])->name('web-settings.index');
    Route::get('web-settings/create', [WebSettingController::class, 'create'])->name('web-settings.create');
    Route::post('web-settings', [WebSettingController::class, 'store'])->name('web-settings.store');
    Route::get('web-settings/{webSetting}/edit', [WebSettingController::class, 'edit'])->name('web-settings.edit');
    Route::put('web-settings/{webSetting}', [WebSettingController::class, 'update'])->name('web-settings.update');
    Route::delete('web-settings/{webSetting}', [WebSettingController::class, 'destroy'])->name('web-settings.destroy');
    Route::post('web-settings/{webSetting}/toggle-status', [WebSettingController::class, 'toggleStatus'])->name('web-settings.toggle-status');
    Route::post('web-settings/generate-content', [WebSettingController::class, 'generateContent'])->name('web-settings.generate-content');

    // Routes that require active subscription (except super admin)
    Route::middleware(['subscription', 'module_access'])->group(function () {

        Route::get('my-subscription', [SubscriptionController::class, 'mySubscription'])->name('my-subscription');
        Route::get('subscription/renew', [SubscriptionController::class, 'renew'])->name('subscription.renew');
        Route::post('subscription/{subscription}/cancel', [SubscriptionController::class, 'cancel'])->name('subscription.cancel');

        // Credit Management Routes
        Route::get('credits', [CreditController::class, 'index'])->name('credits.index');
        Route::get('credits/topup', [CreditController::class, 'topup'])->name('credits.topup');
        Route::post('credits/create-order', [CreditController::class, 'createTopupOrder'])->name('credits.create-order');
        Route::post('credits/verify-payment', [CreditController::class, 'verifyTopupPayment'])->name('credits.verify-payment');
        Route::post('credits/manual-topup', [CreditController::class, 'manualTopup'])->name('credits.manual-topup');
        Route::get('credits/balance', [CreditController::class, 'getBalance'])->name('credits.balance');

        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

        // Inventory
        Route::get('inventory', [InventoryController::class, 'index'])->name('inventory.index');
        Route::get('inventory/{productId}/movements', [InventoryController::class, 'movements'])->name('inventory.movements');
        Route::post('inventory/adjust', [InventoryController::class, 'adjust'])->name('inventory.adjust');

        // Warehouses
        Route::get('warehouses', [WarehouseController::class, 'index'])->name('warehouses.index');
        Route::post('warehouses', [WarehouseController::class, 'store'])->name('warehouses.store');
        Route::get('warehouses/{id}', [WarehouseController::class, 'show'])->name('warehouses.show');
        Route::put('warehouses/{id}', [WarehouseController::class, 'update'])->name('warehouses.update');
        Route::delete('warehouses/{id}', [WarehouseController::class, 'destroy'])->name('warehouses.destroy');
        Route::post('warehouse-transfers', [WarehouseTransferController::class, 'store'])->name('warehouse-transfers.store');

        // Loyalty & Rewards
        Route::get('loyalty', [LoyaltyController::class, 'index'])->name('loyalty.index');
        Route::get('loyalty/user/{userId}/transactions', [LoyaltyController::class, 'transactions'])->name('loyalty.transactions');
        Route::post('loyalty/rules', [LoyaltyController::class, 'saveRules'])->name('loyalty.rules');
        Route::post('loyalty/adjust', [LoyaltyController::class, 'manualAdjust'])->name('loyalty.adjust');

        // Coupons & Discounts
        Route::get('coupons', [CouponController::class, 'index'])->name('coupons.index');
        Route::post('coupons', [CouponController::class, 'store'])->name('coupons.store');
        Route::put('coupons/{coupon}', [CouponController::class, 'update'])->name('coupons.update');
        Route::delete('coupons/{coupon}', [CouponController::class, 'destroy'])->name('coupons.destroy');
        Route::patch('coupons/{coupon}/toggle', [CouponController::class, 'toggleStatus'])->name('coupons.toggle');

        // Product Reviews
        Route::get('reviews', [ReviewController::class, 'index'])->name('reviews.index');
        Route::patch('reviews/{review}/approve', [ReviewController::class, 'approve'])->name('reviews.approve');
        Route::patch('reviews/{review}/reject', [ReviewController::class, 'reject'])->name('reviews.reject');
        Route::delete('reviews/{review}', [ReviewController::class, 'destroy'])->name('reviews.destroy');

        // Referral Program
        Route::get('referral', [ReferralController::class, 'index'])->name('referral.index');
        Route::get('referral/user/{userId}/transactions', [ReferralController::class, 'transactions'])->name('referral.transactions');
        Route::post('referral/settings', [ReferralController::class, 'saveSettings'])->name('referral.settings');

        // ── Phase 2: Business Modules ──────────────────────────────────────────

        // Parties & Suppliers
        Route::get('parties', [PartyController::class, 'index'])->name('parties.index');
        Route::post('parties/quick', [PartyController::class, 'storeQuick'])->name('parties.store-quick');
        Route::post('parties', [PartyController::class, 'store'])->name('parties.store');
        Route::put('parties/{party}', [PartyController::class, 'update'])->name('parties.update');
        Route::delete('parties/{party}', [PartyController::class, 'destroy'])->name('parties.destroy');
        Route::post('parties/{id}/restore', [PartyController::class, 'restore'])->name('parties.restore');
        Route::get('parties/{party}/ledger', [PartyController::class, 'ledger'])->name('parties.ledger');

        // Purchases
        Route::get('purchases', [PurchaseController::class, 'index'])->name('purchases.index');
        Route::get('purchases/create', [PurchaseController::class, 'create'])->name('purchases.create');
        Route::post('purchases', [PurchaseController::class, 'store'])->name('purchases.store');
        Route::post('purchases/scan-bill', [PurchaseBillScanController::class, 'scan'])->name('purchases.scan-bill');
        Route::get('purchases/returns', [PurchaseController::class, 'returns'])->name('purchases.returns');
        Route::get('purchases/{purchase}', [PurchaseController::class, 'show'])->name('purchases.show');
        Route::post('purchases/{purchase}/payment', [PurchaseController::class, 'recordPayment'])->name('purchases.payment');
        Route::get('purchases/{purchase}/return', [PurchaseController::class, 'createReturn'])->name('purchases.return.create');
        Route::post('purchases/{purchase}/return', [PurchaseController::class, 'storeReturn'])->name('purchases.return.store');
        Route::post('purchase-returns/{purchaseReturn}/approve', [PurchaseController::class, 'approveReturn'])->name('purchases.return.approve');

        // Expenses
        Route::get('expenses/categories', [ExpenseController::class, 'categories'])->name('expenses.categories');
        Route::post('expenses/categories', [ExpenseController::class, 'storeCategory'])->name('expenses.categories.store');
        Route::put('expenses/categories/{category}', [ExpenseController::class, 'updateCategory'])->name('expenses.categories.update');
        Route::delete('expenses/categories/{category}', [ExpenseController::class, 'destroyCategory'])->name('expenses.categories.destroy');
        Route::get('expenses', [ExpenseController::class, 'index'])->name('expenses.index');
        Route::post('expenses', [ExpenseController::class, 'store'])->name('expenses.store');
        Route::put('expenses/{expense}', [ExpenseController::class, 'update'])->name('expenses.update');
        Route::delete('expenses/{expense}', [ExpenseController::class, 'destroy'])->name('expenses.destroy');

        // Customer Dues & Credit
        Route::get('customer-dues', [CustomerDuesController::class, 'index'])->name('customer-dues.index');
        Route::get('customer-dues/{customer}', [CustomerDuesController::class, 'statement'])->name('customer-dues.statement');
        Route::post('customer-dues/{customer}/payment', [CustomerDuesController::class, 'recordPayment'])->name('customer-dues.payment');
        Route::post('customer-dues/{customer}/credit-note', [CustomerDuesController::class, 'issueCreditNote'])->name('customer-dues.credit-note');
        Route::post('customer-dues/{customer}/sale-credit', [CustomerDuesController::class, 'recordSaleCredit'])->name('customer-dues.sale-credit');

        // GST Rates
        Route::get('gst', [GstController::class, 'index'])->name('gst.index');
        Route::post('gst', [GstController::class, 'store'])->name('gst.store');
        Route::put('gst/{gstRate}', [GstController::class, 'update'])->name('gst.update');
        Route::delete('gst/{gstRate}', [GstController::class, 'destroy'])->name('gst.destroy');
        Route::post('gst/{gstRate}/toggle', [GstController::class, 'toggle'])->name('gst.toggle');

        // Cash Book
        Route::get('cash-book', [CashBookController::class, 'index'])->name('cash-book.index');
        Route::post('cash-book', [CashBookController::class, 'store'])->name('cash-book.store');
        Route::delete('cash-book/{id}', [CashBookController::class, 'destroy'])->name('cash-book.destroy');

        // Reports
        Route::prefix('reports')->name('reports.')->group(function () {
            Route::get('sales', [ReportController::class, 'sales'])->name('sales');
            Route::get('purchases', [ReportController::class, 'purchases'])->name('purchases');
            Route::get('sale-returns', [ReportController::class, 'saleReturns'])->name('sale-returns');
            Route::get('purchase-returns', [ReportController::class, 'purchaseReturns'])->name('purchase-returns');
            Route::get('stock', [ReportController::class, 'stock'])->name('stock');
            Route::get('expenses', [ReportController::class, 'expenses'])->name('expenses');
            Route::get('profit-loss', [ReportController::class, 'profitLoss'])->name('profit-loss');
            Route::get('gst', [ReportController::class, 'gst'])->name('gst');
            Route::get('customer-ledger', [ReportController::class, 'customerLedger'])->name('customer-ledger');
            Route::get('supplier-ledger', [ReportController::class, 'supplierLedger'])->name('supplier-ledger');
            Route::get('dashboard', [ReportController::class, 'dashboard'])->name('dashboard');
            Route::get('affiliate', [ReportController::class, 'affiliate'])->name('affiliate');
        });

        // Orders
        Route::get('orders', [OrderController::class, 'index'])->name('orders.index');
        Route::get('orders/{id}', [OrderController::class, 'show'])->name('orders.show');
        Route::put('orders/{id}/status', [OrderController::class, 'updateStatus'])->name('orders.updateStatus');
        Route::patch('orders/{id}/delivery-charge', [OrderController::class, 'updateDeliveryCharge'])->name('orders.delivery-charge');
        Route::delete('orders/{id}', [OrderController::class, 'destroy'])->name('orders.destroy');
        // Manual WhatsApp trigger notifications
        Route::post('orders/{id}/notify-picked-up', [OrderController::class, 'notifyPickedUp'])->name('orders.notify-picked-up');
        Route::post('orders/{id}/notify-arriving-early', [OrderController::class, 'notifyArrivingEarly'])->name('orders.notify-arriving-early');
        Route::post('orders/{id}/notify-delivery-delayed', [OrderController::class, 'notifyDeliveryDelayed'])->name('orders.notify-delivery-delayed');
        Route::post('orders/{id}/notify-cod-to-prepaid', [OrderController::class, 'notifyCodToPrepaid'])->name('orders.notify-cod-to-prepaid');
        Route::get('delivery-boys/online', [OrderController::class, 'listOnlineDeliveryBoys'])->name('delivery-boys.online');
        Route::post('orders/{id}/assign-rider', [OrderController::class, 'assignRider'])->name('orders.assign-rider');

        // Returns
        Route::get('returns', [ReturnController::class, 'index'])->name('returns.index');
        Route::get('returns/{id}', [ReturnController::class, 'show'])->name('returns.show');
        Route::patch('returns/{id}/approve', [ReturnController::class, 'approve'])->name('returns.approve');
        Route::patch('returns/{id}/reject', [ReturnController::class, 'reject'])->name('returns.reject');
        Route::patch('returns/{id}/refund-issued', [ReturnController::class, 'markRefundIssued'])->name('returns.refund-issued');

        // Deals
        Route::get('deals', [DealController::class, 'index'])->name('deals.index');
        Route::post('deals', [DealController::class, 'store'])->name('deals.store');
        Route::get('deals/{id}', [DealController::class, 'show'])->name('deals.show');
        Route::post('deals/{id}', [DealController::class, 'update'])->name('deals.update');
        Route::delete('deals/{id}', [DealController::class, 'destroy'])->name('deals.destroy');
        Route::patch('deals/{id}/toggle-status', [DealController::class, 'toggleStatus'])->name('deals.toggle-status');

        // POS
        Route::get('pos', [PosController::class, 'index'])->name('pos.index');
        Route::get('pos/customer-lookup', [PosController::class, 'customerLookup'])->name('pos.customer-lookup');
        Route::post('pos/order', [PosController::class, 'placeOrder'])->name('pos.order');
        Route::get('pos/recent-orders', [PosController::class, 'recentOrders'])->name('pos.recent-orders');

        // Bill Templates
        Route::get('bill-templates', [BillTemplateController::class, 'index'])->name('bill-templates.index');
        Route::get('bill-templates/builder', [BillTemplateController::class, 'builder'])->name('bill-templates.builder');

        // Store Users (admin, deliver_boy)
        Route::get('store-users', [StoreUserController::class, 'index'])->name('store-users.index');
        Route::post('store-users', [StoreUserController::class, 'store'])->name('store-users.store');
        Route::put('store-users/{id}', [StoreUserController::class, 'update'])->name('store-users.update');
        Route::patch('store-users/{id}/activate', [StoreUserController::class, 'activate'])->name('store-users.activate');
        Route::patch('store-users/{id}/deactivate', [StoreUserController::class, 'deactivate'])->name('store-users.deactivate');
        Route::delete('store-users/{id}', [StoreUserController::class, 'destroy'])->name('store-users.destroy');

        // Delivery partner documents
        Route::get('delivery-documents', [DeliveryDocumentController::class, 'index'])->name('delivery-documents.index');
        Route::put('delivery-documents/{riderId}/review', [DeliveryDocumentController::class, 'review'])->name('delivery-documents.review');
        Route::put('delivery-documents/{riderId}/unblock', [DeliveryDocumentController::class, 'unblock'])->name('delivery-documents.unblock');
        Route::get('delivery-documents/{riderId}/id-card', [DeliveryDocumentController::class, 'idCard'])->name('delivery-documents.id-card');
        Route::post('delivery-documents/{riderId}/id-card/photo', [DeliveryDocumentController::class, 'uploadIdCardPhoto'])->name('delivery-documents.id-card.photo');
        Route::post('delivery-documents/{riderId}/id-card/renew', [DeliveryDocumentController::class, 'renewIdCard'])->name('delivery-documents.id-card.renew');
        Route::post('delivery-documents/{riderId}/id-card/regenerate-qr', [DeliveryDocumentController::class, 'regenerateIdCardQr'])->name('delivery-documents.id-card.regenerate-qr');

        // Customers
        Route::get('customers', [CustomerController::class, 'index'])->name('customers.index');
        Route::get('customers/{id}', [CustomerController::class, 'show'])->name('customers.show');
        Route::post('customers/{id}/loyalty/adjust', [CustomerController::class, 'adjustLoyalty'])->name('customers.loyalty.adjust');
        Route::post('customers/{id}/wallet/topup', [CustomerController::class, 'topUpWallet'])->name('customers.wallet.topup');
        Route::patch('customers/{id}/activate', [CustomerController::class, 'activate'])->name('customers.activate');
        Route::patch('customers/{id}/deactivate', [CustomerController::class, 'deactivate'])->name('customers.deactivate');
        Route::delete('customers/{id}', [CustomerController::class, 'destroy'])->name('customers.destroy');

        // Upload Image (General - for products, categories, subcategories)
        Route::post('upload-image', [UploadController::class, 'upload']);

        // Products - AI generation (must be before /{id} routes)
        Route::post('products/generate-description', [ProductAiController::class, 'generateDescription']);
        Route::post('products/generate-features', [ProductAiController::class, 'generateFeatures']);
        Route::post('products/generate-image', [ProductAiController::class, 'generateImage']);
        Route::post('products/generate-gallery-images', [ProductAiController::class, 'generateGalleryImages']);

        // Products - CSV Import / Export (must be before /{id} routes)
        Route::post('products/import', [ProductImportController::class, 'import'])->name('products.import.store');
        Route::get('products/export', [ProductImportController::class, 'export'])->name('products.export');
        Route::get('products/import/template', [ProductImportController::class, 'sampleTemplate'])->name('products.import.template');

        // Products - Bulk Add
        Route::get('products/bulk-add', [ProductController::class, 'bulkAdd'])->name('products.bulk-add');
        Route::post('products/bulk-store', [ProductController::class, 'bulkStore'])->name('products.bulk-store');

        // Products - search/quick-create for purchase form (must be before /{id} routes)
        Route::get('products/search-for-purchase', [ProductController::class, 'searchForPurchase'])->name('products.search-for-purchase');
        Route::post('products/quick', [ProductController::class, 'storeQuick'])->name('products.store-quick');
        Route::get('products/{id}/variants-for-purchase', [ProductController::class, 'variantsForPurchase'])->name('products.variants-for-purchase');

        // Product Delivery Restrictions (must be before /{id} routes)
        Route::get('products/delivery-locations', [ProductDeliveryController::class, 'getAvailableLocations'])->name('products.delivery-locations');
        Route::get('products/{id}/delivery-restrictions', [ProductDeliveryController::class, 'getRestrictions'])->name('products.delivery-restrictions');
        Route::put('products/{id}/delivery-restrictions', [ProductDeliveryController::class, 'updateRestrictions'])->name('products.delivery-restrictions.update');

        // Products - CRUD
        Route::get('products/create', [ProductController::class, 'create'])->name('products.create');
        Route::get('products', [ProductController::class, 'index'])->name('products.index');
        Route::post('products', [ProductController::class, 'store']);
        Route::put('products/{id}', [ProductController::class, 'update']);
        Route::delete('products/{id}', [ProductController::class, 'destroy']);
        Route::get('products/{id}/images', [ProductController::class, 'images']);
        Route::get('products/{id}/features', [ProductController::class, 'features']);

        // Product Variants
        Route::get('products/{productId}/variants', [ProductVariantController::class, 'index'])->name('products.variants.index');
        Route::get('products/{productId}/variants/api', [ProductVariantController::class, 'listVariants'])->name('products.variants.api');
        Route::post('products/{productId}/variants', [ProductVariantController::class, 'store'])->name('products.variants.store');
        Route::post('products/{productId}/variants/{variant}', [ProductVariantController::class, 'update'])->name('products.variants.update');
        Route::delete('products/{productId}/variants/{variant}', [ProductVariantController::class, 'destroy'])->name('products.variants.destroy');

        // Product Attributes (global management)
        Route::get('product-attributes', [ProductVariantController::class, 'attributesIndex'])->name('product-attributes.index');
        Route::get('product-attributes/api', [ProductVariantController::class, 'listAttributes'])->name('product-attributes.api');
        Route::post('product-attributes', [ProductVariantController::class, 'storeAttribute'])->name('product-attributes.store');
        Route::post('product-attributes/{attribute}', [ProductVariantController::class, 'updateAttribute'])->name('product-attributes.update');
        Route::delete('product-attributes/{attribute}', [ProductVariantController::class, 'destroyAttribute'])->name('product-attributes.destroy');

        // Categories - AI generation (must be before /{id} routes)
        Route::post('categories/generate-image', [CategoryController::class, 'generateImage']);

        // Categories - CRUD
        Route::get('categories', [CategoryController::class, 'index'])->name('categories.index');
        Route::get('categories/{id}/subcategories', [CategoryController::class, 'subcategories'])->name('categories.subcategories.index');
        Route::post('categories', [CategoryController::class, 'store'])->name('categories.store');
        Route::put('categories/{id}', [CategoryController::class, 'update'])->name('categories.update');
        Route::delete('categories/{id}', [CategoryController::class, 'destroy'])->name('categories.destroy');

        // Subcategories - AI generation (must be before /{id} routes)
        Route::post('subcategories/generate-image', [SubcategoryController::class, 'generateImage']);

        // Subcategories - CRUD
        Route::post('subcategories', [SubcategoryController::class, 'store'])->name('subcategories.store');
        Route::put('subcategories/{id}', [SubcategoryController::class, 'update'])->name('subcategories.update');
        Route::delete('subcategories/{id}', [SubcategoryController::class, 'destroy'])->name('subcategories.destroy');

        // Banners
        Route::get('banners', [BannerController::class, 'index'])->name('banners.index');
        Route::post('banners', [BannerController::class, 'store'])->name('banners.store');
        Route::post('banners/{id}', [BannerController::class, 'update'])->name('banners.update');
        Route::delete('banners/{id}', [BannerController::class, 'destroy'])->name('banners.destroy');

        // Delivery Criteria (serviceability + time slots)
        Route::get('delivery-criteria', [DeliveryCriteriaController::class, 'index'])->name('delivery-criteria.index');

        // Rider Delivery (custom per-km charge + rider zones)
        Route::get('rider-delivery', [RiderDeliveryController::class, 'index'])->name('rider-delivery.index');
        Route::post('rider-delivery/custom-charge-mode', [RiderDeliveryController::class, 'updateCustomChargeMode'])->name('rider-delivery.custom-charge-mode');
        Route::post('rider-delivery/fee-per-km', [RiderDeliveryController::class, 'updatePerKmFee'])->name('rider-delivery.fee-per-km');
        Route::post('rider-delivery/partner-fee-percent', [RiderDeliveryController::class, 'updatePartnerFeePercent'])->name('rider-delivery.partner-fee-percent');
        Route::post('rider-delivery/tip-settings', [RiderDeliveryController::class, 'updateTipSettings'])->name('rider-delivery.tip-settings');
        Route::post('rider-delivery/batch-dispatch-settings', [RiderDeliveryController::class, 'updateBatchDispatchSettings'])->name('rider-delivery.batch-dispatch-settings');
        Route::post('rider-delivery/cannot-complete-settings', [RiderDeliveryController::class, 'updateCannotCompleteSettings'])->name('rider-delivery.cannot-complete-settings');
        Route::post('rider-delivery/dispatch-settings', [RiderDeliveryController::class, 'updateDispatchSettings'])->name('rider-delivery.dispatch-settings');
        Route::post('rider-delivery/weekly-incentive-settings', [RiderDeliveryController::class, 'updateWeeklyIncentiveSettings'])->name('rider-delivery.weekly-incentive-settings');
        Route::post('rider-delivery/rider-zone-method', [RiderDeliveryController::class, 'updateRiderZoneMethod'])->name('rider-delivery.rider-zone-method');
        Route::post('rider-delivery/rider-zone-radius', [RiderDeliveryController::class, 'updateRiderZoneRadius'])->name('rider-delivery.rider-zone-radius');
        Route::patch('rider-delivery/pincodes', [RiderDeliveryController::class, 'updatePincodeRiderZones'])->name('rider-delivery.pincodes');
        Route::patch('rider-delivery/states', [RiderDeliveryController::class, 'updateStateRiderZones'])->name('rider-delivery.states');
        Route::patch('rider-delivery/weight-rates', [RiderDeliveryController::class, 'updateWeightRateRiderZones'])->name('rider-delivery.weight-rates');
        Route::post('rider-delivery/rider-zone-pincodes', [RiderDeliveryController::class, 'storeRiderZonePincode'])->name('rider-delivery.rider-zone-pincodes.store');
        Route::delete('rider-delivery/rider-zone-pincodes/{id}', [RiderDeliveryController::class, 'destroyRiderZonePincode'])->name('rider-delivery.rider-zone-pincodes.destroy');
        Route::get('rider-delivery/states/{stateName}/pincodes', [RiderDeliveryController::class, 'getStatePartialPincodes'])->name('rider-delivery.states.pincodes');

        // Rider app contact us (Delivery Daddy only)
        Route::get('rider-contact', [RiderContactController::class, 'index'])->name('rider-contact.index');
        Route::post('rider-contact', [RiderContactController::class, 'update'])->name('rider-contact.update');

        // Rider settlements (COD + payouts)
        Route::get('rider-settlements', [RiderSettlementController::class, 'index'])->name('rider-settlements.index');
        Route::get('rider-settlements/settings', [RiderSettlementController::class, 'settings'])->name('rider-settlements.settings');
        Route::post('rider-settlements/settings', [RiderSettlementController::class, 'updateSettings'])->name('rider-settlements.settings.update');
        Route::get('rider-settlements/cod', [RiderSettlementController::class, 'codSummaries'])->name('rider-settlements.cod');
        Route::post('rider-settlements/cod/{id}/receive', [RiderSettlementController::class, 'markCodReceived'])->name('rider-settlements.cod.receive');
        Route::post('rider-settlements/cod/{id}/receive-all', [RiderSettlementController::class, 'markCodReceivedAll'])->name('rider-settlements.cod.receive-all');
        Route::post('rider-settlements/cod/order/{assignmentId}/receive', [RiderSettlementController::class, 'markCodOrderReceived'])->name('rider-settlements.cod.order.receive');
        Route::get('rider-settlements/payouts', [RiderSettlementController::class, 'paySettlements'])->name('rider-settlements.payouts');
        Route::post('rider-settlements/payouts/{id}/mark-paid', [RiderSettlementController::class, 'markPaySettlementPaid'])->name('rider-settlements.payouts.mark-paid');

        Route::get('delivery-issues', [DeliveryIssueController::class, 'index'])->name('delivery-issues.index');
        Route::get('delivery-issues/list', [DeliveryIssueController::class, 'list'])->name('delivery-issues.list');
        Route::post('delivery-issues/{id}/resolve', [DeliveryIssueController::class, 'resolve'])->name('delivery-issues.resolve');

        Route::get('rider-attendance', [RiderAttendanceController::class, 'index'])->name('rider-attendance.index');
        Route::get('rider-attendance/report', [RiderAttendanceController::class, 'report'])->name('rider-attendance.report');
        Route::get('rider-attendance/daily', [RiderAttendanceController::class, 'dailyReport'])->name('rider-attendance.daily');
        Route::get('rider-attendance/export', [RiderAttendanceController::class, 'export'])->name('rider-attendance.export');
        Route::get('rider-attendance/leave', [RiderAttendanceController::class, 'leaveList'])->name('rider-attendance.leave');
        Route::post('rider-attendance/leave/{id}/review', [RiderAttendanceController::class, 'reviewLeave'])->name('rider-attendance.leave.review');

        // Courier Services
        Route::get('courier-services', [CourierServiceController::class, 'index'])->name('courier-services.index');
        Route::get('courier-services/active', [CourierServiceController::class, 'getActive'])->name('courier-services.active');
        Route::post('courier-services', [CourierServiceController::class, 'store'])->name('courier-services.store');
        Route::put('courier-services/{id}', [CourierServiceController::class, 'update'])->name('courier-services.update');
        Route::delete('courier-services/{id}', [CourierServiceController::class, 'destroy'])->name('courier-services.destroy');

        // Delivery Pincodes
        // Delivery Pincodes
        Route::get('delivery-pincodes', [DeliveryPincodeController::class, 'index'])->name('delivery-pincodes.index');
        Route::post('delivery-pincodes', [DeliveryPincodeController::class, 'store'])->name('delivery-pincodes.store');
        Route::put('delivery-pincodes/{id}', [DeliveryPincodeController::class, 'update'])->name('delivery-pincodes.update');
        Route::delete('delivery-pincodes/{id}', [DeliveryPincodeController::class, 'destroy'])->name('delivery-pincodes.destroy');

        // Delivery Mode Setting
        Route::post('delivery-mode', [DeliveryPincodeController::class, 'updateMode'])->name('delivery-mode.update');

        // Custom Delivery Charge Mode
        Route::post('delivery-custom-charge-mode', [DeliveryPincodeController::class, 'updateCustomChargeMode'])->name('delivery-custom-charge-mode.update');
        Route::post('delivery-fee-per-km', [DeliveryPincodeController::class, 'updatePerKmFee'])->name('delivery-fee-per-km.update');
        Route::post('delivery-partner-fee-percent', [DeliveryPincodeController::class, 'updatePartnerFeePercent'])->name('delivery-partner-fee-percent.update');
        Route::post('delivery-rider-zone-type', [DeliveryPincodeController::class, 'updateRiderZoneType'])->name('delivery-rider-zone-type.update');
        Route::post('delivery-rider-zone-radius', [DeliveryPincodeController::class, 'updateRiderZoneRadius'])->name('delivery-rider-zone-radius.update');

        // Timeslot Required Setting
        Route::post('delivery-timeslot-required', [DeliveryPincodeController::class, 'updateTimeslotRequired'])->name('delivery-timeslot-required.update');

        // Delivery States
        Route::get('delivery-states', [DeliveryStateController::class, 'index'])->name('delivery-states.index');
        Route::post('delivery-states', [DeliveryStateController::class, 'store'])->name('delivery-states.store');
        Route::put('delivery-states/{id}', [DeliveryStateController::class, 'update'])->name('delivery-states.update');
        Route::delete('delivery-states/{id}', [DeliveryStateController::class, 'destroy'])->name('delivery-states.destroy');

        // Weight-based Delivery Rates
        Route::post('weight-delivery-rates', [WeightDeliveryRateController::class, 'store'])->name('weight-delivery-rates.store');
        Route::put('weight-delivery-rates/{id}', [WeightDeliveryRateController::class, 'update'])->name('weight-delivery-rates.update');
        Route::delete('weight-delivery-rates/{id}', [WeightDeliveryRateController::class, 'destroy'])->name('weight-delivery-rates.destroy');

        // Delivery Areas
        Route::get('delivery-areas', [DeliveryAreaController::class, 'index'])->name('delivery-areas.index');
        Route::post('delivery-areas', [DeliveryAreaController::class, 'store'])->name('delivery-areas.store');
        Route::put('delivery-areas/{id}', [DeliveryAreaController::class, 'update'])->name('delivery-areas.update');
        Route::delete('delivery-areas/{id}', [DeliveryAreaController::class, 'destroy'])->name('delivery-areas.destroy');

        // Time Slots
        Route::get('time-slots', [TimeSlotController::class, 'index'])->name('time-slots.index');
        Route::put('time-slots/{id}/toggle', [TimeSlotController::class, 'toggle'])->name('time-slots.toggle');

        // Brands
        Route::get('brands', [BrandController::class, 'index'])->name('brands.index');
        Route::post('brands', [BrandController::class, 'store'])->name('brands.store');
        Route::post('brands/{brand}', [BrandController::class, 'update'])->name('brands.update');
        Route::delete('brands/{brand}', [BrandController::class, 'destroy'])->name('brands.destroy');
        Route::post('brands/{brand}/toggle-status', [BrandController::class, 'toggleStatus'])->name('brands.toggle-status');

        // Settings
        Route::get('settings', [SettingsController::class, 'index'])->name('settings.index');
        Route::post('settings', [SettingsController::class, 'update'])->name('settings.update');
        Route::post('settings/display', [SettingsController::class, 'updateDisplaySettings'])->name('settings.display');
        Route::post('settings/app-version', [SettingsController::class, 'updateAppVersion'])->name('settings.app-version');
        Route::post('settings/notify-update', [SettingsController::class, 'notifyAppUpdate'])->name('settings.notify-update');

        // Push Notification Campaigns
        Route::get('push-notifications', [PushNotificationController::class, 'index'])->name('push-notifications.index');
        Route::post('push-notifications', [PushNotificationController::class, 'store'])->name('push-notifications.store');
        Route::post('push-notifications/{id}/resend', [PushNotificationController::class, 'resend'])->name('push-notifications.resend');
        Route::delete('push-notifications/{id}', [PushNotificationController::class, 'destroy'])->name('push-notifications.destroy');

        // Layouts
        Route::get('layouts', [LayoutController::class, 'index'])->name('layouts.index');
        Route::post('layouts', [LayoutController::class, 'store'])->name('layouts.store');
        Route::put('layouts/{layout}', [LayoutController::class, 'update'])->name('layouts.update');
        Route::delete('layouts/{layout}', [LayoutController::class, 'destroy'])->name('layouts.destroy');
        Route::post('layouts/{layout}/activate', [LayoutController::class, 'setActive'])->name('layouts.activate');
        Route::get('layouts/{layout}/customize', [LayoutController::class, 'customize'])->name('layouts.customize');
        Route::post('layouts/{layout}/settings', [LayoutController::class, 'updateSettings'])->name('layouts.settings');
        Route::post('layouts/{layout}/thumbnail', [LayoutController::class, 'uploadThumbnail'])->name('layouts.thumbnail');
        Route::post('layouts/{layout}/reset', [LayoutController::class, 'reset'])->name('layouts.reset');
        Route::post('layouts/{layout}/set-default', [LayoutController::class, 'saveAsDefault'])->name('layouts.set-default');
        // Layout Categories
        Route::post('layout-categories', [LayoutController::class, 'storeCategory'])->name('layout-categories.store');
        Route::put('layout-categories/{layoutCategory}', [LayoutController::class, 'updateCategory'])->name('layout-categories.update');
        Route::delete('layout-categories/{layoutCategory}', [LayoutController::class, 'destroyCategory'])->name('layout-categories.destroy');

        // Site Config (marquee, popup, footer text, cookie consent, social proof)
        Route::get('site-config', [SiteConfigController::class, 'index'])->name('site-config.index');
        Route::post('site-config', [SiteConfigController::class, 'update'])->name('site-config.update');
        Route::post('site-config/firebase', [SiteConfigController::class, 'updateFirebase'])->name('site-config.firebase');
        Route::post('site-config/generate-features', [SiteConfigController::class, 'generateFeatures'])->name('site-config.generate-features');
        Route::post('site-config/generate-footer', [SiteConfigController::class, 'generateFooterContent'])->name('site-config.generate-footer');

        // Message Settings (MSG91 WhatsApp + Email triggers + SMTP)
        Route::get('message-settings', [MessageSettingsController::class, 'index'])->name('message-settings.index');
        Route::post('message-settings/whatsapp', [MessageSettingsController::class, 'updateWhatsapp'])->name('message-settings.whatsapp');
        Route::post('message-settings/mail', [MessageSettingsController::class, 'updateMail'])->name('message-settings.mail');
        Route::post('message-settings/smtp', [MessageSettingsController::class, 'updateSmtp'])->name('message-settings.smtp');

        // WhatsApp Template Manager (create, list, delete via MSG91 API)
        Route::get('whatsapp-templates', [WhatsAppTemplateController::class, 'index'])->name('whatsapp-templates.index');
        Route::get('whatsapp-templates/list', [WhatsAppTemplateController::class, 'list'])->name('whatsapp-templates.list');
        Route::post('whatsapp-templates', [WhatsAppTemplateController::class, 'store'])->name('whatsapp-templates.store');
        Route::delete('whatsapp-templates/{templateId}', [WhatsAppTemplateController::class, 'destroy'])->name('whatsapp-templates.destroy');
        // Trigger → template mappings (variable bindings)
        Route::post('whatsapp-trigger-mappings', [WhatsAppTemplateController::class, 'saveTriggerMapping'])->name('whatsapp-trigger-mappings.save');
        Route::delete('whatsapp-trigger-mappings/{triggerKey}', [WhatsAppTemplateController::class, 'deleteTriggerMapping'])->name('whatsapp-trigger-mappings.destroy');
        // Send a test WhatsApp message for a trigger
        Route::post('whatsapp-test-message', [WhatsAppTemplateController::class, 'sendTest'])->name('whatsapp-test-message.send');
        // MSG91 custom credentials management
        Route::post('whatsapp-credentials', [WhatsAppTemplateController::class, 'saveCredentials'])->name('whatsapp-credentials.save');
        Route::delete('whatsapp-credentials', [WhatsAppTemplateController::class, 'clearCredentials'])->name('whatsapp-credentials.clear');

        // WhatsApp Bulk Campaigns
        Route::get('whatsapp-campaign', [WhatsAppCampaignController::class, 'index'])->name('whatsapp-campaign.index');
        Route::post('whatsapp-campaign', [WhatsAppCampaignController::class, 'store'])->name('whatsapp-campaign.store');
        Route::post('whatsapp-campaign/{id}/launch', [WhatsAppCampaignController::class, 'launch'])->name('whatsapp-campaign.launch');
        Route::post('whatsapp-campaign/{id}/resend', [WhatsAppCampaignController::class, 'resend'])->name('whatsapp-campaign.resend');
        Route::delete('whatsapp-campaign/{id}', [WhatsAppCampaignController::class, 'destroy'])->name('whatsapp-campaign.destroy');
        // Campaign Templates
        Route::post('whatsapp-campaign/templates', [WhatsAppCampaignController::class, 'storeTemplate'])->name('whatsapp-campaign.templates.store');
        Route::delete('whatsapp-campaign/templates/{id}', [WhatsAppCampaignController::class, 'destroyTemplate'])->name('whatsapp-campaign.templates.destroy');
        Route::post('whatsapp-campaign/templates/{id}/sync-status', [WhatsAppCampaignController::class, 'syncTemplateStatus'])->name('whatsapp-campaign.templates.sync-status');
        Route::post('whatsapp-campaign/templates/{id}/test', [WhatsAppCampaignController::class, 'testTemplate'])->name('whatsapp-campaign.templates.test');

    }); // Close subscription middleware group

    Route::post('logout', [AdminAuthController::class, 'logout'])->name('logout');

    // Run database migrations (outside subscription middleware - super admin utility)
    Route::post('run-migration', [MigrationController::class, 'run']);

    // Bill Template API (JSON) - outside subscription middleware
    Route::get('bill-templates-api/defaults', [BillTemplateApiController::class, 'defaults']);
    Route::post('bill-templates-api/ai-generate', [BillTemplateApiController::class, 'generateFromImage']);
    Route::post('bill-templates-api/{billTemplate}/set-default', [BillTemplateApiController::class, 'setDefault']);
    Route::apiResource('bill-templates-api', BillTemplateApiController::class);
});
