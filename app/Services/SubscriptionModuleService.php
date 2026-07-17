<?php

namespace App\Services;

use App\Models\Subscription;
use Illuminate\Support\Facades\DB;

class SubscriptionModuleService
{
    public const MODULE_DELIVERY_PARTNER = 'delivery_partner';

    /** Matches module-list.ts REQUIRED_MODULE_KEYS and CheckModuleAccess REQUIRED_MODULES. */
    public const REQUIRED_MODULES = [
        'dashboard', 'products', 'orders', 'customers', 'returns',
        'categories', 'brands', 'banners', 'deals',
        'delivery_areas', 'time_slots',
        'settings', 'theme', 'site_config', 'web_settings', 'store_users',
        'credits', 'message_settings',
    ];

    public static function normalizeModules(array $modules): array
    {
        return array_values(array_unique(array_merge(self::REQUIRED_MODULES, $modules)));
    }

    /**
     * @return array<string>|null Null = no module restrictions (legacy plans).
     */
    public static function getEnabledModules(?int $storeId = null): ?array
    {
        $subscription = Subscription::query()
            ->whereIn('status', ['trial', 'active'])
            ->where('end_date', '>=', now())
            ->with('plan')
            ->first();

        if (! $subscription || ! $subscription->plan) {
            return null;
        }

        $modules = $subscription->plan->modules;

        if (empty($modules)) {
            return null;
        }

        return array_values($modules);
    }

    public static function hasModule(string $module, ?int $storeId = null): bool
    {
        $enabled = self::getEnabledModules($storeId);

        if ($enabled === null) {
            return true;
        }

        return in_array($module, $enabled, true);
    }

    public static function isDeliveryPartnerEnabled(?int $storeId = null): bool
    {
        return self::hasModule(self::MODULE_DELIVERY_PARTNER, $storeId);
    }

    public static function disableCustomChargeMode(?int $storeId = null): void
    {
        $storeId ??= StoreService::currentId();

        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => 'custom_delivery_charge_mode'],
            ['value' => '0']
        );
    }

    public static function disableCustomChargeModeForPlan(int $planId): void
    {
        $storeIds = Subscription::query()
            ->where('plan_id', $planId)
            ->whereIn('status', ['trial', 'active'])
            ->pluck('store_id')
            ->unique()
            ->filter()
            ->values();

        if ($storeIds->isEmpty()) {
            self::disableCustomChargeMode();

            return;
        }

        foreach ($storeIds as $storeId) {
            self::disableCustomChargeMode((int) $storeId);
        }
    }
}
