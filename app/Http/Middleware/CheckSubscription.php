<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Inertia\Inertia;

class CheckSubscription
{
    /**
     * Handle an incoming request.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        // Skip check for super admins
        if ($user && $user->is_super_admin) {
            return $next($request);
        }

        // Skip check for customers
        if ($user && $user->role === 'customer') {
            return $next($request);
        }

        // Check if the app (single tenant) has active subscription
        if ($user && $user->role === 'admin') {
            $subscription = \App\Models\Subscription::whereIn('status', ['trial', 'active'])
                ->where('end_date', '>=', now())
                ->first();

            // No subscription found - redirect to subscribe page
            if (!$subscription) {
                if ($request->expectsJson()) {
                    return response()->json([
                        'message' => 'No active subscription found. Please subscribe to continue.',
                        'redirect' => route('admin.subscribe'),
                    ], 403);
                }

                return redirect()->route('admin.subscribe')
                    ->with('error', 'You need an active subscription to access the admin panel.');
            }

            // Check if in grace period (1 day after expiry)
            if ($subscription->isInGracePeriod()) {
                // Allow access but show warning
                session()->flash('warning', 'Your subscription has expired. You have 1 day grace period to renew.');
                return $next($request);
            }

            // Check if expired beyond grace period
            if ($subscription->isExpired() && !$subscription->isInGracePeriod()) {
                if ($request->expectsJson()) {
                    return response()->json([
                        'message' => 'Your subscription has expired. Please renew to continue.',
                        'redirect' => route('admin.subscription.expired'),
                    ], 403);
                }

                return redirect()->route('admin.subscription.expired')
                    ->with('error', 'Your subscription has expired. Please renew to access the admin panel.');
            }

            // Subscription is active or in trial
            return $next($request);
        }

        return $next($request);
    }
}
