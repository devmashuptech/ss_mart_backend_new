<?php

use App\Http\Controllers\InstallController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Installation Routes
|--------------------------------------------------------------------------
|
| Routes for the application installer. These routes are only accessible
| when the application is not yet installed.
|
*/

Route::get('/install', [InstallController::class, 'index'])->name('install.index');
Route::post('/install/super-admin-seeder', [InstallController::class, 'runSuperAdminSeeder'])->name('install.super-admin-seeder');
Route::post('/install/login', [InstallController::class, 'authenticateLogin'])->name('install.login');
Route::get('/install/settings', [InstallController::class, 'getSettings'])->name('install.get-settings');
Route::post('/install/update-settings', [InstallController::class, 'updateSettings'])->name('install.update-settings');
Route::post('/install/seeders', [InstallController::class, 'runSeeders'])->name('install.seeders');
Route::get('/install/plans', [InstallController::class, 'showPlans'])->name('install.plans');
Route::post('/install/subscription', [InstallController::class, 'createSubscription'])->name('install.subscription');
Route::post('/install/plan-modules', [InstallController::class, 'savePlanModules'])->name('install.plan-modules');
Route::post('/install/create-admin', [InstallController::class, 'createAdmin'])->name('install.create-admin');
Route::post('/install/complete', [InstallController::class, 'complete'])->name('install.complete');
