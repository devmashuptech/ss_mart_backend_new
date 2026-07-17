<?php

use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Middleware\HandleCors;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        then: function () {
            // Load installation routes
            require __DIR__.'/../routes/install.php';

            if (file_exists(__DIR__.'/../routes/migrate.php')) {
                require __DIR__.'/../routes/migrate.php';
            }

            // MDaddy handheld device API
            Route::middleware('api')
                ->group(base_path('routes/mdaddyapi.php'));

            // RetailDaddy Flutter admin app API
            Route::middleware('api')
                ->group(base_path('routes/retaildaddy.php'));

            // Delivery Daddy rider app API
            Route::middleware('api')
                ->group(base_path('routes/deliveryapi.php'));

            // Retail Daddy (RD) sync API — public, no auth
            Route::prefix('myapi')
                ->group(base_path('routes/myapi.php'));
        }
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        $middleware->web(append: [
            HandleAppearance::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
            \App\Http\Middleware\CheckInstallation::class,
            \App\Http\Middleware\SetActiveStore::class,
        ]);

        $middleware->api(prepend: [
            HandleCors::class,
        ]);

        $middleware->api(append: [
            \App\Http\Middleware\SetActiveStore::class,
        ]);

        $middleware->alias([
            'admin' => \App\Http\Middleware\AdminMiddleware::class,
            'deliver_boy' => \App\Http\Middleware\DeliverBoyMiddleware::class,
            'subscription' => \App\Http\Middleware\CheckSubscription::class,
            'module_access' => \App\Http\Middleware\CheckModuleAccess::class,
            'delivery_partner_module' => \App\Http\Middleware\EnsureDeliveryPartnerModule::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Ensure API routes return JSON for all errors
        $exceptions->shouldRenderJsonWhen(function (Request $request) {
            return $request->is('api/*') || $request->is('mdaddy/*') || $request->is('delivery/*') || $request->expectsJson();
        });

        // Unauthenticated — return 401 JSON for mdaddy and API routes
        $exceptions->renderable(function (\Illuminate\Auth\AuthenticationException $e, Request $request) {
            if ($request->is('mdaddy/*') || $request->is('api/*') || $request->is('delivery/*')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthorized. Please log in to continue.',
                ], 401);
            }
        });

        // Custom handler for validation errors on API and MDaddy routes
        $exceptions->renderable(function (ValidationException $e, Request $request) {
            if ($request->is('api/*') || $request->is('mdaddy/*') || $request->is('delivery/*')) {
                return response()->json([
                    'success' => false,
                    'message' => 'Validation failed',
                    'errors' => $e->errors(),
                ], 422);
            }
        });

        // Redirect to installer for database errors (when app not installed)
        $exceptions->renderable(function (\Throwable $e, Request $request) {
            // Skip install routes
            if ($request->is('install') || $request->is('install/*')) {
                return null;
            }

            // Check if it's a database or session error
            $isDatabaseError = $e instanceof \PDOException
                || $e instanceof \Illuminate\Database\QueryException
                || str_contains($e->getMessage(), 'sessions')
                || str_contains($e->getMessage(), 'database')
                || str_contains($e->getMessage(), 'Base table or view not found');

            if ($isDatabaseError) {
                try {
                    // Check if app is not installed
                    $isInstalled = \Illuminate\Support\Facades\Storage::disk('local')->exists('installed');
                    if (! $isInstalled) {
                        return redirect('/install');
                    }
                } catch (\Exception $ex) {
                    // If we can't check installation status, redirect to install
                    return redirect('/install');
                }
            }

            return null;
        });
    })
    ->withBroadcasting(
        __DIR__.'/../routes/channels.php',
        ['middleware' => ['auth:sanctum']],
    )
    ->create();
