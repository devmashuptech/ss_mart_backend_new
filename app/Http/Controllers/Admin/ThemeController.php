<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ThemeController extends Controller
{
    /**
     * Default theme values (hex equivalents of the original oklch defaults)
     */
    public static array $defaults = [
        'theme_primary_color' => '#1a1a1a',
        'theme_primary_fg_color' => '#f9f9f9',
        'theme_secondary_color' => '#f5f5f5',
        'theme_secondary_fg_color' => '#1a1a1a',
        'theme_background_color' => '#ffffff',
        'theme_foreground_color' => '#161616',
        'theme_accent_color' => '#f5f5f5',
        'theme_accent_fg_color' => '#1a1a1a',
        'theme_header_color' => '#ffffff',
        'theme_header_fg_color' => '#161616',
        'theme_sidebar_color' => '#f9f9f9',
        'theme_sidebar_fg_color' => '#161616',
        'theme_card_border_color' => '#e5e7eb',
        'theme_icon_bg_color' => '#f0f0f0',
        'theme_icon_color' => '#1a1a1a',
        'theme_icon_border_color' => 'transparent',
        'theme_border_radius' => '0.625',
        'theme_font_family' => 'Instrument Sans',
        'theme_price_color' => '',
    ];

    /** Layout / hero settings */
    public static array $layoutDefaults = [
        'hero_height_mobile' => '400',
        'hero_height_tablet' => '500',
        'hero_height_desktop' => '720',
        'hero_overlay_opacity' => '60',
        'hero_cta_enabled' => '0',
        'hero_cta_text' => 'Shop Now',
        'hero_cta_url' => '/products',
        'sticky_header' => '1',
        'full_width' => '0',
        'categories_scroll' => '0',
        'products_per_row_sm' => '2',
        'products_per_row_md' => '3',
        'products_per_row_lg' => '4',
        'featured_products_layout' => 'horizontal',
        'featured_products_count' => '8',
        'banner_image_fit' => 'cover',
        'categories_page_layout' => 'grid',
        'hero_height_auto' => '0',
    ];

    public function index()
    {
        $allSettings = Setting::allSettings();

        $theme = [];
        foreach (self::$defaults as $key => $default) {
            $theme[$key] = $allSettings[$key] ?? $default;
        }

        return Inertia::render('Admin/Theme/Index', [
            'theme' => $theme,
            'display_logo' => $allSettings['display_logo'] ?? '1',
            'display_title' => $allSettings['display_title'] ?? '1',
            'logo_height' => $allSettings['logo_height'] ?? '32',
            'display_settings' => [
                'show_stock_quantity' => $allSettings['show_stock_quantity'] ?? '0',
                'font_size' => $allSettings['font_size'] ?? '14',
                'use_custom_font' => $allSettings['use_custom_font'] ?? '0',
                'custom_font_url' => $allSettings['custom_font_url'] ?? '',
                'fab_size' => $allSettings['fab_size'] ?? 'medium',
            ],
        ]);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'theme_primary_color' => 'required|string|max:20',
            'theme_primary_fg_color' => 'required|string|max:20',
            'theme_secondary_color' => 'required|string|max:20',
            'theme_secondary_fg_color' => 'required|string|max:20',
            'theme_background_color' => 'required|string|max:20',
            'theme_foreground_color' => 'required|string|max:20',
            'theme_accent_color' => 'required|string|max:20',
            'theme_accent_fg_color' => 'required|string|max:20',
            'theme_header_color' => 'required|string|max:20',
            'theme_header_fg_color' => 'required|string|max:20',
            'theme_sidebar_color' => 'required|string|max:20',
            'theme_sidebar_fg_color' => 'required|string|max:20',
            'theme_card_border_color' => 'required|string|max:20',
            'theme_icon_bg_color' => 'required|string|max:20',
            'theme_icon_color' => 'required|string|max:20',
            'theme_icon_border_color' => 'required|string|max:20',
            'theme_border_radius' => 'required|numeric|min:0|max:2',
            'theme_font_family' => 'required|string|max:100',
            'theme_price_color' => 'nullable|string|max:20',
        ]);

        foreach ($validated as $key => $value) {
            Setting::set($key, (string) ($value ?? ''));
        }

        return response()->json([
            'type' => 'success',
            'message' => 'Theme saved successfully.',
        ]);
    }

    public function updateHeaderDisplay(Request $request)
    {
        $request->validate([
            'display_logo' => 'required|in:0,1',
            'display_title' => 'required|in:0,1',
            'logo_height' => 'required|integer|min:16|max:120',
        ]);

        Setting::set('display_logo', $request->input('display_logo'));
        Setting::set('display_title', $request->input('display_title'));
        Setting::set('logo_height', $request->input('logo_height'));

        return response()->json([
            'type' => 'success',
            'message' => 'Header display settings saved successfully',
        ]);
    }

    public function reset()
    {
        foreach (self::$defaults as $key => $value) {
            Setting::set($key, $value);
        }

        return response()->json([
            'type' => 'success',
            'message' => 'Theme reset to defaults.',
            'defaults' => self::$defaults,
        ]);
    }

    // ── Contrast helpers ────────────────────────────────────────────────

    /** WCAG relative luminance for a 3- or 6-digit hex colour. */
    private static function relativeLuminance(string $hex): float
    {
        $hex = ltrim($hex, '#');
        if (strlen($hex) === 3) {
            $hex = $hex[0].$hex[0].$hex[1].$hex[1].$hex[2].$hex[2];
        }
        $r = hexdec(substr($hex, 0, 2)) / 255;
        $g = hexdec(substr($hex, 2, 2)) / 255;
        $b = hexdec(substr($hex, 4, 2)) / 255;
        $lin = static fn (float $c): float => $c <= 0.03928 ? $c / 12.92 : (($c + 0.055) / 1.055) ** 2.4;

        return 0.2126 * $lin($r) + 0.7152 * $lin($g) + 0.0722 * $lin($b);
    }

    /** WCAG contrast ratio between two hex colours (≥ 1.0). */
    private static function contrastRatio(string $hex1, string $hex2): float
    {
        $l1 = self::relativeLuminance($hex1);
        $l2 = self::relativeLuminance($hex2);
        [$lighter, $darker] = $l1 >= $l2 ? [$l1, $l2] : [$l2, $l1];

        return ($lighter + 0.05) / ($darker + 0.05);
    }

    /**
     * Return $color if it has sufficient contrast against $background,
     * otherwise return $fallback.  $minRatio defaults to 3.0 (WCAG AA large text).
     */
    private static function readableColor(
        string $color,
        string $background,
        string $fallback,
        float $minRatio = 3.0
    ): string {
        if (
            ! preg_match('/^#[0-9a-fA-F]{3,6}$/', $color) ||
            ! preg_match('/^#[0-9a-fA-F]{3,6}$/', $background)
        ) {
            return $fallback;
        }

        return self::contrastRatio($color, $background) >= $minRatio ? $color : $fallback;
    }

    // ── CSS builder ─────────────────────────────────────────────────────

    /**
     * Build the CSS string that overrides the storefront CSS variables.
     * Called from HandleInertiaRequests to share with the blade view.
     */
    public static function buildThemeCss(array $settings): string
    {
        $p = $settings['theme_primary_color'] ?? self::$defaults['theme_primary_color'];
        $pfg = $settings['theme_primary_fg_color'] ?? self::$defaults['theme_primary_fg_color'];
        $s = $settings['theme_secondary_color'] ?? self::$defaults['theme_secondary_color'];
        $sfg = $settings['theme_secondary_fg_color'] ?? self::$defaults['theme_secondary_fg_color'];
        $bg = $settings['theme_background_color'] ?? self::$defaults['theme_background_color'];
        $fg = $settings['theme_foreground_color'] ?? self::$defaults['theme_foreground_color'];
        $ac = $settings['theme_accent_color'] ?? self::$defaults['theme_accent_color'];
        $afg = $settings['theme_accent_fg_color'] ?? self::$defaults['theme_accent_fg_color'];
        $hdr = $settings['theme_header_color'] ?? self::$defaults['theme_header_color'];
        $hdrfg = $settings['theme_header_fg_color'] ?? self::$defaults['theme_header_fg_color'];
        $sb = $settings['theme_sidebar_color'] ?? self::$defaults['theme_sidebar_color'];
        $sbfg = $settings['theme_sidebar_fg_color'] ?? self::$defaults['theme_sidebar_fg_color'];
        $r = $settings['theme_border_radius'] ?? self::$defaults['theme_border_radius'];
        $font = $settings['theme_font_family'] ?? self::$defaults['theme_font_family'];
        $cardBorder = $settings['theme_card_border_color'] ?? self::$defaults['theme_card_border_color'];
        $iconBg = $settings['theme_icon_bg_color'] ?? self::$defaults['theme_icon_bg_color'];
        $iconColor = $settings['theme_icon_color'] ?? self::$defaults['theme_icon_color'];
        $iconBorder = $settings['theme_icon_border_color'] ?? self::$defaults['theme_icon_border_color'];
        $logoHeight = (int) ($settings['logo_height'] ?? 32);

        $fontSlug = str_replace(' ', '+', $font);
        $fontImport = ($font !== 'Instrument Sans')
            ? "@import url('https://fonts.googleapis.com/css2?family={$fontSlug}:wght@300;400;500;600;700&display=swap');\n"
            : '';

        $fontStack = "'{$font}', ui-sans-serif, system-ui, sans-serif";

        // Use admin-specified price colour if set and valid, otherwise auto-compute
        // a colour with sufficient contrast against the background.
        $customPrice = $settings['theme_price_color'] ?? '';
        $priceColor = (preg_match('/^#[0-9a-fA-F]{3,6}$/', $customPrice))
            ? $customPrice
            : self::readableColor($p, $bg, $fg);

        $validFits = ['cover', 'contain', 'fill', 'scale-down', 'none'];
        $bannerFit = $settings['banner_image_fit'] ?? self::$layoutDefaults['banner_image_fit'];
        if (! in_array($bannerFit, $validFits, true)) {
            $bannerFit = 'cover';
        }

        // Pre-compute all Tailwind radius tiers so themeStyles explicitly overrides
        // every --radius-* variable. Tailwind v4 bakes --radius-xl and --radius-2xl
        // as static values in @layer theme, which means they normally ignore changes
        // to --radius. By setting them all here (unlayered :root, injected last) they
        // always scale with the user's chosen theme border-radius.
        $rSm  = "calc({$r}rem - 4px)";   // ~6px at default 10px base
        $rMd  = "calc({$r}rem - 2px)";   // ~8px
        $rXl  = "calc({$r}rem + 2px)";   // ~12px
        $r2xl = "calc({$r}rem + 6px)";   // ~16px

        return <<<CSS
{$fontImport}
:root {
    --primary: {$p};
    --primary-foreground: {$pfg};
    --secondary: {$s};
    --secondary-foreground: {$sfg};
    --background: {$bg};
    --foreground: {$fg};
    --accent: {$ac};
    --accent-foreground: {$afg};
    --card: {$bg};
    --card-foreground: {$fg};
    --popover: {$bg};
    --popover-foreground: {$fg};
    --muted: {$s};
    --muted-foreground: {$sfg};
    --store-header: {$hdr};
    --store-header-fg: {$hdrfg};
    --sidebar: {$sb};
    --sidebar-foreground: {$sbfg};
    --sidebar-primary: {$p};
    --sidebar-primary-foreground: {$pfg};
    --sidebar-accent: {$ac};
    --sidebar-accent-foreground: {$afg};

    /* Radius — override all tiers (xl/2xl are static in Tailwind v4's @layer theme
       and would otherwise ignore changes to --radius). */
    --radius:     {$r}rem;
    --radius-sm:  {$rSm};
    --radius-md:  {$rMd};
    --radius-lg:  {$r}rem;
    --radius-xl:  {$rXl};
    --radius-2xl: {$r2xl};

    --font-sans: {$fontStack};

    /* Also override the --color-* bridge variables Tailwind v4 uses in @layer theme */
    --color-primary: {$p};
    --color-primary-foreground: {$pfg};
    --color-secondary: {$s};
    --color-secondary-foreground: {$sfg};
    --color-background: {$bg};
    --color-foreground: {$fg};
    --color-accent: {$ac};
    --color-accent-foreground: {$afg};
    --color-card: {$bg};
    --color-card-foreground: {$fg};
    --color-popover: {$bg};
    --color-popover-foreground: {$fg};
    --color-muted: {$s};
    --color-muted-foreground: {$sfg};
    --color-store-header: {$hdr};
    --color-store-header-fg: {$hdrfg};
    --color-sidebar: {$sb};
    --color-sidebar-foreground: {$sbfg};
    --color-sidebar-primary: {$p};
    --color-sidebar-primary-foreground: {$pfg};
    --color-sidebar-accent: {$ac};
    --color-sidebar-accent-foreground: {$afg};
    --color-border: {$s};
    --color-input: {$s};
    --color-ring: {$p};
    --banner-image-fit: {$bannerFit};

    /* Price text: primary colour when it contrasts enough, foreground otherwise */
    --price-text: {$priceColor};
    --color-price-text: {$priceColor};

    /* Logo height */
    --logo-height: {$logoHeight}px;

    /* Card / component border */
    --card-border: {$cardBorder};
    --color-card-border: {$cardBorder};

    /* Icon container */
    --icon-bg: {$iconBg};
    --icon-color: {$iconColor};
    --icon-border: {$iconBorder};
}

/* Scope header colours: locally shadow --foreground & --primary so that
   child elements using text-foreground / text-primary / hover:text-primary
   all render in the header foreground colour without changing each element. */
.store-header {
    --foreground: {$hdrfg};
    --color-foreground: {$hdrfg};
    --primary: {$hdrfg};
    --color-primary: {$hdrfg};
    --muted-foreground: {$hdrfg};
    --color-muted-foreground: {$hdrfg};
    background-color: {$hdr};
    color: {$hdrfg};
}
CSS;
    }
}
