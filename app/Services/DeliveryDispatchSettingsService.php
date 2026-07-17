<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Store-scoped rules for rider dispatch: grouped/addon batching and
 * delivery issue reporting from the rider app.
 */
class DeliveryDispatchSettingsService
{
    public const KEY_ENABLE_ADDON_BATCH = 'enable_addon_batch';

    public const KEY_BATCH_MAX_DETOUR_KM = 'batch_max_detour_km';

    public const KEY_BATCH_MAX_ADDRESS_DISTANCE_KM = 'batch_max_address_distance_km';

    public const KEY_MAX_ORDERS_PER_RIDER = 'max_orders_per_rider';

    public const KEY_ENABLE_CANNOT_COMPLETE = 'enable_cannot_complete_delivery';

    public function isAddonBatchEnabled(?int $storeId = null): bool
    {
        $storeId ??= StoreService::currentId();

        // Default ON so existing stores keep current behavior until admin changes it.
        return filter_var(
            $this->value($storeId, self::KEY_ENABLE_ADDON_BATCH, '1'),
            FILTER_VALIDATE_BOOL
        );
    }

    public function batchMaxDetourKm(?int $storeId = null): float
    {
        $storeId ??= StoreService::currentId();

        return max(0.1, (float) $this->value(
            $storeId,
            self::KEY_BATCH_MAX_DETOUR_KM,
            (string) config('delivery.batch_max_detour_km', 2)
        ));
    }

    public function batchMaxAddressDistanceKm(?int $storeId = null): float
    {
        $storeId ??= StoreService::currentId();

        return max(0.1, (float) $this->value(
            $storeId,
            self::KEY_BATCH_MAX_ADDRESS_DISTANCE_KM,
            (string) config('delivery.batch_max_address_distance_km', 3)
        ));
    }

    public function maxOrdersPerRider(?int $storeId = null): int
    {
        $storeId ??= StoreService::currentId();

        return max(1, min(5, (int) $this->value(
            $storeId,
            self::KEY_MAX_ORDERS_PER_RIDER,
            (string) config('delivery.max_orders_per_rider', 2)
        )));
    }

    public function isCannotCompleteEnabled(?int $storeId = null): bool
    {
        $storeId ??= StoreService::currentId();

        return filter_var(
            $this->value($storeId, self::KEY_ENABLE_CANNOT_COMPLETE, '1'),
            FILTER_VALIDATE_BOOL
        );
    }

    /**
     * @return array{
     *     enable_addon_batch: bool,
     *     batch_max_detour_km: float,
     *     batch_max_address_distance_km: float,
     *     max_orders_per_rider: int,
     *     enable_cannot_complete_delivery: bool
     * }
     */
    public function settingsForFrontend(?int $storeId = null): array
    {
        $storeId ??= StoreService::currentId();

        return [
            'enable_addon_batch' => $this->isAddonBatchEnabled($storeId),
            'batch_max_detour_km' => $this->batchMaxDetourKm($storeId),
            'batch_max_address_distance_km' => $this->batchMaxAddressDistanceKm($storeId),
            'max_orders_per_rider' => $this->maxOrdersPerRider($storeId),
            'enable_cannot_complete_delivery' => $this->isCannotCompleteEnabled($storeId),
        ];
    }

    /**
     * Flags exposed to the rider mobile app.
     *
     * @return array{can_report_cannot_complete: bool, addon_batch_enabled: bool}
     */
    public function riderFeatureFlags(?int $storeId = null): array
    {
        $storeId ??= StoreService::currentId();

        return [
            'can_report_cannot_complete' => $this->isCannotCompleteEnabled($storeId),
            'addon_batch_enabled' => $this->isAddonBatchEnabled($storeId),
        ];
    }

    public function saveBatchSettings(int $storeId, array $validated): array
    {
        $this->put($storeId, self::KEY_ENABLE_ADDON_BATCH, ! empty($validated['enable_addon_batch']) ? '1' : '0');
        $this->put($storeId, self::KEY_BATCH_MAX_DETOUR_KM, (string) $validated['batch_max_detour_km']);
        $this->put($storeId, self::KEY_BATCH_MAX_ADDRESS_DISTANCE_KM, (string) $validated['batch_max_address_distance_km']);
        $this->put($storeId, self::KEY_MAX_ORDERS_PER_RIDER, (string) (int) $validated['max_orders_per_rider']);

        return $this->settingsForFrontend($storeId);
    }

    public function saveCannotCompleteSettings(int $storeId, bool $enabled): array
    {
        $this->put($storeId, self::KEY_ENABLE_CANNOT_COMPLETE, $enabled ? '1' : '0');

        return $this->settingsForFrontend($storeId);
    }

    /** @deprecated Use saveBatchSettings / saveCannotCompleteSettings */
    public function save(int $storeId, array $validated): array
    {
        $this->put($storeId, self::KEY_ENABLE_ADDON_BATCH, ! empty($validated['enable_addon_batch']) ? '1' : '0');
        $this->put($storeId, self::KEY_BATCH_MAX_DETOUR_KM, (string) $validated['batch_max_detour_km']);
        $this->put($storeId, self::KEY_BATCH_MAX_ADDRESS_DISTANCE_KM, (string) $validated['batch_max_address_distance_km']);
        $this->put($storeId, self::KEY_MAX_ORDERS_PER_RIDER, (string) (int) $validated['max_orders_per_rider']);
        $this->put($storeId, self::KEY_ENABLE_CANNOT_COMPLETE, ! empty($validated['enable_cannot_complete_delivery']) ? '1' : '0');

        return $this->settingsForFrontend($storeId);
    }

    private function value(int $storeId, string $key, string $default): string
    {
        $raw = DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', $key)
            ->value('value');

        if ($raw === null || $raw === '') {
            return $default;
        }

        return (string) $raw;
    }

    private function put(int $storeId, string $key, string $value): void
    {
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => $key],
            ['value' => $value]
        );
    }
}
