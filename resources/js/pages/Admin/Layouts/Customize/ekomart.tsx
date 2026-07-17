import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Leaf, Palette, RotateCcw, Save, SlidersHorizontal, Store } from 'lucide-react';
import { useState } from 'react';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

// ─── Types ────────────────────────────────────────────────────────────────────
interface LayoutItem {
    id: number; name: string; slug: string;
    is_active: boolean; is_default: boolean;
}
interface ThemeSettings {
    theme_primary_color: string; theme_primary_fg_color: string;
    theme_secondary_color: string; theme_secondary_fg_color: string;
    theme_background_color: string; theme_foreground_color: string;
    theme_accent_color: string; theme_accent_fg_color: string;
    theme_header_color: string; theme_header_fg_color: string;
    theme_sidebar_color: string; theme_sidebar_fg_color: string;
    theme_card_border_color: string;
    theme_icon_bg_color: string; theme_icon_color: string; theme_icon_border_color: string;
    theme_price_color: string; theme_border_radius: string; theme_font_family: string;
}
interface EkomartSettings extends ThemeSettings {
    sticky_header: string; full_width: string;
    show_top_bar: string;
    free_shipping_threshold: string;
    show_features_bar: string;
    show_promo_banners: string;
    show_weekly_sales: string;
    show_newsletter: string;
    newsletter_heading: string;
    products_per_row_sm: string; products_per_row_md: string; products_per_row_lg: string;
    featured_products_count: string;
}
interface Props { layout: LayoutItem; settings: EkomartSettings; }

// ─── Ekomart default palette ─────────────────────────────────────────────────
const EKOMART_PALETTE = {
    theme_primary_color: '#1A4D2E', theme_primary_fg_color: '#ffffff',
    theme_secondary_color: '#FFC436', theme_secondary_fg_color: '#1A4D2E',
    theme_background_color: '#ffffff', theme_foreground_color: '#111827',
    theme_accent_color: '#f0fff4', theme_accent_fg_color: '#14532d',
    theme_header_color: '#1A4D2E', theme_header_fg_color: '#ffffff',
    theme_sidebar_color: '#f9fafb', theme_sidebar_fg_color: '#111827',
    theme_card_border_color: '#e5e7eb',
    theme_icon_bg_color: 'rgba(26,77,46,0.1)', theme_icon_color: '#1A4D2E',
    theme_icon_border_color: 'transparent',
    theme_price_color: '#1A4D2E', theme_border_radius: '0.5',
    theme_font_family: 'Manrope',
};

const COLOUR_PALETTES = [
    {
        name: 'Ekomart (Default)',
        description: 'Forest green & amber — the signature Ekomart look',
        swatches: ['#1A4D2E', '#FFC436', '#ffffff'],
        theme: EKOMART_PALETTE,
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
];

const GOOGLE_FONTS = [
    { label: 'Manrope (Ekomart Default)', value: 'Manrope' },
    { label: 'Instrument Sans', value: 'Instrument Sans' },
    { label: 'Inter', value: 'Inter' },
    { label: 'Poppins', value: 'Poppins' },
    { label: 'Nunito', value: 'Nunito' },
    { label: 'DM Sans', value: 'DM Sans' },
    { label: 'Plus Jakarta Sans', value: 'Plus Jakarta Sans' },
    { label: 'Urbanist', value: 'Urbanist' },
];

const TABS = [
    { id: 'theme',    label: 'Theme',          icon: Palette },
    { id: 'layout',  label: 'Layout',          icon: SlidersHorizontal },
    { id: 'ekomart', label: 'Ekomart Options', icon: Leaf },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function ColorRow({ label, valueKey, s, set }: {
    label: string; valueKey: string;
    s: Record<string, string>; set: (k: string, v: string) => void;
}) {
    return (
        <div className="flex items-center gap-3">
            <input type="color" value={s[valueKey] || '#000000'}
                onChange={e => set(valueKey, e.target.value)}
                className="h-9 w-10 rounded cursor-pointer border border-border" />
            <div className="flex-1">
                <Label className="text-xs text-muted-foreground">{label}</Label>
                <Input value={s[valueKey] || ''} onChange={e => set(valueKey, e.target.value)}
                    className="h-7 text-xs font-mono mt-0.5" />
            </div>
        </div>
    );
}

function Toggle({ label, desc, valueKey, s, set }: {
    label: string; desc?: string; valueKey: string;
    s: Record<string, string>; set: (k: string, v: string) => void;
}) {
    const on = s[valueKey] !== '0';
    return (
        <div className="flex items-center justify-between py-2">
            <div>
                <p className="text-sm font-medium">{label}</p>
                {desc && <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>}
            </div>
            <button
                onClick={() => set(valueKey, on ? '0' : '1')}
                className={`relative inline-flex h-6 w-11 rounded-full transition-colors focus:outline-none ${on ? 'bg-primary' : 'bg-muted'}`}
            >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform m-0.5 ${on ? 'translate-x-5' : 'translate-x-0'}`} />
            </button>
        </div>
    );
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function EkomartCustomize({ layout, settings: initialSettings }: Props) {
    const [s, setS] = useState<Record<string, string>>(
        Object.entries({ ...EKOMART_PALETTE, ...initialSettings }).reduce<Record<string, string>>(
            (acc, [k, v]) => { acc[k] = String(v ?? ''); return acc; }, {}
        )
    );
    const [saving, setSaving] = useState(false);
    const [activeTab, setActiveTab] = useState('theme');
    const [dirty, setDirty] = useState(false);

    const set = (key: string, val: string) => {
        setS(prev => ({ ...prev, [key]: val }));
        setDirty(true);
    };

    const applyPalette = (palette: (typeof COLOUR_PALETTES)[0]) => {
        setS(prev => ({ ...prev, ...palette.theme }));
        setDirty(true);
    };

    const resetToEkomart = () => {
        setS(prev => ({
            ...prev,
            ...EKOMART_PALETTE,
            theme_font_family: 'Manrope',
            show_top_bar: '1',
            show_features_bar: '1',
            show_promo_banners: '1',
            show_weekly_sales: '1',
            show_newsletter: '1',
            sticky_header: '1',
        }));
        setDirty(true);
    };

    const saveSettings = async () => {
        setSaving(true);
        try {
            const res = await axios.post(`/admin/layouts/${layout.id}/settings`, { settings: s });
            handleApiResponse(res, 'Settings saved successfully!');
            setDirty(false);
        } catch (err) {
            handleApiError(err, 'Failed to save settings.');
        } finally {
            setSaving(false);
        }
    };

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Admin', href: '/admin' },
        { title: 'Layouts', href: '/admin/layouts' },
        { title: `${layout.name} — Customize`, href: '#' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Customize ${layout.name}`} />

            {/* Toolbar */}
            <div className="sticky top-0 z-30 bg-background border-b flex items-center justify-between px-6 py-3 gap-3">
                <div className="flex items-center gap-3">
                    <Link href="/admin/layouts">
                        <Button variant="outline" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
                    </Link>
                    <div>
                        <h1 className="font-semibold text-base flex items-center gap-2">
                            <Store className="w-4 h-4 text-primary" />
                            Customize Ekomart Layout
                        </h1>
                        <p className="text-xs text-muted-foreground">id: {layout.id} · slug: ekomart</p>
                    </div>
                    {layout.is_active && <Badge variant="default">Active</Badge>}
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={resetToEkomart}>
                        <RotateCcw className="w-4 h-4 mr-1" /> Reset
                    </Button>
                    <Button size="sm" onClick={saveSettings} disabled={saving || !dirty}
                        className={dirty ? 'ring-2 ring-primary ring-offset-2' : ''}>
                        <Save className="w-4 h-4 mr-1" />
                        {saving ? 'Saving…' : 'Save Changes'}
                    </Button>
                </div>
            </div>

            {/* Tab nav */}
            <div className="border-b px-6 flex gap-1">
                {TABS.map(t => (
                    <button
                        key={t.id}
                        onClick={() => setActiveTab(t.id)}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === t.id
                            ? 'border-primary text-primary'
                            : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                    >
                        <t.icon className="w-4 h-4" />
                        {t.label}
                    </button>
                ))}
            </div>

            <div className="p-6 space-y-6 max-w-4xl">

                {/* ── THEME TAB ─────────────────────────────────────────────── */}
                {activeTab === 'theme' && (
                    <>
                        {/* Palette presets */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Colour Palettes</CardTitle>
                                <CardDescription>Click a palette to instantly apply it. Ekomart Default is the recommended look.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {COLOUR_PALETTES.map(p => (
                                        <button
                                            key={p.name}
                                            onClick={() => applyPalette(p)}
                                            className="flex items-center gap-3 p-3 rounded-lg border hover:border-primary hover:bg-muted/40 transition-all text-left"
                                        >
                                            <div className="flex gap-1 flex-shrink-0">
                                                {p.swatches.map((c, i) => (
                                                    <div key={i} className="w-5 h-5 rounded-full border border-border" style={{ backgroundColor: c }} />
                                                ))}
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium">{p.name}</p>
                                                <p className="text-xs text-muted-foreground">{p.description}</p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Colours */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Colours</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <ColorRow label="Primary" valueKey="theme_primary_color" s={s} set={set} />
                                    <ColorRow label="Primary Foreground" valueKey="theme_primary_fg_color" s={s} set={set} />
                                    <ColorRow label="Secondary" valueKey="theme_secondary_color" s={s} set={set} />
                                    <ColorRow label="Secondary Foreground" valueKey="theme_secondary_fg_color" s={s} set={set} />
                                    <ColorRow label="Background" valueKey="theme_background_color" s={s} set={set} />
                                    <ColorRow label="Foreground Text" valueKey="theme_foreground_color" s={s} set={set} />
                                    <ColorRow label="Header / Top-bar Background" valueKey="theme_header_color" s={s} set={set} />
                                    <ColorRow label="Header Text" valueKey="theme_header_fg_color" s={s} set={set} />
                                    <ColorRow label="Card Border" valueKey="theme_card_border_color" s={s} set={set} />
                                    <ColorRow label="Price Colour" valueKey="theme_price_color" s={s} set={set} />
                                    <ColorRow label="Icon Background" valueKey="theme_icon_bg_color" s={s} set={set} />
                                    <ColorRow label="Icon Colour" valueKey="theme_icon_color" s={s} set={set} />
                                </div>
                            </CardContent>
                        </Card>

                        {/* Typography */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Typography</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div>
                                    <Label>Font Family</Label>
                                    <Select value={s.theme_font_family || 'Manrope'} onValueChange={v => set('theme_font_family', v)}>
                                        <SelectTrigger className="mt-1">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {GOOGLE_FONTS.map(f => (
                                                <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Border Radius (rem)</Label>
                                    <Input
                                        type="number" step="0.05" min="0" max="2"
                                        value={s.theme_border_radius || '0.5'}
                                        onChange={e => set('theme_border_radius', e.target.value)}
                                        className="mt-1 w-32"
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </>
                )}

                {/* ── LAYOUT TAB ────────────────────────────────────────────── */}
                {activeTab === 'layout' && (
                    <>
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Header & Navigation</CardTitle>
                            </CardHeader>
                            <CardContent className="divide-y">
                                <Toggle label="Sticky Header" desc="Header stays fixed at top while scrolling" valueKey="sticky_header" s={s} set={set} />
                                <Toggle label="Full-width Layout" desc="Remove max-width container constraint" valueKey="full_width" s={s} set={set} />
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Products Grid</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-3 gap-4">
                                    {[
                                        { label: 'Columns (mobile)', key: 'products_per_row_sm', def: '2' },
                                        { label: 'Columns (tablet)', key: 'products_per_row_md', def: '3' },
                                        { label: 'Columns (desktop)', key: 'products_per_row_lg', def: '4' },
                                    ].map(({ label, key, def }) => (
                                        <div key={key}>
                                            <Label className="text-xs">{label}</Label>
                                            <Select value={s[key] || def} onValueChange={v => set(key, v)}>
                                                <SelectTrigger className="mt-1">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {['1', '2', '3', '4', '5', '6'].map(n => (
                                                        <SelectItem key={n} value={n}>{n}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    ))}
                                </div>
                                <div>
                                    <Label className="text-xs">Featured products to show on Home</Label>
                                    <Input
                                        type="number" min="2" max="20"
                                        value={s.featured_products_count || '8'}
                                        onChange={e => set('featured_products_count', e.target.value)}
                                        className="mt-1 w-24"
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </>
                )}

                {/* ── EKOMART OPTIONS TAB ───────────────────────────────────── */}
                {activeTab === 'ekomart' && (
                    <>
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <Leaf className="w-4 h-4 text-primary" /> Ekomart-specific Settings
                                </CardTitle>
                                <CardDescription>
                                    These settings control sections and features unique to the Ekomart layout.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="divide-y">
                                <Toggle
                                    label="Show Top Bar"
                                    desc="Dark-green strip at the very top with phone number and quick links"
                                    valueKey="show_top_bar" s={s} set={set}
                                />
                                <Toggle
                                    label="Show Features Bar"
                                    desc="4-column trust bar below the hero (Free Delivery, Easy Payment, etc.)"
                                    valueKey="show_features_bar" s={s} set={set}
                                />
                                <Toggle
                                    label="Show Promo Banners"
                                    desc="3 coloured promotional cards linking to categories and deals"
                                    valueKey="show_promo_banners" s={s} set={set}
                                />
                                <Toggle
                                    label="Show Weekly Sales Strip"
                                    desc="Horizontal scrollable section showing active deals"
                                    valueKey="show_weekly_sales" s={s} set={set}
                                />
                                <Toggle
                                    label="Show Newsletter Section"
                                    desc="Dark-green gradient email subscription banner"
                                    valueKey="show_newsletter" s={s} set={set}
                                />
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Top Bar</CardTitle>
                                <CardDescription>Content for the dark-green top strip</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div>
                                    <Label>Free Shipping Threshold (₹)</Label>
                                    <Input
                                        placeholder="e.g. 500"
                                        value={s.free_shipping_threshold || ''}
                                        onChange={e => set('free_shipping_threshold', e.target.value)}
                                        className="mt-1 w-40"
                                    />
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Shown in nav bar as "🔥 Free shipping on orders over ₹…". Leave blank to hide.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Newsletter Section</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div>
                                    <Label>Heading</Label>
                                    <Input
                                        placeholder="Subscribe to get special offers and deals"
                                        value={s.newsletter_heading || ''}
                                        onChange={e => set('newsletter_heading', e.target.value)}
                                        className="mt-1"
                                    />
                                </div>
                            </CardContent>
                        </Card>

                        <Card className="border-primary/30 bg-primary/5">
                            <CardHeader>
                                <CardTitle className="text-base">Theme Preview</CardTitle>
                                <CardDescription>Live preview of the current Ekomart colour palette</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="rounded-xl overflow-hidden border shadow-sm">
                                    {/* Simulated top bar */}
                                    <div className="px-4 py-2 text-xs flex items-center justify-between"
                                        style={{ backgroundColor: s.theme_header_color || '#1A4D2E', color: s.theme_header_fg_color || '#fff' }}>
                                        <span>📞 Need help? Call us</span>
                                        <span className="opacity-70">Track Order · Help Center · About Us</span>
                                    </div>
                                    {/* Simulated header */}
                                    <div className="px-4 py-3 flex items-center justify-between"
                                        style={{ backgroundColor: s.theme_background_color || '#fff' }}>
                                        <div className="flex items-center gap-2">
                                            <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white"
                                                style={{ backgroundColor: s.theme_primary_color || '#1A4D2E' }}>E</div>
                                            <span className="font-bold text-sm" style={{ color: s.theme_primary_color || '#1A4D2E' }}>Ekomart</span>
                                        </div>
                                        <div className="flex items-center gap-2 text-xs px-3 py-1.5 rounded-full border"
                                            style={{ borderColor: s.theme_card_border_color || '#e5e7eb', color: s.theme_foreground_color || '#111' }}>
                                            🔍 Search for products…
                                        </div>
                                        <div className="flex gap-2">
                                            <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs"
                                                style={{ backgroundColor: s.theme_secondary_color || '#FFC436', color: s.theme_secondary_fg_color || '#1A4D2E' }}>
                                                🛒
                                            </div>
                                        </div>
                                    </div>
                                    {/* Simulated nav */}
                                    <div className="px-4 py-2 flex items-center gap-3 border-t text-xs"
                                        style={{ borderColor: s.theme_card_border_color || '#e5e7eb', backgroundColor: s.theme_background_color || '#fff' }}>
                                        <span className="px-3 py-1 rounded-full text-xs font-semibold"
                                            style={{ backgroundColor: s.theme_primary_color || '#1A4D2E', color: s.theme_primary_fg_color || '#fff' }}>
                                            ≡ Browse All Categories
                                        </span>
                                        <span style={{ color: s.theme_foreground_color }}>Home</span>
                                        <span style={{ color: s.theme_foreground_color }}>Shop</span>
                                        <span style={{ color: s.theme_foreground_color }}>Deals</span>
                                        <span className="ml-auto font-semibold" style={{ color: s.theme_primary_color }}>
                                            🔥 Free shipping on orders over ₹{s.free_shipping_threshold || '500'}
                                        </span>
                                    </div>
                                    {/* Simulated hero strip */}
                                    <div className="px-4 py-6 flex items-center justify-between"
                                        style={{ background: `linear-gradient(135deg, ${s.theme_accent_color || '#f0fff4'}, #fffbde)` }}>
                                        <div>
                                            <div className="inline-block px-3 py-1 rounded-full text-xs font-semibold mb-2"
                                                style={{ backgroundColor: s.theme_secondary_color || '#FFC436', color: s.theme_secondary_fg_color || '#1A4D2E' }}>
                                                Get up to 30% off
                                            </div>
                                            <p className="text-sm font-bold" style={{ color: s.theme_foreground_color || '#111' }}>
                                                Don't miss our <span style={{ color: s.theme_primary_color || '#1A4D2E' }}>grocery deals</span>
                                            </p>
                                            <div className="mt-2 flex gap-2">
                                                <span className="px-3 py-1 rounded-full text-xs font-semibold"
                                                    style={{ backgroundColor: s.theme_primary_color || '#1A4D2E', color: s.theme_primary_fg_color || '#fff' }}>
                                                    Shop Now
                                                </span>
                                                <span className="px-3 py-1 rounded-full text-xs font-semibold border"
                                                    style={{ borderColor: s.theme_primary_color || '#1A4D2E', color: s.theme_primary_color || '#1A4D2E' }}>
                                                    View Deals
                                                </span>
                                            </div>
                                        </div>
                                        <div className="text-4xl opacity-30">🥦</div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </>
                )}
            </div>
        </AppLayout>
    );
}
