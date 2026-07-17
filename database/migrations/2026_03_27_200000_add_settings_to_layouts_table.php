<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Layout-specific setting keys to migrate out of the global settings table. */
    private array $layoutKeys = [
        'hero_height_mobile',
        'hero_height_tablet',
        'hero_height_desktop',
        'hero_overlay_opacity',
        'hero_cta_enabled',
        'hero_cta_text',
        'hero_cta_url',
        'sticky_header',
        'full_width',
        'categories_scroll',
        'products_per_row_sm',
        'products_per_row_md',
        'products_per_row_lg',
        'featured_products_layout',
        'featured_products_count',
        'banner_image_fit',
        'categories_page_layout',
        'hero_height_auto',
    ];

    public function up(): void
    {
        Schema::table('layouts', function (Blueprint $table) {
            $table->json('settings')->nullable()->after('custom_css');
        });

        // Copy any existing layout settings from the global settings table
        // into the active layout's JSON column, then remove them globally.
        $existing = DB::table('settings')
            ->whereIn('key', $this->layoutKeys)
            ->pluck('value', 'key')
            ->toArray();

        if (! empty($existing)) {
            DB::table('layouts')
                ->where('is_active', true)
                ->update(['settings' => json_encode($existing)]);

            DB::table('settings')
                ->whereIn('key', $this->layoutKeys)
                ->delete();
        }
    }

    public function down(): void
    {
        // Move layout settings back to the global settings table
        $layouts = DB::table('layouts')->whereNotNull('settings')->get();

        foreach ($layouts as $layout) {
            $settings = json_decode($layout->settings, true);
            if (! is_array($settings)) {
                continue;
            }
            foreach ($this->layoutKeys as $key) {
                if (array_key_exists($key, $settings)) {
                    DB::table('settings')->updateOrInsert(
                        ['key' => $key],
                        ['value' => $settings[$key]]
                    );
                }
            }
        }

        Schema::table('layouts', function (Blueprint $table) {
            $table->dropColumn('settings');
        });
    }
};
