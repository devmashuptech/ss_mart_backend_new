"use no memo";
import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Award,
    Bot,
    Bell,
    CheckCircle,
    Clock,
    Cookie,
    Code,
    CreditCard,
    ExternalLink,
    Eye,
    Facebook,
    Gift,
    Headphones,
    Heart,
    Image,
    Instagram,
    LayoutGrid,
    Leaf,
    Link2,
    Loader2,
    MessageSquare,
    Megaphone,
    Monitor,
    MousePointerClick,
    Package,
    Phone,
    Plus,
    Save,
    Send,
    Share2,
    Shield,
    ShoppingCart,
    Sliders,
    Star,
    Sparkles,
    ThumbsUp,
    Trash2,
    TrendingUp,
    Truck,
    Upload,
    GripVertical,
    X,
    Youtube,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { useState, useRef } from 'react';
import {
    DndContext,
    closestCenter,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
} from '@dnd-kit/core';
import {
    SortableContext,
    verticalListSortingStrategy,
    useSortable,
    arrayMove,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import axios from 'axios';
import TiptapEditor from '@/components/tiptap-editor';
import type { BreadcrumbItem } from '@/types';

// ─── Home page sections ─────────────────────────────────────────────
interface HomeSection {
    key: string;
    enabled: boolean;
}

const HOME_SECTION_LABELS: Record<string, string> = {
    banner: 'Banner Carousel',
    features: 'Features / Trust Strip',
    app_download: 'App Download Banner',
    categories: 'Categories',
    featured_products: 'Featured Products',
    hot_deals: 'Hot Deals',
    popular_products: 'Popular Products',
    cta: 'Call to Action',
};

const HOME_SECTION_DESCRIPTIONS: Record<string, string> = {
    banner: 'Full-width image slider shown at the very top',
    features: 'Icon strip highlighting store benefits',
    app_download: 'Banner prompting visitors to download the app',
    categories: 'Grid / carousel of product categories',
    featured_products: 'Curated featured products grid',
    hot_deals: 'Active discount / deal listings',
    popular_products: 'Best-selling and most-viewed products',
    cta: 'Call-to-action strip at the bottom of the page',
};

const DEFAULT_HOME_SECTIONS: HomeSection[] = [
    { key: 'banner', enabled: true },
    { key: 'features', enabled: true },
    { key: 'app_download', enabled: true },
    { key: 'categories', enabled: true },
    { key: 'featured_products', enabled: true },
    { key: 'hot_deals', enabled: true },
    { key: 'popular_products', enabled: true },
    { key: 'cta', enabled: true },
];

// ─── Sortable item for home section ──────────────────────────────────
function SortableHomeSection({
    section,
    onToggle,
}: {
    section: HomeSection;
    onToggle: (key: string) => void;
}) {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
        useSortable({ id: section.key });

    const style: React.CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        zIndex: isDragging ? 10 : undefined,
    };

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 bg-card ${section.enabled ? 'border-border' : 'border-border/50 opacity-60'
                }`}
        >
            {/* Drag handle */}
            <button
                type="button"
                className="cursor-grab active:cursor-grabbing text-muted-foreground hover:text-foreground shrink-0 touch-none"
                {...attributes}
                {...listeners}
            >
                <GripVertical className="w-4 h-4" />
            </button>

            {/* Label + description */}
            <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${section.enabled ? '' : 'text-muted-foreground'}`}>
                    {HOME_SECTION_LABELS[section.key] ?? section.key}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                    {HOME_SECTION_DESCRIPTIONS[section.key] ?? ''}
                </p>
            </div>

            {/* Enable toggle */}
            <button
                type="button"
                onClick={() => onToggle(section.key)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none ${section.enabled ? 'bg-primary' : 'bg-muted-foreground/30'
                    }`}
                role="switch"
                aria-checked={section.enabled}
            >
                <span
                    className={`pointer-events-none block h-4 w-4 rounded-full bg-white shadow-lg ring-0 transition-transform ${section.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                />
            </button>
        </div>
    );
}

// ─── Custom Buttons / Links ──────────────────────────────────────────
interface CustomButton {
    id: string;
    label: string;
    icon: string;
    display: 'button' | 'link';
    variant: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
    action: 'redirect' | 'modal';
    url: string;
    target: '_self' | '_blank';
    modal_title: string;
    modal_content: string;
    bg_color: string;
    text_color: string;
}

const EMPTY_BUTTON = (): CustomButton => ({
    id: Math.random().toString(36).slice(2),
    label: '',
    icon: '',
    display: 'button',
    variant: 'default',
    action: 'redirect',
    url: '',
    target: '_self',
    modal_title: '',
    modal_content: '',
    bg_color: '',
    text_color: '',
});

// ─── Site Features ────────────────────────────────────────────────────
interface SiteFeature {
    icon: string;
    title: string;
    subtitle: string;
}

const FEATURE_ICONS: Record<string, LucideIcon> = {
    TrendingUp, Clock, Shield, ShoppingCart, Truck, Star, Package,
    Zap, Award, Gift, CreditCard, Phone, Heart, CheckCircle,
    Headphones, Leaf, ThumbsUp,
};

const DEFAULT_FEATURES: SiteFeature[] = [
    { icon: 'TrendingUp', title: 'Best Prices', subtitle: 'Competitive pricing' },
    { icon: 'Clock', title: 'Fast Delivery', subtitle: 'Same day delivery' },
    { icon: 'Shield', title: 'Quality Products', subtitle: 'Fresh & verified' },
    { icon: 'ShoppingCart', title: 'Easy Shopping', subtitle: 'Simple checkout' },
];

interface SiteConfig {
    footer_text: string;
    footer_custom_html: string;
    marquee_enabled: string;
    marquee_messages: string;
    marquee_bg_color: string;
    marquee_text_color: string;
    marquee_transition: string;
    marquee_speed: string;
    popup_enabled: string;
    popup_trigger: string;
    popup_delay: string;
    popup_title: string;
    popup_body: string;
    popup_btn_label: string;
    popup_btn_url: string;
    popup_once_per_session: string;
    popup_image: string;
    cookie_enabled: string;
    cookie_text: string;
    cookie_btn_text: string;
    cookie_policy_url: string;
    social_proof_enabled: string;
    social_proof_text: string;
    social_facebook: string;
    social_instagram: string;
    social_youtube: string;
    site_features: string;
    custom_buttons: string;
    social_links_location: string;
    chatbot_enabled: string;
    chatbot_name: string;
    chatbot_placeholder: string;
    chatbot_context: string;
    chatbot_qa: string;
    chatbot_context_extra: string;
    chatbot_bg_color: string;
    chatbot_text_color: string;
    app_download_enabled: string;
    search_separate_row: string;
    app_caption: string;
    home_sections_order: string;
    pos_layout: string;
    pos_cols: string;
    loader_enabled: string;
    loader_type: string;
    loader_bg_color: string;
    loader_accent_color: string;
    loader_show_logo: string;
    loader_text: string;
    loader_min_duration: string;
    loader_fade_duration: string;
    firebase_api_key: string;
    firebase_auth_domain: string;
    firebase_project_id: string;
    firebase_storage_bucket: string;
    firebase_messaging_sender_id: string;
    firebase_app_id: string;
    firebase_measurement_id: string;
    firebase_vapid_key: string;
}

interface Props {
    config: SiteConfig;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Site Config', href: '/admin/site-config' },
];

// ─── Inline Color Picker ──────────────────────────────────────────────
function ColorField({
    label,
    value,
    onChange,
}: {
    label: string;
    value: string;
    onChange: (v: string) => void;
}) {
    const ref = useRef<HTMLInputElement>(null);
    return (
        <div className="space-y-1.5">
            <Label>{label}</Label>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => ref.current?.click()}
                    className="w-8 h-8 rounded-md border border-border shadow-sm shrink-0 transition hover:scale-110"
                    style={{ backgroundColor: value }}
                />
                <Input
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    className="font-mono text-sm"
                    maxLength={20}
                />
                <input ref={ref} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="sr-only" />
            </div>
        </div>
    );
}

export default function SiteConfigIndex({ config }: Props) {
    "use no memo";
    const [form, setForm] = useState({
        // Footer
        footer_text: config.footer_text || '',
        footer_custom_html: config.footer_custom_html || '',

        // Social Proof
        social_proof_enabled: config.social_proof_enabled === '1',
        social_proof_text: config.social_proof_text || '',

        // Social Media
        social_facebook: config.social_facebook || '',
        social_instagram: config.social_instagram || '',
        social_youtube: config.social_youtube || '',
        social_links_location: config.social_links_location || 'footer',

        // Marquee
        marquee_enabled: config.marquee_enabled === '1',
        marquee_messages: config.marquee_messages || '',
        marquee_bg_color: config.marquee_bg_color || '#1a1a1a',
        marquee_text_color: config.marquee_text_color || '#ffffff',
        marquee_transition: config.marquee_transition || 'scroll',
        marquee_speed: config.marquee_speed || 'medium',

        // Popup
        popup_enabled: config.popup_enabled === '1',
        popup_trigger: config.popup_trigger || 'delay',
        popup_delay: config.popup_delay || '3',
        popup_title: config.popup_title || '',
        popup_body: config.popup_body || '',
        popup_btn_label: config.popup_btn_label || '',
        popup_btn_url: config.popup_btn_url || '',
        popup_once_per_session: config.popup_once_per_session !== '0',
        popup_image: config.popup_image || '',

        // Chatbot
        chatbot_enabled: config.chatbot_enabled === '1',
        chatbot_name: config.chatbot_name || 'Assistant',
        chatbot_placeholder: config.chatbot_placeholder || 'Ask me anything…',
        chatbot_context: config.chatbot_context || '',
        chatbot_context_extra: config.chatbot_context_extra || config.chatbot_context || '',
        chatbot_bg_color: config.chatbot_bg_color || '',
        chatbot_text_color: config.chatbot_text_color || '',

        // Cookie
        cookie_enabled: config.cookie_enabled === '1',
        cookie_text: config.cookie_text || '',
        cookie_btn_text: config.cookie_btn_text || 'Accept',
        cookie_policy_url: config.cookie_policy_url || '/privacy-policy',

        // App Download Banner
        app_download_enabled: config.app_download_enabled !== '0',

        // Header Layout & Branding
        search_separate_row: config.search_separate_row === '1',
        app_caption: config.app_caption || '',

        // POS Layout
        pos_layout: config.pos_layout || 'general',
        pos_cols: config.pos_cols || '4',

        // Page Loader
        loader_enabled: config.loader_enabled === '1',
        loader_type: config.loader_type || 'spinner',
        loader_bg_color: config.loader_bg_color || '#ffffff',
        loader_accent_color: config.loader_accent_color || '#000000',
        loader_show_logo: config.loader_show_logo === '1',
        loader_text: config.loader_text || '',
        loader_min_duration: config.loader_min_duration || '500',
        loader_fade_duration: config.loader_fade_duration || '400',
    });

    const [firebaseForm, setFirebaseForm] = useState({
        firebase_api_key: config.firebase_api_key || '',
        firebase_auth_domain: config.firebase_auth_domain || '',
        firebase_project_id: config.firebase_project_id || '',
        firebase_storage_bucket: config.firebase_storage_bucket || '',
        firebase_messaging_sender_id: config.firebase_messaging_sender_id || '',
        firebase_app_id: config.firebase_app_id || '',
        firebase_measurement_id: config.firebase_measurement_id || '',
        firebase_vapid_key: config.firebase_vapid_key || '',
    });
    const [serviceAccountFile, setServiceAccountFile] = useState<File | null>(null);
    const [isFirebaseSaving, setIsFirebaseSaving] = useState(false);
    const serviceAccountInputRef = useRef<HTMLInputElement>(null);

    const [features, setFeatures] = useState<SiteFeature[]>(() => {
        try {
            const parsed = JSON.parse(config.site_features || '[]');
            return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_FEATURES;
        } catch {
            return DEFAULT_FEATURES;
        }
    });

    const [customButtons, setCustomButtons] = useState<CustomButton[]>(() => {
        try {
            const parsed = JSON.parse(config.custom_buttons || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    });

    const [homeSections, setHomeSections] = useState<HomeSection[]>(() => {
        try {
            const parsed = JSON.parse(config.home_sections_order || '[]');
            if (Array.isArray(parsed) && parsed.length > 0) {
                // Merge: keep saved order, add any new keys not in saved data
                const savedKeys = new Set(parsed.map((s: HomeSection) => s.key));
                const extra = DEFAULT_HOME_SECTIONS.filter((s) => !savedKeys.has(s.key));
                return [...parsed, ...extra];
            }
        } catch { /* fall through */ }
        return DEFAULT_HOME_SECTIONS;
    });

    const homeSectionSensors = useSensors(useSensor(PointerSensor));

    const handleHomeSectionDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (over && active.id !== over.id) {
            setHomeSections((prev) => {
                const oldIndex = prev.findIndex((s) => s.key === active.id);
                const newIndex = prev.findIndex((s) => s.key === over.id);
                return arrayMove(prev, oldIndex, newIndex);
            });
        }
    };

    const toggleHomeSection = (key: string) =>
        setHomeSections((prev) =>
            prev.map((s) => (s.key === key ? { ...s, enabled: !s.enabled } : s))
        ); const [editingBtn, setEditingBtn] = useState<CustomButton | null>(null);
    const [previewModal, setPreviewModal] = useState<CustomButton | null>(null);

    const saveCustomButton = (btn: CustomButton) => {
        setCustomButtons((prev) => {
            const idx = prev.findIndex((b) => b.id === btn.id);
            if (idx >= 0) {
                const next = [...prev];
                next[idx] = btn;
                return next;
            }
            return [...prev, btn];
        });
        setEditingBtn(null);
    };

    const removeCustomButton = (id: string) =>
        setCustomButtons((prev) => prev.filter((b) => b.id !== id));

    const [aiPanelOpen, setAiPanelOpen] = useState(false);
    const [aiCategory, setAiCategory] = useState('');
    const [aiCustomCategory, setAiCustomCategory] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);

    // Footer field state
    const [footerTextRawMode, setFooterTextRawMode] = useState(false);
    const [footerHtmlPreviewOpen, setFooterHtmlPreviewOpen] = useState(false);
    const [footerAiCategory, setFooterAiCategory] = useState('');
    const [footerHtmlAiCategory, setFooterHtmlAiCategory] = useState('');
    const [footerHtmlLayoutType, setFooterHtmlLayoutType] = useState('auto');
    const [isGeneratingFooterText, setIsGeneratingFooterText] = useState(false);
    const [isGeneratingFooterHtml, setIsGeneratingFooterHtml] = useState(false);

    const generateFooter = async (field: 'footer_text' | 'footer_custom_html') => {
        const category = field === 'footer_text' ? footerAiCategory.trim() : footerHtmlAiCategory.trim();
        if (!category) return;
        const setLoading = field === 'footer_text' ? setIsGeneratingFooterText : setIsGeneratingFooterHtml;
        setLoading(true);
        try {
            const res = await axios.post('/admin/site-config/generate-footer', { field, business_category: category, layout_type: field === 'footer_custom_html' ? footerHtmlLayoutType : undefined });
            if (res.data?.content) {
                set(field, res.data.content);
            } else {
                handleApiError(new Error(res.data?.message || 'Failed'));
            }
        } catch (err) {
            handleApiError(err);
        } finally {
            setLoading(false);
        }
    };

    // Structured chatbot QA fields
    const [chatbotQa, setChatbotQa] = useState<Record<string, string>>(() => {
        try { return JSON.parse(config.chatbot_qa || '{}') as Record<string, string>; }
        catch { return {}; }
    });
    const setQa = (key: string, value: string) =>
        setChatbotQa((prev) => ({ ...prev, [key]: value }));

    const handleGenerateFeatures = async () => {
        const category = aiCategory === '__custom__' ? aiCustomCategory.trim() : aiCategory;
        if (!category) return;
        setIsGenerating(true);
        try {
            const res = await axios.post('/admin/site-config/generate-features', { business_category: category });
            if (res.data?.features) {
                setFeatures(res.data.features);
                setAiPanelOpen(false);
            } else {
                handleApiError(new Error(res.data?.message || 'Failed'));
            }
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsGenerating(false);
        }
    };

    const [isSaving, setIsSaving] = useState(false);

    const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
        setForm((prev) => ({ ...prev, [key]: value }));

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const payload = {
                footer_text: form.footer_text,
                footer_custom_html: form.footer_custom_html,
                social_proof_enabled: form.social_proof_enabled ? '1' : '0',
                social_proof_text: form.social_proof_text,
                marquee_enabled: form.marquee_enabled ? '1' : '0',
                marquee_messages: form.marquee_messages,
                marquee_bg_color: form.marquee_bg_color,
                marquee_text_color: form.marquee_text_color,
                marquee_transition: form.marquee_transition,
                marquee_speed: form.marquee_speed,
                popup_enabled: form.popup_enabled ? '1' : '0',
                popup_trigger: form.popup_trigger,
                popup_delay: parseInt(form.popup_delay, 10) || 3,
                popup_title: form.popup_title,
                popup_body: form.popup_body,
                popup_btn_label: form.popup_btn_label,
                popup_btn_url: form.popup_btn_url,
                popup_once_per_session: form.popup_once_per_session ? '1' : '0',
                popup_image: form.popup_image,
                cookie_enabled: form.cookie_enabled ? '1' : '0',
                cookie_text: form.cookie_text,
                cookie_btn_text: form.cookie_btn_text,
                cookie_policy_url: form.cookie_policy_url,
                social_facebook: form.social_facebook,
                social_instagram: form.social_instagram,
                social_youtube: form.social_youtube,
                social_links_location: form.social_links_location,
                app_download_enabled: form.app_download_enabled ? '1' : '0',
                search_separate_row: form.search_separate_row ? '1' : '0',
                app_caption: form.app_caption,
                home_sections_order: JSON.stringify(homeSections),
                site_features: JSON.stringify(features),
                custom_buttons: JSON.stringify(customButtons),
                chatbot_enabled: form.chatbot_enabled ? '1' : '0',
                chatbot_name: form.chatbot_name,
                chatbot_placeholder: form.chatbot_placeholder,
                chatbot_context: '',
                chatbot_qa: JSON.stringify(chatbotQa),
                chatbot_context_extra: form.chatbot_context_extra,
                chatbot_bg_color: form.chatbot_bg_color,
                chatbot_text_color: form.chatbot_text_color,
                pos_layout: form.pos_layout,
                pos_cols: form.pos_cols,
                loader_enabled: form.loader_enabled ? '1' : '0',
                loader_type: form.loader_type,
                loader_bg_color: form.loader_bg_color,
                loader_accent_color: form.loader_accent_color,
                loader_show_logo: form.loader_show_logo ? '1' : '0',
                loader_text: form.loader_text,
                loader_min_duration: form.loader_min_duration,
                loader_fade_duration: form.loader_fade_duration,
            };
            const response = await axios.post('/admin/site-config', payload);
            handleApiResponse(response);
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsSaving(false);
        }
    };

    const handleFirebaseSave = async () => {
        setIsFirebaseSaving(true);
        try {
            const fd = new FormData();
            Object.entries(firebaseForm).forEach(([k, v]) => fd.append(k, v));
            if (serviceAccountFile) fd.append('service_account_json', serviceAccountFile);
            const response = await axios.post('/admin/site-config/firebase', fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            handleApiResponse(response);
            setServiceAccountFile(null);
            if (serviceAccountInputRef.current) serviceAccountInputRef.current.value = '';
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsFirebaseSaving(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Site Configuration" />

            <div className="space-y-6 p-6">
                {/* Page Header */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                            <Sliders className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Site Configuration</h1>
                            <p className="text-sm text-muted-foreground">
                                Branding, home sections, social links, marquee, footer, popups and more.
                            </p>
                        </div>
                    </div>
                    <Button onClick={handleSave} disabled={isSaving}>
                        <Save className="w-4 h-4 mr-2" />
                        {isSaving ? 'Saving…' : 'Save All Settings'}
                    </Button>
                </div>

                {/* Cards grid — 2-col on lg, 1-col on mobile */}
                <div className="space-y-6">

                    {/* ── Branding ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <LayoutGrid className="w-4 h-4 text-muted-foreground" />
                                Branding
                            </CardTitle>
                            <CardDescription>
                                Store tagline and search bar layout in the header.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {/* App caption */}
                            <div className="space-y-1.5">
                                <Label htmlFor="app_caption">Site Caption</Label>
                                <Input
                                    id="app_caption"
                                    value={form.app_caption}
                                    onChange={(e) => set('app_caption', e.target.value)}
                                    placeholder="e.g. Fresh groceries, delivered fast"
                                    maxLength={100}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Short tagline shown beneath the store name in the header. Leave empty to hide.
                                </p>
                            </div>

                            <hr className="border-border" />

                            {/* Search row toggle */}
                            <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        id="search_separate_row"
                                        checked={form.search_separate_row}
                                        onChange={(e) => set('search_separate_row', e.target.checked)}
                                        className="h-4 w-4"
                                    />
                                    <Label htmlFor="search_separate_row">Move search bar to its own row</Label>
                                </div>
                                <p className="text-xs text-muted-foreground pl-6">
                                    On desktop, the search bar drops to the row below the logo/nav. Mobile is unaffected.
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── Page Loader ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <Loader2 className="w-4 h-4 text-muted-foreground" />
                                Page Loader
                            </CardTitle>
                            <CardDescription>
                                Full-screen overlay shown on initial page load. Hides automatically once the app is ready.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox" id="loader_enabled"
                                    checked={form.loader_enabled}
                                    onChange={(e) => set('loader_enabled', e.target.checked)}
                                    className="h-4 w-4"
                                />
                                <Label htmlFor="loader_enabled">Enable page loader</Label>
                            </div>

                            {form.loader_enabled && (
                                <>
                                    {/* Animation type selector */}
                                    <div className="space-y-2">
                                        <Label className="text-sm font-semibold">Animation Type</Label>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                            {(
                                                [
                                                    {
                                                        value: 'spinner',
                                                        label: 'Spinner',
                                                        desc: 'Rotating circle',
                                                        preview: (
                                                            <div className="h-14 flex items-center justify-center">
                                                                <div className="w-8 h-8 rounded-full border-4 border-muted border-t-primary animate-spin" />
                                                            </div>
                                                        ),
                                                    },
                                                    {
                                                        value: 'dots',
                                                        label: 'Bouncing Dots',
                                                        desc: '3 pulsing dots',
                                                        preview: (
                                                            <div className="h-14 flex items-center justify-center gap-1.5">
                                                                {[0, 150, 300].map((d, i) => (
                                                                    <div key={i} className="w-2.5 h-2.5 rounded-full bg-primary animate-bounce" style={{ animationDelay: `${d}ms` }} />
                                                                ))}
                                                            </div>
                                                        ),
                                                    },
                                                    {
                                                        value: 'bar',
                                                        label: 'Progress Bar',
                                                        desc: 'Sliding bar',
                                                        preview: (
                                                            <div className="h-14 flex items-center justify-center px-3">
                                                                <div className="relative w-full h-1.5 rounded-full overflow-hidden bg-muted">
                                                                    <div className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-primary animate-pulse" />
                                                                </div>
                                                            </div>
                                                        ),
                                                    },
                                                    {
                                                        value: 'logo_pulse',
                                                        label: 'Logo Pulse',
                                                        desc: 'Logo fades in/out',
                                                        preview: (
                                                            <div className="h-14 flex items-center justify-center">
                                                                <div className="w-10 h-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center animate-pulse">
                                                                    <span className="text-[10px] font-bold text-primary">LOGO</span>
                                                                </div>
                                                            </div>
                                                        ),
                                                    },
                                                ] as const
                                            ).map((type) => (
                                                <button
                                                    key={type.value}
                                                    type="button"
                                                    onClick={() => set('loader_type', type.value)}
                                                    className={`relative rounded-xl border-2 p-3 text-left transition-all hover:shadow-md ${form.loader_type === type.value
                                                        ? 'border-primary bg-primary/5'
                                                        : 'border-border bg-card hover:border-primary/40'
                                                        }`}
                                                >
                                                    {form.loader_type === type.value && (
                                                        <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                                            <CheckCircle className="h-2.5 w-2.5" />
                                                        </span>
                                                    )}
                                                    {type.preview}
                                                    <p className="font-semibold text-xs mt-1">{type.label}</p>
                                                    <p className="text-xs text-muted-foreground">{type.desc}</p>
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Colors */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <ColorField
                                            label="Background Color"
                                            value={form.loader_bg_color}
                                            onChange={(v) => set('loader_bg_color', v)}
                                        />
                                        <ColorField
                                            label="Accent / Animation Color"
                                            value={form.loader_accent_color}
                                            onChange={(v) => set('loader_accent_color', v)}
                                        />
                                    </div>
                                    <p className="text-xs text-muted-foreground -mt-2">
                                        Tip: choose colors that look good in both light and dark mode since the loader appears before theme detection runs.
                                    </p>

                                    {/* Show logo */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center gap-2">
                                            <input
                                                type="checkbox" id="loader_show_logo"
                                                checked={form.loader_show_logo}
                                                onChange={(e) => set('loader_show_logo', e.target.checked)}
                                                className="h-4 w-4"
                                            />
                                            <Label htmlFor="loader_show_logo">Show site logo above the animation</Label>
                                        </div>
                                        <p className="text-xs text-muted-foreground pl-6">
                                            Uses the logo configured in your Appearance settings. For <strong>Logo Pulse</strong>, the logo itself becomes the animation — no spinner is shown.
                                        </p>
                                    </div>

                                    {/* Loader text */}
                                    <div className="space-y-1.5">
                                        <Label htmlFor="loader_text">
                                            Loading Text{' '}
                                            <span className="text-xs text-muted-foreground font-normal">(optional)</span>
                                        </Label>
                                        <Input
                                            id="loader_text"
                                            value={form.loader_text}
                                            onChange={(e) => set('loader_text', e.target.value)}
                                            placeholder="e.g. Loading\u2026 or Please wait"
                                            maxLength={200}
                                        />
                                        <p className="text-xs text-muted-foreground">Shown below the animation. Leave empty to hide.</p>
                                    </div>

                                    {/* Durations */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="loader_min_duration">Minimum Display Duration</Label>
                                            <div className="flex items-center gap-2">
                                                <Input
                                                    id="loader_min_duration"
                                                    type="number" min={0} max={10000} step={100}
                                                    value={form.loader_min_duration}
                                                    onChange={(e) => set('loader_min_duration', e.target.value)}
                                                    className="w-28"
                                                />
                                                <span className="text-sm text-muted-foreground">ms</span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                Minimum time to show the loader even if the app is ready sooner. Prevents a distracting flash. Recommended: 400&ndash;800&thinsp;ms.
                                            </p>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="loader_fade_duration">Fade-out Duration</Label>
                                            <div className="flex items-center gap-2">
                                                <Input
                                                    id="loader_fade_duration"
                                                    type="number" min={100} max={2000} step={50}
                                                    value={form.loader_fade_duration}
                                                    onChange={(e) => set('loader_fade_duration', e.target.value)}
                                                    className="w-28"
                                                />
                                                <span className="text-sm text-muted-foreground">ms</span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                Duration of the fade animation when hiding the loader. Recommended: 300&ndash;500&thinsp;ms.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Live preview */}
                                    <div className="border border-dashed border-border rounded-lg overflow-hidden">
                                        <div className="px-3 py-2 border-b border-border bg-muted/30">
                                            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Live Preview</p>
                                        </div>
                                        <div
                                            className="flex flex-col items-center justify-center gap-4 py-10 rounded-b-lg"
                                            style={{ backgroundColor: form.loader_bg_color }}
                                        >
                                            {form.loader_show_logo && (
                                                <div
                                                    className={`text-xs font-bold px-4 py-2 rounded-lg border-2 tracking-widest${form.loader_type === 'logo_pulse' ? ' animate-pulse' : ''}`}
                                                    style={{ color: form.loader_accent_color, borderColor: form.loader_accent_color }}
                                                >
                                                    YOUR LOGO
                                                </div>
                                            )}
                                            {form.loader_type === 'spinner' && (
                                                <div className="relative w-12 h-12">
                                                    <div
                                                        className="absolute inset-0 rounded-full border-4"
                                                        style={{ borderColor: form.loader_accent_color, opacity: 0.15 }}
                                                    />
                                                    <div
                                                        className="absolute inset-0 rounded-full border-4 border-transparent animate-spin"
                                                        style={{ borderTopColor: form.loader_accent_color }}
                                                    />
                                                </div>
                                            )}
                                            {form.loader_type === 'dots' && (
                                                <div className="flex gap-2">
                                                    {[0, 200, 400].map((d, i) => (
                                                        <div
                                                            key={i}
                                                            className="w-3 h-3 rounded-full animate-bounce"
                                                            style={{ backgroundColor: form.loader_accent_color, animationDelay: `${d}ms` }}
                                                        />
                                                    ))}
                                                </div>
                                            )}
                                            {form.loader_type === 'bar' && (
                                                <div className="relative w-48 h-1.5 rounded-full overflow-hidden">
                                                    <div
                                                        className="absolute inset-0 rounded-full"
                                                        style={{ backgroundColor: form.loader_accent_color, opacity: 0.15 }}
                                                    />
                                                    <div
                                                        className="absolute inset-y-0 left-0 w-2/5 rounded-full animate-pulse"
                                                        style={{ backgroundColor: form.loader_accent_color }}
                                                    />
                                                </div>
                                            )}
                                            {form.loader_type === 'logo_pulse' && !form.loader_show_logo && (
                                                <div
                                                    className="w-16 h-16 rounded-xl flex items-center justify-center animate-pulse border-2"
                                                    style={{ borderColor: form.loader_accent_color, color: form.loader_accent_color }}
                                                >
                                                    <span className="text-xs font-bold">LOGO</span>
                                                </div>
                                            )}
                                            {form.loader_text && (
                                                <p
                                                    className="text-sm opacity-80"
                                                    style={{ color: form.loader_accent_color }}
                                                >
                                                    {form.loader_text}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── 0b. Home Page Sections ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <LayoutGrid className="w-4 h-4 text-muted-foreground" />
                                Home Page Sections
                            </CardTitle>
                            <CardDescription>
                                Drag to reorder sections. Toggle the switch on each row to show or hide that section.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <DndContext
                                sensors={homeSectionSensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleHomeSectionDragEnd}
                            >
                                <SortableContext
                                    items={homeSections.map((s) => s.key)}
                                    strategy={verticalListSortingStrategy}
                                >
                                    <div className="space-y-2">
                                        {homeSections.map((section) => (
                                            <SortableHomeSection
                                                key={section.key}
                                                section={section}
                                                onToggle={toggleHomeSection}
                                            />
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                            <p className="text-xs text-muted-foreground mt-3">
                                Sections toggled off are completely hidden from the storefront. Changes take effect after saving.
                            </p>
                        </CardContent>
                    </Card>

                    {/* ── POS Layout ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <Monitor className="w-4 h-4 text-muted-foreground" />
                                POS Layout
                            </CardTitle>
                            <CardDescription>
                                Choose the layout for the Point of Sale terminal.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {/* General */}
                                <button
                                    type="button"
                                    onClick={() => set('pos_layout', 'general')}
                                    className={`relative rounded-xl border-2 p-4 text-left transition-all hover:shadow-md ${form.pos_layout === 'general'
                                        ? 'border-primary bg-primary/5'
                                        : 'border-border bg-card hover:border-primary/40'
                                        }`}
                                >
                                    {form.pos_layout === 'general' && (
                                        <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                            <CheckCircle className="h-3 w-3" />
                                        </span>
                                    )}
                                    {/* Mini preview: search + horizontal pills + grid | cart */}
                                    <div className="mb-3 h-20 rounded-lg border bg-muted flex overflow-hidden">
                                        <div className="flex-1 flex flex-col p-1.5 gap-1">
                                            <div className="h-2 w-full rounded bg-muted-foreground/20" />
                                            <div className="flex gap-1">
                                                <div className="h-1.5 w-7 rounded-full bg-primary/40" />
                                                <div className="h-1.5 w-7 rounded-full bg-muted-foreground/20" />
                                                <div className="h-1.5 w-7 rounded-full bg-muted-foreground/20" />
                                            </div>
                                            <div className="grid grid-cols-3 gap-1 flex-1">
                                                {[...Array(6)].map((_, i) => (
                                                    <div key={i} className="rounded bg-muted-foreground/20" />
                                                ))}
                                            </div>
                                        </div>
                                        <div className="w-14 border-l bg-background/60 p-1 flex flex-col gap-1">
                                            <div className="h-1.5 rounded bg-muted-foreground/30 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="flex-1" />
                                            <div className="h-3 rounded bg-primary/50 w-full" />
                                        </div>
                                    </div>
                                    <p className="font-semibold text-sm">General</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">Products &amp; horizontal category pills, cart on right.</p>
                                </button>

                                {/* Category Sidebar */}
                                <button
                                    type="button"
                                    onClick={() => set('pos_layout', 'sidebar')}
                                    className={`relative rounded-xl border-2 p-4 text-left transition-all hover:shadow-md ${form.pos_layout === 'sidebar'
                                        ? 'border-primary bg-primary/5'
                                        : 'border-border bg-card hover:border-primary/40'
                                        }`}
                                >
                                    {form.pos_layout === 'sidebar' && (
                                        <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                            <CheckCircle className="h-3 w-3" />
                                        </span>
                                    )}
                                    {/* Mini preview: grid | vertical categories | cart */}
                                    <div className="mb-3 h-20 rounded-lg border bg-muted flex overflow-hidden">
                                        <div className="flex-1 flex flex-col p-1.5 gap-1">
                                            <div className="h-2 w-full rounded bg-muted-foreground/20" />
                                            <div className="grid grid-cols-3 gap-1 flex-1 mt-0.5">
                                                {[...Array(6)].map((_, i) => (
                                                    <div key={i} className="rounded bg-muted-foreground/20" />
                                                ))}
                                            </div>
                                        </div>
                                        <div className="w-10 border-l border-r bg-background/40 p-1 flex flex-col gap-1">
                                            <div className="h-1.5 rounded bg-primary/40 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                        </div>
                                        <div className="w-14 bg-background/60 p-1 flex flex-col gap-1">
                                            <div className="h-1.5 rounded bg-muted-foreground/30 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="flex-1" />
                                            <div className="h-3 rounded bg-primary/50 w-full" />
                                        </div>
                                    </div>
                                    <p className="font-semibold text-sm">Category Sidebar</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">Products grid | vertical categories | cart, side by side.</p>
                                </button>

                                {/* Cart First */}
                                <button
                                    type="button"
                                    onClick={() => set('pos_layout', 'cart-first')}
                                    className={`relative rounded-xl border-2 p-4 text-left transition-all hover:shadow-md ${form.pos_layout === 'cart-first'
                                        ? 'border-primary bg-primary/5'
                                        : 'border-border bg-card hover:border-primary/40'
                                        }`}
                                >
                                    {form.pos_layout === 'cart-first' && (
                                        <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                                            <CheckCircle className="h-3 w-3" />
                                        </span>
                                    )}
                                    {/* Mini preview: cart | vertical categories | grid */}
                                    <div className="mb-3 h-20 rounded-lg border bg-muted flex overflow-hidden">
                                        <div className="w-14 border-r bg-background/60 p-1 flex flex-col gap-1">
                                            <div className="h-1.5 rounded bg-muted-foreground/30 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="flex-1" />
                                            <div className="h-3 rounded bg-primary/50 w-full" />
                                        </div>
                                        <div className="w-10 border-r bg-background/40 p-1 flex flex-col gap-1">
                                            <div className="h-1.5 rounded bg-primary/40 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                            <div className="h-1.5 rounded bg-muted-foreground/20 w-full" />
                                        </div>
                                        <div className="flex-1 flex flex-col p-1.5 gap-1">
                                            <div className="h-2 w-full rounded bg-muted-foreground/20" />
                                            <div className="grid grid-cols-3 gap-1 flex-1 mt-0.5">
                                                {[...Array(6)].map((_, i) => (
                                                    <div key={i} className="rounded bg-muted-foreground/20" />
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                    <p className="font-semibold text-sm">Cart First</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">Cart on left | vertical categories | products grid.</p>
                                </button>
                            </div>

                            {/* Products per row */}
                            <div className="mt-5 space-y-2">
                                <Label className="text-sm font-semibold">Products per row</Label>
                                <p className="text-xs text-muted-foreground">How many product cards to show in each row on the POS terminal. Max 8.</p>
                                <div className="flex gap-2">
                                    {([2, 3, 4, 5, 6, 7, 8] as const).map((n) => (
                                        <button
                                            key={n}
                                            type="button"
                                            onClick={() => set('pos_cols', String(n))}
                                            className={`w-10 h-10 rounded-lg border-2 text-sm font-semibold transition-colors ${form.pos_cols === String(n)
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'border-border bg-card hover:border-primary/50 text-foreground'
                                                }`}
                                        >
                                            {n}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── Firebase Configuration ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <Zap className="w-4 h-4 text-muted-foreground" />
                                Firebase Configuration
                            </CardTitle>
                            <CardDescription>
                                Firebase web config for push notifications (updates service worker) and service account for server-side messaging.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="space-y-3">
                                <Label className="text-sm font-semibold">Web App Config</Label>
                                <p className="text-xs text-muted-foreground">Found in Firebase Console → Project Settings → Your apps. Saved values are embedded into the service worker automatically.</p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {([
                                        ['firebase_api_key', 'API Key'],
                                        ['firebase_auth_domain', 'Auth Domain'],
                                        ['firebase_project_id', 'Project ID'],
                                        ['firebase_storage_bucket', 'Storage Bucket'],
                                        ['firebase_messaging_sender_id', 'Messaging Sender ID'],
                                        ['firebase_app_id', 'App ID'],
                                        ['firebase_measurement_id', 'Measurement ID'],
                                    ] as [keyof typeof firebaseForm, string][]).map(([key, label]) => (
                                        <div key={key} className="space-y-1">
                                            <Label className="text-xs">{label}</Label>
                                            <Input
                                                value={firebaseForm[key]}
                                                onChange={(e) => setFirebaseForm({ ...firebaseForm, [key]: e.target.value })}
                                                placeholder={label}
                                                className="font-mono text-xs"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-sm font-semibold">VAPID Key (Web Push)</Label>
                                <p className="text-xs text-muted-foreground">
                                    Found in Firebase Console → Project Settings → Cloud Messaging → Web Push certificates → Key pair. Required for browser push notifications.
                                </p>
                                <Input
                                    value={firebaseForm.firebase_vapid_key}
                                    onChange={(e) => setFirebaseForm({ ...firebaseForm, firebase_vapid_key: e.target.value })}
                                    placeholder="BNxxxxxxxxxx…"
                                    className="font-mono text-xs"
                                />
                            </div>

                            <hr className="border-border" />

                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">Service Account JSON</Label>
                                <p className="text-xs text-muted-foreground">
                                    Upload the Firebase Admin SDK service account key JSON (Firebase Console → Project Settings → Service Accounts → Generate new private key).
                                    It must be from the same Firebase project as the mobile app (<span className="font-mono">ecomdeliveryone</span>), otherwise Mdaddy / app pushes will fail.
                                </p>
                                <div className="flex items-center gap-3">
                                    <input
                                        ref={serviceAccountInputRef}
                                        type="file"
                                        accept=".json,application/json"
                                        onChange={(e) => setServiceAccountFile(e.target.files?.[0] ?? null)}
                                        className="hidden"
                                        id="service_account_file"
                                    />
                                    <label
                                        htmlFor="service_account_file"
                                        className="flex items-center gap-2 cursor-pointer px-4 py-2 rounded-md border border-border bg-card text-sm hover:bg-muted transition-colors"
                                    >
                                        <Upload className="w-4 h-4" />
                                        {serviceAccountFile ? serviceAccountFile.name : 'Choose JSON file…'}
                                    </label>
                                    {serviceAccountFile && (
                                        <button type="button" onClick={() => { setServiceAccountFile(null); if (serviceAccountInputRef.current) serviceAccountInputRef.current.value = ''; }} className="text-xs text-destructive hover:underline">Remove</button>
                                    )}
                                </div>
                            </div>

                            <Button onClick={handleFirebaseSave} disabled={isFirebaseSaving} size="sm">
                                {isFirebaseSaving ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</> : <><Save className="w-4 h-4 mr-2" />Save Firebase Config</>}
                            </Button>
                        </CardContent>
                    </Card>

                    {/* ── Social & Trust ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <Star className="w-4 h-4 text-muted-foreground" />
                                Social &amp; Trust
                            </CardTitle>
                            <CardDescription>
                                Social media links, trust bar, and app download banner visibility.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            {/* Social Proof Bar */}
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">Social Proof Bar</Label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="checkbox" id="social_proof_enabled"
                                        checked={form.social_proof_enabled}
                                        onChange={(e) => set('social_proof_enabled', e.target.checked)}
                                        className="h-4 w-4"
                                    />
                                    <Label htmlFor="social_proof_enabled">Show trust bar below header</Label>
                                </div>
                                {form.social_proof_enabled && (
                                    <div className="space-y-1.5">
                                        <Label htmlFor="social_proof_text">Bar Text</Label>
                                        <Input
                                            id="social_proof_text"
                                            value={form.social_proof_text}
                                            onChange={(e) => set('social_proof_text', e.target.value)}
                                            placeholder="⭐ 4.8 rated  •  10,000+ happy customers  •  Free delivery available"
                                        />
                                        <p className="text-xs text-muted-foreground">Separate items with •</p>
                                    </div>
                                )}
                            </div>

                            <hr className="border-border" />

                            {/* App Download Banner */}
                            <div className="space-y-2">
                                <Label className="text-sm font-semibold">App Download Banner</Label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="checkbox" id="app_download_enabled"
                                        checked={form.app_download_enabled}
                                        onChange={(e) => set('app_download_enabled', e.target.checked)}
                                        className="h-4 w-4"
                                    />
                                    <Label htmlFor="app_download_enabled">Show app download banner</Label>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Hides the download banner even if app store links are configured.
                                </p>
                            </div>

                            <hr className="border-border" />

                            {/* Social Media Links */}
                            <div className="space-y-3">
                                <Label className="text-sm font-semibold">Social Media Links</Label>
                                <div className="space-y-1.5">
                                    <Label className="text-xs text-muted-foreground">Display location</Label>
                                    <Select
                                        value={form.social_links_location}
                                        onValueChange={(v) => set('social_links_location', v)}
                                    >
                                        <SelectTrigger className="w-44">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="footer">Footer only</SelectItem>
                                            <SelectItem value="header">Header only</SelectItem>
                                            <SelectItem value="both">Header &amp; Footer</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="social_facebook" className="flex items-center gap-1.5 text-xs">
                                            <Facebook className="w-3.5 h-3.5 text-muted-foreground shrink-0" /> Facebook
                                        </Label>
                                        <Input
                                            id="social_facebook"
                                            value={form.social_facebook}
                                            onChange={(e) => set('social_facebook', e.target.value)}
                                            placeholder="https://facebook.com/yourpage"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="social_instagram" className="flex items-center gap-1.5 text-xs">
                                            <Instagram className="w-3.5 h-3.5 text-muted-foreground shrink-0" /> Instagram
                                        </Label>
                                        <Input
                                            id="social_instagram"
                                            value={form.social_instagram}
                                            onChange={(e) => set('social_instagram', e.target.value)}
                                            placeholder="https://instagram.com/yourhandle"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="social_youtube" className="flex items-center gap-1.5 text-xs">
                                            <Youtube className="w-3.5 h-3.5 text-muted-foreground shrink-0" /> YouTube
                                        </Label>
                                        <Input
                                            id="social_youtube"
                                            value={form.social_youtube}
                                            onChange={(e) => set('social_youtube', e.target.value)}
                                            placeholder="https://youtube.com/@yourchannel"
                                        />
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── 1. Footer ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <MessageSquare className="w-4 h-4 text-muted-foreground" />
                                Footer
                            </CardTitle>
                            <CardDescription>
                                Customise the footer copyright/info text and optional extra HTML column.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">

                            {/* ── Footer Text ── */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                    <div>
                                        <Label>Footer Text</Label>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            Replaces the tagline/description shown under the store name. Leave empty to use the default.
                                        </p>
                                    </div>
                                    <Button
                                        type="button" size="sm" variant="outline"
                                        onClick={() => setFooterTextRawMode((v) => !v)}
                                        className="gap-1.5 text-xs h-7"
                                    >
                                        <Code className="w-3.5 h-3.5" />
                                        {footerTextRawMode ? 'Rich Editor' : 'HTML Source'}
                                    </Button>
                                </div>

                                {footerTextRawMode ? (
                                    <textarea
                                        rows={5}
                                        value={form.footer_text}
                                        onChange={(e) => set('footer_text', e.target.value)}
                                        placeholder="<p>Your footer text here...</p>"
                                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-y"
                                    />
                                ) : (
                                    <div className="border border-border rounded-lg overflow-hidden">
                                        <TiptapEditor
                                            content={form.footer_text}
                                            onChange={(v) => set('footer_text', v)}
                                        />
                                    </div>
                                )}

                                {/* AI generate row */}
                                <div className="flex items-center gap-2 pt-1">
                                    <Input
                                        value={footerAiCategory}
                                        onChange={(e) => setFooterAiCategory(e.target.value)}
                                        placeholder="Business type (e.g. grocery store)"
                                        className="h-8 text-sm"
                                        onKeyDown={(e) => e.key === 'Enter' && generateFooter('footer_text')}
                                    />
                                    <Button
                                        type="button" size="sm" variant="secondary"
                                        disabled={!footerAiCategory.trim() || isGeneratingFooterText}
                                        onClick={() => generateFooter('footer_text')}
                                        className="gap-1.5 whitespace-nowrap"
                                    >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        {isGeneratingFooterText ? 'Generating…' : 'AI Generate'}
                                    </Button>
                                </div>
                            </div>

                            <hr className="border-border" />

                            {/* ── Footer Custom HTML ── */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                    <div>
                                        <Label>Footer Custom HTML Column</Label>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            Extra HTML column rendered in the footer after Contact. Leave empty to hide.
                                        </p>
                                    </div>
                                    <Button
                                        type="button" size="sm" variant="outline"
                                        onClick={() => setFooterHtmlPreviewOpen(true)}
                                        className="gap-1.5 text-xs h-7"
                                        disabled={!form.footer_custom_html.trim()}
                                    >
                                        <Eye className="w-3.5 h-3.5" />
                                        Preview
                                    </Button>
                                </div>

                                <textarea
                                    rows={8}
                                    value={form.footer_custom_html}
                                    onChange={(e) => set('footer_custom_html', e.target.value)}
                                    placeholder={'<div>\n  <h4 class="font-semibold mb-2">Payment Methods</h4>\n  <p class="text-sm">We accept Visa, Mastercard & UPI.</p>\n</div>'}
                                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-y"
                                />

                                {/* AI generate row */}
                                <div className="space-y-2 pt-1">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <Select value={footerHtmlLayoutType} onValueChange={setFooterHtmlLayoutType}>
                                            <SelectTrigger className="h-8 text-sm">
                                                <SelectValue placeholder="Layout type" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="auto">Auto (AI decides)</SelectItem>
                                                <SelectItem value="payment-methods">Payment Methods</SelectItem>
                                                <SelectItem value="why-choose-us">Why Choose Us</SelectItem>
                                                <SelectItem value="quick-links">Quick Links</SelectItem>
                                                <SelectItem value="policies">Policies</SelectItem>
                                                <SelectItem value="testimonial">Customer Testimonial</SelectItem>
                                                <SelectItem value="newsletter">Newsletter Signup</SelectItem>
                                                <SelectItem value="contact-info">Contact Info</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <Input
                                            value={footerHtmlAiCategory}
                                            onChange={(e) => setFooterHtmlAiCategory(e.target.value)}
                                            placeholder="Business type (e.g. fashion store)"
                                            className="h-8 text-sm"
                                            onKeyDown={(e) => e.key === 'Enter' && generateFooter('footer_custom_html')}
                                        />
                                    </div>
                                    <Button
                                        type="button" size="sm" variant="secondary"
                                        disabled={!footerHtmlAiCategory.trim() || isGeneratingFooterHtml}
                                        onClick={() => generateFooter('footer_custom_html')}
                                        className="gap-1.5"
                                    >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        {isGeneratingFooterHtml ? 'Generating…' : 'AI Generate HTML'}
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Footer HTML Preview Modal */}
                    <Dialog open={footerHtmlPreviewOpen} onOpenChange={setFooterHtmlPreviewOpen}>
                        <DialogContent className="max-w-4xl w-full p-0 overflow-hidden">
                            <DialogHeader className="px-6 pt-5 pb-4 border-b border-border">
                                <DialogTitle className="flex items-center gap-2">
                                    <Eye className="w-4 h-4" /> Footer HTML Preview
                                </DialogTitle>
                                <DialogDescription>
                                    Isolated preview — rendered exactly as it will appear in the footer.
                                </DialogDescription>
                            </DialogHeader>

                            {/* Sandboxed iframe — fully isolated from admin styles */}
                            <iframe
                                key={form.footer_custom_html}
                                className="w-full border-0"
                                style={{ minHeight: '22rem' }}
                                sandbox="allow-scripts"
                                srcDoc={`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"><\/script>
  <style>
    body {
      background: #0f172a; /* slate-900 */
      padding: 2.5rem;
      margin: 0;
      font-family: ui-sans-serif, system-ui, sans-serif;
    }
  </style>
</head>
<body>
${form.footer_custom_html || '<p class="text-white/40 text-sm italic">No HTML entered yet.</p>'}
</body>
</html>`}
                            />

                            {/* Raw source at bottom */}
                            <div className="px-6 py-4 border-t border-border bg-muted/30">
                                <p className="text-xs font-medium text-muted-foreground mb-2">HTML Source</p>
                                <pre className="text-xs font-mono bg-background rounded-md border border-border p-3 overflow-auto max-h-44 whitespace-pre-wrap break-all">{form.footer_custom_html || '(empty)'}</pre>
                            </div>
                        </DialogContent>
                    </Dialog>

                    {/* ── 2. Marquee Banner ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <Megaphone className="w-4 h-4 text-muted-foreground" />
                                Marquee Banner
                            </CardTitle>
                            <CardDescription>
                                Scrolling or animated announcement strip displayed at the very top of every page.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="flex items-center gap-2">
                                <input type="checkbox" id="marquee_enabled"
                                    checked={form.marquee_enabled}
                                    onChange={(e) => set('marquee_enabled', e.target.checked)}
                                    className="h-4 w-4"
                                />
                                <Label htmlFor="marquee_enabled">Enable marquee banner</Label>
                            </div>

                            {form.marquee_enabled && (
                                <>
                                    {/* Messages */}
                                    <div className="space-y-1.5">
                                        <Label htmlFor="marquee_messages">Messages</Label>
                                        <Textarea
                                            id="marquee_messages"
                                            rows={3}
                                            value={form.marquee_messages}
                                            onChange={(e) => set('marquee_messages', e.target.value)}
                                            placeholder="Free delivery on orders above ₹500|New arrivals every week|Special offers just for you"
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Separate multiple messages with a pipe character <code className="bg-muted px-1 rounded">|</code>. For <strong>scroll</strong> mode all messages join into one continuous strip; for other modes they cycle through.
                                        </p>
                                    </div>

                                    {/* Colours */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <ColorField
                                            label="Background Colour"
                                            value={form.marquee_bg_color}
                                            onChange={(v) => set('marquee_bg_color', v)}
                                        />
                                        <ColorField
                                            label="Text Colour"
                                            value={form.marquee_text_color}
                                            onChange={(v) => set('marquee_text_color', v)}
                                        />
                                    </div>

                                    {/* Transition + Speed */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label>Transition Style</Label>
                                            <Select
                                                value={form.marquee_transition}
                                                onValueChange={(v) => set('marquee_transition', v)}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="scroll">Scroll (continuous)</SelectItem>
                                                    <SelectItem value="fade">Fade in/out</SelectItem>
                                                    <SelectItem value="slide-up">Slide up</SelectItem>
                                                    <SelectItem value="flip">Flip</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Speed</Label>
                                            <Select
                                                value={form.marquee_speed}
                                                onValueChange={(v) => set('marquee_speed', v)}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="slow">Slow</SelectItem>
                                                    <SelectItem value="medium">Medium</SelectItem>
                                                    <SelectItem value="fast">Fast</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>

                                    {/* Live preview */}
                                    <div
                                        className="rounded-md text-sm font-medium py-2 px-4 text-center overflow-hidden"
                                        style={{ backgroundColor: form.marquee_bg_color, color: form.marquee_text_color }}
                                    >
                                        {form.marquee_messages.split('|')[0]?.trim() || 'Your message here'}
                                        {form.marquee_transition === 'scroll' && (
                                            <span className="ml-4 opacity-60 text-xs">(← scrolling in live view)</span>
                                        )}
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── 3. Redirect Popup ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <Bell className="w-4 h-4 text-muted-foreground" />
                                Redirect Popup
                            </CardTitle>
                            <CardDescription>
                                A modal popup to drive visitors to a specific page. Supports load, timed, or exit-intent triggers.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="flex items-center gap-2">
                                <input type="checkbox" id="popup_enabled"
                                    checked={form.popup_enabled}
                                    onChange={(e) => set('popup_enabled', e.target.checked)}
                                    className="h-4 w-4"
                                />
                                <Label htmlFor="popup_enabled">Enable redirect popup</Label>
                            </div>

                            {form.popup_enabled && (
                                <>
                                    {/* Trigger */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label>Trigger</Label>
                                            <Select
                                                value={form.popup_trigger}
                                                onValueChange={(v) => set('popup_trigger', v)}
                                            >
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="load">Immediately on page load</SelectItem>
                                                    <SelectItem value="delay">After a delay (seconds)</SelectItem>
                                                    <SelectItem value="exit">Exit intent (mouse leaves viewport)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        {form.popup_trigger === 'delay' && (
                                            <div className="space-y-1.5">
                                                <Label htmlFor="popup_delay">Delay (seconds)</Label>
                                                <Input
                                                    id="popup_delay"
                                                    type="number" min={0} max={60}
                                                    value={form.popup_delay}
                                                    onChange={(e) => set('popup_delay', e.target.value)}
                                                />
                                            </div>
                                        )}
                                    </div>

                                    {/* Content */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="popup_title">Title</Label>
                                            <Input id="popup_title" value={form.popup_title}
                                                onChange={(e) => set('popup_title', e.target.value)}
                                                placeholder="🎉 Special Offer Just For You!" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="popup_body">Body Text</Label>
                                            <Input id="popup_body" value={form.popup_body}
                                                onChange={(e) => set('popup_body', e.target.value)}
                                                placeholder="Use code SAVE20 for 20% off your first order." />
                                        </div>
                                    </div>

                                    {/* CTA */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="popup_btn_label">Button Label</Label>
                                            <Input id="popup_btn_label" value={form.popup_btn_label}
                                                onChange={(e) => set('popup_btn_label', e.target.value)}
                                                placeholder="Shop Now" />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="popup_btn_url">Button URL</Label>
                                            <Input id="popup_btn_url" value={form.popup_btn_url}
                                                onChange={(e) => set('popup_btn_url', e.target.value)}
                                                placeholder="/products" />
                                        </div>
                                    </div>

                                    {/* Banner / Thumbnail */}
                                    <div className="space-y-2">
                                        <Label className="flex items-center gap-1.5">
                                            <Image className="w-4 h-4" /> Banner / Thumbnail
                                        </Label>
                                        <p className="text-xs text-muted-foreground">
                                            Optional image displayed at the top of the popup. Paste a URL or upload a file.
                                        </p>
                                        {form.popup_image ? (
                                            <div className="relative w-full rounded-lg overflow-hidden border border-border">
                                                <img
                                                    src={form.popup_image}
                                                    alt="Popup banner preview"
                                                    className="w-full max-h-48 object-cover"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => set('popup_image', '')}
                                                    className="absolute top-2 right-2 bg-black/60 hover:bg-black/80 text-white rounded-full p-1 transition"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col sm:flex-row gap-2">
                                                <Input
                                                    placeholder="https://example.com/banner.jpg"
                                                    value={form.popup_image}
                                                    onChange={(e) => set('popup_image', e.target.value)}
                                                    className="flex-1"
                                                />
                                                <label className="inline-flex items-center gap-1.5 cursor-pointer px-3 py-2 rounded-md border border-border bg-muted hover:bg-muted/80 text-sm font-medium shrink-0 transition">
                                                    <Upload className="w-4 h-4" /> Upload
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="sr-only"
                                                        onChange={async (e) => {
                                                            const file = e.target.files?.[0];
                                                            if (!file) return;
                                                            const data = new FormData();
                                                            data.append('image', file);
                                                            try {
                                                                const res = await axios.post('/admin/upload-image', data, {
                                                                    headers: { 'Content-Type': 'multipart/form-data' },
                                                                });
                                                                set('popup_image', res.data.image_url ?? '');
                                                            } catch {
                                                                // fallback: use local object URL for preview only
                                                                set('popup_image', URL.createObjectURL(file));
                                                            }
                                                        }}
                                                    />
                                                </label>
                                            </div>
                                        )}
                                    </div>

                                    {/* Once per session */}
                                    <div className="flex items-center gap-2">
                                        <input type="checkbox" id="popup_once"
                                            checked={form.popup_once_per_session}
                                            onChange={(e) => set('popup_once_per_session', e.target.checked)}
                                            className="h-4 w-4"
                                        />
                                        <div>
                                            <Label htmlFor="popup_once">Show once per browser session</Label>
                                            <p className="text-xs text-muted-foreground">Popup won't appear again until the user closes and reopens the browser tab.</p>
                                        </div>
                                    </div>

                                    {/* Preview */}
                                    <div className="border border-dashed border-border rounded-lg p-4 bg-muted/30 space-y-2">
                                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Popup Preview</p>
                                        <div className="bg-card border border-border rounded-lg overflow-hidden max-w-sm shadow-md">
                                            {form.popup_image && (
                                                <img
                                                    src={form.popup_image}
                                                    alt="Popup banner"
                                                    className="w-full max-h-40 object-cover"
                                                />
                                            )}
                                            <div className={form.popup_image ? 'p-4' : 'p-4 pt-4'}>
                                                {form.popup_title && <p className="font-bold text-foreground mb-1">{form.popup_title}</p>}
                                                {form.popup_body && <p className="text-sm text-muted-foreground mb-3">{form.popup_body}</p>}
                                                {form.popup_btn_label && (
                                                    <div className="bg-primary text-primary-foreground text-sm font-semibold px-4 py-2 rounded-md inline-block">
                                                        {form.popup_btn_label}
                                                    </div>
                                                )}
                                                {!form.popup_title && !form.popup_body && !form.popup_btn_label && (
                                                    <p className="text-xs text-muted-foreground">Fill in a title, body, or button above to preview.</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── 4. Cookie Consent ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <Cookie className="w-4 h-4 text-muted-foreground" />
                                Cookie Consent Bar
                            </CardTitle>
                            <CardDescription>
                                A fixed bar at the bottom of the page informing visitors about cookie usage.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="flex items-center gap-2">
                                <input type="checkbox" id="cookie_enabled"
                                    checked={form.cookie_enabled}
                                    onChange={(e) => set('cookie_enabled', e.target.checked)}
                                    className="h-4 w-4"
                                />
                                <Label htmlFor="cookie_enabled">Enable cookie consent bar</Label>
                            </div>

                            {form.cookie_enabled && (
                                <>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="cookie_text">Consent Text</Label>
                                        <Textarea rows={2} id="cookie_text" value={form.cookie_text}
                                            onChange={(e) => set('cookie_text', e.target.value)}
                                            placeholder="We use cookies to improve your experience. By continuing to use our site, you agree to our cookie policy."
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="cookie_btn_text">Accept Button Text</Label>
                                            <Input id="cookie_btn_text" value={form.cookie_btn_text}
                                                onChange={(e) => set('cookie_btn_text', e.target.value)}
                                                placeholder="Accept"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="cookie_policy_url">Policy Page URL</Label>
                                            <Input id="cookie_policy_url" value={form.cookie_policy_url}
                                                onChange={(e) => set('cookie_policy_url', e.target.value)}
                                                placeholder="/privacy-policy"
                                            />
                                        </div>
                                    </div>

                                    {/* Preview */}
                                    <div className="border border-dashed border-border rounded-lg p-4 bg-muted/30 space-y-2">
                                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Banner Preview</p>
                                        <div className="bg-card border border-border rounded-lg px-4 py-3 flex items-center justify-between gap-4 flex-wrap shadow-sm">
                                            <p className="text-sm text-foreground flex-1">
                                                {form.cookie_text || 'We use cookies…'}{' '}
                                                <span className="text-primary font-medium hover:underline cursor-pointer">Learn more</span>
                                            </p>
                                            <div className="bg-primary text-primary-foreground text-xs font-semibold px-3 py-1.5 rounded-md shrink-0">
                                                {form.cookie_btn_text || 'Accept'}
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── 5. Home Page Features ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div>
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <LayoutGrid className="w-4 h-4 text-muted-foreground" />
                                        Home Page Features
                                    </CardTitle>
                                    <CardDescription className="mt-1">
                                        Feature highlights shown on the home page. Up to 6 items — icon, title, and short subtitle each.
                                    </CardDescription>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="gap-1.5 shrink-0"
                                    onClick={() => setAiPanelOpen((o) => !o)}
                                >
                                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                                    Generate with AI
                                </Button>
                            </div>

                            {/* AI Panel */}
                            {aiPanelOpen && (
                                <div className="mt-4 p-4 rounded-lg border border-primary/30 bg-primary/5 space-y-3">
                                    <p className="text-sm font-medium text-foreground">Select your business category and AI will generate 4 tailored feature highlights.</p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs">Business Category</Label>
                                            <Select value={aiCategory} onValueChange={setAiCategory}>
                                                <SelectTrigger><SelectValue placeholder="Choose category…" /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="Grocery / Supermarket">Grocery / Supermarket</SelectItem>
                                                    <SelectItem value="Fashion & Clothing">Fashion &amp; Clothing</SelectItem>
                                                    <SelectItem value="Electronics & Gadgets">Electronics &amp; Gadgets</SelectItem>
                                                    <SelectItem value="Restaurant / Food Delivery">Restaurant / Food Delivery</SelectItem>
                                                    <SelectItem value="Beauty & Wellness">Beauty &amp; Wellness</SelectItem>
                                                    <SelectItem value="Books & Education">Books &amp; Education</SelectItem>
                                                    <SelectItem value="Sports & Fitness">Sports &amp; Fitness</SelectItem>
                                                    <SelectItem value="Home & Furniture">Home &amp; Furniture</SelectItem>
                                                    <SelectItem value="Pharmacy & Healthcare">Pharmacy &amp; Healthcare</SelectItem>
                                                    <SelectItem value="Jewelry & Accessories">Jewelry &amp; Accessories</SelectItem>
                                                    <SelectItem value="Automotive">Automotive</SelectItem>
                                                    <SelectItem value="Pet Store">Pet Store</SelectItem>
                                                    <SelectItem value="Toys & Games">Toys &amp; Games</SelectItem>
                                                    <SelectItem value="__custom__">Other (describe below)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        {aiCategory === '__custom__' && (
                                            <div className="space-y-1.5">
                                                <Label className="text-xs">Describe your business</Label>
                                                <Input
                                                    placeholder="e.g. Organic baby food subscription"
                                                    value={aiCustomCategory}
                                                    onChange={(e) => setAiCustomCategory(e.target.value)}
                                                />
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 pt-1">
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isGenerating || !aiCategory || (aiCategory === '__custom__' && !aiCustomCategory.trim())}
                                            onClick={handleGenerateFeatures}
                                        >
                                            <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                                            {isGenerating ? 'Generating…' : 'Generate'}
                                        </Button>
                                        <button
                                            type="button"
                                            onClick={() => setAiPanelOpen(false)}
                                            className="text-sm text-muted-foreground hover:text-foreground transition"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                </div>
                            )}
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {features.map((f, i) => {
                                const IconComp = FEATURE_ICONS[f.icon] ?? TrendingUp;
                                return (
                                    <div key={i} className="flex items-start gap-3 p-3 rounded-lg border border-border bg-muted/30">
                                        <div className="bg-primary/10 p-2 rounded-md shrink-0 mt-0.5">
                                            <IconComp className="w-4 h-4 text-primary" />
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                                            <div className="space-y-1">
                                                <Label className="text-xs">Icon</Label>
                                                <Select
                                                    value={f.icon}
                                                    onValueChange={(v) => {
                                                        const updated = [...features];
                                                        updated[i] = { ...updated[i], icon: v };
                                                        setFeatures(updated);
                                                    }}
                                                >
                                                    <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        {Object.keys(FEATURE_ICONS).map((name) => (
                                                            <SelectItem key={name} value={name}>{name}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Title</Label>
                                                <Input
                                                    className="h-8 text-xs"
                                                    value={f.title}
                                                    onChange={(e) => {
                                                        const updated = [...features];
                                                        updated[i] = { ...updated[i], title: e.target.value };
                                                        setFeatures(updated);
                                                    }}
                                                    placeholder="Feature title"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Subtitle</Label>
                                                <Input
                                                    className="h-8 text-xs"
                                                    value={f.subtitle}
                                                    onChange={(e) => {
                                                        const updated = [...features];
                                                        updated[i] = { ...updated[i], subtitle: e.target.value };
                                                        setFeatures(updated);
                                                    }}
                                                    placeholder="Short description"
                                                />
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setFeatures(features.filter((_, j) => j !== i))}
                                            className="text-muted-foreground hover:text-destructive transition mt-0.5 shrink-0"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                );
                            })}
                            {features.length < 6 && (
                                <button
                                    type="button"
                                    onClick={() => setFeatures([...features, { icon: 'Star', title: '', subtitle: '' }])}
                                    className="flex items-center gap-2 text-sm text-primary hover:text-primary/80 transition font-medium pt-1"
                                >
                                    <Plus className="w-4 h-4" /> Add Feature
                                </button>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── 6. AI Chatbot ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <Bot className="w-4 h-4 text-muted-foreground" />
                                AI Chatbot
                            </CardTitle>
                            <CardDescription>
                                A floating AI assistant on every page of your website. Add business context so it only answers relevant questions.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-5">
                            <div className="flex items-center gap-2">
                                <input
                                    type="checkbox" id="chatbot_enabled"
                                    checked={form.chatbot_enabled}
                                    onChange={(e) => set('chatbot_enabled', e.target.checked)}
                                    className="h-4 w-4"
                                />
                                <Label htmlFor="chatbot_enabled">Enable AI chatbot on website</Label>
                            </div>

                            {form.chatbot_enabled && (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="chatbot_name">Bot Name</Label>
                                            <Input
                                                id="chatbot_name"
                                                value={form.chatbot_name}
                                                onChange={(e) => set('chatbot_name', e.target.value)}
                                                placeholder="Assistant"
                                            />
                                            <p className="text-xs text-muted-foreground">Displayed in the chat header.</p>
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="chatbot_placeholder">Input Placeholder</Label>
                                            <Input
                                                id="chatbot_placeholder"
                                                value={form.chatbot_placeholder}
                                                onChange={(e) => set('chatbot_placeholder', e.target.value)}
                                                placeholder="Ask me anything…"
                                            />
                                            <p className="text-xs text-muted-foreground">Hint text shown in the message box.</p>
                                        </div>
                                    </div>

                                    {/* Colours */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <ColorField
                                                label="Accent / Header Colour"
                                                value={form.chatbot_bg_color || '#000000'}
                                                onChange={(v) => set('chatbot_bg_color', v)}
                                            />
                                            <p className="text-xs text-muted-foreground">Header background, FAB, and user bubbles. Leave default to follow your theme colour.</p>
                                            {form.chatbot_bg_color && (
                                                <button type="button" onClick={() => set('chatbot_bg_color', '')} className="text-xs text-muted-foreground underline">
                                                    Reset to theme
                                                </button>
                                            )}
                                        </div>
                                        <div className="space-y-1.5">
                                            <ColorField
                                                label="Accent Text Colour"
                                                value={form.chatbot_text_color || '#ffffff'}
                                                onChange={(v) => set('chatbot_text_color', v)}
                                            />
                                            <p className="text-xs text-muted-foreground">Text on the header, FAB, and user bubbles. Leave default to follow your theme.</p>
                                            {form.chatbot_text_color && (
                                                <button type="button" onClick={() => set('chatbot_text_color', '')} className="text-xs text-muted-foreground underline">
                                                    Reset to theme
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* ── Quick Setup: structured QA fields ── */}
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-2">
                                            <div className="h-px flex-1 bg-border" />
                                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide px-2">Quick Setup</span>
                                            <div className="h-px flex-1 bg-border" />
                                        </div>
                                        <p className="text-xs text-muted-foreground">Fill in the fields that apply. The AI will use these to answer customer questions accurately.</p>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1">
                                                <Label className="text-xs">Store / business name</Label>
                                                <Input
                                                    value={chatbotQa.store_name ?? ''}
                                                    onChange={(e) => setQa('store_name', e.target.value)}
                                                    placeholder="e.g. Fresh Basket Grocery"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Type of business</Label>
                                                <Input
                                                    value={chatbotQa.business_type ?? ''}
                                                    onChange={(e) => setQa('business_type', e.target.value)}
                                                    placeholder="e.g. Grocery, Pharmacy, Clothing"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Operating / delivery hours</Label>
                                                <Input
                                                    value={chatbotQa.hours ?? ''}
                                                    onChange={(e) => setQa('hours', e.target.value)}
                                                    placeholder="e.g. Mon–Sat, 9 AM to 9 PM"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Delivery areas / cities / pincodes</Label>
                                                <Input
                                                    value={chatbotQa.areas ?? ''}
                                                    onChange={(e) => setQa('areas', e.target.value)}
                                                    placeholder="e.g. Bandra, Andheri, Juhu (Mumbai)"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Minimum order value</Label>
                                                <Input
                                                    value={chatbotQa.min_order ?? ''}
                                                    onChange={(e) => setQa('min_order', e.target.value)}
                                                    placeholder="e.g. ₹199"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Free delivery above</Label>
                                                <Input
                                                    value={chatbotQa.free_delivery_above ?? ''}
                                                    onChange={(e) => setQa('free_delivery_above', e.target.value)}
                                                    placeholder="e.g. ₹499 (leave blank if not applicable)"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Payment methods accepted</Label>
                                                <Input
                                                    value={chatbotQa.payment_methods ?? ''}
                                                    onChange={(e) => setQa('payment_methods', e.target.value)}
                                                    placeholder="e.g. UPI, Cards, Cash on delivery"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <Label className="text-xs">Support phone / WhatsApp</Label>
                                                <Input
                                                    value={chatbotQa.support_contact ?? ''}
                                                    onChange={(e) => setQa('support_contact', e.target.value)}
                                                    placeholder="e.g. +91 98765 43210"
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs">Return / refund policy</Label>
                                            <Input
                                                value={chatbotQa.return_policy ?? ''}
                                                onChange={(e) => setQa('return_policy', e.target.value)}
                                                placeholder="e.g. Packaged items returnable within 2 days; fresh produce non-returnable"
                                            />
                                        </div>
                                    </div>

                                    {/* ── Additional / free-form context ── */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center gap-2">
                                            <div className="h-px flex-1 bg-border" />
                                            <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide px-2">Additional Context</span>
                                            <div className="h-px flex-1 bg-border" />
                                        </div>
                                        <Textarea
                                            id="chatbot_context_extra"
                                            rows={5}
                                            value={form.chatbot_context_extra}
                                            onChange={(e) => set('chatbot_context_extra', e.target.value)}
                                            placeholder={"Anything else the AI should know. Examples:\n\n- We do not sell alcohol or tobacco products.\n- Bulk orders above ₹5,000 get a 10% discount — call us to arrange.\n- We are closed on public holidays."}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Policies, FAQs, special notes, or anything visitors commonly ask that isn't covered above.
                                        </p>
                                    </div>

                                    {/* Live preview */}
                                    <div className="border border-dashed border-border rounded-lg p-4 bg-muted/30 space-y-2">
                                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Widget Preview</p>
                                        <div className="flex items-end justify-end">
                                            <div className="w-70 rounded-2xl border border-border bg-background shadow-lg overflow-hidden">
                                                <div
                                                    className="flex items-center gap-2 px-3 py-2.5 bg-primary text-primary-foreground"
                                                    style={{
                                                        ...(form.chatbot_bg_color && { backgroundColor: form.chatbot_bg_color }),
                                                        ...(form.chatbot_text_color && { color: form.chatbot_text_color }),
                                                    }}
                                                >
                                                    <div className="bg-white/20 rounded-full p-1">
                                                        <Bot className="w-3.5 h-3.5" />
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-xs leading-none">{form.chatbot_name || 'Assistant'}</p>
                                                        <p className="text-[10px] opacity-70">AI powered</p>
                                                    </div>
                                                </div>
                                                <div className="px-3 py-3 bg-muted/20 space-y-2">
                                                    <div className="flex gap-1.5">
                                                        <div
                                                            className="w-5 h-5 rounded-full bg-primary flex items-center justify-center shrink-0"
                                                            style={form.chatbot_bg_color ? { backgroundColor: form.chatbot_bg_color } : {}}
                                                        >
                                                            <Bot
                                                                className="w-3 h-3 text-primary-foreground"
                                                                style={form.chatbot_text_color ? { color: form.chatbot_text_color } : {}}
                                                            />
                                                        </div>
                                                        <div className="bg-card border border-border text-foreground text-xs px-2.5 py-1.5 rounded-2xl rounded-bl-sm max-w-[75%]">
                                                            Hi! I’m {form.chatbot_name || 'Assistant'}. How can I help you today?
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="border-t border-border bg-background px-2.5 py-1.5">
                                                    <div className="flex items-center gap-1.5 bg-muted rounded-xl px-2.5 py-1">
                                                        <span className="flex-1 text-xs text-muted-foreground">{form.chatbot_placeholder || 'Ask me anything…'}</span>
                                                        <Send className="w-3.5 h-3.5 text-primary/40" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── Custom Buttons / Links ── */}
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <MousePointerClick className="w-4 h-4 text-muted-foreground" />
                                Custom Buttons &amp; Links
                            </CardTitle>
                            <CardDescription>
                                Add buttons or links that redirect visitors to a page or open a modal with custom content.
                                These can be embedded anywhere via shortcode or shown in dedicated storefront areas.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* Button list */}
                            {customButtons.length > 0 && (
                                <div className="space-y-2">
                                    {customButtons.map((btn) => (
                                        <div
                                            key={btn.id}
                                            className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5"
                                        >
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="font-medium text-sm truncate">{btn.label || '(no label)'}</span>
                                                    <span className="text-xs text-muted-foreground bg-muted rounded px-1.5 py-0.5 shrink-0">
                                                        {btn.display === 'button' ? 'Button' : 'Link'}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground bg-muted rounded px-1.5 py-0.5 shrink-0">
                                                        {btn.action === 'redirect' ? (
                                                            <span className="flex items-center gap-1">
                                                                <ExternalLink className="w-3 h-3" />{btn.target === '_blank' ? 'Opens in new tab' : 'Redirects'}: {btn.url || '—'}
                                                            </span>
                                                        ) : (
                                                            <span className="flex items-center gap-1">
                                                                <Eye className="w-3 h-3" /> Modal: {btn.modal_title || '—'}
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                {btn.action === 'modal' && (
                                                    <Button
                                                        variant="ghost" size="sm"
                                                        onClick={() => setPreviewModal(btn)}
                                                        className="h-7 px-2 text-xs"
                                                    >
                                                        <Eye className="w-3.5 h-3.5 mr-1" /> Preview
                                                    </Button>
                                                )}
                                                <Button
                                                    variant="ghost" size="sm"
                                                    onClick={() => setEditingBtn({ ...btn })}
                                                    className="h-7 px-2 text-xs"
                                                >
                                                    Edit
                                                </Button>
                                                <Button
                                                    variant="ghost" size="sm"
                                                    onClick={() => removeCustomButton(btn.id)}
                                                    className="h-7 px-2 text-xs text-destructive hover:text-destructive"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {customButtons.length === 0 && editingBtn === null && (
                                <p className="text-sm text-muted-foreground">
                                    No custom buttons yet. Click <strong>Add Button / Link</strong> to create one.
                                </p>
                            )}

                            {/* Inline editor */}
                            {editingBtn !== null && (
                                <div className="rounded-lg border border-border bg-card p-4 space-y-4">
                                    <p className="text-sm font-semibold">
                                        {customButtons.some((b) => b.id === editingBtn.id) ? 'Edit Button / Link' : 'New Button / Link'}
                                    </p>

                                    {/* Label + Icon */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label>Label <span className="text-destructive">*</span></Label>
                                            <Input
                                                value={editingBtn.label}
                                                onChange={(e) => setEditingBtn({ ...editingBtn, label: e.target.value })}
                                                placeholder="e.g. Contact Us"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label>Icon <span className="text-xs text-muted-foreground">(optional Lucide name)</span></Label>
                                            <Input
                                                value={editingBtn.icon}
                                                onChange={(e) => setEditingBtn({ ...editingBtn, icon: e.target.value })}
                                                placeholder="e.g. Phone, Mail, ShoppingCart"
                                            />
                                        </div>
                                    </div>

                                    {/* Display + Variant */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-1.5">
                                            <Label>Display as</Label>
                                            <Select
                                                value={editingBtn.display}
                                                onValueChange={(v) => setEditingBtn({ ...editingBtn, display: v as CustomButton['display'] })}
                                            >
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="button">Button</SelectItem>
                                                    <SelectItem value="link">Text Link</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        {editingBtn.display === 'button' && (
                                            <div className="space-y-1.5">
                                                <Label>Button Style</Label>
                                                <Select
                                                    value={editingBtn.variant}
                                                    onValueChange={(v) => setEditingBtn({ ...editingBtn, variant: v as CustomButton['variant'] })}
                                                >
                                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="default">Primary (filled)</SelectItem>
                                                        <SelectItem value="secondary">Secondary</SelectItem>
                                                        <SelectItem value="outline">Outline</SelectItem>
                                                        <SelectItem value="ghost">Ghost</SelectItem>
                                                        <SelectItem value="destructive">Destructive</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                    </div>

                                    {/* Custom colours (button only) */}
                                    {editingBtn.display === 'button' && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <ColorField
                                                label="Background Colour (optional)"
                                                value={editingBtn.bg_color || '#3b82f6'}
                                                onChange={(v) => setEditingBtn({ ...editingBtn, bg_color: v })}
                                            />
                                            <ColorField
                                                label="Text Colour (optional)"
                                                value={editingBtn.text_color || '#ffffff'}
                                                onChange={(v) => setEditingBtn({ ...editingBtn, text_color: v })}
                                            />
                                            <p className="text-xs text-muted-foreground sm:col-span-2 -mt-2">
                                                Leave at default to use the chosen style theme colours. Set both to override with custom colours.
                                            </p>
                                            {(editingBtn.bg_color || editingBtn.text_color) && (
                                                <div className="sm:col-span-2 flex items-center gap-3">
                                                    <span className="text-xs text-muted-foreground">Preview:</span>
                                                    <span
                                                        className="inline-flex items-center px-3 py-1.5 rounded-md text-sm font-medium"
                                                        style={{
                                                            backgroundColor: editingBtn.bg_color || undefined,
                                                            color: editingBtn.text_color || undefined,
                                                        }}
                                                    >
                                                        {editingBtn.label || 'Button'}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingBtn({ ...editingBtn, bg_color: '', text_color: '' })}
                                                        className="text-xs text-muted-foreground underline"
                                                    >
                                                        Reset to theme
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Action */}
                                    <div className="space-y-1.5">
                                        <Label>On Click Action</Label>
                                        <div className="flex items-center gap-3">
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="radio" name={`action-${editingBtn.id}`}
                                                    value="redirect"
                                                    checked={editingBtn.action === 'redirect'}
                                                    onChange={() => setEditingBtn({ ...editingBtn, action: 'redirect' })}
                                                    className="h-4 w-4"
                                                />
                                                <span className="text-sm flex items-center gap-1">
                                                    <ExternalLink className="w-3.5 h-3.5" /> Redirect to URL
                                                </span>
                                            </label>
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="radio" name={`action-${editingBtn.id}`}
                                                    value="modal"
                                                    checked={editingBtn.action === 'modal'}
                                                    onChange={() => setEditingBtn({ ...editingBtn, action: 'modal' })}
                                                    className="h-4 w-4"
                                                />
                                                <span className="text-sm flex items-center gap-1">
                                                    <Eye className="w-3.5 h-3.5" /> Open Modal
                                                </span>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Redirect fields */}
                                    {editingBtn.action === 'redirect' && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <Label>Destination URL <span className="text-destructive">*</span></Label>
                                                <Input
                                                    value={editingBtn.url}
                                                    onChange={(e) => setEditingBtn({ ...editingBtn, url: e.target.value })}
                                                    placeholder="/products or https://example.com"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Open in</Label>
                                                <Select
                                                    value={editingBtn.target}
                                                    onValueChange={(v) => setEditingBtn({ ...editingBtn, target: v as CustomButton['target'] })}
                                                >
                                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="_self">Same tab</SelectItem>
                                                        <SelectItem value="_blank">New tab</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    )}

                                    {/* Modal fields */}
                                    {editingBtn.action === 'modal' && (
                                        <div className="space-y-3">
                                            <div className="space-y-1.5">
                                                <Label>Modal Title</Label>
                                                <Input
                                                    value={editingBtn.modal_title}
                                                    onChange={(e) => setEditingBtn({ ...editingBtn, modal_title: e.target.value })}
                                                    placeholder="e.g. Our Return Policy"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label>Modal Content <span className="text-xs text-muted-foreground">(HTML supported)</span></Label>
                                                <textarea
                                                    rows={6}
                                                    value={editingBtn.modal_content}
                                                    onChange={(e) => setEditingBtn({ ...editingBtn, modal_content: e.target.value })}
                                                    placeholder="<p>You may return any item within <strong>7 days</strong> of delivery.</p>"
                                                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-y"
                                                />
                                                <p className="text-xs text-muted-foreground">
                                                    Full HTML is supported — paragraphs, lists, bold, links, etc.
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Actions */}
                                    <div className="flex items-center gap-2 pt-1">
                                        <Button
                                            size="sm"
                                            disabled={!editingBtn.label.trim()}
                                            onClick={() => saveCustomButton(editingBtn)}
                                        >
                                            {customButtons.some((b) => b.id === editingBtn.id) ? 'Update' : 'Add'}
                                        </Button>
                                        <Button
                                            variant="ghost" size="sm"
                                            onClick={() => setEditingBtn(null)}
                                        >
                                            Cancel
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {editingBtn === null && (
                                <Button
                                    variant="outline" size="sm"
                                    onClick={() => setEditingBtn(EMPTY_BUTTON())}
                                    className="mt-1"
                                >
                                    <Plus className="w-4 h-4 mr-1.5" />
                                    Add Button / Link
                                </Button>
                            )}

                            {customButtons.length > 0 && (
                                <p className="text-xs text-muted-foreground">
                                    Use the <code className="bg-muted px-1 rounded">custom_buttons</code> setting (JSON) to render these in your storefront templates or pass them to the frontend via props.
                                </p>
                            )}
                        </CardContent>
                    </Card>

                </div>{/* end grid */}

                {/* Preview Modal (read-only) */}
                <Dialog open={previewModal !== null} onOpenChange={(open) => { if (!open) setPreviewModal(null); }}>
                    <DialogContent className="max-w-lg">
                        <DialogHeader>
                            <DialogTitle>{previewModal?.modal_title || '(no title)'}</DialogTitle>
                            <DialogDescription className="sr-only">Modal content preview</DialogDescription>
                        </DialogHeader>
                        {previewModal?.modal_content ? (
                            <div
                                className="prose prose-sm dark:prose-invert max-w-none"
                                dangerouslySetInnerHTML={{ __html: previewModal.modal_content }}
                            />
                        ) : (
                            <p className="text-sm text-muted-foreground">(no content)</p>
                        )}
                    </DialogContent>
                </Dialog>

                {/* Bottom Save */}
                <div className="flex justify-end pb-6">
                    <Button onClick={handleSave} disabled={isSaving} size="lg">
                        <Save className="w-4 h-4 mr-2" />
                        {isSaving ? 'Saving…' : 'Save All Settings'}
                    </Button>
                </div>
            </div>
        </AppLayout>
    );
}
