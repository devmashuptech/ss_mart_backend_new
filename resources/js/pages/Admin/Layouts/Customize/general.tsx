import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Heart, Image, Palette, RotateCcw, Save, ShoppingCart, Shield, SlidersHorizontal, Tag, Truck, Zap } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

// ─── Types ───────────────────────────────────────────────────────────────────
interface LayoutItem {
    id: number;
    name: string;
    slug: string;
    is_active: boolean;
    is_default: boolean;
    default_settings?: Record<string, string> | null;
}

interface ThemeSettings {
    theme_primary_color: string;
    theme_primary_fg_color: string;
    theme_secondary_color: string;
    theme_secondary_fg_color: string;
    theme_background_color: string;
    theme_foreground_color: string;
    theme_accent_color: string;
    theme_accent_fg_color: string;
    theme_header_color: string;
    theme_header_fg_color: string;
    theme_sidebar_color: string;
    theme_sidebar_fg_color: string;
    theme_card_border_color: string;
    theme_icon_bg_color: string;
    theme_icon_color: string;
    theme_icon_border_color: string;
    theme_price_color: string;
    theme_border_radius: string;
    theme_font_family: string;
}

interface AllSettings extends ThemeSettings {
    display_logo: string;
    display_title: string;
    logo_height: string;
    show_stock_quantity: string;
    font_size: string;
    fab_size: string;
    hero_height_auto: string;
    hero_height_mobile: string;
    hero_height_tablet: string;
    hero_height_desktop: string;
    hero_overlay_opacity: string;
    hero_cta_enabled: string;
    hero_cta_text: string;
    hero_cta_url: string;
    sticky_header: string;
    full_width: string;
    categories_scroll: string;
    categories_page_layout: string;
    products_per_row_sm: string;
    products_per_row_md: string;
    products_per_row_lg: string;
    featured_products_layout: string;
    featured_products_count: string;
    banner_image_fit: string;
}

interface Props {
    layout: LayoutItem;
    settings: AllSettings;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const GOOGLE_FONTS = [
    { label: 'Instrument Sans (Default)', value: 'Instrument Sans' },
    { label: 'Inter', value: 'Inter' },
    { label: 'Poppins', value: 'Poppins' },
    { label: 'Roboto', value: 'Roboto' },
    { label: 'Open Sans', value: 'Open Sans' },
    { label: 'Lato', value: 'Lato' },
    { label: 'Montserrat', value: 'Montserrat' },
    { label: 'Nunito', value: 'Nunito' },
    { label: 'Raleway', value: 'Raleway' },
    { label: 'DM Sans', value: 'DM Sans' },
    { label: 'Figtree', value: 'Figtree' },
    { label: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans' },
    { label: 'Urbanist', value: 'Urbanist' },
    { label: 'Playfair Display', value: 'Playfair Display' },
    { label: 'Merriweather', value: 'Merriweather' },
];

// ─── Preset Colour Palettes ───────────────────────────────────────────────────
interface ColourPalette {
    name: string;
    description: string;
    swatches: string[];
    theme: Partial<ThemeSettings>;
}

const COLOUR_PALETTES: ColourPalette[] = [
    {
        name: 'Midnight',
        description: 'Classic black & white',
        swatches: ['#1a1a1a', '#f9f9f9', '#e5e7eb'],
        theme: {
            theme_primary_color: '#1a1a1a', theme_primary_fg_color: '#f9f9f9',
            theme_secondary_color: '#f5f5f5', theme_secondary_fg_color: '#1a1a1a',
            theme_background_color: '#ffffff', theme_foreground_color: '#161616',
            theme_accent_color: '#f5f5f5', theme_accent_fg_color: '#1a1a1a',
            theme_header_color: '#ffffff', theme_header_fg_color: '#161616',
            theme_sidebar_color: '#f9f9f9', theme_sidebar_fg_color: '#161616',
            theme_card_border_color: '#e5e7eb',
            theme_icon_bg_color: '#f0f0f0', theme_icon_color: '#1a1a1a', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Ocean Blue',
        description: 'Deep ocean tones',
        swatches: ['#1e40af', '#dbeafe', '#ffffff'],
        theme: {
            theme_primary_color: '#1e40af', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#dbeafe', theme_secondary_fg_color: '#1e3a8a',
            theme_background_color: '#ffffff', theme_foreground_color: '#0f172a',
            theme_accent_color: '#eff6ff', theme_accent_fg_color: '#1e3a8a',
            theme_header_color: '#1e40af', theme_header_fg_color: '#ffffff',
            theme_sidebar_color: '#eff6ff', theme_sidebar_fg_color: '#1e3a8a',
            theme_card_border_color: '#bfdbfe',
            theme_icon_bg_color: '#dbeafe', theme_icon_color: '#1e40af', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Forest',
        description: 'Natural green tones',
        swatches: ['#166534', '#dcfce7', '#ffffff'],
        theme: {
            theme_primary_color: '#16a34a', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#dcfce7', theme_secondary_fg_color: '#166534',
            theme_background_color: '#ffffff', theme_foreground_color: '#14532d',
            theme_accent_color: '#f0fdf4', theme_accent_fg_color: '#15803d',
            theme_header_color: '#166534', theme_header_fg_color: '#ffffff',
            theme_sidebar_color: '#f0fdf4', theme_sidebar_fg_color: '#15803d',
            theme_card_border_color: '#bbf7d0',
            theme_icon_bg_color: '#dcfce7', theme_icon_color: '#16a34a', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Sunset',
        description: 'Warm orange energy',
        swatches: ['#ea580c', '#fed7aa', '#fff7ed'],
        theme: {
            theme_primary_color: '#ea580c', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fed7aa', theme_secondary_fg_color: '#9a3412',
            theme_background_color: '#ffffff', theme_foreground_color: '#1c0701',
            theme_accent_color: '#fff7ed', theme_accent_fg_color: '#c2410c',
            theme_header_color: '#ea580c', theme_header_fg_color: '#ffffff',
            theme_sidebar_color: '#fff7ed', theme_sidebar_fg_color: '#9a3412',
            theme_card_border_color: '#fdba74',
            theme_icon_bg_color: '#fed7aa', theme_icon_color: '#ea580c', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Rose Gold',
        description: 'Elegant pink & blush',
        swatches: ['#be185d', '#fce7f3', '#ffffff'],
        theme: {
            theme_primary_color: '#be185d', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fce7f3', theme_secondary_fg_color: '#9d174d',
            theme_background_color: '#ffffff', theme_foreground_color: '#1a0010',
            theme_accent_color: '#fff1f2', theme_accent_fg_color: '#be185d',
            theme_header_color: '#be185d', theme_header_fg_color: '#ffffff',
            theme_sidebar_color: '#fff1f2', theme_sidebar_fg_color: '#9d174d',
            theme_card_border_color: '#fbcfe8',
            theme_icon_bg_color: '#fce7f3', theme_icon_color: '#be185d', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Royal Purple',
        description: 'Bold violet presence',
        swatches: ['#7c3aed', '#ede9fe', '#ffffff'],
        theme: {
            theme_primary_color: '#7c3aed', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#ede9fe', theme_secondary_fg_color: '#5b21b6',
            theme_background_color: '#ffffff', theme_foreground_color: '#1e1b4b',
            theme_accent_color: '#f5f3ff', theme_accent_fg_color: '#6d28d9',
            theme_header_color: '#7c3aed', theme_header_fg_color: '#ffffff',
            theme_sidebar_color: '#f5f3ff', theme_sidebar_fg_color: '#5b21b6',
            theme_card_border_color: '#ddd6fe',
            theme_icon_bg_color: '#ede9fe', theme_icon_color: '#7c3aed', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Crimson',
        description: 'Bold red & white',
        swatches: ['#dc2626', '#fee2e2', '#ffffff'],
        theme: {
            theme_primary_color: '#dc2626', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fee2e2', theme_secondary_fg_color: '#991b1b',
            theme_background_color: '#ffffff', theme_foreground_color: '#1a0000',
            theme_accent_color: '#fef2f2', theme_accent_fg_color: '#b91c1c',
            theme_header_color: '#dc2626', theme_header_fg_color: '#ffffff',
            theme_sidebar_color: '#fef2f2', theme_sidebar_fg_color: '#991b1b',
            theme_card_border_color: '#fca5a5',
            theme_icon_bg_color: '#fee2e2', theme_icon_color: '#dc2626', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Teal',
        description: 'Fresh teal & mint',
        swatches: ['#0d9488', '#ccfbf1', '#f0fdfa'],
        theme: {
            theme_primary_color: '#0d9488', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#ccfbf1', theme_secondary_fg_color: '#115e59',
            theme_background_color: '#ffffff', theme_foreground_color: '#032e2b',
            theme_accent_color: '#f0fdfa', theme_accent_fg_color: '#0f766e',
            theme_header_color: '#0d9488', theme_header_fg_color: '#ffffff',
            theme_sidebar_color: '#f0fdfa', theme_sidebar_fg_color: '#115e59',
            theme_card_border_color: '#99f6e4',
            theme_icon_bg_color: '#ccfbf1', theme_icon_color: '#0d9488', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Amber',
        description: 'Warm golden amber',
        swatches: ['#d97706', '#fef3c7', '#fffbeb'],
        theme: {
            theme_primary_color: '#d97706', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fef3c7', theme_secondary_fg_color: '#92400e',
            theme_background_color: '#fffbeb', theme_foreground_color: '#1c1407',
            theme_accent_color: '#fef9ee', theme_accent_fg_color: '#b45309',
            theme_header_color: '#92400e', theme_header_fg_color: '#fef3c7',
            theme_sidebar_color: '#fef3c7', theme_sidebar_fg_color: '#78350f',
            theme_card_border_color: '#fcd34d',
            theme_icon_bg_color: '#fef3c7', theme_icon_color: '#d97706', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Slate',
        description: 'Cool professional grey',
        swatches: ['#334155', '#e2e8f0', '#f8fafc'],
        theme: {
            theme_primary_color: '#334155', theme_primary_fg_color: '#f8fafc',
            theme_secondary_color: '#e2e8f0', theme_secondary_fg_color: '#1e293b',
            theme_background_color: '#f8fafc', theme_foreground_color: '#0f172a',
            theme_accent_color: '#e2e8f0', theme_accent_fg_color: '#334155',
            theme_header_color: '#1e293b', theme_header_fg_color: '#f8fafc',
            theme_sidebar_color: '#f1f5f9', theme_sidebar_fg_color: '#334155',
            theme_card_border_color: '#cbd5e1',
            theme_icon_bg_color: '#e2e8f0', theme_icon_color: '#334155', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Chocolate',
        description: 'Rich warm brown',
        swatches: ['#7c2d12', '#fef3c7', '#fffdf7'],
        theme: {
            theme_primary_color: '#7c2d12', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fef3c7', theme_secondary_fg_color: '#78350f',
            theme_background_color: '#fffdf7', theme_foreground_color: '#1c0f07',
            theme_accent_color: '#fef9ee', theme_accent_fg_color: '#92400e',
            theme_header_color: '#7c2d12', theme_header_fg_color: '#fef3c7',
            theme_sidebar_color: '#fef9ee', theme_sidebar_fg_color: '#78350f',
            theme_card_border_color: '#fcd34d',
            theme_icon_bg_color: '#fef3c7', theme_icon_color: '#92400e', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Indigo Night',
        description: 'Dark mode with indigo',
        swatches: ['#6366f1', '#1e1b4b', '#0f0f23'],
        theme: {
            theme_primary_color: '#6366f1', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#312e81', theme_secondary_fg_color: '#e0e7ff',
            theme_background_color: '#0f0f23', theme_foreground_color: '#e0e7ff',
            theme_accent_color: '#1e1b4b', theme_accent_fg_color: '#a5b4fc',
            theme_header_color: '#1e1b4b', theme_header_fg_color: '#e0e7ff',
            theme_sidebar_color: '#1e1b4b', theme_sidebar_fg_color: '#c7d2fe',
            theme_card_border_color: '#3730a3',
            theme_icon_bg_color: '#312e81', theme_icon_color: '#a5b4fc', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Cyberpunk',
        description: 'Neon yellow on black',
        swatches: ['#facc15', '#18181b', '#09090b'],
        theme: {
            theme_primary_color: '#facc15', theme_primary_fg_color: '#09090b',
            theme_secondary_color: '#27272a', theme_secondary_fg_color: '#facc15',
            theme_background_color: '#09090b', theme_foreground_color: '#f4f4f5',
            theme_accent_color: '#18181b', theme_accent_fg_color: '#fde047',
            theme_header_color: '#18181b', theme_header_fg_color: '#facc15',
            theme_sidebar_color: '#18181b', theme_sidebar_fg_color: '#fde047',
            theme_card_border_color: '#3f3f46',
            theme_icon_bg_color: '#27272a', theme_icon_color: '#facc15', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Arctic',
        description: 'Icy blue & white',
        swatches: ['#0ea5e9', '#e0f2fe', '#f0f9ff'],
        theme: {
            theme_primary_color: '#0ea5e9', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#e0f2fe', theme_secondary_fg_color: '#075985',
            theme_background_color: '#f0f9ff', theme_foreground_color: '#0c4a6e',
            theme_accent_color: '#e0f2fe', theme_accent_fg_color: '#0369a1',
            theme_header_color: '#0ea5e9', theme_header_fg_color: '#ffffff',
            theme_sidebar_color: '#e0f2fe', theme_sidebar_fg_color: '#0369a1',
            theme_card_border_color: '#bae6fd',
            theme_icon_bg_color: '#e0f2fe', theme_icon_color: '#0ea5e9', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Sakura',
        description: 'Soft cherry blossom pink',
        swatches: ['#f472b6', '#fdf2f8', '#fce7f3'],
        theme: {
            theme_primary_color: '#ec4899', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fce7f3', theme_secondary_fg_color: '#9d174d',
            theme_background_color: '#fdf2f8', theme_foreground_color: '#831843',
            theme_accent_color: '#fce7f3', theme_accent_fg_color: '#be185d',
            theme_header_color: '#fdf2f8', theme_header_fg_color: '#9d174d',
            theme_sidebar_color: '#fce7f3', theme_sidebar_fg_color: '#be185d',
            theme_card_border_color: '#f9a8d4',
            theme_icon_bg_color: '#fce7f3', theme_icon_color: '#ec4899', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Obsidian',
        description: 'Dark charcoal & silver',
        swatches: ['#a1a1aa', '#27272a', '#18181b'],
        theme: {
            theme_primary_color: '#a1a1aa', theme_primary_fg_color: '#09090b',
            theme_secondary_color: '#27272a', theme_secondary_fg_color: '#e4e4e7',
            theme_background_color: '#18181b', theme_foreground_color: '#e4e4e7',
            theme_accent_color: '#27272a', theme_accent_fg_color: '#d4d4d8',
            theme_header_color: '#121214', theme_header_fg_color: '#e4e4e7',
            theme_sidebar_color: '#1f1f23', theme_sidebar_fg_color: '#d4d4d8',
            theme_card_border_color: '#3f3f46',
            theme_icon_bg_color: '#27272a', theme_icon_color: '#a1a1aa', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Mint Breeze',
        description: 'Light minty freshness',
        swatches: ['#10b981', '#d1fae5', '#ecfdf5'],
        theme: {
            theme_primary_color: '#10b981', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#d1fae5', theme_secondary_fg_color: '#064e3b',
            theme_background_color: '#ecfdf5', theme_foreground_color: '#064e3b',
            theme_accent_color: '#d1fae5', theme_accent_fg_color: '#059669',
            theme_header_color: '#ecfdf5', theme_header_fg_color: '#065f46',
            theme_sidebar_color: '#d1fae5', theme_sidebar_fg_color: '#065f46',
            theme_card_border_color: '#6ee7b7',
            theme_icon_bg_color: '#d1fae5', theme_icon_color: '#10b981', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Coral Reef',
        description: 'Vibrant coral & sand',
        swatches: ['#f97316', '#fff7ed', '#ffedd5'],
        theme: {
            theme_primary_color: '#f97316', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#ffedd5', theme_secondary_fg_color: '#9a3412',
            theme_background_color: '#fff7ed', theme_foreground_color: '#431407',
            theme_accent_color: '#ffedd5', theme_accent_fg_color: '#ea580c',
            theme_header_color: '#fff7ed', theme_header_fg_color: '#7c2d12',
            theme_sidebar_color: '#ffedd5', theme_sidebar_fg_color: '#9a3412',
            theme_card_border_color: '#fdba74',
            theme_icon_bg_color: '#ffedd5', theme_icon_color: '#f97316', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Emerald City',
        description: 'Jewel-tone emerald glow',
        swatches: ['#059669', '#064e3b', '#022c22'],
        theme: {
            theme_primary_color: '#34d399', theme_primary_fg_color: '#022c22',
            theme_secondary_color: '#064e3b', theme_secondary_fg_color: '#a7f3d0',
            theme_background_color: '#022c22', theme_foreground_color: '#d1fae5',
            theme_accent_color: '#064e3b', theme_accent_fg_color: '#6ee7b7',
            theme_header_color: '#064e3b', theme_header_fg_color: '#a7f3d0',
            theme_sidebar_color: '#052e1c', theme_sidebar_fg_color: '#6ee7b7',
            theme_card_border_color: '#065f46',
            theme_icon_bg_color: '#064e3b', theme_icon_color: '#34d399', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Lavender Dream',
        description: 'Soft pastel lavender',
        swatches: ['#8b5cf6', '#f5f3ff', '#ede9fe'],
        theme: {
            theme_primary_color: '#8b5cf6', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#ede9fe', theme_secondary_fg_color: '#5b21b6',
            theme_background_color: '#f5f3ff', theme_foreground_color: '#2e1065',
            theme_accent_color: '#ede9fe', theme_accent_fg_color: '#7c3aed',
            theme_header_color: '#f5f3ff', theme_header_fg_color: '#4c1d95',
            theme_sidebar_color: '#ede9fe', theme_sidebar_fg_color: '#6d28d9',
            theme_card_border_color: '#c4b5fd',
            theme_icon_bg_color: '#ede9fe', theme_icon_color: '#8b5cf6', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Dune',
        description: 'Warm sandy desert',
        swatches: ['#a16207', '#fef9c3', '#fefce8'],
        theme: {
            theme_primary_color: '#ca8a04', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fef9c3', theme_secondary_fg_color: '#713f12',
            theme_background_color: '#fefce8', theme_foreground_color: '#422006',
            theme_accent_color: '#fef9c3', theme_accent_fg_color: '#a16207',
            theme_header_color: '#fefce8', theme_header_fg_color: '#78350f',
            theme_sidebar_color: '#fef9c3', theme_sidebar_fg_color: '#92400e',
            theme_card_border_color: '#fde047',
            theme_icon_bg_color: '#fef9c3', theme_icon_color: '#ca8a04', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Deep Sea',
        description: 'Moody dark navy',
        swatches: ['#38bdf8', '#0c4a6e', '#071e31'],
        theme: {
            theme_primary_color: '#38bdf8', theme_primary_fg_color: '#071e31',
            theme_secondary_color: '#0c4a6e', theme_secondary_fg_color: '#bae6fd',
            theme_background_color: '#071e31', theme_foreground_color: '#e0f2fe',
            theme_accent_color: '#0c4a6e', theme_accent_fg_color: '#7dd3fc',
            theme_header_color: '#0c4a6e', theme_header_fg_color: '#bae6fd',
            theme_sidebar_color: '#082030', theme_sidebar_fg_color: '#7dd3fc',
            theme_card_border_color: '#075985',
            theme_icon_bg_color: '#0c4a6e', theme_icon_color: '#38bdf8', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Terracotta',
        description: 'Earthy clay tones',
        swatches: ['#b45309', '#fef3c7', '#fdf6ec'],
        theme: {
            theme_primary_color: '#b45309', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fef3c7', theme_secondary_fg_color: '#78350f',
            theme_background_color: '#fdf6ec', theme_foreground_color: '#1c0f07',
            theme_accent_color: '#fef3c7', theme_accent_fg_color: '#92400e',
            theme_header_color: '#b45309', theme_header_fg_color: '#fef3c7',
            theme_sidebar_color: '#fef3c7', theme_sidebar_fg_color: '#92400e',
            theme_card_border_color: '#fcd34d',
            theme_icon_bg_color: '#fef3c7', theme_icon_color: '#b45309', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Grape',
        description: 'Rich deep wine purple',
        swatches: ['#6b21a8', '#f3e8ff', '#faf5ff'],
        theme: {
            theme_primary_color: '#9333ea', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#f3e8ff', theme_secondary_fg_color: '#581c87',
            theme_background_color: '#faf5ff', theme_foreground_color: '#3b0764',
            theme_accent_color: '#f3e8ff', theme_accent_fg_color: '#7e22ce',
            theme_header_color: '#6b21a8', theme_header_fg_color: '#f3e8ff',
            theme_sidebar_color: '#faf5ff', theme_sidebar_fg_color: '#7e22ce',
            theme_card_border_color: '#d8b4fe',
            theme_icon_bg_color: '#f3e8ff', theme_icon_color: '#9333ea', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Monochrome',
        description: 'Pure grey scale',
        swatches: ['#4b5563', '#e5e7eb', '#f9fafb'],
        theme: {
            theme_primary_color: '#374151', theme_primary_fg_color: '#f9fafb',
            theme_secondary_color: '#e5e7eb', theme_secondary_fg_color: '#111827',
            theme_background_color: '#f9fafb', theme_foreground_color: '#111827',
            theme_accent_color: '#f3f4f6', theme_accent_fg_color: '#374151',
            theme_header_color: '#374151', theme_header_fg_color: '#f9fafb',
            theme_sidebar_color: '#f3f4f6', theme_sidebar_fg_color: '#374151',
            theme_card_border_color: '#d1d5db',
            theme_icon_bg_color: '#e5e7eb', theme_icon_color: '#4b5563', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Flamingo',
        description: 'Bright playful fuchsia',
        swatches: ['#e879f9', '#fdf4ff', '#fae8ff'],
        theme: {
            theme_primary_color: '#d946ef', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fae8ff', theme_secondary_fg_color: '#86198f',
            theme_background_color: '#fdf4ff', theme_foreground_color: '#4a044e',
            theme_accent_color: '#fae8ff', theme_accent_fg_color: '#c026d3',
            theme_header_color: '#d946ef', theme_header_fg_color: '#fdf4ff',
            theme_sidebar_color: '#fdf4ff', theme_sidebar_fg_color: '#86198f',
            theme_card_border_color: '#f0abfc',
            theme_icon_bg_color: '#fae8ff', theme_icon_color: '#d946ef', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Coffee',
        description: 'Smooth espresso tones',
        swatches: ['#6b4c2a', '#f5e6d3', '#fdf8f4'],
        theme: {
            theme_primary_color: '#7c4f2f', theme_primary_fg_color: '#fdf8f4',
            theme_secondary_color: '#f5e6d3', theme_secondary_fg_color: '#4a2c17',
            theme_background_color: '#fdf8f4', theme_foreground_color: '#2c1810',
            theme_accent_color: '#f5e6d3', theme_accent_fg_color: '#6b4c2a',
            theme_header_color: '#4a2c17', theme_header_fg_color: '#f5e6d3',
            theme_sidebar_color: '#f5e6d3', theme_sidebar_fg_color: '#6b4c2a',
            theme_card_border_color: '#d4a979',
            theme_icon_bg_color: '#f5e6d3', theme_icon_color: '#7c4f2f', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Aurora',
        description: 'Northern lights gradient feel',
        swatches: ['#22d3ee', '#7c3aed', '#0f172a'],
        theme: {
            theme_primary_color: '#22d3ee', theme_primary_fg_color: '#0f172a',
            theme_secondary_color: '#312e81', theme_secondary_fg_color: '#a5f3fc',
            theme_background_color: '#0f172a', theme_foreground_color: '#e0f2fe',
            theme_accent_color: '#1e1b4b', theme_accent_fg_color: '#67e8f9',
            theme_header_color: '#1e1b4b', theme_header_fg_color: '#a5f3fc',
            theme_sidebar_color: '#1a1535', theme_sidebar_fg_color: '#7dd3fc',
            theme_card_border_color: '#1d4ed8',
            theme_icon_bg_color: '#1e1b4b', theme_icon_color: '#22d3ee', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Strawberry',
        description: 'Sweet red & cream',
        swatches: ['#ef4444', '#fee2e2', '#fefefe'],
        theme: {
            theme_primary_color: '#ef4444', theme_primary_fg_color: '#ffffff',
            theme_secondary_color: '#fee2e2', theme_secondary_fg_color: '#991b1b',
            theme_background_color: '#fefefe', theme_foreground_color: '#1a0000',
            theme_accent_color: '#fff5f5', theme_accent_fg_color: '#dc2626',
            theme_header_color: '#fefefe', theme_header_fg_color: '#991b1b',
            theme_sidebar_color: '#fff5f5', theme_sidebar_fg_color: '#b91c1c',
            theme_card_border_color: '#fca5a5',
            theme_icon_bg_color: '#fee2e2', theme_icon_color: '#ef4444', theme_icon_border_color: 'transparent',
        },
    },
    {
        name: 'Midnight Green',
        description: 'Dark hunter green',
        swatches: ['#4ade80', '#14532d', '#052e16'],
        theme: {
            theme_primary_color: '#4ade80', theme_primary_fg_color: '#052e16',
            theme_secondary_color: '#14532d', theme_secondary_fg_color: '#bbf7d0',
            theme_background_color: '#052e16', theme_foreground_color: '#dcfce7',
            theme_accent_color: '#14532d', theme_accent_fg_color: '#86efac',
            theme_header_color: '#14532d', theme_header_fg_color: '#bbf7d0',
            theme_sidebar_color: '#063a1c', theme_sidebar_fg_color: '#86efac',
            theme_card_border_color: '#166534',
            theme_icon_bg_color: '#14532d', theme_icon_color: '#4ade80', theme_icon_border_color: 'transparent',
        },
    },
];

// ─── ColorPicker ─────────────────────────────────────────────────────────────
function ColorPicker({
    label,
    value,
    onChange,
    hint,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
    hint?: string;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    return (
        <div className="flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium leading-none truncate">{label}</p>
                {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
            </div>
            <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono text-muted-foreground w-16 text-right">{value}</span>
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="w-8 h-8 rounded-md border border-border shadow-sm transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    style={{ backgroundColor: value }}
                    title={`Change ${label}`}
                />
                <input
                    ref={inputRef}
                    type="color"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="sr-only"
                />
            </div>
        </div>
    );
}

// ─── SectionHeader ────────────────────────────────────────────────────────────
function SectionHeader({ title, description }: { title: string; description?: string }) {
    return (
        <div className="mb-4">
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
        </div>
    );
}

// ─── Preview sub-types ────────────────────────────────────────────────────────
interface PreviewLayout {
    hero_height_auto: string;
    hero_height_desktop: string;
    hero_overlay_opacity: string;
    hero_cta_enabled: boolean;
    hero_cta_text: string;
    banner_image_fit: string;
    full_width: boolean;
    categories_scroll: boolean;
    categories_page_layout: string;
    products_per_row_lg: string;
    featured_products_layout: string;
    sticky_header: boolean;
}
interface PreviewDisplay {
    show_stock_quantity: boolean;
    font_size: string;
}
interface PreviewHeader {
    display_logo: boolean;
    display_title: boolean;
    logo_height: string;
}

// ─── LivePreview ──────────────────────────────────────────────────────────────
function LivePreview({
    theme,
    layout,
    displaySettings,
    headerDisplay,
}: {
    theme: ThemeSettings;
    layout: PreviewLayout;
    displaySettings: PreviewDisplay;
    headerDisplay: PreviewHeader;
}) {
    const radius = parseFloat(theme.theme_border_radius);
    const fontFamilyStack = `'${theme.theme_font_family}', ui-sans-serif, system-ui, sans-serif`;
    const overlayOpacity = parseInt(layout.hero_overlay_opacity, 10) / 100;
    const perRow = Math.min(Math.max(parseInt(layout.products_per_row_lg, 10) || 4, 1), 4);
    const fontSize = parseInt(displaySettings.font_size, 10) || 14;
    const fontScale = fontSize / 14;

    const vars: React.CSSProperties = {
        '--preview-primary': theme.theme_primary_color,
        '--preview-primary-fg': theme.theme_primary_fg_color,
        '--preview-secondary': theme.theme_secondary_color,
        '--preview-secondary-fg': theme.theme_secondary_fg_color,
        '--preview-bg': theme.theme_background_color,
        '--preview-fg': theme.theme_foreground_color,
        '--preview-accent': theme.theme_accent_color,
        '--preview-accent-fg': theme.theme_accent_fg_color,
        '--preview-header': theme.theme_header_color,
        '--preview-header-fg': theme.theme_header_fg_color,
        '--preview-sidebar': theme.theme_sidebar_color,
        '--preview-sidebar-fg': theme.theme_sidebar_fg_color,
        '--preview-card-border': theme.theme_card_border_color,
        '--preview-icon-bg': theme.theme_icon_bg_color,
        '--preview-icon-color': theme.theme_icon_color,
        '--preview-icon-border': theme.theme_icon_border_color,
        '--preview-price-text': theme.theme_price_color || theme.theme_primary_color,
        '--preview-radius': `${radius}rem`,
        fontFamily: fontFamilyStack,
    } as React.CSSProperties;

    const heroPx = parseInt(layout.hero_height_desktop, 10) || 720;
    const previewHeroHeight = layout.hero_height_auto === '1'
        ? Math.round(280 * 9 / 16 * 0.28)
        : Math.min(80, Math.max(36, heroPx * 0.1));

    const fitToBgSize: Record<string, string> = {
        cover: 'cover', contain: 'contain', fill: '100% 100%', 'scale-down': '30% auto', none: 'auto',
    };
    const bannerBgSize = fitToBgSize[layout.banner_image_fit] ?? 'cover';
    const bannerSvg = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Crect width='80' height='80' fill='%235b21b6'/%3E%3Ccircle cx='40' cy='32' r='22' fill='%238b5cf6'/%3E%3Crect x='12' y='60' width='56' height='10' rx='5' fill='%23c4b5fd'/%3E%3C/svg%3E")`;

    const products = [
        { name: 'Organic Apples', sprice: '₹96', pprice: '₹120', discount: 20, weight: '1 kg', emoji: '🍎', stock: 12 },
        { name: 'Whole Milk', sprice: '₹68', pprice: null, discount: 0, weight: '1 L', emoji: '🥛', stock: 5 },
        { name: 'Fresh Bread', sprice: '₹45', pprice: null, discount: 0, weight: '400 g', emoji: '🍞', stock: 8 },
        { name: 'Cheddar', sprice: '₹220', pprice: '₹280', discount: 21, weight: '200 g', emoji: '🧀', stock: 3 },
    ].slice(0, perRow);

    const categories = ['Fruits', 'Dairy', 'Bakery', 'Drinks', 'Snacks'];

    return (
        <div style={vars} className="text-sm select-none">
            <div
                className="overflow-hidden border shadow-md"
                style={{
                    backgroundColor: 'var(--preview-bg)',
                    color: 'var(--preview-fg)',
                    borderRadius: layout.full_width ? '0' : 'var(--preview-radius)',
                    borderColor: '#e5e7eb',
                }}
            >
                {/* Navbar */}
                <div
                    className="px-3 py-2.5 flex items-center justify-between"
                    style={{
                        backgroundColor: 'var(--preview-header)',
                        color: 'var(--preview-header-fg)',
                        boxShadow: layout.sticky_header ? '0 1px 4px rgba(0,0,0,0.14)' : 'none',
                    }}
                >
                    <div className="flex items-center gap-1.5">
                        {headerDisplay.display_logo && (
                            <div
                                className="rounded-full flex items-center justify-center font-bold shrink-0"
                                style={{
                                    width: `${Math.max(14, Math.round((parseInt(headerDisplay.logo_height) / 32) * 20))}px`,
                                    height: `${Math.max(14, Math.round((parseInt(headerDisplay.logo_height) / 32) * 20))}px`,
                                    fontSize: `${fontScale * 9}px`,
                                    backgroundColor: 'var(--preview-primary)',
                                    color: 'var(--preview-primary-fg)',
                                }}
                            >
                                M
                            </div>
                        )}
                        {(headerDisplay.display_title || (!headerDisplay.display_logo && !headerDisplay.display_title)) && (
                            <span className="font-bold" style={{ fontSize: `${fontScale * 13}px` }}>MyShop</span>
                        )}
                    </div>
                    <div className="flex items-center gap-2.5" style={{ fontSize: `${fontScale * 9}px` }}>
                        <span>Home</span>
                        <span>Products</span>
                        <ShoppingCart size={12} />
                    </div>
                </div>

                {/* Hero Banner */}
                <div className="relative overflow-hidden" style={
                    layout.hero_height_auto === '1'
                        ? { aspectRatio: '16/9' }
                        : { height: `${previewHeroHeight}px` }
                }>
                    <div
                        className="absolute inset-0"
                        style={{
                            backgroundColor: '#4c1d95',
                            backgroundImage: bannerSvg,
                            backgroundSize: bannerBgSize,
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'center',
                        }}
                    />
                    <div className="absolute inset-0" style={{ backgroundColor: `rgba(0,0,0,${overlayOpacity})` }} />
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-2">
                        <p className="font-semibold text-white drop-shadow" style={{ fontSize: `${fontScale * 9.5}px` }}>Summer Sale!</p>
                        {layout.hero_cta_enabled && (
                            <button
                                style={{
                                    fontSize: `${fontScale * 7.5}px`,
                                    padding: '2px 8px',
                                    backgroundColor: 'var(--preview-primary)',
                                    color: 'var(--preview-primary-fg)',
                                    borderRadius: 'var(--preview-radius)',
                                }}
                            >
                                {layout.hero_cta_text || 'Shop Now'}
                            </button>
                        )}
                    </div>
                    <div
                        className="absolute bottom-1 right-1 font-mono rounded"
                        style={{ fontSize: '7px', padding: '1px 4px', backgroundColor: 'rgba(0,0,0,0.55)', color: '#fff' }}
                    >
                        {layout.banner_image_fit} · {layout.hero_height_auto === '1' ? 'auto 16:9' : `${layout.hero_height_desktop}px`}
                    </div>
                </div>

                {/* Categories */}
                <div className="px-3 py-2" style={{ backgroundColor: 'var(--preview-bg)' }}>
                    <div className={`flex gap-1 ${layout.categories_scroll ? 'overflow-hidden' : 'flex-wrap'}`}>
                        {categories.map((cat) => (
                            <span
                                key={cat}
                                className="px-1.5 py-0.5 rounded-full whitespace-nowrap"
                                style={{ fontSize: `${fontScale * 8}px`, backgroundColor: 'var(--preview-secondary)', color: 'var(--preview-secondary-fg)' }}
                            >
                                {cat}
                            </span>
                        ))}
                    </div>
                    <p className="mt-0.5" style={{ fontSize: '7px', color: '#9ca3af' }}>
                        {layout.categories_scroll ? 'Scrollable row' : 'Wrap grid'}
                    </p>
                </div>

                {/* Products */}
                <div className="px-3 pb-3">
                    <p className="mb-1.5 uppercase tracking-wide" style={{ fontSize: '7px', color: '#9ca3af' }}>
                        Featured · {layout.featured_products_layout} · {layout.products_per_row_lg} col
                    </p>

                    {layout.featured_products_layout === 'horizontal' ? (
                        <div className="space-y-1.5">
                            {products.slice(0, Math.min(2, perRow)).map((p) => (
                                <div
                                    key={p.name}
                                    className="flex items-center gap-2 p-1.5"
                                    style={{ borderRadius: `calc(var(--preview-radius) * 0.75)`, backgroundColor: 'var(--preview-secondary)' }}
                                >
                                    <div
                                        className="w-8 h-8 shrink-0 flex items-center justify-center rounded"
                                        style={{ backgroundColor: 'var(--preview-bg)', fontSize: `${fontScale * 18}px` }}
                                    >
                                        {p.emoji}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold truncate" style={{ fontSize: `${fontScale * 8.5}px`, color: 'var(--preview-fg)' }}>{p.name}</p>
                                        <p style={{ fontSize: `${fontScale * 7.5}px`, color: '#9ca3af' }}>{p.weight}</p>
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold" style={{ fontSize: `${fontScale * 8.5}px`, color: 'var(--preview-price-text)' }}>{p.sprice}</span>
                                            <span style={{ fontSize: `${fontScale * 7}px`, color: '#22c55e' }}>
                                                {displaySettings.show_stock_quantity ? `${p.stock} left` : 'In Stock'}
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        className="shrink-0 font-semibold"
                                        style={{
                                            fontSize: `${fontScale * 8}px`,
                                            padding: '2px 6px',
                                            backgroundColor: 'var(--preview-primary)',
                                            color: 'var(--preview-primary-fg)',
                                            borderRadius: `calc(var(--preview-radius) * 0.75)`,
                                        }}
                                    >
                                        +
                                    </button>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${perRow}, 1fr)`, gap: '5px' }}>
                            {products.map((p) => (
                                <div
                                    key={p.name}
                                    className="overflow-hidden"
                                    style={{ borderRadius: 'var(--preview-radius)', backgroundColor: 'var(--preview-bg)', border: '1px solid var(--preview-card-border)', boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}
                                >
                                    <div
                                        className="relative flex items-center justify-center"
                                        style={{ aspectRatio: '1/1', backgroundColor: 'var(--preview-secondary)', fontSize: `${fontScale * 20}px` }}
                                    >
                                        {p.emoji}
                                        <div className="absolute top-0.5 left-0.5 rounded-full p-0.5" style={{ backgroundColor: 'var(--preview-bg)' }}>
                                            <Heart size={6} style={{ color: '#9ca3af' }} />
                                        </div>
                                        {p.discount > 0 && (
                                            <div
                                                className="absolute bottom-0.5 right-0.5 text-white font-bold"
                                                style={{ fontSize: '6px', backgroundColor: '#ef4444', padding: '1px 3px', borderRadius: '3px' }}
                                            >
                                                -{p.discount}%
                                            </div>
                                        )}
                                    </div>
                                    <div className="p-1">
                                        <p className="font-semibold truncate" style={{ fontSize: `${fontScale * 7.5}px`, color: 'var(--preview-fg)' }}>{p.name}</p>
                                        <div className="flex items-center justify-between mt-0.5">
                                            <span className="font-bold" style={{ fontSize: `${fontScale * 8}px`, color: 'var(--preview-price-text)' }}>{p.sprice}</span>
                                            <span style={{ fontSize: `${fontScale * 7}px`, color: '#22c55e' }}>
                                                {displaySettings.show_stock_quantity ? `${p.stock}` : '✓'}
                                            </span>
                                        </div>
                                        <button
                                            className="w-full font-semibold mt-0.5"
                                            style={{
                                                fontSize: `${fontScale * 7}px`,
                                                padding: '2px 0',
                                                backgroundColor: 'var(--preview-primary)',
                                                color: 'var(--preview-primary-fg)',
                                                borderRadius: `calc(var(--preview-radius) * 0.75)`,
                                            }}
                                        >
                                            Add
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Feature icons strip */}
                <div className="mx-3 mb-2 flex items-center justify-around">
                    {([Truck, Shield, ShoppingCart, Zap] as const).map((Icon, i) => (
                        <div key={i} className="flex flex-col items-center gap-0.5">
                            <div style={{
                                backgroundColor: 'var(--preview-icon-bg)',
                                border: '1px solid var(--preview-icon-border)',
                                borderRadius: '50%',
                                padding: '5px',
                                display: 'flex',
                            }}>
                                <Icon size={10} style={{ color: 'var(--preview-icon-color)' }} />
                            </div>
                            <span style={{ fontSize: `${fontScale * 6.5}px`, color: 'var(--preview-fg)' }}>Feature</span>
                        </div>
                    ))}
                </div>

                {/* Delivery banner */}
                <div
                    className="mx-3 mb-3 px-3 py-1.5 flex items-center gap-2"
                    style={{
                        fontSize: `${fontScale * 8.5}px`,
                        backgroundColor: 'var(--preview-secondary)',
                        color: 'var(--preview-secondary-fg)',
                        borderRadius: 'var(--preview-radius)',
                    }}
                >
                    <Truck size={11} />
                    <span>Free delivery on orders above ₹500</span>
                </div>

                {/* Footer */}
                <div
                    className="px-3 py-2.5 text-center"
                    style={{
                        fontSize: `${fontScale * 8}px`,
                        backgroundColor: 'var(--preview-sidebar)',
                        color: 'var(--preview-sidebar-fg)',
                    }}
                >
                    © 2026 MyShop — All rights reserved
                </div>
            </div>

            {/* Typography sample */}
            <div
                className="mt-3 p-3 border rounded-lg"
                style={{
                    fontFamily: fontFamilyStack,
                    borderColor: '#e5e7eb',
                    backgroundColor: 'var(--preview-bg)',
                    color: 'var(--preview-fg)',
                    borderRadius: 'var(--preview-radius)',
                }}
            >
                <p className="uppercase tracking-wide mb-1" style={{ fontSize: `${fontScale * 8}px`, color: '#9ca3af' }}>
                    Typography · {theme.theme_font_family} · {displaySettings.font_size}px
                </p>
                <p className="font-bold" style={{ fontSize: `${fontScale * 16}px` }}>The quick brown fox</p>
                <p className="font-medium mt-0.5" style={{ fontSize: `${fontScale * 13}px`, color: '#4b5563' }}>jumps over the lazy dog</p>
                <p className="mt-0.5" style={{ fontSize: `${fontScale * 11}px`, color: '#9ca3af' }}>0123456789 !@#$%</p>
            </div>
        </div>
    );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function LayoutCustomize({ layout, settings }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Layouts', href: '/admin/layouts' },
        { title: `Customize: ${layout.name}`, href: `/admin/layouts/${layout.id}/customize` },
    ];

    // Theme colours
    const [form, setForm] = useState<ThemeSettings>({
        theme_primary_color: settings.theme_primary_color || '#1a1a1a',
        theme_primary_fg_color: settings.theme_primary_fg_color || '#f9f9f9',
        theme_secondary_color: settings.theme_secondary_color || '#f5f5f5',
        theme_secondary_fg_color: settings.theme_secondary_fg_color || '#1a1a1a',
        theme_background_color: settings.theme_background_color || '#ffffff',
        theme_foreground_color: settings.theme_foreground_color || '#161616',
        theme_accent_color: settings.theme_accent_color || '#f5f5f5',
        theme_accent_fg_color: settings.theme_accent_fg_color || '#1a1a1a',
        theme_header_color: settings.theme_header_color || '#ffffff',
        theme_header_fg_color: settings.theme_header_fg_color || '#161616',
        theme_sidebar_color: settings.theme_sidebar_color || '#f9f9f9',
        theme_sidebar_fg_color: settings.theme_sidebar_fg_color || '#161616',
        theme_card_border_color: settings.theme_card_border_color || '#e5e7eb',
        theme_icon_bg_color: settings.theme_icon_bg_color || '#f0f0f0',
        theme_icon_color: settings.theme_icon_color || '#1a1a1a',
        theme_icon_border_color: settings.theme_icon_border_color || 'transparent',
        theme_price_color: settings.theme_price_color || '',
        theme_border_radius: settings.theme_border_radius || '0.625',
        theme_font_family: settings.theme_font_family || 'Instrument Sans',
    });

    // Header display
    const [headerDisplay, setHeaderDisplay] = useState({
        display_logo: settings.display_logo !== '0',
        display_title: settings.display_title !== '0',
        logo_height: settings.logo_height || '32',
    });

    // Display / product cards
    const [displayForm, setDisplayForm] = useState({
        show_stock_quantity: settings.show_stock_quantity === '1',
        font_size: settings.font_size || '14',
        fab_size: settings.fab_size || 'medium',
    });

    // Hero & Layout behavior
    const [behaviorForm, setBehaviorForm] = useState({
        hero_height_auto: settings.hero_height_auto === '1',
        hero_height_mobile: settings.hero_height_mobile || '400',
        hero_height_tablet: settings.hero_height_tablet || '500',
        hero_height_desktop: settings.hero_height_desktop || '720',
        hero_overlay_opacity: settings.hero_overlay_opacity || '60',
        hero_cta_enabled: settings.hero_cta_enabled === '1',
        hero_cta_text: settings.hero_cta_text || 'Shop Now',
        hero_cta_url: settings.hero_cta_url || '/products',
        sticky_header: settings.sticky_header === undefined || settings.sticky_header === '1',
        full_width: settings.full_width === '1',
        categories_scroll: settings.categories_scroll === '1',
        categories_page_layout: settings.categories_page_layout || 'grid',
        products_per_row_sm: settings.products_per_row_sm || '2',
        products_per_row_md: settings.products_per_row_md || '3',
        products_per_row_lg: settings.products_per_row_lg || '4',
        featured_products_layout: settings.featured_products_layout || 'horizontal',
        featured_products_count: settings.featured_products_count || '8',
        banner_image_fit: settings.banner_image_fit || 'cover',
    });

    const [isSaving, setIsSaving] = useState(false);
    const [isResetting, setIsResetting] = useState(false);
    const [fontLoaded, setFontLoaded] = useState(false);

    useEffect(() => {
        setFontLoaded(false);
        if (form.theme_font_family === 'Instrument Sans') { setFontLoaded(true); return; }
        const slug = form.theme_font_family.replace(/ /g, '+');
        const id = `gf-preview-${slug}`;
        if (!document.getElementById(id)) {
            const link = document.createElement('link');
            link.id = id;
            link.rel = 'stylesheet';
            link.href = `https://fonts.googleapis.com/css2?family=${slug}:wght@300;400;500;600;700&display=swap`;
            link.onload = () => setFontLoaded(true);
            document.head.appendChild(link);
        } else {
            setFontLoaded(true);
        }
    }, [form.theme_font_family]);

    const set = (key: keyof ThemeSettings, value: string) =>
        setForm((prev) => ({ ...prev, [key]: value }));

    // Single save — everything goes to layouts.settings
    const handleSave = async () => {
        setIsSaving(true);
        try {
            const response = await axios.post(`/admin/layouts/${layout.id}/settings`, {
                // Theme colours
                ...form,
                // Header display
                display_logo: headerDisplay.display_logo ? '1' : '0',
                display_title: headerDisplay.display_title ? '1' : '0',
                logo_height: parseInt(headerDisplay.logo_height, 10) || 32,
                // Display
                show_stock_quantity: displayForm.show_stock_quantity ? '1' : '0',
                font_size: displayForm.font_size,
                fab_size: displayForm.fab_size,
                // Behavior
                hero_height_auto: behaviorForm.hero_height_auto ? '1' : '0',
                hero_height_mobile: parseInt(behaviorForm.hero_height_mobile, 10) || 400,
                hero_height_tablet: parseInt(behaviorForm.hero_height_tablet, 10) || 500,
                hero_height_desktop: parseInt(behaviorForm.hero_height_desktop, 10) || 720,
                hero_overlay_opacity: parseInt(behaviorForm.hero_overlay_opacity, 10) || 60,
                hero_cta_enabled: behaviorForm.hero_cta_enabled ? '1' : '0',
                hero_cta_text: behaviorForm.hero_cta_text,
                hero_cta_url: behaviorForm.hero_cta_url,
                sticky_header: behaviorForm.sticky_header ? '1' : '0',
                full_width: behaviorForm.full_width ? '1' : '0',
                categories_scroll: behaviorForm.categories_scroll ? '1' : '0',
                categories_page_layout: behaviorForm.categories_page_layout,
                products_per_row_sm: behaviorForm.products_per_row_sm,
                products_per_row_md: behaviorForm.products_per_row_md,
                products_per_row_lg: behaviorForm.products_per_row_lg,
                featured_products_layout: behaviorForm.featured_products_layout,
                featured_products_count: parseInt(behaviorForm.featured_products_count, 10) || 8,
                banner_image_fit: behaviorForm.banner_image_fit,
            });
            handleApiResponse(response);
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveAsDefault = async () => {
        setIsSaving(true);
        try {
            const response = await axios.post(`/admin/layouts/${layout.id}/set-default`);
            handleApiResponse(response);
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsSaving(false);
        }
    };

    const handleReset = async () => {
        if (!confirm('Reset all settings to defaults? Current unsaved changes will be overwritten.')) return;
        setIsResetting(true);
        try {
            const response = await axios.post(`/admin/layouts/${layout.id}/reset`);
            handleApiResponse(response);
            const s = response.data?.settings as Partial<AllSettings> | undefined;
            if (s) {
                setForm({
                    theme_primary_color: s.theme_primary_color || '#1a1a1a',
                    theme_primary_fg_color: s.theme_primary_fg_color || '#f9f9f9',
                    theme_secondary_color: s.theme_secondary_color || '#f5f5f5',
                    theme_secondary_fg_color: s.theme_secondary_fg_color || '#1a1a1a',
                    theme_background_color: s.theme_background_color || '#ffffff',
                    theme_foreground_color: s.theme_foreground_color || '#161616',
                    theme_accent_color: s.theme_accent_color || '#f5f5f5',
                    theme_accent_fg_color: s.theme_accent_fg_color || '#1a1a1a',
                    theme_header_color: s.theme_header_color || '#ffffff',
                    theme_header_fg_color: s.theme_header_fg_color || '#161616',
                    theme_sidebar_color: s.theme_sidebar_color || '#f9f9f9',
                    theme_sidebar_fg_color: s.theme_sidebar_fg_color || '#161616',
                    theme_card_border_color: s.theme_card_border_color || '#e5e7eb',
                    theme_icon_bg_color: s.theme_icon_bg_color || '#f0f0f0',
                    theme_icon_color: s.theme_icon_color || '#1a1a1a',
                    theme_icon_border_color: s.theme_icon_border_color || 'transparent',
                    theme_price_color: s.theme_price_color || '',
                    theme_border_radius: s.theme_border_radius || '0.625',
                    theme_font_family: s.theme_font_family || 'Instrument Sans',
                });
                setHeaderDisplay({
                    display_logo: s.display_logo !== '0',
                    display_title: s.display_title !== '0',
                    logo_height: s.logo_height || '32',
                });
                setDisplayForm({
                    show_stock_quantity: s.show_stock_quantity === '1',
                    font_size: s.font_size || '14',
                    fab_size: s.fab_size || 'medium',
                });
                setBehaviorForm({
                    hero_height_auto: s.hero_height_auto === '1',
                    hero_height_mobile: s.hero_height_mobile || '400',
                    hero_height_tablet: s.hero_height_tablet || '500',
                    hero_height_desktop: s.hero_height_desktop || '720',
                    hero_overlay_opacity: s.hero_overlay_opacity || '60',
                    hero_cta_enabled: s.hero_cta_enabled === '1',
                    hero_cta_text: s.hero_cta_text || 'Shop Now',
                    hero_cta_url: s.hero_cta_url || '/products',
                    sticky_header: s.sticky_header === undefined || s.sticky_header === '1',
                    full_width: s.full_width === '1',
                    categories_scroll: s.categories_scroll === '1',
                    categories_page_layout: s.categories_page_layout || 'grid',
                    products_per_row_sm: s.products_per_row_sm || '2',
                    products_per_row_md: s.products_per_row_md || '3',
                    products_per_row_lg: s.products_per_row_lg || '4',
                    featured_products_layout: s.featured_products_layout || 'horizontal',
                    featured_products_count: s.featured_products_count || '8',
                    banner_image_fit: s.banner_image_fit || 'cover',
                });
            }
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsResetting(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Customize ${layout.name}`} />

            <div className="space-y-6 p-6">
                {/* Page Header */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                        <Link href="/admin/layouts">
                            <Button variant="ghost" size="icon">
                                <ArrowLeft className="w-4 h-4" />
                            </Button>
                        </Link>
                        <div className="p-2 rounded-lg bg-primary/10">
                            <SlidersHorizontal className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl font-bold tracking-tight">Customize: {layout.name}</h1>
                                {layout.is_active && <Badge variant="default" className="text-xs">Active</Badge>}
                                {layout.is_default && <Badge variant="secondary" className="text-xs">Default</Badge>}
                            </div>
                            <p className="text-sm text-muted-foreground">
                                All settings are saved per-layout. Activating this layout applies them to the storefront.
                                {!layout.is_active && (
                                    <span className="ml-1 text-amber-600 dark:text-amber-400">
                                        (Not active — changes save but won't show until this layout is activated.)
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleSaveAsDefault}
                            disabled={isSaving || isResetting}
                            title="Snapshot current settings as this layout's reset reference"
                        >
                            Save as Default
                        </Button>
                        <Button variant="outline" size="sm" onClick={handleReset} disabled={isSaving || isResetting}>
                            <RotateCcw className={`w-4 h-4 mr-2 ${isResetting ? 'animate-spin' : ''}`} />
                            {layout.default_settings && Object.keys(layout.default_settings).length > 0
                                ? 'Reset to Defaults'
                                : 'Reset to System Defaults'}
                        </Button>
                        <Button size="sm" onClick={handleSave} disabled={isSaving || isResetting}>
                            <Save className="w-4 h-4 mr-2" />
                            {isSaving ? 'Saving…' : 'Save All Settings'}
                        </Button>
                    </div>
                </div>

                {/* Main Grid */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

                    {/* ── Left: Settings ── */}
                    <div className="xl:col-span-2 space-y-6">

                        {/* 1. Header & Display */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Header & Display</CardTitle>
                                <CardDescription>
                                    Storefront header visibility, stock display, and base font size.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    {/* Header options */}
                                    <div className="space-y-3">
                                        <SectionHeader title="Header" />
                                        <div className="flex items-center gap-2">
                                            <input type="checkbox" id="display_logo"
                                                checked={headerDisplay.display_logo}
                                                onChange={(e) => setHeaderDisplay({ ...headerDisplay, display_logo: e.target.checked })}
                                                className="h-4 w-4" />
                                            <Label htmlFor="display_logo">Show Logo</Label>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <input type="checkbox" id="display_title"
                                                checked={headerDisplay.display_title}
                                                onChange={(e) => setHeaderDisplay({ ...headerDisplay, display_title: e.target.checked })}
                                                className="h-4 w-4" />
                                            <Label htmlFor="display_title">Show App Name</Label>
                                        </div>
                                        <div className="space-y-1.5 pt-1">
                                            <div className="flex items-center justify-between">
                                                <Label htmlFor="logo_height">Logo Height</Label>
                                                <span className="text-xs font-mono text-muted-foreground">{headerDisplay.logo_height}px</span>
                                            </div>
                                            <input id="logo_height" type="range" min={16} max={120} step={2}
                                                value={headerDisplay.logo_height}
                                                onChange={(e) => setHeaderDisplay({ ...headerDisplay, logo_height: e.target.value })}
                                                className="w-full accent-primary"
                                            />
                                            <div className="flex justify-between text-xs text-muted-foreground">
                                                <span>16px</span><span>120px</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Display options */}
                                    <div className="space-y-3">
                                        <SectionHeader title="Product Cards" />
                                        <div className="flex items-center gap-2">
                                            <input type="checkbox" id="show_stock_quantity"
                                                checked={displayForm.show_stock_quantity}
                                                onChange={(e) => setDisplayForm({ ...displayForm, show_stock_quantity: e.target.checked })}
                                                className="h-4 w-4" />
                                            <Label htmlFor="show_stock_quantity">Show exact stock quantity</Label>
                                        </div>
                                        <p className="text-xs text-muted-foreground">When off, shows "In Stock" / "Out of Stock" only.</p>
                                    </div>
                                </div>

                                <hr className="border-border" />

                                <div className="flex items-center justify-between flex-wrap gap-3">
                                    <div>
                                        <p className="text-sm font-medium">Base Font Size</p>
                                        <p className="text-xs text-muted-foreground">Applied to all customer-facing pages.</p>
                                    </div>
                                    <Select value={displayForm.font_size} onValueChange={(v) => setDisplayForm({ ...displayForm, font_size: v })}>
                                        <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="14">14px Small</SelectItem>
                                            <SelectItem value="16">16px Default</SelectItem>
                                            <SelectItem value="18">18px Large</SelectItem>
                                            <SelectItem value="20">20px Extra Large</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="flex items-center justify-between flex-wrap gap-3">
                                    <div>
                                        <p className="text-sm font-medium">Chat &amp; WhatsApp FAB Icon Size</p>
                                        <p className="text-xs text-muted-foreground">Controls the size of the floating chat and WhatsApp buttons.</p>
                                    </div>
                                    <div className="flex rounded-md border overflow-hidden">
                                        {(['small', 'medium', 'large'] as const).map((s) => (
                                            <button key={s} type="button"
                                                onClick={() => setDisplayForm({ ...displayForm, fab_size: s })}
                                                className={`px-4 py-1.5 text-sm capitalize transition-colors ${displayForm.fab_size === s ? 'bg-primary text-primary-foreground' : 'bg-background text-foreground hover:bg-muted'}`}>
                                                {s}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="pt-1">
                                    <Button size="sm" onClick={handleSave} disabled={isSaving || isResetting}>
                                        <Save className="w-4 h-4 mr-2" />
                                        {isSaving ? 'Saving…' : 'Save Header & Display'}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 2. Hero Banner & Layout */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Image className="w-4 h-4 text-muted-foreground" />
                                    Hero Banner & Layout
                                </CardTitle>
                                <CardDescription>
                                    Carousel height, overlay opacity, CTA button, sticky header, container width, and product grid options.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">

                                {/* Auto height */}
                                <div className="flex items-center gap-2">
                                    <input type="checkbox" id="hero_height_auto"
                                        checked={behaviorForm.hero_height_auto}
                                        onChange={(e) => setBehaviorForm({ ...behaviorForm, hero_height_auto: e.target.checked })}
                                        className="h-4 w-4" />
                                    <div>
                                        <Label htmlFor="hero_height_auto">Auto-fit Height to Device Width</Label>
                                        <p className="text-xs text-muted-foreground">Banner height scales automatically with a 16:9 aspect ratio, ignoring the fixed-height values below.</p>
                                    </div>
                                </div>

                                {/* Fixed heights */}
                                <SectionHeader title="Hero Banner Height (px)" description="Controls the carousel slide height on each device size. Disabled when auto-fit is on." />
                                <div className={`grid grid-cols-1 sm:grid-cols-3 gap-4 ${behaviorForm.hero_height_auto ? 'opacity-40 pointer-events-none' : ''}`}>
                                    {([
                                        { key: 'hero_height_mobile' as const, label: 'Mobile (<768px)' },
                                        { key: 'hero_height_tablet' as const, label: 'Tablet (768–1023px)' },
                                        { key: 'hero_height_desktop' as const, label: 'Desktop (≥1024px)' },
                                    ]).map(({ key, label }) => (
                                        <div key={key} className="space-y-1.5">
                                            <Label>{label}</Label>
                                            <div className="flex items-center gap-2">
                                                <Input type="number" min={100} max={1200}
                                                    value={behaviorForm[key]}
                                                    onChange={(e) => setBehaviorForm({ ...behaviorForm, [key]: e.target.value })} />
                                                <span className="text-xs text-muted-foreground shrink-0">px</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Banner image fit */}
                                <div className="space-y-2">
                                    <Label className="text-sm font-semibold">Banner Image Fit</Label>
                                    <p className="text-xs text-muted-foreground">Controls how the banner image fills its container.</p>
                                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                        {([
                                            { value: 'cover', label: 'Cover', desc: 'Fill & crop' },
                                            { value: 'contain', label: 'Contain', desc: 'Fit inside' },
                                            { value: 'fill', label: 'Fill', desc: 'Stretch' },
                                            { value: 'scale-down', label: 'Scale Down', desc: 'Fit & shrink' },
                                            { value: 'none', label: 'None', desc: 'Original size' },
                                        ] as const).map((opt) => (
                                            <button key={opt.value} type="button"
                                                onClick={() => setBehaviorForm({ ...behaviorForm, banner_image_fit: opt.value })}
                                                className={`relative rounded-lg border-2 p-2 text-left transition-all hover:shadow-sm ${behaviorForm.banner_image_fit === opt.value ? 'border-primary bg-primary/5' : 'border-border bg-card hover:border-primary/40'}`}>
                                                <div className="mb-1.5 h-10 rounded bg-muted overflow-hidden">
                                                    <div className="w-full h-full" style={{
                                                        backgroundImage: 'repeating-linear-gradient(45deg,transparent,transparent 4px,rgba(0,0,0,0.06) 4px,rgba(0,0,0,0.06) 8px)',
                                                        backgroundSize: opt.value === 'contain' ? '60% 60%' : opt.value === 'none' ? 'auto' : '100% 100%',
                                                        backgroundRepeat: 'no-repeat', backgroundPosition: 'center',
                                                    }} />
                                                </div>
                                                <p className="text-xs font-semibold leading-tight">{opt.label}</p>
                                                <p className="text-[10px] text-muted-foreground">{opt.desc}</p>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <hr className="border-border" />

                                {/* Overlay */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <Label>Banner Overlay Opacity</Label>
                                        <span className="text-sm font-mono text-muted-foreground">{behaviorForm.hero_overlay_opacity}%</span>
                                    </div>
                                    <input type="range" min={0} max={100} step={5}
                                        value={parseInt(behaviorForm.hero_overlay_opacity, 10)}
                                        onChange={(e) => setBehaviorForm({ ...behaviorForm, hero_overlay_opacity: e.target.value })}
                                        className="w-full h-2 appearance-none rounded-full bg-muted cursor-pointer accent-primary"
                                    />
                                    <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                                        <span>No overlay (0%)</span><span>Full dark (100%)</span>
                                    </div>
                                </div>

                                <hr className="border-border" />

                                {/* Hero CTA */}
                                <SectionHeader title="Hero CTA Button" description="Optional button shown over the banner image." />
                                <div className="flex items-center gap-2 mb-3">
                                    <input type="checkbox" id="hero_cta_enabled"
                                        checked={behaviorForm.hero_cta_enabled}
                                        onChange={(e) => setBehaviorForm({ ...behaviorForm, hero_cta_enabled: e.target.checked })}
                                        className="h-4 w-4" />
                                    <Label htmlFor="hero_cta_enabled">Show CTA button on banner</Label>
                                </div>
                                {behaviorForm.hero_cta_enabled && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label>Button Text</Label>
                                            <Input value={behaviorForm.hero_cta_text}
                                                onChange={(e) => setBehaviorForm({ ...behaviorForm, hero_cta_text: e.target.value })}
                                                placeholder="Shop Now" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Button URL</Label>
                                            <Input value={behaviorForm.hero_cta_url}
                                                onChange={(e) => setBehaviorForm({ ...behaviorForm, hero_cta_url: e.target.value })}
                                                placeholder="/products" />
                                        </div>
                                    </div>
                                )}

                                <hr className="border-border" />

                                <div className="flex items-center gap-2">
                                    <input type="checkbox" id="sticky_header"
                                        checked={behaviorForm.sticky_header}
                                        onChange={(e) => setBehaviorForm({ ...behaviorForm, sticky_header: e.target.checked })}
                                        className="h-4 w-4" />
                                    <div>
                                        <Label htmlFor="sticky_header">Sticky Header</Label>
                                        <p className="text-xs text-muted-foreground">Keep the navigation bar fixed while scrolling.</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <input type="checkbox" id="full_width"
                                        checked={behaviorForm.full_width}
                                        onChange={(e) => setBehaviorForm({ ...behaviorForm, full_width: e.target.checked })}
                                        className="h-4 w-4" />
                                    <div>
                                        <Label htmlFor="full_width">Full Width Layout</Label>
                                        <p className="text-xs text-muted-foreground">Remove the max-width container so content stretches edge-to-edge.</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <input type="checkbox" id="categories_scroll"
                                        checked={behaviorForm.categories_scroll}
                                        onChange={(e) => setBehaviorForm({ ...behaviorForm, categories_scroll: e.target.checked })}
                                        className="h-4 w-4" />
                                    <div>
                                        <Label htmlFor="categories_scroll">Scrollable Categories Row</Label>
                                        <p className="text-xs text-muted-foreground">Show categories in a single horizontally scrollable row.</p>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>Categories Page Layout</Label>
                                    <p className="text-xs text-muted-foreground">How categories are displayed on the /categories page.</p>
                                    <div className="flex gap-3 mt-1">
                                        {(['grid', 'list'] as const).map((opt) => (
                                            <button key={opt} type="button"
                                                onClick={() => setBehaviorForm({ ...behaviorForm, categories_page_layout: opt })}
                                                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition ${behaviorForm.categories_page_layout === opt ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-foreground'}`}>
                                                {opt === 'grid' ? (
                                                    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="currentColor">
                                                        <rect x="0" y="0" width="7" height="7" rx="1" />
                                                        <rect x="9" y="0" width="7" height="7" rx="1" />
                                                        <rect x="0" y="9" width="7" height="7" rx="1" />
                                                        <rect x="9" y="9" width="7" height="7" rx="1" />
                                                    </svg>
                                                ) : (
                                                    <svg className="w-4 h-4" viewBox="0 0 16 16" fill="currentColor">
                                                        <rect x="0" y="1" width="16" height="3" rx="1" />
                                                        <rect x="0" y="6" width="16" height="3" rx="1" />
                                                        <rect x="0" y="11" width="16" height="3" rx="1" />
                                                    </svg>
                                                )}
                                                {opt.charAt(0).toUpperCase() + opt.slice(1)}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <hr className="border-border" />

                                <SectionHeader title="Products Per Row" description="Number of product cards per row at each device size." />
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    {([
                                        { key: 'products_per_row_sm' as const, label: 'Mobile (<768px)' },
                                        { key: 'products_per_row_md' as const, label: 'Tablet (768–1023px)' },
                                        { key: 'products_per_row_lg' as const, label: 'Desktop (≥1024px)' },
                                    ]).map(({ key, label }) => (
                                        <div key={key} className="space-y-1.5">
                                            <Label>{label}</Label>
                                            <Select value={behaviorForm[key]} onValueChange={(v) => setBehaviorForm({ ...behaviorForm, [key]: v })}>
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    {['6', '5', '4', '3', '2', '1'].map((n) => (
                                                        <SelectItem key={n} value={n}>{n} column{n !== '1' ? 's' : ''}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    ))}
                                </div>

                                <hr className="border-border" />

                                <SectionHeader title="Featured Products Layout" description="How featured products appear on the home page." />
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {([
                                        { value: 'horizontal', label: 'Horizontal', desc: 'Image on the left, details on the right — compact rows.' },
                                        { value: 'vertical', label: 'Vertical', desc: 'Image on top, details below — standard card grid.' },
                                    ] as const).map((opt) => (
                                        <button key={opt.value} type="button"
                                            onClick={() => setBehaviorForm({ ...behaviorForm, featured_products_layout: opt.value })}
                                            className={`flex items-start gap-3 rounded-lg border-2 p-3 text-left transition-colors ${behaviorForm.featured_products_layout === opt.value ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/40'}`}>
                                            {opt.value === 'horizontal' ? (
                                                <div className="shrink-0 mt-0.5 w-16 space-y-1">
                                                    {[0, 1, 2].map((i) => (
                                                        <div key={i} className="flex gap-1 items-center">
                                                            <div className="w-4 h-4 rounded bg-muted-foreground/30" />
                                                            <div className="flex-1 space-y-0.5">
                                                                <div className="h-1.5 rounded bg-muted-foreground/30 w-full" />
                                                                <div className="h-1 rounded bg-muted-foreground/20 w-3/4" />
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="shrink-0 mt-0.5 w-16 flex gap-1">
                                                    {[0, 1, 2].map((i) => (
                                                        <div key={i} className="flex-1 space-y-1">
                                                            <div className="h-8 rounded bg-muted-foreground/30 w-full" />
                                                            <div className="h-1.5 rounded bg-muted-foreground/30 w-full" />
                                                            <div className="h-1 rounded bg-muted-foreground/20 w-3/4" />
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            <div>
                                                <p className="text-sm font-semibold leading-tight">{opt.label}</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">{opt.desc}</p>
                                            </div>
                                        </button>
                                    ))}
                                </div>

                                <div className="space-y-1.5 pt-1">
                                    <Label>Products shown on home page</Label>
                                    <Select value={behaviorForm.featured_products_count} onValueChange={(v) => setBehaviorForm({ ...behaviorForm, featured_products_count: v })}>
                                        <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {[4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50].map((n) => (
                                                <SelectItem key={n} value={String(n)}>{n} products</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="pt-1">
                                    <Button size="sm" onClick={handleSave} disabled={isSaving || isResetting}>
                                        <Save className="w-4 h-4 mr-2" />
                                        {isSaving ? 'Saving…' : 'Save Hero & Layout'}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 3. Preset Colour Palettes */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Palette className="w-4 h-4 text-muted-foreground" />
                                    Preset Colour Palettes
                                </CardTitle>
                                <CardDescription>
                                    Click any palette to instantly apply all colours. Fine-tune them in the <strong>Colour Palette</strong> section below.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                                    {COLOUR_PALETTES.map((palette) => {
                                        const isActive =
                                            form.theme_primary_color === palette.theme.theme_primary_color &&
                                            form.theme_background_color === palette.theme.theme_background_color &&
                                            form.theme_header_color === palette.theme.theme_header_color;
                                        return (
                                            <button
                                                key={palette.name}
                                                type="button"
                                                onClick={() => setForm((prev) => ({ ...prev, ...palette.theme }))}
                                                className={`relative rounded-xl border-2 p-3 text-left transition-all hover:shadow-md ${isActive ? 'border-primary bg-primary/5 shadow-sm' : 'border-border bg-card hover:border-primary/40'}`}
                                            >
                                                {isActive && (
                                                    <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary">
                                                        <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 10"><path d="M2 5l2.5 2.5L8 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                                                    </span>
                                                )}
                                                <div className="flex gap-1 mb-2">
                                                    {palette.swatches.map((color, i) => (
                                                        <div key={i} className="flex-1 h-6 rounded-md border border-black/10" style={{ backgroundColor: color }} />
                                                    ))}
                                                </div>
                                                <p className="text-xs font-semibold leading-tight truncate">{palette.name}</p>
                                                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{palette.description}</p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>

                        {/* 4. Colour Palette */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Colour Palette</CardTitle>
                                <CardDescription>
                                    All storefront colours. Saved with the <strong>Save All Settings</strong> button.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <SectionHeader title="Brand Primary" description="CTA buttons, navbar, links, highlights." />
                                <ColorPicker label="Primary Color" hint="Navbar background, buttons" value={form.theme_primary_color} onChange={(v) => set('theme_primary_color', v)} />
                                <ColorPicker label="Primary Foreground" hint="Text / icons on primary surfaces" value={form.theme_primary_fg_color} onChange={(v) => set('theme_primary_fg_color', v)} />

                                <hr className="border-border" />
                                <SectionHeader title="Secondary" description="Chip backgrounds, muted surfaces." />
                                <ColorPicker label="Secondary Color" value={form.theme_secondary_color} onChange={(v) => set('theme_secondary_color', v)} />
                                <ColorPicker label="Secondary Foreground" value={form.theme_secondary_fg_color} onChange={(v) => set('theme_secondary_fg_color', v)} />

                                <hr className="border-border" />
                                <SectionHeader title="Accent" description="Hover states, promotional banners." />
                                <ColorPicker label="Accent Color" value={form.theme_accent_color} onChange={(v) => set('theme_accent_color', v)} />
                                <ColorPicker label="Accent Foreground" value={form.theme_accent_fg_color} onChange={(v) => set('theme_accent_fg_color', v)} />

                                <hr className="border-border" />
                                <SectionHeader title="Page Canvas" description="Overall background and default text." />
                                <ColorPicker label="Background" hint="Page background, card surfaces" value={form.theme_background_color} onChange={(v) => set('theme_background_color', v)} />
                                <ColorPicker label="Foreground (Text)" hint="Default body text" value={form.theme_foreground_color} onChange={(v) => set('theme_foreground_color', v)} />

                                <hr className="border-border" />
                                <SectionHeader title="Site Header" description="Header bar background and text/icon colour." />
                                <ColorPicker label="Header Background" hint="The navigation bar colour" value={form.theme_header_color} onChange={(v) => set('theme_header_color', v)} />
                                <ColorPicker label="Header Text / Icons" hint="Links, title, icons on the header" value={form.theme_header_fg_color} onChange={(v) => set('theme_header_fg_color', v)} />

                                <hr className="border-border" />
                                <SectionHeader title="Sidebar / Footer" />
                                <ColorPicker label="Sidebar / Footer Background" value={form.theme_sidebar_color} onChange={(v) => set('theme_sidebar_color', v)} />
                                <ColorPicker label="Sidebar / Footer Text" value={form.theme_sidebar_fg_color} onChange={(v) => set('theme_sidebar_fg_color', v)} />

                                <hr className="border-border" />
                                <SectionHeader title="Cards & Borders" description="Stroke colour for product cards, category cards and UI dividers." />
                                <ColorPicker label="Card Border Color" hint="Border around product / category cards" value={form.theme_card_border_color} onChange={(v) => set('theme_card_border_color', v)} />

                                <hr className="border-border" />
                                <SectionHeader title="Price Text" description="Colour of the final selling price shown on product cards and the product detail page." />
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2">
                                        <input type="checkbox" id="price_color_custom"
                                            checked={form.theme_price_color !== ''}
                                            onChange={(e) => set('theme_price_color', e.target.checked ? (form.theme_price_color || form.theme_primary_color) : '')}
                                            className="h-4 w-4" />
                                        <div>
                                            <Label htmlFor="price_color_custom">Use custom price colour</Label>
                                            <p className="text-xs text-muted-foreground">When off, the price colour is auto-derived from the primary colour.</p>
                                        </div>
                                    </div>
                                    {form.theme_price_color !== '' && (
                                        <ColorPicker label="Price Text Color" hint="Applied to selling price on cards, cart, and product pages" value={form.theme_price_color} onChange={(v) => set('theme_price_color', v)} />
                                    )}
                                </div>

                                <hr className="border-border" />
                                <SectionHeader title="Icons" description="Feature icons, action button icons across the storefront." />
                                <ColorPicker label="Icon Background" hint="Fill of the circular icon container" value={form.theme_icon_bg_color} onChange={(v) => set('theme_icon_bg_color', v)} />
                                <ColorPicker label="Icon Color" hint="The icon stroke / fill colour" value={form.theme_icon_color} onChange={(v) => set('theme_icon_color', v)} />
                                <ColorPicker label="Icon Border" hint="Border around the icon circle (use #ffffff00 for none)" value={form.theme_icon_border_color} onChange={(v) => set('theme_icon_border_color', v)} />

                                <div className="pt-1">
                                    <Button size="sm" onClick={handleSave} disabled={isSaving || isResetting}>
                                        <Save className="w-4 h-4 mr-2" />
                                        {isSaving ? 'Saving…' : 'Save Colours'}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 5. Shape & Rounding */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Shape & Rounding</CardTitle>
                                <CardDescription>
                                    Border radius for buttons, cards, inputs, and badges.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="flex items-center justify-between mb-3">
                                    <Label>Border Radius</Label>
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-mono text-muted-foreground">
                                            {parseFloat(form.theme_border_radius).toFixed(2)}rem
                                        </span>
                                        <div className="flex items-center gap-1">
                                            {[0, 0.375, 0.625, 1, 1.5].map((v) => (
                                                <button key={v} type="button"
                                                    onClick={() => set('theme_border_radius', String(v))}
                                                    className={`w-5 h-5 border transition-all ${parseFloat(form.theme_border_radius) === v ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-primary/50'}`}
                                                    style={{ borderRadius: `${v}rem` }} title={`${v}rem`} />
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                <input type="range" min={0} max={2} step={0.05}
                                    value={parseFloat(form.theme_border_radius)}
                                    onChange={(e) => set('theme_border_radius', e.target.value)}
                                    className="w-full h-2 appearance-none rounded-full bg-muted cursor-pointer accent-primary"
                                />
                                <div className="flex justify-between text-[10px] text-muted-foreground mt-1">
                                    <span>Sharp (0)</span>
                                    <span>Rounded (1rem)</span>
                                    <span>Pill (2rem)</span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* 6. Typography & Fonts */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Typography & Fonts</CardTitle>
                                <CardDescription>
                                    Choose a Google Font for this layout. Saved with <strong>Save All Settings</strong>.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                <div className="space-y-2">
                                    <SectionHeader title="Google Font" description="Loaded from Google Fonts. Updates the live preview instantly." />
                                    <Select value={form.theme_font_family} onValueChange={(v) => set('theme_font_family', v)}>
                                        <SelectTrigger className="w-full">
                                            <SelectValue placeholder="Select a font" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {GOOGLE_FONTS.map((f) => (
                                                <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-muted-foreground">
                                        Custom font file uploads are managed globally in{' '}
                                        <Link href="/admin/theme" className="underline underline-offset-2 hover:text-foreground">Theme Settings</Link>.
                                    </p>
                                </div>
                                <div className="pt-1">
                                    <Button size="sm" onClick={handleSave} disabled={isSaving || isResetting}>
                                        <Save className="w-4 h-4 mr-2" />
                                        {isSaving ? 'Saving…' : 'Save Font'}
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Bottom save */}
                        <div className="flex justify-end pb-6">
                            <Button size="lg" onClick={handleSave} disabled={isSaving || isResetting}>
                                <Save className="w-4 h-4 mr-2" />
                                {isSaving ? 'Saving…' : 'Save All Settings'}
                            </Button>
                        </div>
                    </div>

                    {/* ── Right: Live Preview ── */}
                    <div className="xl:col-span-1">
                        <div className="sticky top-6 space-y-3">
                            <Card>
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <Tag className="w-4 h-4 text-muted-foreground" />
                                        Live Preview
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Simulates your storefront with the current settings.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    {fontLoaded ? (
                                        <LivePreview
                                            theme={form}
                                            layout={{
                                                hero_height_auto: behaviorForm.hero_height_auto ? '1' : '0',
                                                hero_height_desktop: behaviorForm.hero_height_desktop,
                                                hero_overlay_opacity: behaviorForm.hero_overlay_opacity,
                                                hero_cta_enabled: behaviorForm.hero_cta_enabled,
                                                hero_cta_text: behaviorForm.hero_cta_text,
                                                banner_image_fit: behaviorForm.banner_image_fit,
                                                full_width: behaviorForm.full_width,
                                                categories_scroll: behaviorForm.categories_scroll,
                                                categories_page_layout: behaviorForm.categories_page_layout,
                                                products_per_row_lg: behaviorForm.products_per_row_lg,
                                                featured_products_layout: behaviorForm.featured_products_layout,
                                                sticky_header: behaviorForm.sticky_header,
                                            }}
                                            displaySettings={{
                                                show_stock_quantity: displayForm.show_stock_quantity,
                                                font_size: displayForm.font_size,
                                            }}
                                            headerDisplay={headerDisplay}
                                        />
                                    ) : (
                                        <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
                                            Loading font…
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                            <Button className="w-full" onClick={handleSave} disabled={isSaving || isResetting}>
                                <Save className="w-4 h-4 mr-2" />
                                {isSaving ? 'Saving…' : 'Save All Settings'}
                            </Button>
                        </div>
                    </div>

                </div>
            </div>
        </AppLayout>
    );
}
