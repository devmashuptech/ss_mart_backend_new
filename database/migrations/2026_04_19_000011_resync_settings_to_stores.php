<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Idempotent re-sync: reads the settings key-value table for each store
 * and fills in any NULL columns on the stores row.
 *
 * Safe to run multiple times — only overwrites a stores column when it is
 * currently NULL or an empty string, so manually-set values are preserved.
 *
 * When to run:
 *   - After the initial `000001_create_stores_table` migration if some settings
 *     keys were empty at that time and have since been populated.
 *   - Whenever a store's settings have been updated via the key-value store
 *     and you want those changes reflected in the stores columns.
 */
return new class extends Migration
{
    /**
     * Maps stores column → ordered list of settings keys to try (first non-empty wins).
     */
    private array $columnMap = [
        'name'               => ['shop_name', 'store_name'],
        'logo'               => ['shop_logo', 'logo'],
        'tagline'            => ['shop_tagline', 'tagline'],
        'phone'              => ['shop_phone', 'phone'],
        'email'              => ['shop_email', 'email'],
        'address'            => ['shop_address', 'address'],
        'city'               => ['shop_city', 'city'],
        'state'              => ['shop_state', 'state'],
        'pincode'            => ['shop_pincode', 'pincode'],
        'currency'           => ['currency'],
        'timezone'           => ['timezone'],
        'language'           => ['language'],
        'razorpay_key_id'    => ['razorpay_key_id'],
        'gstin'              => ['gstin'],
        'state_code'         => ['state_code'],
        'supply_type'        => ['supply_type'],
        'instagram_url'      => ['instagram', 'instagram_url'],
        'facebook_url'       => ['facebook', 'facebook_url'],
        'youtube_url'        => ['youtube', 'youtube_url'],
        'whatsapp_number'    => ['whatsapp_number', 'whatsapp'],
        'min_order_amount'   => ['min_order_amount'],
        'cod_limit'          => ['cod_limit'],
        'delivery_radius_km' => ['delivery_radius_km'],
    ];

    public function up(): void
    {
        // If the settings table doesn't have store_id yet, nothing to sync
        if (! \Illuminate\Support\Facades\Schema::hasColumn('settings', 'store_id')) {
            return;
        }

        $stores = DB::table('stores')->get(['id']);

        foreach ($stores as $store) {
            // Load all settings for this store into a flat key→value map
            $settingsMap = DB::table('settings')
                ->where('store_id', $store->id)
                ->pluck('value', 'key')
                ->toArray();

            $updates = [];

            foreach ($this->columnMap as $column => $keys) {
                // Resolve the first non-empty value from the candidate keys
                $resolved = null;
                foreach ($keys as $key) {
                    $val = trim((string) ($settingsMap[$key] ?? ''));
                    if ($val !== '') {
                        $resolved = $val;
                        break;
                    }
                }

                if ($resolved === null) {
                    continue;
                }

                // Only fill the column when it is currently NULL or empty
                $current = DB::table('stores')
                    ->where('id', $store->id)
                    ->value($column);

                if ($current === null || trim((string) $current) === '') {
                    $updates[$column] = $resolved;
                }
            }

            if (! empty($updates)) {
                $updates['updated_at'] = now();
                DB::table('stores')
                    ->where('id', $store->id)
                    ->update($updates);
            }
        }
    }

    /**
     * Nothing to reverse — this migration only fills NULL values.
     * The stores row is not removed; the original settings rows are untouched.
     */
    public function down(): void
    {
        // Intentionally empty — data-only, non-destructive migration.
    }
};
