<?php

use App\Http\Controllers\Delivery\AttendanceController;
use App\Http\Controllers\Delivery\AuthController;
use App\Http\Controllers\Delivery\AvailabilityController;
use App\Http\Controllers\Delivery\DashboardController;
use App\Http\Controllers\Delivery\DocumentController;
use App\Http\Controllers\Delivery\EarningsController;
use App\Http\Controllers\Delivery\IdCardController;
use App\Http\Controllers\Delivery\LocationController;
use App\Http\Controllers\Delivery\OrderController;
use App\Http\Controllers\Delivery\PerformanceController;
use App\Http\Controllers\Delivery\SettlementController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Delivery Daddy API Routes
|--------------------------------------------------------------------------
|
| Routes for the Delivery Daddy Flutter app used by delivery partners.
| All routes are prefixed with /delivery/v1.
|
*/

Route::prefix('delivery/v1')->name('delivery.')->group(function () {

    Route::prefix('auth')->name('auth.')->group(function () {
        Route::post('login', [AuthController::class, 'login'])->name('login');
        Route::post('register/send-otp', [AuthController::class, 'sendRegistrationOtp'])->name('register.send-otp');
        Route::post('register', [AuthController::class, 'register'])->name('register');
    });

    Route::middleware(['auth:sanctum', 'deliver_boy', 'delivery_partner_module'])->group(function () {

        Route::prefix('auth')->name('auth.')->group(function () {
            Route::post('logout', [AuthController::class, 'logout'])->name('logout');
            Route::get('me', [AuthController::class, 'me'])->name('me');
            Route::delete('account', [AuthController::class, 'deleteAccount'])->name('account.delete');
        });

        Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
        Route::get('performance', [PerformanceController::class, 'show'])->name('performance.show');
        Route::get('earnings/history', [EarningsController::class, 'history'])->name('earnings.history');
        Route::get('earnings/month-rewards', [EarningsController::class, 'monthRewards'])->name('earnings.month-rewards');
        Route::get('earnings/weekly-incentive', [EarningsController::class, 'weeklyIncentive'])->name('earnings.weekly-incentive');

        Route::prefix('settlements')->name('settlements.')->group(function () {
            Route::get('summary', [SettlementController::class, 'summary'])->name('summary');
            Route::get('cod/today', [SettlementController::class, 'codToday'])->name('cod.today');
            Route::get('cod/history', [SettlementController::class, 'codHistory'])->name('cod.history');
            Route::post('cod/submit', [SettlementController::class, 'submitCodHandover'])->name('cod.submit');
            Route::post('cod/submit-order', [SettlementController::class, 'submitCodOrder'])->name('cod.submit-order');
            Route::get('payouts', [SettlementController::class, 'payouts'])->name('payouts');
            Route::post('payouts/{id}/acknowledge', [SettlementController::class, 'acknowledgePayout'])->name('payouts.acknowledge');
            Route::post('payouts/{id}/dispute', [SettlementController::class, 'disputePayout'])->name('payouts.dispute');
        });
        Route::get('realtime-config', [DashboardController::class, 'realtimeConfig'])->name('realtime-config');

        Route::get('availability', [AvailabilityController::class, 'show'])->name('availability.show');
        Route::put('availability', [AvailabilityController::class, 'update'])->name('availability.update');

        Route::prefix('attendance')->name('attendance.')->group(function () {
            Route::get('calendar', [AttendanceController::class, 'calendar'])->name('calendar');
            Route::get('day', [AttendanceController::class, 'day'])->name('day');
            Route::post('break/start', [AttendanceController::class, 'startBreak'])->name('break.start');
            Route::post('break/stop', [AttendanceController::class, 'stopBreak'])->name('break.stop');
            Route::get('leave', [AttendanceController::class, 'leaveIndex'])->name('leave.index');
            Route::post('leave', [AttendanceController::class, 'leaveStore'])->name('leave.store');
        });

        Route::get('profile/documents', [DocumentController::class, 'show'])->name('profile.documents.show');
        Route::post('profile/documents', [DocumentController::class, 'store'])->name('profile.documents.store');
        Route::get('profile/id-card', [IdCardController::class, 'show'])->name('profile.id-card.show');
        Route::post('profile/id-card/photo', [IdCardController::class, 'uploadPhoto'])->name('profile.id-card.photo');

        Route::get('orders', [OrderController::class, 'index'])->name('orders.index');
        Route::get('orders/pending-offers', [OrderController::class, 'pendingOffers'])->name('orders.pending-offers');
        Route::get('orders/{id}', [OrderController::class, 'show'])->name('orders.show');
        Route::post('orders/{id}/accept', [OrderController::class, 'accept'])->name('orders.accept');
        Route::post('orders/{id}/reject', [OrderController::class, 'reject'])->name('orders.reject');
        Route::post('orders/{id}/expire', [OrderController::class, 'expire'])->name('orders.expire');
        Route::put('orders/{id}/status', [OrderController::class, 'updateStatus'])->name('orders.status');
        Route::post('orders/{id}/request-delivery-otp', [OrderController::class, 'requestDeliveryOtp'])->name('orders.request-otp');
        Route::get('orders/{id}/cod-upi', [OrderController::class, 'codUpi'])->name('orders.cod-upi');
        Route::post('orders/{id}/verify-delivery-otp', [OrderController::class, 'verifyDeliveryOtp'])->name('orders.verify-otp');
        Route::post('orders/{id}/report-issue', [OrderController::class, 'reportIssue'])->name('orders.report-issue');

        Route::post('location', [LocationController::class, 'store'])->name('location.store');
        Route::post('location/heartbeat', [LocationController::class, 'heartbeat'])->name('location.heartbeat');
    });
});
