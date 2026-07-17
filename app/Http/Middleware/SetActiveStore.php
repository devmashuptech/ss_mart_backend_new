<?php

namespace App\Http\Middleware;

use App\Models\Store;
use App\Services\StoreService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetActiveStore
{
    /**
     * Resolve the active store and bind it into the service container
     * so any code can do `app(Store::class)` to get the current store.
     *
     * In single-store mode this is a lightweight config read + one cached DB lookup.
     * When moving to multi-tenancy, update StoreService::current() — this
     * middleware does not need to change.
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Resolve active store from the authenticated user's store_id,
        // falling back to the config default if no user is logged in.
        $user = $request->user();

        if ($user && $user->is_super_admin) {
            // Super admin: honour explicit store-switch session value if set.
            // API requests have no session middleware — guard against RuntimeException.
            $overrideId = $request->hasSession() ? $request->session()->get('super_admin_store_id') : null;
            if ($overrideId) {
                StoreService::setActiveId((int) $overrideId);
            } elseif (!empty($user->store_id)) {
                // No session (e.g. Flutter API token request) — use the store_id persisted
                // to the users table by StoreSwitchController when the admin last switched.
                StoreService::setActiveId((int) $user->store_id);
            }
            // If neither, falls back to config('store.active_store_id', 1) via StoreService.
        } elseif ($user && !empty($user->store_id)) {
            // Regular user: use their assigned store_id.
            StoreService::setActiveId((int) $user->store_id);
        } elseif ($request->filled('store_id')) {
            // Unauthenticated request (e.g. Flutter public routes): use the
            // store_id query/body parameter sent by the client.
            $requestedId = (int) $request->input('store_id');
            if ($requestedId > 0) {
                StoreService::setActiveId($requestedId);
            }
        }

        // Bind the current store as a scoped singleton so it's resolved once
        // per request and the same instance is returned throughout.
        app()->scoped(Store::class, fn () => StoreService::current());

        return $next($request);
    }
}
