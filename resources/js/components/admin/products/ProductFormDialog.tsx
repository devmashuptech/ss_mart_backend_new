import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import axios from 'axios';
import { Loader2, Plus, X, Sparkles, Layers, ChevronDown, MapPin } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import ProductVariantsPanel from './ProductVariantsPanel';
import ProductDeliveryRestrictionsPanel, {
    type ProductDeliveryRestrictionsPanelRef,
} from './ProductDeliveryRestrictionsPanel';

interface ProductFeature {
    id?: number;
    feature_name: string;
    feature_value: string;
    section?: string;
    sort_order: number;
}

interface Product {
    id: number;
    pname: string;
    sname: string;
    cid: number;
    sid: number;
    psdesc: string;
    pgms: string;
    shipping_weight_grams?: number;
    unit: string;
    pprice: string;
    sprice: string;
    status: number;
    stock: string;
    min_order_qty?: number | string | null;
    max_order_qty?: number | string | null;
    pimg: string;
    discount: number;
    tax_percentage?: number;
    hsn_code?: string | null;
    featured: number;
    Barcode: string;
    sku?: string | null;
    prel?: string;
    brand_id?: number | null;
    is_weight_based?: number;
    weight_unit?: string | null;
    price_per_unit?: number | null;
}

interface Brand {
    id: number;
    name: string;
}

interface GstRate {
    id: number;
    name: string;
    rate: number;
    cgst: number;
    sgst: number;
    igst: number;
}

interface Category {
    id: number;
    catname: string;
}

interface Subcategory {
    id: number;
    cat_id: number;
    name: string;
}

interface ProductFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    product: Product | null;
    categories: Category[];
    subcategories: Subcategory[];
    brands: Brand[];
    gstRates: GstRate[];
    onSuccess: (product: Product, isNew: boolean) => void;
    mode?: 'dialog' | 'page';
}

const PRODUCT_UNITS = [
    // Weight
    { value: 'mg', label: 'mg – Milligram' },
    { value: 'g', label: 'g – Gram' },
    { value: 'kg', label: 'kg – Kilogram' },
    { value: 'ton', label: 'ton – Metric Ton' },
    // Volume
    { value: 'mL', label: 'mL – Milliliter' },
    { value: 'L', label: 'L – Liter' },
    // Count / Packaging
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
    // Dimensions
    { value: 'mm', label: 'mm – Millimeter' },
    { value: 'cm', label: 'cm – Centimeter' },
    { value: 'm', label: 'm – Meter' },
    // General
    { value: 'unit', label: 'unit – Unit' },
] as const;

export default function ProductFormDialog({
    open,
    onOpenChange,
    product,
    categories,
    subcategories,
    brands,
    gstRates,
    onSuccess,
    mode,
}: ProductFormDialogProps) {
    const [formData, setFormData] = useState({
        pname: product?.pname || '',
        sname: product?.sname || '',
        cid: product?.cid?.toString() || '',
        sid: product?.sid?.toString() || '',
        psdesc: product?.psdesc || '',
        pgms: product?.pgms || '',
        shipping_weight_grams: product?.shipping_weight_grams?.toString() || '0',
        unit: product?.unit || 'g',
        pprice: product?.pprice || '',
        sprice: product?.sprice || '',
        stock: product?.stock || '',
        min_order_qty: product?.min_order_qty?.toString() || '',
        max_order_qty: product?.max_order_qty?.toString() || '',
        discount: product?.discount?.toString() || '0',
        tax_percentage: String(parseInt(String(product?.tax_percentage ?? 0), 10)),
        hsn_code: product?.hsn_code || '',
        featured: product?.featured?.toString() || '0',
        status: product?.status?.toString() || '1',
        Barcode: product?.Barcode || '',
        prel: product?.prel || '',
        ai_generated_image: '',
        brand_id: product?.brand_id?.toString() || 'none',
        is_weight_based: product?.is_weight_based === 1 ? '1' : '0',
        weight_unit: product?.weight_unit || 'kg',
        price_per_unit: product?.price_per_unit?.toString() || '',
        sku: product?.sku || '',
    });
    const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
    const [thumbnailPreview, setThumbnailPreview] = useState<string>('');
    const [imageFiles, setImageFiles] = useState<File[]>([]);
    const [imagePreviews, setImagePreviews] = useState<string[]>([]);
    const [existingImages, setExistingImages] = useState<any[]>([]);
    const restrictionsRef = useRef<ProductDeliveryRestrictionsPanelRef>(null);
    const [deletedImageIds, setDeletedImageIds] = useState<number[]>([]);
    const [loading, setLoading] = useState(false);
    const [generatingDescription, setGeneratingDescription] = useState(false);
    const [generatingImage, setGeneratingImage] = useState(false);
    const [generatingGalleryImages, setGeneratingGalleryImages] = useState(false);
    const [galleryImageCount, setGalleryImageCount] = useState('2');
    const [features, setFeatures] = useState<ProductFeature[]>([]);
    const [generatingFeatures, setGeneratingFeatures] = useState(false);
    const [collapsedSections, setCollapsedSections] = useState<Set<string>>(new Set());
    const [newSectionName, setNewSectionName] = useState('');
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Filter subcategories based on selected category
    const filteredSubcategories = subcategories.filter(
        (sub) => sub.cat_id.toString() === formData.cid
    );

    // Update form data when product changes
    useEffect(() => {
        if (product) {
            setFormData({
                pname: product.pname,
                sname: product.sname,
                cid: product.cid.toString(),
                sid: product.sid.toString(),
                psdesc: product.psdesc,
                pgms: product.pgms,
                shipping_weight_grams: product.shipping_weight_grams?.toString() || '0',
                unit: product.unit || 'g',
                pprice: product.pprice,
                sprice: product.sprice,
                stock: product.stock,
                min_order_qty: product.min_order_qty?.toString() || '',
                max_order_qty: product.max_order_qty?.toString() || '',
                discount: product.discount.toString(),
                tax_percentage: String(parseInt(String(product.tax_percentage ?? 0), 10)),
                hsn_code: product.hsn_code || '',
                featured: product.featured?.toString() ?? '0',
                status: product.status.toString(),
                Barcode: product.Barcode,
                prel: product.prel || '',
                ai_generated_image: '',
                brand_id: product.brand_id?.toString() || 'none',
                is_weight_based: product.is_weight_based === 1 ? '1' : '0',
                weight_unit: product.weight_unit || 'kg',
                price_per_unit: product.price_per_unit?.toString() || '',
                sku: product.sku || '',
            });
            setThumbnailFile(null);
            setThumbnailPreview(product.pimg || '');
            setImageFiles([]);
            setImagePreviews([]);
            setDeletedImageIds([]);
            // Load existing gallery images and features
            if (product.id) {
                axios.get(`/admin/products/${product.id}/images`)
                    .then(response => {
                        setExistingImages(response.data);
                    })
                    .catch(error => {
                        console.error('Error loading images:', error);
                    });

                axios.get(`/admin/products/${product.id}/features`)
                    .then(response => {
                        setFeatures(response.data);
                    })
                    .catch(error => {
                        console.error('Error loading features:', error);
                    });
            }
        } else {
            setFormData({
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
            setThumbnailFile(null);
            setThumbnailPreview('');
            setImageFiles([]);
            setImagePreviews([]);
            setExistingImages([]);
            setDeletedImageIds([]);
            setFeatures([]);
        }
        setErrors({});
    }, [product, open]);

    const handleChange = (field: string, value: string) => {
        setFormData((prev) => {
            const newData = { ...prev, [field]: value };
            // Reset subcategory if category changes
            if (field === 'cid') {
                newData.sid = '';
            }
            // When enabling weight-based pricing, auto-fill pgms/unit/stock with sensible defaults
            if (field === 'is_weight_based' && value === '1') {
                if (!newData.pgms) newData.pgms = '1';
                if (!newData.unit) newData.unit = 'kg';
                if (!newData.stock) newData.stock = '9999';
            }
            // Auto-calculate discount % from MRP and selling price
            if (field === 'pprice' || field === 'sprice') {
                const mrp = parseFloat(field === 'pprice' ? value : newData.pprice);
                const sp = parseFloat(field === 'sprice' ? value : newData.sprice);
                if (mrp > 0 && sp >= 0 && sp < mrp) {
                    newData.discount = String(Math.round(((mrp - sp) / mrp) * 100));
                } else {
                    newData.discount = '0';
                }
            }
            return newData;
        });
        // Clear error for this field
        if (errors[field]) {
            setErrors((prev) => {
                const newErrors = { ...prev };
                delete newErrors[field];
                return newErrors;
            });
        }
    };

    const handleThumbnailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setThumbnailFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setThumbnailPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
            // Clear error
            if (errors.pimg) {
                setErrors((prev) => {
                    const newErrors = { ...prev };
                    delete newErrors.pimg;
                    return newErrors;
                });
            }
        }
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length > 0) {
            setImageFiles(prevFiles => [...prevFiles, ...files]);

            // Create previews
            files.forEach(file => {
                const reader = new FileReader();
                reader.onloadend = () => {
                    setImagePreviews(prev => [...prev, reader.result as string]);
                };
                reader.readAsDataURL(file);
            });

            // Clear error
            if (errors.images) {
                setErrors((prev) => {
                    const newErrors = { ...prev };
                    delete newErrors.images;
                    return newErrors;
                });
            }
        }
    };

    const handleRemoveNewImage = (index: number) => {
        setImageFiles(prev => prev.filter((_, i) => i !== index));
        setImagePreviews(prev => prev.filter((_, i) => i !== index));
    };

    const handleRemoveExistingImage = (imageId: number) => {
        setDeletedImageIds(prev => [...prev, imageId]);
        setExistingImages(prev => prev.filter(img => img.id !== imageId));
    };

    const handleGenerateDescription = async () => {
        if (!formData.pname) {
            toast.error('Please enter a product name first');
            return;
        }

        setGeneratingDescription(true);
        try {
            const response = await axios.post('/admin/products/generate-description', {
                pname: formData.pname,
                sname: formData.sname,
                category_id: formData.cid,
                subcategory_id: formData.sid,
                pgms: formData.pgms,
                unit: formData.unit,
            });

            if (response.data.description) {
                setFormData(prev => ({ ...prev, psdesc: response.data.description }));
                toast.success('Description generated successfully!');
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to generate description');
        } finally {
            setGeneratingDescription(false);
        }
    };

    const handleGenerateImage = async () => {
        if (!formData.pname) {
            toast.error('Please enter a product name first');
            return;
        }

        setGeneratingImage(true);
        try {
            const response = await axios.post('/admin/products/generate-image', {
                pname: formData.pname,
                sname: formData.sname,
                category_id: formData.cid,
                subcategory_id: formData.sid,
            });

            if (response.data.image_url) {
                setThumbnailPreview(response.data.image_url);
                // Create a marker that this is an AI-generated image URL (not a File object)
                setThumbnailFile(null);
                // Store the URL in formData so we can handle it in submit
                setFormData(prev => ({ ...prev, ai_generated_image: response.data.image_url }));
                toast.success('Image generated and uploaded successfully!');
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to generate image');
        } finally {
            setGeneratingImage(false);
        }
    };

    const handleGenerateGalleryImages = async () => {
        if (!formData.pname) {
            toast.error('Product name is required to generate images');
            return;
        }

        const count = parseInt(galleryImageCount);
        setGeneratingGalleryImages(true);
        try {
            const response = await axios.post('/admin/products/generate-gallery-images', {
                pname: formData.pname,
                sname: formData.sname,
                category_id: formData.cid,
                subcategory_id: formData.sid,
                count: count,
            });

            if (response.data.image_urls && response.data.image_urls.length > 0) {
                // Add the generated images to previews
                setImagePreviews(prev => [...prev, ...response.data.image_urls]);
                toast.success(`${response.data.image_urls.length} gallery images generated successfully!`);
            }
        } catch (error: any) {
            console.error('Gallery images generation error:', error);
            toast.error(error.response?.data?.message || 'Failed to generate gallery images');
        } finally {
            setGeneratingGalleryImages(false);
        }
    };

    const handleAddFeature = () => {
        setFeatures(prev => [...prev, {
            feature_name: '',
            feature_value: '',
            section: 'General',
            sort_order: prev.length,
        }]);
    };

    const handleGenerateFeatures = async () => {
        if (!formData.pname) {
            toast.error('Please enter a product name first');
            return;
        }

        setGeneratingFeatures(true);
        try {
            const response = await axios.post('/admin/products/generate-features', {
                pname: formData.pname,
                sname: formData.sname,
                category_id: formData.cid,
                subcategory_id: formData.sid,
                pgms: formData.pgms,
                unit: formData.unit,
            });

            if (response.data.features && Array.isArray(response.data.features)) {
                setFeatures(response.data.features.map((f: any, i: number) => ({
                    feature_name: f.feature_name,
                    feature_value: f.feature_value,
                    section: f.section || 'General',
                    sort_order: i,
                })));
                setCollapsedSections(new Set());
                toast.success('Features generated successfully!');
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to generate features');
        } finally {
            setGeneratingFeatures(false);
        }
    };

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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        try {
            const data = new FormData();
            data.append('pname', formData.pname);
            data.append('sname', formData.sname);
            data.append('cid', formData.cid);
            data.append('sid', formData.sid);
            data.append('psdesc', formData.psdesc);
            data.append('pgms', formData.pgms);
            data.append('unit', formData.unit);
            data.append('pprice', formData.pprice);
            data.append('sprice', formData.sprice);
            data.append('stock', formData.stock);
            data.append('min_order_qty', formData.min_order_qty);
            data.append('max_order_qty', formData.max_order_qty);
            data.append('discount', formData.discount);
            data.append('tax_percentage', formData.tax_percentage);
            if (formData.hsn_code) data.append('hsn_code', formData.hsn_code);
            data.append('featured', formData.featured);
            data.append('status', formData.status);
            data.append('Barcode', formData.Barcode);
            if (formData.sku) data.append('sku', formData.sku);
            data.append('prel', formData.prel);
            if (formData.brand_id && formData.brand_id !== 'none') data.append('brand_id', formData.brand_id);
            data.append('is_weight_based', formData.is_weight_based);
            if (formData.is_weight_based === '1') {
                data.append('weight_unit', formData.weight_unit);
                data.append('price_per_unit', formData.price_per_unit);
            }

            // Append thumbnail image
            if (thumbnailFile) {
                data.append('pimg', thumbnailFile);
            } else if (formData.ai_generated_image) {
                // If we have an AI-generated image URL, send it
                data.append('ai_image_url', formData.ai_generated_image);
            }

            // Append gallery images
            imageFiles.forEach((file) => {
                data.append('images[]', file);
            });

            // Append AI-generated gallery image URLs
            const galleryUrls = imagePreviews.filter(preview => preview.startsWith('http'));
            if (galleryUrls.length > 0) {
                data.append('gallery_image_urls', JSON.stringify(galleryUrls));
            }

            // Append deleted image IDs
            if (product) {
                deletedImageIds.forEach((id) => {
                    data.append('deleted_images[]', id.toString());
                });
                // Add _method for Laravel PUT request with FormData
                data.append('_method', 'PUT');
            }

            // Append features
            if (features.length > 0) {
                data.append('features', JSON.stringify(features));
            }

            const response = product
                ? await axios.post(`/admin/products/${product.id}`, data, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                })
                : await axios.post('/admin/products', data, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });

            if (response.data.type === 'success') {
                if (mode === 'page') {
                    toast.success(product ? 'Product updated successfully!' : 'Product created successfully!');
                    router.visit('/admin/products');
                } else {
                    onSuccess(response.data.data, !product);
                    onOpenChange(false);
                }
            }
        } catch (error: any) {
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
                const firstError = Object.values(error.response.data.errors)[0];
                if (Array.isArray(firstError)) {
                    toast.error(firstError[0] as string);
                } else {
                    toast.error(firstError as string);
                }
            } else {
                const errorMessage = error.response?.data?.message || 'An error occurred';
                setErrors({
                    general: errorMessage,
                });
                toast.error(errorMessage);
            }
        } finally {
            setLoading(false);
        }
    };

    const inner = (
        <Tabs defaultValue="details">
            {product && (
                <TabsList className="mb-2">
                    <TabsTrigger value="details">Details</TabsTrigger>
                    <TabsTrigger value="delivery">
                        <MapPin className="h-3.5 w-3.5 mr-1" />
                        Delivery
                    </TabsTrigger>
                    <TabsTrigger value="variants">
                        <Layers className="h-3.5 w-3.5 mr-1" />
                        Variants
                    </TabsTrigger>
                </TabsList>
            )}

            <TabsContent value="details">
                <form onSubmit={handleSubmit}>
                    <div className="grid gap-4 py-4">
                        {errors.general && (
                            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                                {errors.general}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4 items-start">
                            <div className="grid gap-2">
                                <Label htmlFor="pname">
                                    Product Name <span className="text-red-500">*</span>
                                </Label>
                                <Input
                                    id="pname"
                                    value={formData.pname}
                                    onChange={(e) => handleChange('pname', e.target.value)}
                                    placeholder="e.g., iPhone 14 Pro"
                                    disabled={loading}
                                />
                                {errors.pname && (
                                    <p className="text-sm text-red-500">{errors.pname}</p>
                                )}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="sname">
                                    Short Name <span className="text-red-500">*</span>
                                </Label>
                                <Input
                                    id="sname"
                                    value={formData.sname}
                                    onChange={(e) => handleChange('sname', e.target.value)}
                                    placeholder="e.g., iPhone 14"
                                    disabled={loading}
                                />
                                {errors.sname && (
                                    <p className="text-sm text-red-500">{errors.sname}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4 items-start">
                            <div className="grid gap-2">
                                <Label htmlFor="cid">
                                    Category <span className="text-red-500">*</span>
                                </Label>
                                <Select
                                    value={formData.cid}
                                    onValueChange={(value) => handleChange('cid', value)}
                                    disabled={loading}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {categories.map((cat) => (
                                            <SelectItem key={cat.id} value={cat.id.toString()}>
                                                {cat.catname}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.cid && <p className="text-sm text-red-500">{errors.cid}</p>}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="sid">
                                    Subcategory <span className="text-red-500">*</span>
                                </Label>
                                <Select
                                    value={formData.sid}
                                    onValueChange={(value) => handleChange('sid', value)}
                                    disabled={loading || !formData.cid}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select subcategory" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {filteredSubcategories.map((sub) => (
                                            <SelectItem key={sub.id} value={sub.id.toString()}>
                                                {sub.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.sid && <p className="text-sm text-red-500">{errors.sid}</p>}
                            </div>
                        </div>

                        {/* Brand */}
                        <div className="grid gap-2">
                            <Label htmlFor="brand_id">Brand</Label>
                            <Select
                                value={formData.brand_id}
                                onValueChange={(value) => handleChange('brand_id', value)}
                                disabled={loading}
                            >
                                <SelectTrigger id="brand_id">
                                    <SelectValue placeholder="Select brand (optional)" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="none">No Brand</SelectItem>
                                    {brands.map((brand) => (
                                        <SelectItem key={brand.id} value={brand.id.toString()}>
                                            {brand.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Main Thumbnail Image */}
                        <div className="grid gap-2 border-2 border-blue-300 rounded-lg p-4 bg-blue-50">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="pimg" className="text-base font-semibold">
                                    🖼️ Main Product Image (Thumbnail) {!product && <span className="text-red-500">*</span>}
                                </Label>
                                <button
                                    type="button"
                                    onClick={handleGenerateImage}
                                    disabled={loading || generatingImage || !formData.pname}
                                    className="text-sm text-blue-600 hover:text-blue-800 font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                >
                                    {generatingImage ? (
                                        <>
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                            Generating...
                                        </>
                                    ) : (
                                        <>
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                                            </svg>
                                            AI Generate
                                        </>
                                    )}
                                </button>
                            </div>
                            <p className="text-sm text-gray-500 mb-2">
                                This image will be used as the main thumbnail in product listings and cards.
                            </p>
                            <Input
                                id="pimg"
                                type="file"
                                accept="image/*"
                                onChange={handleThumbnailChange}
                                disabled={loading || generatingImage}
                                className="cursor-pointer"
                            />
                            {errors.pimg && <p className="text-sm text-red-500">{errors.pimg}</p>}
                            {thumbnailPreview && (
                                <div className="mt-2">
                                    <img
                                        src={thumbnailPreview}
                                        alt="Thumbnail Preview"
                                        className="w-32 h-32 object-cover rounded border-2 border-blue-500"
                                    />
                                </div>
                            )}
                        </div>

                        {/* Additional Gallery Images */}
                        <div className="grid gap-2 border-2 border-dashed border-gray-300 rounded-lg p-4 bg-gray-50">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="images" className="text-base font-semibold">
                                    📸 Additional Gallery Images (Optional)
                                </Label>
                                <div className="flex items-center gap-2">
                                    <Select
                                        value={galleryImageCount}
                                        onValueChange={setGalleryImageCount}
                                        disabled={loading || generatingGalleryImages}
                                    >
                                        <SelectTrigger className="w-20 h-8 text-xs">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="1">1</SelectItem>
                                            <SelectItem value="2">2</SelectItem>
                                            <SelectItem value="3">3</SelectItem>
                                            <SelectItem value="4">4</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <button
                                        type="button"
                                        onClick={handleGenerateGalleryImages}
                                        disabled={loading || generatingGalleryImages || !formData.pname}
                                        className="text-sm text-blue-600 hover:text-blue-800 font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 whitespace-nowrap"
                                    >
                                        {generatingGalleryImages ? (
                                            <>
                                                <Loader2 className="h-3 w-3 animate-spin" />
                                                Generating...
                                            </>
                                        ) : (
                                            <>
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                                    <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                                                </svg>
                                                AI Generate
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                            <p className="text-sm text-gray-500 mb-2">
                                Upload additional product images for the gallery. Customers can view these in the product details.
                            </p>
                            <Input
                                id="images"
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={handleImageChange}
                                disabled={loading || generatingGalleryImages}
                                className="cursor-pointer"
                            />
                            {errors.images && <p className="text-sm text-red-500">{errors.images}</p>}

                            {/* Existing Gallery Images */}
                            {existingImages.length > 0 && (
                                <div className="mt-2">
                                    <p className="text-sm font-medium mb-2">Existing Gallery Images:</p>
                                    <div className="grid grid-cols-4 gap-2">
                                        {existingImages.map((image) => (
                                            <div key={image.id} className="relative group">
                                                <img
                                                    src={image.image_path}
                                                    alt="Product"
                                                    className="w-full h-24 object-cover rounded border"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveExistingImage(image.id)}
                                                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    disabled={loading}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                                    </svg>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* New Gallery Image Previews */}
                            {imagePreviews.length > 0 && (
                                <div className="mt-2">
                                    <p className="text-sm font-medium mb-2">New Gallery Images:</p>
                                    <div className="grid grid-cols-4 gap-2">
                                        {imagePreviews.map((preview, index) => (
                                            <div key={index} className="relative group">
                                                <img
                                                    src={preview}
                                                    alt={`Preview ${index + 1}`}
                                                    className="w-full h-24 object-cover rounded border"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveNewImage(index)}
                                                    className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    disabled={loading}
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                                    </svg>
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="psdesc">
                                    Description <span className="text-red-500">*</span>
                                </Label>
                                <button
                                    type="button"
                                    onClick={handleGenerateDescription}
                                    disabled={loading || generatingDescription || !formData.pname}
                                    className="text-sm text-blue-600 hover:text-blue-800 font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
                                >
                                    {generatingDescription ? (
                                        <>
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                            Generating...
                                        </>
                                    ) : (
                                        <>
                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                                                <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                                            </svg>
                                            Auto Generate
                                        </>
                                    )}
                                </button>
                            </div>
                            <Textarea
                                id="psdesc"
                                value={formData.psdesc}
                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => handleChange('psdesc', e.target.value)}
                                placeholder="Product description..."
                                disabled={loading || generatingDescription}
                                rows={3}
                            />
                            {errors.psdesc && (
                                <p className="text-sm text-red-500">{errors.psdesc}</p>
                            )}
                        </div>

                        {/* ── Pricing Mode toggle ───────────────────────────── */}
                        <div className="border rounded-lg p-4 bg-amber-50/50">
                            <div className="flex items-center gap-3">
                                <input
                                    type="checkbox"
                                    id="is_weight_based"
                                    checked={formData.is_weight_based === '1'}
                                    onChange={(e) => handleChange('is_weight_based', e.target.checked ? '1' : '0')}
                                    disabled={loading}
                                    className="h-4 w-4 rounded border-gray-300"
                                />
                                <Label htmlFor="is_weight_based" className="font-medium cursor-pointer">
                                    Weight-Based Pricing
                                </Label>
                                <span className="text-xs text-muted-foreground">(e.g. vegetables sold per kg)</span>
                            </div>
                        </div>

                        {/* ── Weight-based fields (shown only when toggle is ON) ── */}
                        {formData.is_weight_based === '1' && (
                            <div className="grid grid-cols-2 gap-4 items-start">
                                <div className="grid gap-2">
                                    <Label htmlFor="weight_unit">
                                        Unit <span className="text-red-500">*</span>
                                    </Label>
                                    <Select
                                        value={formData.weight_unit}
                                        onValueChange={(value) => handleChange('weight_unit', value)}
                                        disabled={loading}
                                    >
                                        <SelectTrigger id="weight_unit">
                                            <SelectValue placeholder="Select unit" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="g">g – Gram</SelectItem>
                                            <SelectItem value="kg">kg – Kilogram</SelectItem>
                                            <SelectItem value="ml">ml – Millilitre</SelectItem>
                                            <SelectItem value="L">L – Litre</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    {errors.weight_unit && (
                                        <p className="text-sm text-red-500">{errors.weight_unit}</p>
                                    )}
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="price_per_unit">
                                        Price per unit (₹) <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        id="price_per_unit"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        value={formData.price_per_unit}
                                        onChange={(e) => handleChange('price_per_unit', e.target.value)}
                                        placeholder="e.g. 80.00"
                                        disabled={loading}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Per {formData.weight_unit || 'unit'} — customer enters quantity, total is auto-calculated.
                                    </p>
                                    {errors.price_per_unit && (
                                        <p className="text-sm text-red-500">{errors.price_per_unit}</p>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ── Standard pack descriptor (shown only when toggle is OFF) ── */}
                        {formData.is_weight_based !== '1' && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-3 gap-4 items-start">
                                    <div className="grid gap-2">
                                        <Label htmlFor="pgms">
                                            Quantity <span className="text-red-500">*</span>
                                        </Label>
                                        <Input
                                            id="pgms"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={formData.pgms}
                                            onChange={(e) => handleChange('pgms', e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="e.g., 500"
                                            disabled={loading}
                                        />
                                        <p className="text-xs text-muted-foreground">Numeric size (e.g. 500 for a 500 g pack)</p>
                                        {errors.pgms && (
                                            <p className="text-sm text-red-500">{errors.pgms}</p>
                                        )}
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="unit">
                                            Unit <span className="text-red-500">*</span>
                                        </Label>
                                        <Select
                                            value={formData.unit}
                                            onValueChange={(value) => handleChange('unit', value)}
                                            disabled={loading}
                                        >
                                            <SelectTrigger id="unit" className="w-full">
                                                <SelectValue placeholder="Unit" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {PRODUCT_UNITS.map((u) => (
                                                    <SelectItem key={u.value} value={u.value}>
                                                        {u.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        {errors.unit && (
                                            <p className="text-sm text-red-500">{errors.unit}</p>
                                        )}
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="stock">
                                            Stock <span className="text-red-500">*</span>
                                        </Label>
                                        <Input
                                            id="stock"
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={formData.stock}
                                            onChange={(e) => handleChange('stock', e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="e.g., 100"
                                            disabled={loading}
                                        />
                                        <p className="text-xs text-muted-foreground">Units available for sale</p>
                                        {errors.stock && (
                                            <p className="text-sm text-red-500">{errors.stock}</p>
                                        )}
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="min_order_qty">Min Qty / Order</Label>
                                        <Input
                                            id="min_order_qty"
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={formData.min_order_qty}
                                            onChange={(e) => handleChange('min_order_qty', e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="Store default"
                                            disabled={loading}
                                        />
                                        <p className="text-xs text-muted-foreground">Leave blank to use Order Settings default</p>
                                        {errors.min_order_qty && (
                                            <p className="text-sm text-red-500">{errors.min_order_qty}</p>
                                        )}
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="max_order_qty">Max Qty / Order</Label>
                                        <Input
                                            id="max_order_qty"
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={formData.max_order_qty}
                                            onChange={(e) => handleChange('max_order_qty', e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="Store default"
                                            disabled={loading}
                                        />
                                        <p className="text-xs text-muted-foreground">Leave blank to use Order Settings default</p>
                                        {errors.max_order_qty && (
                                            <p className="text-sm text-red-500">{errors.max_order_qty}</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── Shipping Weight ─────────────────────────────── */}
                        <div className="grid gap-2">
                            <Label htmlFor="shipping_weight_grams">
                                Shipping Weight (grams)
                            </Label>
                            <Input
                                id="shipping_weight_grams"
                                type="number"
                                min="0"
                                step="1"
                                value={formData.shipping_weight_grams}
                                onChange={(e) => handleChange('shipping_weight_grams', e.target.value.replace(/[^0-9]/g, ''))}
                                placeholder="e.g. 500"
                                disabled={loading}
                            />
                            <p className="text-xs text-muted-foreground">
                                Used for weight-based delivery charge calculation. Leave 0 if not applicable.
                            </p>
                            {errors.shipping_weight_grams && (
                                <p className="text-sm text-red-500">{errors.shipping_weight_grams}</p>
                            )}
                        </div>

                        {/* ── Pricing (standard products only) ─────────────── */}
                        {formData.is_weight_based !== '1' && (
                            <div className="grid grid-cols-3 gap-4 items-start">
                                <div className="grid gap-2">
                                    <Label htmlFor="pprice">
                                        Original Price (₹) <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        id="pprice"
                                        type="number"
                                        step="0.01"
                                        value={formData.pprice}
                                        onChange={(e) => handleChange('pprice', e.target.value)}
                                        placeholder="999.00"
                                        disabled={loading}
                                    />
                                    {errors.pprice && (
                                        <p className="text-sm text-red-500">{errors.pprice}</p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="sprice">
                                        Selling Price (₹) <span className="text-red-500">*</span>
                                    </Label>
                                    <Input
                                        id="sprice"
                                        type="number"
                                        step="0.01"
                                        value={formData.sprice}
                                        onChange={(e) => handleChange('sprice', e.target.value)}
                                        placeholder="899.00"
                                        disabled={loading}
                                    />
                                    {errors.sprice && (
                                        <p className="text-sm text-red-500">{errors.sprice}</p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="discount">Discount (%)</Label>
                                    <Input
                                        id="discount"
                                        type="number"
                                        min="0"
                                        max="100"
                                        value={formData.discount}
                                        readOnly
                                        className="bg-muted/50 cursor-default"
                                        placeholder="0"
                                        disabled={loading}
                                    />
                                    <p className="text-xs text-muted-foreground">Auto-calculated from MRP &amp; Selling Price.</p>
                                </div>
                            </div>
                        )}

                        {/* ── GST / Tax + HSN ──────────────────────────────── */}
                        <div className="grid grid-cols-2 gap-4 items-start">
                            <div className="grid gap-2">
                                <Label htmlFor="tax_percentage">GST / Tax Rate (%)</Label>
                                <Select
                                    value={formData.tax_percentage}
                                    onValueChange={(value) => handleChange('tax_percentage', value)}
                                    disabled={loading}
                                >
                                    <SelectTrigger id="tax_percentage">
                                        <SelectValue placeholder="Select tax slab" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {gstRates.map((g) => (
                                            <SelectItem key={g.id} value={String(parseFloat(String(g.rate)))}>
                                                {g.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.tax_percentage && (
                                    <p className="text-sm text-red-500">{errors.tax_percentage}</p>
                                )}
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="hsn_code">HSN Code</Label>
                                <Input
                                    id="hsn_code"
                                    value={formData.hsn_code || ''}
                                    onChange={(e) => handleChange('hsn_code', e.target.value)}
                                    placeholder="e.g. 6403, 0901"
                                    maxLength={20}
                                    disabled={loading}
                                />
                                {errors.hsn_code && (
                                    <p className="text-sm text-red-500">{errors.hsn_code}</p>
                                )}
                                <p className="text-xs text-muted-foreground">
                                    Harmonised System of Nomenclature code for GST.
                                </p>
                            </div>
                        </div>

                        {/* Barcode + SKU */}
                        <div className="grid grid-cols-2 gap-4 items-start">
                            <div className="grid gap-2">
                                <Label htmlFor="Barcode">
                                    Barcode {formData.is_weight_based !== '1' && <span className="text-red-500">*</span>}
                                </Label>
                                <Input
                                    id="Barcode"
                                    value={formData.Barcode}
                                    onChange={(e) => handleChange('Barcode', e.target.value)}
                                    placeholder={formData.is_weight_based === '1' ? 'Auto-generated if left blank' : 'e.g., 1234567890'}
                                    disabled={loading}
                                />
                                <p className="text-xs text-muted-foreground">
                                    {formData.is_weight_based === '1'
                                        ? 'Optional — a unique code is auto-assigned if left blank.'
                                        : 'Unique barcode for scanning. Leave blank to auto-generate.'}
                                </p>
                                {errors.Barcode && (
                                    <p className="text-sm text-red-500">{errors.Barcode}</p>
                                )}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="sku">SKU</Label>
                                <Input
                                    id="sku"
                                    value={formData.sku}
                                    onChange={(e) => handleChange('sku', e.target.value)}
                                    placeholder="e.g., SKU-000001 (optional)"
                                    disabled={loading}
                                />
                                <p className="text-xs text-muted-foreground">Leave blank to keep auto-generated value.</p>
                                {errors.sku && (
                                    <p className="text-sm text-red-500">{errors.sku}</p>
                                )}
                            </div>
                        </div>

                        {/* Featured + Status */}
                        <div className="grid grid-cols-2 gap-4 items-start">
                            <div className="grid gap-2">
                                <Label htmlFor="featured">Featured</Label>
                                <Select
                                    value={formData.featured}
                                    onValueChange={(value) => handleChange('featured', value)}
                                    disabled={loading}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">Yes</SelectItem>
                                        <SelectItem value="0">No</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="status">Status</Label>
                                <Select
                                    value={formData.status}
                                    onValueChange={(value) => handleChange('status', value)}
                                    disabled={loading}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">Active</SelectItem>
                                        <SelectItem value="0">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        {/* Product Features Section */}
                        <div className="grid gap-3 border-t pt-4">
                            <div className="flex items-center justify-between">
                                <Label className="text-base font-semibold">Product Features / Specifications</Label>
                                <div className="flex gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleGenerateFeatures}
                                        disabled={loading || generatingFeatures || !formData.pname}
                                        className="h-8"
                                    >
                                        {generatingFeatures ? (
                                            <><Loader2 className="h-4 w-4 mr-1 animate-spin" />Generating...</>
                                        ) : (
                                            <><Sparkles className="h-4 w-4 mr-1" />AI Generate</>
                                        )}
                                    </Button>
                                </div>
                            </div>

                            {features.length === 0 ? (
                                <p className="text-sm text-gray-500 text-center py-4 bg-gray-50 rounded-lg">
                                    No specifications yet. Use AI Generate or add a section below.
                                </p>
                            ) : (
                                <div className="space-y-2">
                                    {Array.from(new Set(features.map(f => f.section || 'General'))).map(section => {
                                        const sectionFeatures = features
                                            .map((f, idx) => ({ ...f, _idx: idx }))
                                            .filter(f => (f.section || 'General') === section);
                                        const isCollapsed = collapsedSections.has(section);
                                        return (
                                            <div key={section} className="border rounded-lg overflow-hidden">
                                                <div
                                                    className="flex items-center justify-between bg-muted/40 hover:bg-muted/60 px-3 py-2 cursor-pointer select-none"
                                                    onClick={() => toggleSectionCollapse(section)}
                                                >
                                                    <div className="flex items-center gap-2">
                                                        <ChevronDown className={`h-4 w-4 transition-transform text-muted-foreground ${isCollapsed ? '-rotate-90' : ''}`} />
                                                        <span className="font-semibold text-sm">{section}</span>
                                                        <span className="text-xs text-muted-foreground">({sectionFeatures.length})</span>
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
                                                {!isCollapsed && (
                                                    <div className="p-3 space-y-2">
                                                        {sectionFeatures.map(({ _idx }) => (
                                                            <div key={_idx} className="flex gap-2 items-center">
                                                                <Input
                                                                    placeholder="Spec name"
                                                                    value={features[_idx].feature_name}
                                                                    onChange={e => setFeatures(prev => prev.map((x, j) => j === _idx ? { ...x, feature_name: e.target.value } : x))}
                                                                    disabled={loading}
                                                                    className="h-8 text-sm"
                                                                />
                                                                <Input
                                                                    placeholder="Value"
                                                                    value={features[_idx].feature_value}
                                                                    onChange={e => setFeatures(prev => prev.map((x, j) => j === _idx ? { ...x, feature_value: e.target.value } : x))}
                                                                    disabled={loading}
                                                                    className="h-8 text-sm"
                                                                />
                                                                <Button type="button" variant="ghost" size="sm"
                                                                    className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 shrink-0"
                                                                    onClick={() => setFeatures(prev => prev.filter((_, j) => j !== _idx))}
                                                                    disabled={loading}>
                                                                    <X className="h-4 w-4" />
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
                            <div className="flex items-center gap-2 pt-2">
                                <Input
                                    placeholder="New section (e.g., Battery)"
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
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => mode === 'page' ? router.visit('/admin/products') : onOpenChange(false)}
                            disabled={loading}
                        >
                            {mode === 'page' ? 'Back to Products' : 'Cancel'}
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {product ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </TabsContent>

            {product && (
                <TabsContent value="delivery">
                    <div className="py-4 space-y-2">
                        <p className="text-sm text-muted-foreground">
                            Configure which locations this product can or cannot be delivered to.
                        </p>
                        <ProductDeliveryRestrictionsPanel
                            ref={restrictionsRef}
                            productId={product.id}
                            disabled={loading}
                        />
                        <div className="pt-2 flex justify-end">
                            <Button
                                type="button"
                                disabled={loading}
                                onClick={async () => {
                                    if (!restrictionsRef.current) return;
                                    try {
                                        await restrictionsRef.current.save(product.id);
                                        toast.success('Delivery restrictions saved!');
                                    } catch {
                                        toast.error('Failed to save delivery restrictions.');
                                    }
                                }}
                            >
                                Save Delivery Restrictions
                            </Button>
                        </div>
                    </div>
                </TabsContent>
            )}

            {product && (
                <TabsContent value="variants">
                    <ProductVariantsPanel productId={product.id} />
                </TabsContent>
            )}
        </Tabs>
    );

    if (mode === 'page') {
        return inner;
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-190 max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{product ? 'Edit Product' : 'Add Product'}</DialogTitle>
                    <DialogDescription>
                        {product
                            ? 'Update the product details.'
                            : 'Fill in the details to create a new product.'}
                    </DialogDescription>
                </DialogHeader>
                {inner}
            </DialogContent>
        </Dialog>
    );
}
