<?php

use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;

/**
 * TEMPORARY MIGRATION ROUTE
 * DELETE THIS FILE AFTER USE FOR SECURITY
 *
 * Access via: https://ecomai.mashuptech.co.in/migrate-now?secret=YOUR_SECRET_KEY
 */
Route::get('/migrate-now', function () {
    // Add a secret key for security
    if (request()->get('secret') !== 'CHANGE_THIS_SECRET_KEY_123') {
        abort(403, 'Unauthorized');
    }

    try {
        // Run migrations
        Artisan::call('migrate', ['--force' => true]);
        $migrateOutput = Artisan::output();

        // Clear caches
        Artisan::call('optimize:clear');
        $cacheOutput = Artisan::output();

        return response()->json([
            'success' => true,
            'message' => 'Migrations completed successfully',
            'migrate_output' => $migrateOutput,
            'cache_output' => $cacheOutput,
        ]);
    } catch (\Exception $e) {
        return response()->json([
            'success' => false,
            'error' => $e->getMessage(),
        ], 500);
    }
});
