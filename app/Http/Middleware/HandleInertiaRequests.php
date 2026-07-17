<?php

namespace App\Http\Middleware;

use App\Http\Controllers\Admin\ThemeController;
use App\Models\Layout;
use App\Models\Setting;
use App\Models\StoreLayoutSetting;
use App\Models\WebSetting;
use App\Services\StoreService;
use App\Services\SubscriptionModuleService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\View;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        try {
            $settings = Setting::allSettings();
        } catch (\Exception $e) {
            $settings = [];
        }

        // Load active layout's per-store settings — used for both CSS and shared props
        try {
            $sls = StoreLayoutSetting::where('store_id', StoreService::currentId())
                ->where('is_active', true)
                ->first();
            $stored = $sls?->settings;
            $activeLayoutSettings = is_array($stored) ? $stored : (json_decode($stored ?? '{}', true) ?? []);
        } catch (\Exception $e) {
            $activeLayoutSettings = [];
        }

        // Effective settings = global defaults merged with layout-specific overrides
        // This means each layout can have its own colours, fonts, and behavior
        $effectiveSettings = array_merge($settings, $activeLayoutSettings);

        // Share settings with blade templates
        View::share('appSettings', $effectiveSettings);

        // Share theme CSS override for storefront injection only (not admin panel)
        $isAdminRoute = $request->is('admin') || $request->is('admin/*');
        View::share('themeStyles', $isAdminRoute ? '' : ThemeController::buildThemeCss($effectiveSettings));

        $isAdminPage = $request->is('admin') || $request->is('admin/*');
        try {
            $navPages = $isAdminPage ? [] : WebSetting::where('is_active', true)
                ->where(function ($q) {
                    $q->where('show_in_header', true)->orWhere('show_in_footer', true);
                })
                ->orderBy('sort_order')
                ->get(['id', 'title', 'slug', 'show_in_header', 'show_in_footer'])
                ->toArray();
        } catch (\Exception $e) {
            $navPages = [];
        }

        // layoutSettings = behavior defaults merged with all stored layout values
        $layoutSettings = array_merge(ThemeController::$layoutDefaults, $activeLayoutSettings);

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'googleMapsApiKey' => config('maps.google_api_key'),
            'auth' => [
                'user' => $request->user(),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'settings' => $effectiveSettings,
            'activeLayout' => Layout::where('is_active', true)->value('slug') ?? 'general',
            'layoutSettings' => $layoutSettings,
            'nav_pages' => $navPages,
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'warning' => fn () => $request->session()->get('warning'),
                'info' => fn () => $request->session()->get('info'),
            ],
            // Super admin store switching context (only populated for super admin users on admin routes)
            'superAdminStores' => function () use ($request, $isAdminPage) {
                if (!$isAdminPage) return null;
                $user = $request->user();
                if (!$user || !$user->is_super_admin) return null;
                try {
                    return DB::table('stores')->orderBy('id')->get(['id', 'name', 'is_active']);
                } catch (\Exception) {
                    return null;
                }
            },
            'superAdminActiveStoreId' => function () use ($request, $isAdminPage) {
                if (!$isAdminPage) return null;
                $user = $request->user();
                if (!$user || !$user->is_super_admin) return null;
                return $request->session()->get('super_admin_store_id');
            },
            'subscriptionModules' => fn () => SubscriptionModuleService::getEnabledModules(),
            'deliveryPartnerEnabled' => fn () => SubscriptionModuleService::isDeliveryPartnerEnabled(),
        ];
    }
}
