import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import axios from 'axios';
import {
    Loader2, Plus, X, Sparkles, Upload, ImagePlus, Tag, Package,
    BarChart2, Truck, Info, ChevronRight, ChevronDown, MapPin,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import ProductDeliveryRestrictionsPanel, {
    type ProductDeliveryRestrictionsPanelRef,
} from './ProductDeliveryRestrictionsPanel';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
interface ProductFeature {
    id?: number;
    feature_name: string;
    feature_value: string;
    section?: string;
    sort_order: number;
}

interface Category { id: number; catname: string }
interface Subcategory { id: number; cat_id: number; name: string }
interface Brand { id: number; name: string }
interface GstRate { id: number; name: string; rate: number; cgst: number; sgst: number; igst: number }

interface ProductFormPageProps {
    categories: Category[];
    subcategories: Subcategory[];
    brands: Brand[];
    gstRates: GstRate[];
}

/* ------------------------------------------------------------------ */
/* Unit list                                                           */
/* ------------------------------------------------------------------ */
const PRODUCT_UNITS = [
    { value: 'mg', label: 'mg – Milligram' },
    { value: 'g', label: 'g – Gram' },
    { value: 'kg', label: 'kg – Kilogram' },
    { value: 'ton', label: 'ton – Metric Ton' },
    { value: 'mL', label: 'mL – Milliliter' },
    { value: 'L', label: 'L – Liter' },
    { value: 'pcs', label: 'pcs – Pieces' },
    { value: 'pack', label: 'pack – Pack' },
    { value: 'dozen', label: 'dozen – Dozen' },
    { value: 'pair', label: 'pair – Pair' },
    { value: 'set', label: 'set – Set' },
    { value: 'box', label: 'box – Box' },
    { value: 'bundle', label: 'bundle – Bundle' },
    { value: 'roll', label: 'roll – Roll' },
    { value: 'sachet', label: 'sachet – Sachet' },
    { value: 'pouch', label: 'pouch – Pouch' },
    { value: 'bottle', label: 'bottle – Bottle' },
    { value: 'can', label: 'can – Can' },
    { value: 'jar', label: 'jar – Jar' },
    { value: 'tube', label: 'tube – Tube' },
    { value: 'strip', label: 'strip – Strip' },
    { value: 'bag', label: 'bag – Bag' },
    { value: 'case', label: 'case – Case' },
    { value: 'tablet', label: 'tablet – Tablet' },
    { value: 'capsule', label: 'capsule – Capsule' },
    { value: 'mm', label: 'mm – Millimeter' },
    { value: 'cm', label: 'cm – Centimeter' },
    { value: 'm', label: 'm – Meter' },
    { value: 'unit', label: 'unit – Unit' },
] as const;

/* ------------------------------------------------------------------ */
/* Section heading helper                                              */
/* ------------------------------------------------------------------ */
function SectionHeading({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
    return (
        <div className="flex items-center gap-2 mb-4">
            <span className="text-primary">{icon}</span>
            <h3 className="font-semibold text-base">{children}</h3>
        </div>
    );
}

/* ------------------------------------------------------------------ */
/* Main component                                                      */
/* ------------------------------------------------------------------ */
export default function ProductFormPage({ categories, subcategories, brands, gstRates }: ProductFormPageProps) {
    const thumbnailInputRef = useRef<HTMLInputElement>(null);
    const galleryInputRef = useRef<HTMLInputElement>(null);
    const restrictionsRef = useRef<ProductDeliveryRestrictionsPanelRef>(null);

    const [formData, setFormData] = useState({
        pname: '',
        sname: '',
        cid: '',
        sid: '',
        psdesc: '',
        pgms: '',
        shipping_weight_grams: '0',
        unit: 'g',
        pprice: '',
        sprice: '',
        stock: '',
        min_order_qty: '',
        max_order_qty: '',
        discount: '0',
        tax_percentage: '0',
        hsn_code: '',
        featured: '0',
        status: '1',
        Barcode: '',
        prel: '',
        ai_generated_image: '',
        brand_id: 'none',
        is_weight_based: '0',
        weight_unit: 'kg',
        price_per_unit: '',
        sku: '',
    });

    const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
    const [thumbnailPreview, setThumbnailPreview] = useState<string>('');
    const [imageFiles, setImageFiles] = useState<File[]>([]);
    const [imagePreviews, setImagePreviews] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [generatingDesc, setGeneratingDesc] = useState(false);
    const [generatingImage, setGeneratingImage] = useState(false);
    const [generatingGallery, setGeneratingGallery] = useState(false);
    const [galleryCount, setGalleryCount] = useState('2');
    const [features, setFeatures] = useState<ProductFeature[]>([]);
    const [generatingFeatures, setGeneratingFeatures] = useState(false);
    const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
    const [newSectionName, setNewSectionName] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});

    const filteredSubcategories = subcategories.filter(s => s.cat_id.toString() === formData.cid);

    /* ── Field change ──────────────────────────────────────────────── */
    const handleChange = (field: string, value: string) => {
        setFormData(prev => {
            const next = { ...prev, [field]: value };
            if (field === 'cid') next.sid = '';
            if (field === 'is_weight_based' && value === '1') {
                if (!next.pgms) next.pgms = '1';
                if (!next.unit) next.unit = 'kg';
                if (!next.stock) next.stock = '9999';
            }
            // Auto-calculate discount % from MRP and selling price
            if (field === 'pprice' || field === 'sprice') {
                const mrp = parseFloat(field === 'pprice' ? value : next.pprice);
                const sp = parseFloat(field === 'sprice' ? value : next.sprice);
                if (mrp > 0 && sp >= 0 && sp < mrp) {
                    next.discount = String(Math.round(((mrp - sp) / mrp) * 100));
                } else {
                    next.discount = '0';
                }
            }
            return next;
        });
        if (errors[field]) setErrors(prev => { const e = { ...prev }; delete e[field]; return e; });
    };

    /* ── Thumbnail ─────────────────────────────────────────────────── */
    const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setThumbnailFile(file);
        const reader = new FileReader();
        reader.onloadend = () => setThumbnailPreview(reader.result as string);
        reader.readAsDataURL(file);
        if (errors.pimg) setErrors(prev => { const e = { ...prev }; delete e.pimg; return e; });
    };

    const handleThumbnailDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const file = e.dataTransfer.files?.[0];
        if (!file) return;
        setThumbnailFile(file);
        const reader = new FileReader();
        reader.onloadend = () => setThumbnailPreview(reader.result as string);
        reader.readAsDataURL(file);
    };

    /* ── Gallery ───────────────────────────────────────────────────── */
    const handleGalleryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        setImageFiles(prev => [...prev, ...files]);
        files.forEach(file => {
            const reader = new FileReader();
            reader.onloadend = () => setImagePreviews(prev => [...prev, reader.result as string]);
            reader.readAsDataURL(file);
        });
    };

    const handleGalleryDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        const files = Array.from(e.dataTransfer.files || []);
        if (!files.length) return;
        setImageFiles(prev => [...prev, ...files]);
        files.forEach(file => {
            const reader = new FileReader();
            reader.onloadend = () => setImagePreviews(prev => [...prev, reader.result as string]);
            reader.readAsDataURL(file);
        });
    };

    const removeGalleryImage = (index: number) => {
        setImageFiles(prev => prev.filter((_, i) => i !== index));
        setImagePreviews(prev => prev.filter((_, i) => i !== index));
    };

    /* ── AI: Description ───────────────────────────────────────────── */
    const handleGenerateDescription = async () => {
        if (!formData.pname) { toast.error('Enter a product name first'); return; }
        setGeneratingDesc(true);
        try {
            const res = await axios.post('/admin/products/generate-description', {
                pname: formData.pname, sname: formData.sname,
                category_id: formData.cid, subcategory_id: formData.sid,
                pgms: formData.pgms, unit: formData.unit,
            });
            if (res.data.description) {
                setFormData(prev => ({ ...prev, psdesc: res.data.description }));
                toast.success('Description generated!');
            }
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Failed to generate description');
        } finally { setGeneratingDesc(false); }
    };

    /* ── AI: Thumbnail ─────────────────────────────────────────────── */
    const handleGenerateImage = async () => {
        if (!formData.pname) { toast.error('Enter a product name first'); return; }
        setGeneratingImage(true);
        try {
            const res = await axios.post('/admin/products/generate-image', {
                pname: formData.pname, sname: formData.sname,
                category_id: formData.cid, subcategory_id: formData.sid,
            });
            if (res.data.image_url) {
                setThumbnailPreview(res.data.image_url);
                setThumbnailFile(null);
                setFormData(prev => ({ ...prev, ai_generated_image: res.data.image_url }));
                toast.success('Thumbnail generated!');
            }
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Failed to generate image');
        } finally { setGeneratingImage(false); }
    };

    /* ── AI: Gallery ───────────────────────────────────────────────── */
    const handleGenerateGallery = async () => {
        if (!formData.pname) { toast.error('Enter a product name first'); return; }
        setGeneratingGallery(true);
        try {
            const res = await axios.post('/admin/products/generate-gallery-images', {
                pname: formData.pname, sname: formData.sname,
                category_id: formData.cid, subcategory_id: formData.sid,
                count: parseInt(galleryCount),
            });
            if (res.data.image_urls?.length) {
                setImagePreviews(prev => [...prev, ...res.data.image_urls]);
                toast.success(`${res.data.image_urls.length} gallery images generated!`);
            }
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Failed to generate gallery images');
        } finally { setGeneratingGallery(false); }
    };

    /* ── AI: Features ──────────────────────────────────────────────── */
    const handleGenerateFeatures = async () => {
        if (!formData.pname) { toast.error('Enter a product name first'); return; }
        setGeneratingFeatures(true);
        try {
            const res = await axios.post('/admin/products/generate-features', {
                pname: formData.pname, sname: formData.sname,
                category_id: formData.cid, subcategory_id: formData.sid,
                pgms: formData.pgms, unit: formData.unit,
            });
            if (Array.isArray(res.data.features)) {
                setFeatures(res.data.features.map((f: any, i: number) => ({
                    feature_name: f.feature_name,
                    feature_value: f.feature_value,
                    section: f.section || 'General',
                    sort_order: i,
                })));
                setCollapsedSections(new Set()); // expand all on generate
                toast.success('Features generated!');
            }
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Failed to generate features');
        } finally { setGeneratingFeatures(false); }
    };

    /* ── Features helpers ──────────────────────────────────────────── */
    const toggleSectionCollapse = (section: string) =>
        setCollapsedSections(prev => {
            const next = new Set(prev);
            next.has(section) ? next.delete(section) : next.add(section);
            return next;
        });

    const addRowToSection = (section: string) =>
        setFeatures(prev => [...prev, { feature_name: '', feature_value: '', section, sort_order: prev.length }]);

    const deleteSection = (section: string) =>
        setFeatures(prev => prev.filter(f => (f.section || 'General') !== section));

    const addNewSection = () => {
        const name = newSectionName.trim();
        if (!name) return;
        setFeatures(prev => [...prev, { feature_name: '', feature_value: '', section: name, sort_order: prev.length }]);
        setNewSectionName('');
    };

    /* ── Submit ────────────────────────────────────────────────────── */
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});
        try {
            const data = new FormData();
            Object.entries(formData).forEach(([k, v]) => {
                if (k === 'ai_generated_image') return;
                if (k === 'brand_id' && v === 'none') return;
                if (v !== '') data.append(k, v);
            });
            if (formData.brand_id !== 'none') data.append('brand_id', formData.brand_id);
            if (thumbnailFile) {
                data.append('pimg', thumbnailFile);
            } else if (formData.ai_generated_image) {
                data.append('ai_image_url', formData.ai_generated_image);
            }
            imageFiles.forEach(f => data.append('images[]', f));
            const galleryUrls = imagePreviews.filter(p => p.startsWith('http'));
            if (galleryUrls.length) data.append('gallery_image_urls', JSON.stringify(galleryUrls));
            if (features.length) data.append('features', JSON.stringify(features));

            const res = await axios.post('/admin/products', data, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            if (res.data.type === 'success') {
                // Save delivery restrictions if any were set
                const newProductId = res.data.data?.id;
                if (newProductId && restrictionsRef.current) {
                    try {
                        await restrictionsRef.current.save(newProductId);
                    } catch {
                        // Restrictions failed but product was created — non-blocking
                        toast.warning('Product saved but delivery restrictions could not be saved.');
                    }
                }
                toast.success('Product created successfully!');
                router.visit('/admin/products');
            }
        } catch (err: any) {
            if (err.response?.data?.errors) {
                setErrors(err.response.data.errors);
                const first = Object.values(err.response.data.errors)[0];
                toast.error(Array.isArray(first) ? first[0] as string : first as string);
            } else {
                const msg = err.response?.data?.message || 'An error occurred';
                setErrors({ general: msg });
                toast.error(msg);
            }
        } finally { setLoading(false); }
    };

    /* ================================================================ */
    /* Render                                                            */
    /* ================================================================ */
    return (
        <form onSubmit={handleSubmit}>
            {/* ── Sticky action bar ──────────────────────────────────── */}
            <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b mb-6 -mx-4 px-4 sm:-mx-6 sm:px-6 py-3 flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold">Create Product</h1>
                    <p className="text-sm text-muted-foreground hidden sm:block">Fill in the details to add a new product.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" onClick={() => router.visit('/admin/products')} disabled={loading}>
                        Discard
                    </Button>
                    <Button type="submit" disabled={loading} className="min-w-[120px]">
                        {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : 'Save Product'}
                    </Button>
                </div>
            </div>

            {errors.general && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                    {errors.general}
                </div>
            )}

            {/* ── 2-column grid ─────────────────────────────────────── */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

                {/* ════════════════════════════════════════════════════ */}
                {/* LEFT — main content (2/3)                           */}
                {/* ════════════════════════════════════════════════════ */}
                <div className="space-y-5 lg:col-span-2">

                    {/* ── Basic Info ─────────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <SectionHeading icon={<Info className="h-4 w-4" />}>Basic Information</SectionHeading>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="pname">Product Name <span className="text-red-500">*</span></Label>
                                    <Input id="pname" value={formData.pname} onChange={e => handleChange('pname', e.target.value)}
                                        placeholder="e.g., Organic Turmeric Powder" disabled={loading} />
                                    {errors.pname && <p className="text-xs text-red-500">{errors.pname}</p>}
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="sname">Short Name <span className="text-red-500">*</span></Label>
                                    <Input id="sname" value={formData.sname} onChange={e => handleChange('sname', e.target.value)}
                                        placeholder="e.g., Turmeric 500g" disabled={loading} />
                                    {errors.sname && <p className="text-xs text-red-500">{errors.sname}</p>}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── Description ────────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <div className="flex items-center justify-between mb-4">
                                <SectionHeading icon={<ChevronRight className="h-4 w-4" />}>Description</SectionHeading>
                                <Button type="button" variant="outline" size="sm"
                                    onClick={handleGenerateDescription}
                                    disabled={loading || generatingDesc || !formData.pname}
                                    className="h-8 gap-1.5 text-xs">
                                    {generatingDesc ? <><Loader2 className="h-3 w-3 animate-spin" />Generating…</> : <><Sparkles className="h-3 w-3 text-purple-500" />AI Generate</>}
                                </Button>
                            </div>
                            <Textarea id="psdesc" value={formData.psdesc}
                                onChange={e => handleChange('psdesc', e.target.value)}
                                placeholder="Describe your product — ingredients, usage, benefits…"
                                rows={5} disabled={loading || generatingDesc} className="resize-none" />
                            {errors.psdesc && <p className="text-xs text-red-500 mt-1">{errors.psdesc}</p>}
                        </CardContent>
                    </Card>

                    {/* ── Pricing & Stock ─────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <SectionHeading icon={<BarChart2 className="h-4 w-4" />}>Pricing & Stock</SectionHeading>

                            {/* Weight-based toggle */}
                            <label className="flex items-center gap-3 mb-4 cursor-pointer select-none w-fit">
                                <div
                                    onClick={() => handleChange('is_weight_based', formData.is_weight_based === '1' ? '0' : '1')}
                                    className={`relative w-10 h-5.5 rounded-full transition-colors ${formData.is_weight_based === '1' ? 'bg-primary' : 'bg-muted-foreground/30'}`}
                                >
                                    <span className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${formData.is_weight_based === '1' ? 'translate-x-4.5' : ''}`} />
                                </div>
                                <span className="text-sm font-medium">Weight-Based Pricing</span>
                                <span className="text-xs text-muted-foreground">(e.g. vegetables sold per kg)</span>
                            </label>

                            {/* Weight-based fields */}
                            {formData.is_weight_based === '1' ? (
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid gap-1.5">
                                        <Label>Unit <span className="text-red-500">*</span></Label>
                                        <Select value={formData.weight_unit} onValueChange={v => handleChange('weight_unit', v)} disabled={loading}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="g">g – Gram</SelectItem>
                                                <SelectItem value="kg">kg – Kilogram</SelectItem>
                                                <SelectItem value="ml">ml – Millilitre</SelectItem>
                                                <SelectItem value="L">L – Litre</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        {errors.weight_unit && <p className="text-xs text-red-500">{errors.weight_unit}</p>}
                                    </div>
                                    <div className="grid gap-1.5">
                                        <Label>Price per unit (₹) <span className="text-red-500">*</span></Label>
                                        <Input type="number" step="0.01" min="0" value={formData.price_per_unit}
                                            onChange={e => handleChange('price_per_unit', e.target.value)}
                                            placeholder="e.g. 80.00" disabled={loading} />
                                        <p className="text-xs text-muted-foreground">Per {formData.weight_unit || 'unit'} — total auto-calculated at checkout.</p>
                                        {errors.price_per_unit && <p className="text-xs text-red-500">{errors.price_per_unit}</p>}
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="grid gap-4 sm:grid-cols-3 mb-4">
                                        <div className="grid gap-1.5">
                                            <Label>Quantity <span className="text-red-500">*</span></Label>
                                            <Input type="number" min="0" value={formData.pgms}
                                                onChange={e => handleChange('pgms', e.target.value.replace(/\D/g, ''))}
                                                placeholder="500" disabled={loading} />
                                            {errors.pgms && <p className="text-xs text-red-500">{errors.pgms}</p>}
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label>Unit <span className="text-red-500">*</span></Label>
                                            <Select value={formData.unit} onValueChange={v => handleChange('unit', v)} disabled={loading}>
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    {PRODUCT_UNITS.map(u => <SelectItem key={u.value} value={u.value}>{u.label}</SelectItem>)}
                                                </SelectContent>
                                            </Select>
                                            {errors.unit && <p className="text-xs text-red-500">{errors.unit}</p>}
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label>Stock <span className="text-red-500">*</span></Label>
                                            <Input type="number" min="0" value={formData.stock}
                                                onChange={e => handleChange('stock', e.target.value.replace(/\D/g, ''))}
                                                placeholder="100" disabled={loading} />
                                            {errors.stock && <p className="text-xs text-red-500">{errors.stock}</p>}
                                        </div>
                                    </div>
                                    <div className="grid gap-4 sm:grid-cols-2 mb-4">
                                        <div className="grid gap-1.5">
                                            <Label>Min Qty / Order</Label>
                                            <Input type="number" min="1" value={formData.min_order_qty}
                                                onChange={e => handleChange('min_order_qty', e.target.value.replace(/\D/g, ''))}
                                                placeholder="Store default" disabled={loading} />
                                            <p className="text-xs text-muted-foreground">Leave blank to use Order Settings default.</p>
                                            {errors.min_order_qty && <p className="text-xs text-red-500">{errors.min_order_qty}</p>}
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label>Max Qty / Order</Label>
                                            <Input type="number" min="1" value={formData.max_order_qty}
                                                onChange={e => handleChange('max_order_qty', e.target.value.replace(/\D/g, ''))}
                                                placeholder="Store default" disabled={loading} />
                                            <p className="text-xs text-muted-foreground">Leave blank to use Order Settings default.</p>
                                            {errors.max_order_qty && <p className="text-xs text-red-500">{errors.max_order_qty}</p>}
                                        </div>
                                    </div>
                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <div className="grid gap-1.5">
                                            <Label>Original Price (₹) <span className="text-red-500">*</span></Label>
                                            <Input type="number" step="0.01" value={formData.pprice}
                                                onChange={e => handleChange('pprice', e.target.value)}
                                                placeholder="999.00" disabled={loading} />
                                            {errors.pprice && <p className="text-xs text-red-500">{errors.pprice}</p>}
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label>Selling Price (₹) <span className="text-red-500">*</span></Label>
                                            <Input type="number" step="0.01" value={formData.sprice}
                                                onChange={e => handleChange('sprice', e.target.value)}
                                                placeholder="849.00" disabled={loading} />
                                            {errors.sprice && <p className="text-xs text-red-500">{errors.sprice}</p>}
                                        </div>
                                        <div className="grid gap-1.5">
                                            <Label>Discount (%)</Label>
                                            <Input type="number" min="0" max="100" value={formData.discount}
                                                readOnly
                                                className="bg-muted/50 cursor-default"
                                                placeholder="0" disabled={loading} />
                                            <p className="text-xs text-muted-foreground">Auto-calculated from MRP &amp; Selling Price.</p>
                                        </div>
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {/* ── Shipping & Tax ──────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <SectionHeading icon={<Truck className="h-4 w-4" />}>Shipping & Tax</SectionHeading>
                            <div className="grid gap-4 sm:grid-cols-3">
                                <div className="grid gap-1.5">
                                    <Label>Shipping Weight (g)</Label>
                                    <Input type="number" min="0" value={formData.shipping_weight_grams}
                                        onChange={e => handleChange('shipping_weight_grams', e.target.value.replace(/\D/g, ''))}
                                        placeholder="500" disabled={loading} />
                                    <p className="text-xs text-muted-foreground">Used for delivery charge calculation.</p>
                                    {errors.shipping_weight_grams && <p className="text-xs text-red-500">{errors.shipping_weight_grams}</p>}
                                </div>
                                <div className="grid gap-1.5">
                                    <Label>GST / Tax Rate</Label>
                                    <Select value={formData.tax_percentage} onValueChange={v => handleChange('tax_percentage', v)} disabled={loading}>
                                        <SelectTrigger><SelectValue placeholder="Select slab" /></SelectTrigger>
                                        <SelectContent>
                                            {gstRates.map(g => (
                                                <SelectItem key={g.id} value={String(parseFloat(String(g.rate)))}>{g.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {errors.tax_percentage && <p className="text-xs text-red-500">{errors.tax_percentage}</p>}
                                </div>
                                <div className="grid gap-1.5">
                                    <Label>HSN Code</Label>
                                    <Input value={formData.hsn_code} onChange={e => handleChange('hsn_code', e.target.value)}
                                        placeholder="e.g. 0901" maxLength={20} disabled={loading} />
                                    {errors.hsn_code && <p className="text-xs text-red-500">{errors.hsn_code}</p>}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── Product Features ────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <div className="flex items-center justify-between mb-4">
                                <SectionHeading icon={<Tag className="h-4 w-4" />}>Product Features / Specifications</SectionHeading>
                                <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 text-xs"
                                    onClick={handleGenerateFeatures} disabled={loading || generatingFeatures || !formData.pname}>
                                    {generatingFeatures ? <><Loader2 className="h-3 w-3 animate-spin" />Generating…</> : <><Sparkles className="h-3 w-3 text-purple-500" />AI Generate</>}
                                </Button>
                            </div>

                            {features.length === 0 ? (
                                <p className="text-sm text-muted-foreground text-center py-8 bg-muted/30 rounded-lg">
                                    No specifications yet — use AI Generate or add a section below.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {/* Group features by section */}
                                    {Array.from(new Set(features.map(f => f.section || 'General'))).map(section => {
                                        const sectionFeatures = features
                                            .map((f, idx) => ({ ...f, _idx: idx }))
                                            .filter(f => (f.section || 'General') === section);
                                        const isCollapsed = collapsedSections.has(section);
                                        return (
                                            <div key={section} className="border rounded-lg overflow-hidden">
                                                {/* Section header */}
                                                <div
                                                    className="flex items-center justify-between bg-muted/40 hover:bg-muted/60 px-3 py-2 cursor-pointer select-none"
                                                    onClick={() => toggleSectionCollapse(section)}
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <ChevronDown className={`h-4 w-4 transition-transform text-muted-foreground ${isCollapsed ? '-rotate-90' : ''}`} />
                                                        <span className="font-semibold text-sm">{section}</span>
                                                        <Badge variant="secondary" className="text-xs h-4 px-1">{sectionFeatures.length}</Badge>
                                                    </div>
                                                    <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                                        <Button type="button" variant="ghost" size="sm"
                                                            className="h-6 px-2 text-xs gap-1"
                                                            onClick={() => addRowToSection(section)}
                                                            disabled={loading}>
                                                            <Plus className="h-3 w-3" />Add row
                                                        </Button>
                                                        <Button type="button" variant="ghost" size="sm"
                                                            className="h-6 w-6 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                                                            onClick={() => deleteSection(section)}
                                                            disabled={loading}>
                                                            <X className="h-3 w-3" />
                                                        </Button>
                                                    </div>
                                                </div>
                                                {/* Feature rows */}
                                                {!isCollapsed && (
                                                    <div className="p-3 space-y-2">
                                                        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 text-xs text-muted-foreground font-medium px-1">
                                                            <span>Specification</span><span>Value</span><span />
                                                        </div>
                                                        {sectionFeatures.map(({ _idx }) => (
                                                            <div key={_idx} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                                                                <Input
                                                                    placeholder="e.g., Resolution"
                                                                    value={features[_idx].feature_name}
                                                                    onChange={e => setFeatures(prev => prev.map((x, j) => j === _idx ? { ...x, feature_name: e.target.value } : x))}
                                                                    disabled={loading} className="h-8 text-sm" />
                                                                <Input
                                                                    placeholder="e.g., 50 MP"
                                                                    value={features[_idx].feature_value}
                                                                    onChange={e => setFeatures(prev => prev.map((x, j) => j === _idx ? { ...x, feature_value: e.target.value } : x))}
                                                                    disabled={loading} className="h-8 text-sm" />
                                                                <Button type="button" variant="ghost" size="sm"
                                                                    className="h-8 w-8 p-0 text-red-400 hover:text-red-600 hover:bg-red-50"
                                                                    onClick={() => setFeatures(prev => prev.filter((_, j) => j !== _idx))}
                                                                    disabled={loading}>
                                                                    <X className="h-3 w-3" />
                                                                </Button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Add new section */}
                            <div className="flex items-center gap-2 mt-4 pt-4 border-t">
                                <Input
                                    placeholder="New section name (e.g., Battery)"
                                    value={newSectionName}
                                    onChange={e => setNewSectionName(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addNewSection())}
                                    className="h-8 text-sm"
                                    disabled={loading}
                                />
                                <Button type="button" variant="outline" size="sm" className="h-8 gap-1 text-xs whitespace-nowrap"
                                    onClick={addNewSection} disabled={loading || !newSectionName.trim()}>
                                    <Plus className="h-3 w-3" />Add Section
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* ════════════════════════════════════════════════════ */}
                {/* RIGHT — sidebar (1/3)                               */}
                {/* ════════════════════════════════════════════════════ */}
                <div className="space-y-5">

                    {/* ── Thumbnail image ─────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <div className="flex items-center justify-between mb-3">
                                <Label className="text-sm font-semibold">Thumbnail <span className="text-red-500">*</span></Label>
                                <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs text-blue-600 hover:text-blue-700"
                                    onClick={handleGenerateImage} disabled={loading || generatingImage || !formData.pname}>
                                    {generatingImage ? <><Loader2 className="h-3 w-3 animate-spin" />Generating…</> : <><Sparkles className="h-3 w-3" />AI Generate</>}
                                </Button>
                            </div>

                            {thumbnailPreview ? (
                                <div className="relative group">
                                    <img src={thumbnailPreview} alt="Thumbnail"
                                        className="w-full aspect-square object-cover rounded-lg border" />
                                    <button type="button"
                                        className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                        onClick={() => { setThumbnailPreview(''); setThumbnailFile(null); setFormData(p => ({ ...p, ai_generated_image: '' })); }}>
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            ) : (
                                <div
                                    className="border-2 border-dashed border-gray-300 rounded-lg aspect-square flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-colors"
                                    onClick={() => thumbnailInputRef.current?.click()}
                                    onDragOver={e => e.preventDefault()}
                                    onDrop={handleThumbnailDrop}
                                >
                                    <ImagePlus className="h-8 w-8 text-muted-foreground" />
                                    <p className="text-sm text-muted-foreground text-center px-4">Click or drag & drop<br /><span className="text-xs">PNG, JPG, WEBP up to 2MB</span></p>
                                </div>
                            )}
                            <input ref={thumbnailInputRef} type="file" accept="image/*" className="hidden" onChange={handleThumbnailChange} />
                            {!thumbnailPreview && (
                                <Button type="button" variant="outline" size="sm" className="mt-2 w-full gap-2 text-xs"
                                    onClick={() => thumbnailInputRef.current?.click()}>
                                    <Upload className="h-3.5 w-3.5" />Upload Image
                                </Button>
                            )}
                            {errors.pimg && <p className="text-xs text-red-500 mt-1">{errors.pimg}</p>}
                        </CardContent>
                    </Card>

                    {/* ── Gallery images ──────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <div className="flex items-center justify-between mb-3">
                                <Label className="text-sm font-semibold">Gallery</Label>
                                <div className="flex items-center gap-1.5">
                                    <Select value={galleryCount} onValueChange={setGalleryCount} disabled={loading || generatingGallery}>
                                        <SelectTrigger className="h-7 w-14 text-xs"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="1">1</SelectItem>
                                            <SelectItem value="2">2</SelectItem>
                                            <SelectItem value="3">3</SelectItem>
                                            <SelectItem value="4">4</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs text-blue-600 hover:text-blue-700"
                                        onClick={handleGenerateGallery} disabled={loading || generatingGallery || !formData.pname}>
                                        {generatingGallery ? <><Loader2 className="h-3 w-3 animate-spin" />…</> : <><Sparkles className="h-3 w-3" />AI</>}
                                    </Button>
                                </div>
                            </div>

                            {imagePreviews.length > 0 && (
                                <div className="grid grid-cols-3 gap-2 mb-3">
                                    {imagePreviews.map((src, i) => (
                                        <div key={i} className="relative group aspect-square">
                                            <img src={src} className="w-full h-full object-cover rounded border" alt="" />
                                            <button type="button"
                                                className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                                                onClick={() => removeGalleryImage(i)}>
                                                <X className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div
                                className="border-2 border-dashed border-gray-200 rounded-lg p-3 flex flex-col items-center gap-1 cursor-pointer hover:border-primary/60 hover:bg-primary/5 transition-colors"
                                onClick={() => galleryInputRef.current?.click()}
                                onDragOver={e => e.preventDefault()}
                                onDrop={handleGalleryDrop}
                            >
                                <Plus className="h-5 w-5 text-muted-foreground" />
                                <p className="text-xs text-muted-foreground">Add more images</p>
                            </div>
                            <input ref={galleryInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handleGalleryChange} />
                        </CardContent>
                    </Card>

                    {/* ── Organisation ────────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <SectionHeading icon={<Package className="h-4 w-4" />}>Organisation</SectionHeading>
                            <div className="space-y-3">
                                <div className="grid gap-1.5">
                                    <Label>Category <span className="text-red-500">*</span></Label>
                                    <Select value={formData.cid} onValueChange={v => handleChange('cid', v)} disabled={loading}>
                                        <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                                        <SelectContent>
                                            {categories.map(c => <SelectItem key={c.id} value={c.id.toString()}>{c.catname}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                    {errors.cid && <p className="text-xs text-red-500">{errors.cid}</p>}
                                </div>
                                <div className="grid gap-1.5">
                                    <Label>Subcategory <span className="text-red-500">*</span></Label>
                                    <Select value={formData.sid} onValueChange={v => handleChange('sid', v)} disabled={loading || !formData.cid}>
                                        <SelectTrigger><SelectValue placeholder={formData.cid ? 'Select subcategory' : 'Select category first'} /></SelectTrigger>
                                        <SelectContent>
                                            {filteredSubcategories.map(s => <SelectItem key={s.id} value={s.id.toString()}>{s.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                    {errors.sid && <p className="text-xs text-red-500">{errors.sid}</p>}
                                </div>
                                <div className="grid gap-1.5">
                                    <Label>Brand</Label>
                                    <Select value={formData.brand_id} onValueChange={v => handleChange('brand_id', v)} disabled={loading}>
                                        <SelectTrigger><SelectValue placeholder="No Brand" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">No Brand</SelectItem>
                                            {brands.map(b => <SelectItem key={b.id} value={b.id.toString()}>{b.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── Publishing ──────────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <SectionHeading icon={<ChevronRight className="h-4 w-4" />}>Publishing</SectionHeading>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="grid gap-1.5">
                                    <Label>Status</Label>
                                    <Select value={formData.status} onValueChange={v => handleChange('status', v)} disabled={loading}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="1">Active</SelectItem>
                                            <SelectItem value="0">Inactive</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid gap-1.5">
                                    <Label>Featured</Label>
                                    <Select value={formData.featured} onValueChange={v => handleChange('featured', v)} disabled={loading}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="1">Yes</SelectItem>
                                            <SelectItem value="0">No</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── Barcode & SKU ────────────────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <SectionHeading icon={<Tag className="h-4 w-4" />}>Barcode & SKU</SectionHeading>
                            <div className="space-y-3">
                                <div className="grid gap-1.5">
                                    <Label>Barcode</Label>
                                    <Input value={formData.Barcode} onChange={e => handleChange('Barcode', e.target.value)}
                                        placeholder="Auto-generated if blank" disabled={loading} />
                                    {errors.Barcode && <p className="text-xs text-red-500">{errors.Barcode}</p>}
                                </div>
                                <div className="grid gap-1.5">
                                    <Label>SKU</Label>
                                    <Input value={formData.sku} onChange={e => handleChange('sku', e.target.value)}
                                        placeholder="e.g., SKU-000001 (optional)" disabled={loading} />
                                    {errors.sku && <p className="text-xs text-red-500">{errors.sku}</p>}
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* ── Delivery Restrictions ──────────────────────── */}
                    <Card>
                        <CardContent className="pt-5">
                            <SectionHeading icon={<MapPin className="h-4 w-4" />}>Delivery Restrictions</SectionHeading>
                            <ProductDeliveryRestrictionsPanel
                                ref={restrictionsRef}
                                disabled={loading}
                            />
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* ── Bottom save bar (mobile) ───────────────────────────── */}
            <div className="mt-6 flex justify-end gap-3 border-t pt-4 lg:hidden">
                <Button type="button" variant="outline" onClick={() => router.visit('/admin/products')} disabled={loading}>
                    Discard
                </Button>
                <Button type="submit" disabled={loading} className="min-w-[120px]">
                    {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : 'Save Product'}
                </Button>
            </div>
        </form>
    );
}
