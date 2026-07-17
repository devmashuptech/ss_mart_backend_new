<?php

use App\Http\Controllers\RetailDaddy\AppInfoController;
use App\Http\Controllers\RetailDaddy\AuthController;
use App\Http\Controllers\RetailDaddy\CashBookController;
use App\Http\Controllers\RetailDaddy\CustomerController;
use App\Http\Controllers\RetailDaddy\CustomerDuesController;
use App\Http\Controllers\RetailDaddy\DashboardController;
use App\Http\Controllers\RetailDaddy\ExpenseController;
use App\Http\Controllers\RetailDaddy\InventoryController;
use App\Http\Controllers\RetailDaddy\OrderController;
use App\Http\Controllers\RetailDaddy\PartyController;
use App\Http\Controllers\RetailDaddy\PosController;
use App\Http\Controllers\RetailDaddy\ProductAiController;
use App\Http\Controllers\RetailDaddy\ProductController;
use App\Http\Controllers\RetailDaddy\PurchaseController;
use App\Http\Controllers\RetailDaddy\ReportController;
use App\Http\Controllers\RetailDaddy\ReturnController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| RetailDaddy Flutter App API Routes
|--------------------------------------------------------------------------
|
| Routes for the RetailDaddy Flutter app used by store admins and staff.
| All routes are prefixed with /retaildaddy/v1.
|
| Authentication uses Laravel Sanctum tokens stored on the device.
| Public routes  (no token required): login, forgot-password, reset-password, app/settings
| Protected routes (Bearer token required): everything else
|
*/

Route::prefix('retaildaddy/v1')->name('retaildaddy.')->group(function () {

    // ── Public ──────────────────────────────────────────────────────────────

    // App settings — store info needed before/after login
    Route::get('app/settings', AppInfoController::class)->name('app.settings');

    // Auth — no token needed
    Route::prefix('auth')->name('auth.')->group(function () {
        Route::post('login', [AuthController::class, 'login'])->name('login');
        Route::post('forgot-password', [AuthController::class, 'forgotPassword'])->name('forgot-password');
        Route::post('reset-password', [AuthController::class, 'resetPassword'])->name('reset-password');
    });

    // ── Protected (valid Sanctum token required) ─────────────────────────────

    Route::middleware('auth:sanctum')->group(function () {

        // Auth / session
        Route::prefix('auth')->name('auth.')->group(function () {
            Route::get('me', [AuthController::class, 'me'])->name('me');
            Route::post('logout', [AuthController::class, 'logout'])->name('logout');
        });

        // Dashboard
        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

        // POS
        Route::prefix('pos')->name('pos.')->group(function () {
            Route::get('products', [PosController::class, 'products'])->name('products');
            Route::get('customer-lookup', [PosController::class, 'customerLookup'])->name('customer-lookup');
            Route::post('order', [PosController::class, 'placeOrder'])->name('order');
            Route::get('recent-orders', [PosController::class, 'recentOrders'])->name('recent-orders');
        });

        // Orders
        Route::get('orders', [OrderController::class, 'index'])->name('orders.index');
        Route::get('orders/{id}', [OrderController::class, 'show'])->name('orders.show');
        Route::put('orders/{id}/status', [OrderController::class, 'updateStatus'])->name('orders.update-status');
        Route::get('orders/{id}/returns', [OrderController::class, 'returns'])->name('orders.returns');
        Route::post('orders/{id}/refund', [OrderController::class, 'createRefund'])->name('orders.refund');

        // Products
        Route::get('products', [ProductController::class, 'index'])->name('products.index');
        Route::get('products/meta', [ProductController::class, 'meta'])->name('products.meta');
        Route::get('products/{id}', [ProductController::class, 'show'])->name('products.show');
        Route::post('products', [ProductController::class, 'store'])->name('products.store');
        Route::post('products/bulk', [ProductController::class, 'bulkStore'])->name('products.bulk-store');
        Route::put('products/{id}', [ProductController::class, 'update'])->name('products.update');
        Route::post('products/{id}/update', [ProductController::class, 'fullUpdate'])->name('products.full-update');

        // Products — AI
        Route::prefix('products/ai')->name('products.ai.')->group(function () {
            Route::post('description', [ProductAiController::class, 'generateDescription'])->name('description');
            Route::post('features',    [ProductAiController::class, 'generateFeatures'])->name('features');
        });

        // Inventory
        Route::get('inventory', [InventoryController::class, 'index'])->name('inventory.index');
        Route::post('inventory/adjust', [InventoryController::class, 'adjust'])->name('inventory.adjust');
        Route::get('inventory/{productId}/movements', [InventoryController::class, 'movements'])->name('inventory.movements');

        // Customers
        Route::get('customers', [CustomerController::class, 'index'])->name('customers.index');
        Route::get('customers/{id}', [CustomerController::class, 'show'])->name('customers.show');
        Route::get('customers/{id}/orders', [CustomerController::class, 'orders'])->name('customers.orders');
        Route::get('customers/{id}/wallet', [CustomerController::class, 'wallet'])->name('customers.wallet');
        Route::get('customers/{id}/returns', [CustomerController::class, 'returns'])->name('customers.returns');

        // Purchases
        Route::get('purchases', [PurchaseController::class, 'index'])->name('purchases.index');
        Route::post('purchases', [PurchaseController::class, 'store'])->name('purchases.store');

        // Parties (Suppliers)
        Route::get('parties', [PartyController::class, 'index'])->name('parties.index');
        Route::post('parties', [PartyController::class, 'store'])->name('parties.store');

        // Expenses
        Route::get('expenses/categories', [ExpenseController::class, 'categories'])->name('expenses.categories');
        Route::get('expenses', [ExpenseController::class, 'index'])->name('expenses.index');
        Route::post('expenses', [ExpenseController::class, 'store'])->name('expenses.store');

        // Cash Book
        Route::get('cash-book', [CashBookController::class, 'index'])->name('cash-book.index');
        Route::post('cash-book', [CashBookController::class, 'store'])->name('cash-book.store');

        // Reports
        Route::prefix('reports')->name('reports.')->group(function () {
            Route::get('sales', [ReportController::class, 'sales'])->name('sales');
            Route::get('stock', [ReportController::class, 'stock'])->name('stock');
            Route::get('expenses', [ReportController::class, 'expenses'])->name('expenses');
            Route::get('profit-loss', [ReportController::class, 'profitLoss'])->name('profit-loss');
            Route::get('gst', [ReportController::class, 'gst'])->name('gst');
        });

        // Returns (sale returns)
        Route::get('returns', [ReturnController::class, 'index'])->name('returns.index');
        Route::get('returns/{id}', [ReturnController::class, 'show'])->name('returns.show');
        Route::patch('returns/{id}/approve', [ReturnController::class, 'approve'])->name('returns.approve');
        Route::patch('returns/{id}/reject', [ReturnController::class, 'reject'])->name('returns.reject');

        // Customer Dues
        Route::get('customer-dues', [CustomerDuesController::class, 'index'])->name('customer-dues.index');
        Route::get('customer-dues/{id}', [CustomerDuesController::class, 'statement'])->name('customer-dues.statement');
        Route::post('customer-dues/{id}/payment', [CustomerDuesController::class, 'recordPayment'])->name('customer-dues.payment');
    });
});
