<?php

namespace App\Http\Middleware;

use App\Services\SubscriptionModuleService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureDeliveryPartnerModule
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! SubscriptionModuleService::isDeliveryPartnerEnabled()) {
            return response()->json([
                'success' => false,
                'message' => 'Delivery partner feature is not enabled for this store subscription.',
            ], 403);
        }

        return $next($request);
    }
}
