<?php

namespace App\Http\Middleware;

use App\Services\SubscriptionModuleService;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class CheckModuleAccess
{
    /**
     * These module keys are always accessible regardless of plan configuration.
     * Matches module-list.ts REQUIRED_MODULE_KEYS.
     */
    private const REQUIRED_MODULES = [
        // Core
        'dashboard', 'products', 'orders', 'customers', 'returns',
        // Catalog
        'categories', 'brands', 'banners', 'deals',
        // Delivery
        'delivery_areas', 'time_slots',
        // Configuration
        'settings', 'theme', 'site_config', 'web_settings', 'store_users',
        // Credits (now in Core)
        'credits',
        // Communication — message_settings is always accessible so admins can manage
        // MSG91 credentials; OTP & order notifications run outside admin routes anyway.
        'message_settings',
    ];

    /**
     * Named route prefix → module key.
     * More specific prefixes MUST appear before less specific ones.
     */
    private const ROUTE_MODULE_MAP = [
        // Product sub-features (before generic 'admin.products' prefix)
        'admin.products.variants'          => 'product_variants',
        'admin.products.import'            => 'product_import',
        'admin.products.export'            => 'product_import',
        'admin.products.import.template'   => 'product_import',
        'admin.product-attributes'         => 'product_variants',
        // Core
        'admin.dashboard'                  => 'dashboard',
        'admin.products'                   => 'products',
        'admin.orders'                     => 'orders',
        'admin.customers'                  => 'customers',
        'admin.returns'                    => 'returns',
        // Catalog
        'admin.categories'                 => 'categories',
        'admin.subcategories'              => 'categories',
        'admin.brands'                     => 'brands',
        'admin.banners'                    => 'banners',
        'admin.deals'                      => 'deals',
        // Delivery
        'admin.delivery-areas'             => 'delivery_areas',
        'admin.delivery-pincodes'          => 'delivery_areas',
        'admin.delivery-states'            => 'delivery_areas',
        'admin.delivery-criteria'          => 'delivery_areas',
        'admin.delivery-mode'              => 'delivery_areas',
        'admin.delivery-tracking'          => 'delivery_tracking',
        'admin.rider-delivery'             => 'delivery_partner',
        'admin.rider-contact'              => 'delivery_partner',
        'admin.rider-settlements'          => 'delivery_partner',
        'admin.delivery-documents'         => 'delivery_partner',
        'admin.delivery-boys'              => 'delivery_partner',
        'admin.orders.assign-rider'        => 'delivery_partner',
        // Advanced
        'admin.pos'                        => 'pos',
        'admin.time-slots'                 => 'time_slots',
        'admin.credits'                    => 'credits',
        'admin.inventory'                  => 'inventory',
        'admin.reviews'                    => 'reviews',
        'admin.bill-templates'             => 'bill_templates',
        'admin.bill-templates-api'         => 'bill_templates',
        // Finance
        'admin.purchases'                  => 'purchases',
        'admin.parties'                    => 'parties',
        'admin.expenses'                   => 'expenses',
        'admin.cash-book'                  => 'cash_book',
        'admin.gst'                        => 'gst',
        'admin.customer-dues'              => 'customer_dues',
        // Marketing
        'admin.coupons'                    => 'coupons',
        'admin.loyalty'                    => 'loyalty',
        'admin.referral'                   => 'referral',
        // Reports
        'admin.reports'                    => 'reports',
        // Communication
        'admin.whatsapp-templates'         => 'whatsapp_templates',
        'admin.whatsapp-trigger-mappings'  => 'whatsapp_templates',
        'admin.whatsapp-test-message'      => 'whatsapp_templates',
        'admin.whatsapp-credentials'       => 'whatsapp_templates',
        'admin.whatsapp-campaign'          => 'whatsapp_campaigns',
        'admin.message-settings'           => 'message_settings',
        'admin.push-notifications'         => 'push_notifications',
        // Configuration
        'admin.settings'                   => 'settings',
        'admin.theme'                      => 'theme',
        'admin.site-config'                => 'site_config',
        'admin.web-settings'               => 'web_settings',
        'admin.store-users'                => 'store_users',
        'admin.layouts'                    => 'layouts',
    ];

    /**
     * URL path substring → module key (for routes without a name).
     */
    private const URL_MODULE_MAP = [
        '/products/generate-'    => 'product_ai',
        '/categories/generate-'  => 'product_ai',
        '/subcategories/generate-' => 'product_ai',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $module = $this->resolveModule($request);

        // Route not mapped to any module → allow
        if (!$module) {
            return $next($request);
        }

        // Required modules are always accessible
        if (in_array($module, self::REQUIRED_MODULES)) {
            return $next($request);
        }

        // Get enabled modules from the active subscription plan
        $enabledModules = $this->getEnabledModules();

        // Null = no restrictions configured (backwards compatible) → allow
        if ($enabledModules === null) {
            return $next($request);
        }

        if (!in_array($module, $enabledModules)) {
            return $this->deny($request, $module);
        }

        return $next($request);
    }

    private function resolveModule(Request $request): ?string
    {
        $routeName = $request->route()?->getName();

        if ($routeName) {
            foreach (self::ROUTE_MODULE_MAP as $prefix => $module) {
                if ($routeName === $prefix || str_starts_with($routeName, $prefix . '.')) {
                    return $module;
                }
            }
        }

        // Fallback: check URL path for unnamed routes
        $path = $request->getPathInfo();
        foreach (self::URL_MODULE_MAP as $substring => $module) {
            if (str_contains($path, $substring)) {
                return $module;
            }
        }

        return null;
    }

    private function getEnabledModules(): ?array
    {
        return SubscriptionModuleService::getEnabledModules();
    }

    private function deny(Request $request, string $module): Response
    {
        $label = ucwords(str_replace('_', ' ', $module));

        // JSON-only API calls (non-Inertia)
        if (!$request->header('X-Inertia') && $request->expectsJson()) {
            return response()->json([
                'message' => "The \"{$label}\" module is not included in your current subscription plan.",
            ], 403);
        }

        // Inertia or regular browser request → render dedicated page
        return Inertia::render('Admin/ModuleAccessDenied', [
            'module' => $module,
            'label'  => $label,
        ])->toResponse($request)->setStatusCode(403);
    }
}
