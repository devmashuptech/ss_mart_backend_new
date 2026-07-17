<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Layout;
use App\Models\LayoutCategory;
use App\Models\Setting;
use App\Models\StoreLayoutSetting;
use App\Services\StoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;

class LayoutController extends Controller
{
    public function index()
    {
        $storeId = StoreService::currentId();

        $layouts = Layout::with('categories')->get();

        // Overlay per-store is_active / custom_css onto each layout object
        $storeSettingsMap = StoreLayoutSetting::where('store_id', $storeId)
            ->get()
            ->keyBy('layout_id');

        $layouts->each(function (Layout $layout) use ($storeSettingsMap) {
            $sls = $storeSettingsMap->get($layout->id);
            $layout->is_active  = $sls?->is_active ?? false;
            $layout->custom_css = $sls?->custom_css;
        });

        return Inertia::render('Admin/Layouts/Index', [
            'layouts'      => $layouts,
            'categories'   => LayoutCategory::orderBy('name')->get(),
            'isSuperAdmin' => (bool) auth()->user()?->is_super_admin,
        ]);
    }

    public function store(Request $request)
    {
        if (! auth()->user()?->is_super_admin) {
            abort(403);
        }

        $data = $request->validate([
            'name'          => 'required|string|max:100',
            'slug'          => 'required|string|max:100|unique:layouts,slug|regex:/^[a-z0-9-_]+$/',
            'description'   => 'nullable|string|max:500',
            'category_ids'  => 'nullable|array',
            'category_ids.*'=> 'integer|exists:layout_categories,id',
        ]);

        $layout = Layout::create([
            'name'        => $data['name'],
            'slug'        => $data['slug'],
            'description' => $data['description'] ?? null,
        ]);

        if (! empty($data['category_ids'])) {
            $layout->categories()->sync($data['category_ids']);
        }

        return response()->json([
            'type'    => 'success',
            'message' => "Layout \"{$layout->name}\" created.",
            'data'    => $layout->load('categories'),
        ]);
    }

    public function update(Request $request, Layout $layout)
    {
        if (! auth()->user()?->is_super_admin) {
            abort(403);
        }

        $data = $request->validate([
            'name'           => 'required|string|max:100',
            'description'    => 'nullable|string|max:500',
            'category_ids'   => 'nullable|array',
            'category_ids.*' => 'integer|exists:layout_categories,id',
        ]);

        $layout->update([
            'name'        => $data['name'],
            'description' => $data['description'] ?? null,
        ]);

        $layout->categories()->sync($data['category_ids'] ?? []);

        return response()->json([
            'type'    => 'success',
            'message' => "Layout \"{$layout->name}\" updated.",
            'data'    => $layout->load('categories'),
        ]);
    }

    public function destroy(Layout $layout)
    {
        if (! auth()->user()?->is_super_admin) {
            abort(403);
        }

        if ($layout->is_active) {
            return response()->json([
                'type'    => 'error',
                'message' => 'Cannot delete the active layout.',
            ], 422);
        }

        $layout->delete();

        return response()->json([
            'type'    => 'success',
            'message' => "Layout \"{$layout->name}\" deleted.",
        ]);
    }

    public function setActive(Layout $layout)
    {
        $layout->setActive();

        return back()->with('success', 'Layout activated successfully.');
    }

    public function uploadThumbnail(Request $request, Layout $layout)
    {
        if (! auth()->user()?->is_super_admin) {
            abort(403);
        }

        $request->validate([
            'thumbnail' => 'required|image|mimes:jpeg,png,jpg,webp|max:10240',
        ]);

        // Delete the old thumbnail from S3 if it was stored there
        if ($layout->preview_image) {
            $parsed  = parse_url($layout->preview_image, PHP_URL_PATH);
            $oldPath = ltrim((string) $parsed, '/');
            if (Storage::disk('s3')->exists($oldPath)) {
                Storage::disk('s3')->delete($oldPath);
            }
        }

        $path = $request->file('thumbnail')->store('layouts', 's3');
        Storage::disk('s3')->setVisibility($path, 'public');
        $url = rtrim(env('CLOUDFRONT_URL', ''), '/') . '/' . ltrim($path, '/');

        $layout->update(['preview_image' => $url]);

        return response()->json([
            'type'    => 'success',
            'message' => "Thumbnail for \"{$layout->name}\" updated.",
            'url'     => $url,
        ]);
    }

    public function customize(Layout $layout)
    {
        $allGlobal = Setting::allSettings();
        $stored    = $layout->getStoreSettingsArray();

        // Build effective settings: base defaults → global settings → layout overrides
        $settings = array_merge(
            ThemeController::$defaults,
            ThemeController::$layoutDefaults,
            [
                'display_logo'        => '1',
                'display_title'       => '1',
                'logo_height'         => '32',
                'show_stock_quantity' => '0',
                'font_size'           => '14',
                'fab_size'            => 'medium',
            ],
            $allGlobal,
            $stored
        );

        // Route to slug-specific component (e.g. Customize/magazine.tsx).
        // Falls back to the general base if no dedicated file exists for this slug.
        $slug          = preg_replace('/[^a-z0-9_-]/i', '', $layout->slug);
        $componentPath = "Admin/Layouts/Customize/{$slug}";
        $file          = resource_path("js/pages/{$componentPath}.tsx");

        if (! file_exists($file)) {
            $componentPath = 'Admin/Layouts/Customize/general';
        }

        return Inertia::render($componentPath, [
            'layout'   => $layout,
            'settings' => $settings,
        ]);
    }

    public function updateSettings(Request $request, Layout $layout)
    {
        $data = $request->validate([
            // ── Behavior ──────────────────────────────────────────────
            'hero_height_auto'         => 'required|in:0,1',
            'hero_height_mobile'       => 'nullable|integer|min:100|max:1200',
            'hero_height_tablet'       => 'nullable|integer|min:100|max:1200',
            'hero_height_desktop'      => 'nullable|integer|min:100|max:1200',
            'hero_overlay_opacity'     => 'required|integer|min:0|max:100',
            'hero_cta_enabled'         => 'required|in:0,1',
            'hero_cta_text'            => 'nullable|string|max:100',
            'hero_cta_url'             => 'nullable|string|max:500',
            'sticky_header'            => 'required|in:0,1',
            'full_width'               => 'required|in:0,1',
            'categories_scroll'        => 'required|in:0,1',
            'categories_page_layout'   => 'required|in:grid,list',
            'products_per_row_sm'      => 'required|in:1,2,3,4,5,6',
            'products_per_row_md'      => 'required|in:1,2,3,4,5,6',
            'products_per_row_lg'      => 'required|in:1,2,3,4,5,6',
            'featured_products_layout' => 'required|in:horizontal,vertical',
            'featured_products_count'  => 'required|integer|min:1|max:50',
            'banner_image_fit'         => 'required|in:cover,contain,fill,scale-down,none',
            // ── Theme colours ─────────────────────────────────────────
            'theme_primary_color'      => 'required|string|max:20',
            'theme_primary_fg_color'   => 'required|string|max:20',
            'theme_secondary_color'    => 'required|string|max:20',
            'theme_secondary_fg_color' => 'required|string|max:20',
            'theme_background_color'   => 'required|string|max:20',
            'theme_foreground_color'   => 'required|string|max:20',
            'theme_accent_color'       => 'required|string|max:20',
            'theme_accent_fg_color'    => 'required|string|max:20',
            'theme_header_color'       => 'required|string|max:20',
            'theme_header_fg_color'    => 'required|string|max:20',
            'theme_sidebar_color'      => 'required|string|max:20',
            'theme_sidebar_fg_color'   => 'required|string|max:20',
            'theme_card_border_color'  => 'required|string|max:20',
            'theme_icon_bg_color'      => 'required|string|max:20',
            'theme_icon_color'         => 'required|string|max:20',
            'theme_icon_border_color'  => 'required|string|max:20',
            'theme_border_radius'      => 'required|numeric|min:0|max:2',
            'theme_font_family'        => 'required|string|max:100',
            'theme_price_color'        => 'nullable|string|max:20',
            // ── Display / Header ──────────────────────────────────────
            'display_logo'             => 'required|in:0,1',
            'display_title'            => 'required|in:0,1',
            'logo_height'              => 'required|integer|min:16|max:120',
            'show_stock_quantity'      => 'required|in:0,1',
            'font_size'                => 'required|in:14,16,18,20',
            'fab_size'                 => 'required|in:small,medium,large',
        ]);

        $layout->mergeSettings(array_map(fn ($v) => (string) ($v ?? ''), $data));

        return response()->json([
            'type'    => 'success',
            'message' => "Layout \"{$layout->name}\" saved.",
        ]);
    }

    /**
     * Reset the layout's settings to its saved defaults (or system defaults if none).
     */
    public function reset(Layout $layout)
    {
        $defaults = $layout->default_settings
            ?? array_merge(
                ThemeController::$defaults,
                ThemeController::$layoutDefaults,
                [
                    'display_logo'        => '1',
                    'display_title'       => '1',
                    'logo_height'         => '32',
                    'show_stock_quantity' => '0',
                    'font_size'           => '14',
                    'fab_size'            => 'medium',
                ]
            );

        // Reset per-store settings row only — does not touch the global layout template
        StoreLayoutSetting::updateOrCreate(
            ['store_id' => StoreService::currentId(), 'layout_id' => $layout->id],
            ['settings' => $defaults]
        );

        return response()->json([
            'type'     => 'success',
            'message'  => "Layout \"{$layout->name}\" reset to defaults.",
            'settings' => $defaults,
        ]);
    }

    /**
     * Snapshot the current settings as the layout's default reset point.
     */
    public function saveAsDefault(Layout $layout)
    {
        $layout->saveAsDefault();

        return response()->json([
            'type'    => 'success',
            'message' => "Current settings saved as defaults for \"{$layout->name}\".",
        ]);
    }

    // ── Layout Categories ──────────────────────────────────────────────────

    public function storeCategory(Request $request)
    {
        if (! auth()->user()?->is_super_admin) {
            abort(403);
        }

        $data = $request->validate([
            'name'        => 'required|string|max:100',
            'slug'        => 'nullable|string|max:100|regex:/^[a-z0-9-_]+$/',
            'description' => 'nullable|string|max:500',
        ]);

        if (empty($data['slug'])) {
            $data['slug'] = Str::slug($data['name']);
        }

        // Ensure slug uniqueness
        $baseSlug = $data['slug'];
        $i = 1;
        while (LayoutCategory::where('slug', $data['slug'])->exists()) {
            $data['slug'] = "{$baseSlug}-{$i}";
            $i++;
        }

        $category = LayoutCategory::create($data);

        return response()->json([
            'type'    => 'success',
            'message' => "Category \"{$category->name}\" created.",
            'data'    => $category,
        ]);
    }

    public function updateCategory(Request $request, LayoutCategory $layoutCategory)
    {
        if (! auth()->user()?->is_super_admin) {
            abort(403);
        }

        $data = $request->validate([
            'name'        => 'required|string|max:100',
            'description' => 'nullable|string|max:500',
        ]);

        $layoutCategory->update($data);

        return response()->json([
            'type'    => 'success',
            'message' => "Category \"{$layoutCategory->name}\" updated.",
            'data'    => $layoutCategory->fresh(),
        ]);
    }

    public function destroyCategory(LayoutCategory $layoutCategory)
    {
        if (! auth()->user()?->is_super_admin) {
            abort(403);
        }

        $layoutCategory->delete();

        return response()->json([
            'type'    => 'success',
            'message' => "Category \"{$layoutCategory->name}\" deleted.",
        ]);
    }
}
