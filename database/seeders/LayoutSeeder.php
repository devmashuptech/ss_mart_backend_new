<?php

namespace Database\Seeders;

use App\Models\Layout;
use Illuminate\Database\Seeder;

class LayoutSeeder extends Seeder
{
    public function run(): void
    {
        $generalSettings = [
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
            'hero_height_mobile' => '400',
            'hero_height_tablet' => '500',
            'hero_height_desktop' => '720',
            'hero_overlay_opacity' => '100',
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
            'display_logo' => '1',
            'display_title' => '1',
            'logo_height' => '32',
            'show_stock_quantity' => '0',
            'font_size' => '14',
            'fab_size' => 'medium',
        ];

        Layout::updateOrCreate(
            ['slug' => 'general'],
            [
                'name' => 'General',
                'description' => 'The default layout for the storefront.',
                'preview_image' => 'https://dokcxi4egyjqg.cloudfront.net/layouts/WbphMb4uE1siOOPCUtvWQsujRWlED3f7HJL9ZsRe.png',
                'is_active' => true,
                'is_default' => true,
                'settings' => $generalSettings,
                'default_settings' => $generalSettings,
            ]
        );

        Layout::firstOrCreate(
            ['slug' => 'ekomart'],
            [
                'name' => 'Ekomart',
                'description' => 'A clean grocery-store themed layout with a forest green & amber palette.',
                'is_active' => false,
                'is_default' => false,
            ]
        );

        $extras = [
            ['slug' => 'nova',    'name' => 'Nova',    'description' => 'Nova'],
            ['slug' => 'pawx',    'name' => 'Pawx',    'description' => 'Pawx'],
            ['slug' => 'axis',    'name' => 'Axis',    'description' => 'Axis'],
            ['slug' => 'aurum',   'name' => 'Aurum',   'description' => 'Aurum'],
            ['slug' => 'stridex', 'name' => 'StrideX', 'description' => 'StrideX'],
            ['slug' => 'fabrik',  'name' => 'Fabrik',  'description' => 'Fabrik'],
            ['slug' => 'nesto',   'name' => 'Nesto',   'description' => 'Nesto'],
        ];

        foreach ($extras as $layout) {
            Layout::firstOrCreate(
                ['slug' => $layout['slug']],
                [
                    'name' => $layout['name'],
                    'description' => $layout['description'],
                    'is_active' => false,
                    'is_default' => false,
                ]
            );
        }
    }
}
