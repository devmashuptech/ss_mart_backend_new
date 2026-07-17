<?php

namespace App\Models;

use App\Services\StoreService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Layout extends Model
{
    protected $fillable = [
        'name', 'slug', 'description', 'preview_image',
        'is_active', 'is_default', 'custom_css', 'settings', 'default_settings',
    ];

    protected $casts = [
        'is_active'        => 'boolean',
        'is_default'       => 'boolean',
        'settings'         => 'array',
        'default_settings' => 'array',
    ];

    // ── Relations ──────────────────────────────────────────────────────────

    public function categories(): BelongsToMany
    {
        return $this->belongsToMany(LayoutCategory::class, 'layout_layout_category');
    }

    public function storeSettings(): HasMany
    {
        return $this->hasMany(StoreLayoutSetting::class);
    }

    // ── Store-scoped helpers ───────────────────────────────────────────────

    /**
     * Return the StoreLayoutSetting row for the current store, or null if none exists.
     */
    public function getStoreSettings(): ?StoreLayoutSetting
    {
        return StoreLayoutSetting::where('store_id', StoreService::currentId())
            ->where('layout_id', $this->id)
            ->first();
    }

    /**
     * Return the settings array for the current store (falls back to global layout settings).
     */
    public function getStoreSettingsArray(): array
    {
        $sls = $this->getStoreSettings();

        return $sls?->settings ?? $this->settings ?? [];
    }

    // ── Active layout resolution (store-scoped) ────────────────────────────

    /**
     * Get the currently active layout for the current store.
     */
    public static function getActive(): self
    {
        $storeId = StoreService::currentId();

        $sls = StoreLayoutSetting::where('store_id', $storeId)
            ->where('is_active', true)
            ->first();

        if ($sls) {
            return self::findOrFail($sls->layout_id);
        }

        // Fallback: first layout in the table
        return self::firstOrFail();
    }

    /**
     * Get the active layout slug for the current store (with fallback).
     */
    public static function activeSlug(): string
    {
        $storeId = StoreService::currentId();

        $layoutId = StoreLayoutSetting::where('store_id', $storeId)
            ->where('is_active', true)
            ->value('layout_id');

        if ($layoutId) {
            return self::where('id', $layoutId)->value('slug') ?? 'general';
        }

        return 'general';
    }

    /**
     * Set this layout as the active one for the current store.
     */
    public function setActive(): void
    {
        $storeId = StoreService::currentId();

        DB::transaction(function () use ($storeId) {
            // Deactivate all layouts for this store
            StoreLayoutSetting::where('store_id', $storeId)
                ->update(['is_active' => false]);

            // Activate this layout for this store (create row if first time)
            StoreLayoutSetting::updateOrCreate(
                ['store_id' => $storeId, 'layout_id' => $this->id],
                ['is_active' => true]
            );
        });
    }

    /**
     * Merge the given key/value pairs into this layout's settings for the current store.
     */
    public function mergeSettings(array $data): void
    {
        $storeId = StoreService::currentId();

        $sls = StoreLayoutSetting::firstOrCreate(
            ['store_id' => $storeId, 'layout_id' => $this->id],
            ['settings' => [], 'is_active' => false]
        );

        $sls->settings = array_merge($sls->settings ?? [], $data);
        $sls->save();
    }

    /**
     * Snapshot the current global settings as the reset point for this layout.
     * This is a super-admin operation — it sets the default for all stores.
     */
    public function saveAsDefault(): void
    {
        $this->update(['default_settings' => $this->settings ?? []]);
    }
}
