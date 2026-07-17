<?php

namespace App\Services;

use App\Models\Store;
use RuntimeException;

class StoreService
{
    private static ?Store $resolved = null;

    /**
     * Runtime override — set by SetActiveStore middleware for super admin
     * store-switching. null means use the config default.
     */
    private static ?int $overrideId = null;

    /**
     * Override the active store ID for this request (super admin switching).
     * Resets the resolved-store cache so current() re-queries.
     */
    public static function setActiveId(int $id): void
    {
        static::$overrideId = $id;
        static::$resolved   = null;
    }

    /**
     * Return the currently active Store model.
     *
     * Today (single-store mode): reads from config('store.active_store_id').
     * Tomorrow (multi-tenant): swap this one method to resolve by subdomain,
     * custom domain, or any other mechanism — nothing else needs to change.
     */
    public static function current(): Store
    {
        if (static::$resolved === null) {
            $id = static::$overrideId ?? (int) config('store.active_store_id', 1);

            /** @var Store|null $store */
            $store = Store::find($id);

            if ($store === null) {
                throw new RuntimeException(
                    "Active store (ID: {$id}) not found. Run migrations to create the stores table."
                );
            }

            static::$resolved = $store;
        }

        return static::$resolved;
    }

    /**
     * Return just the active store_id integer.
     * Use this in query builders to avoid loading the full Store model.
     */
    public static function currentId(): int
    {
        return static::$overrideId ?? (int) config('store.active_store_id', 1);
    }

    /**
     * Reset the static cache.
     * Useful in tests or when switching stores at runtime.
     */
    public static function reset(): void
    {
        static::$resolved   = null;
        static::$overrideId = null;
    }

    /**
     * Override the resolved store (for testing / super-admin store switching).
     */
    public static function setStore(Store $store): void
    {
        static::$resolved = $store;
    }
}
