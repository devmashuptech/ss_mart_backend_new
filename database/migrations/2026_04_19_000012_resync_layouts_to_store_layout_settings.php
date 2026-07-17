<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Idempotent re-sync: ensures every (store, layout) pair has a row in
 * store_layout_settings.
 *
 * New rows are created using the layout's own settings/custom_css as defaults.
 * Existing rows are never modified — only missing rows are inserted.
 *
 * Active layout assignment for a new store:
 *   - Uses the layout marked is_active = true in the layouts table.
 *   - Only one layout is set as is_active per store.
 *
 * When to run:
 *   - After a super-admin creates a new layout (so existing stores immediately
 *     get a store_layout_settings row for it).
 *   - After a new store is created manually (so it gets rows for all existing layouts).
 *   - Any time you want to ensure the pivot table is fully populated.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('store_layout_settings')) {
            return;
        }

        $stores  = DB::table('stores')->get(['id']);
        $layouts = DB::table('layouts')->get(['id', 'is_active', 'settings', 'custom_css']);

        if ($layouts->isEmpty() || $stores->isEmpty()) {
            return;
        }

        // Index which (store_id, layout_id) pairs already exist
        $existing = DB::table('store_layout_settings')
            ->get(['store_id', 'layout_id'])
            ->mapWithKeys(fn ($row) => ["{$row->store_id}:{$row->layout_id}" => true])
            ->toArray();

        $now  = now();
        $rows = [];

        foreach ($stores as $store) {
            // Does this store already have ANY active layout set?
            $hasActive = DB::table('store_layout_settings')
                ->where('store_id', $store->id)
                ->where('is_active', true)
                ->exists();

            foreach ($layouts as $layout) {
                $key = "{$store->id}:{$layout->id}";

                if (isset($existing[$key])) {
                    // Row already present — do not overwrite anything
                    continue;
                }

                // Determine is_active for this new row:
                //   - If store has no active layout yet, mirror the layout template's is_active flag
                //   - If store already has an active layout, new rows default to false
                $isActive = (! $hasActive) && $layout->is_active;

                // Once we assign an active row for this store, mark it so we
                // don't assign a second one in the same loop iteration
                if ($isActive) {
                    $hasActive = true;
                }

                $rows[] = [
                    'store_id'   => $store->id,
                    'layout_id'  => $layout->id,
                    'custom_css' => $layout->custom_css,
                    'settings'   => $layout->settings,   // already JSON string in DB
                    'is_active'  => $isActive ? 1 : 0,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        }

        // Insert in chunks to avoid oversized queries
        foreach (array_chunk($rows, 100) as $chunk) {
            DB::table('store_layout_settings')->insert($chunk);
        }
    }

    /**
     * Removes only the rows that this migration inserted (i.e. rows not present
     * before this migration ran cannot be identified reliably, so down() is a
     * best-effort NO-OP to avoid accidental data loss).
     *
     * To fully revert, drop and re-seed store_layout_settings manually or roll
     * back migration 000010 (which drops the table entirely).
     */
    public function down(): void
    {
        // Intentionally empty — insertion-only, non-destructive migration.
    }
};
