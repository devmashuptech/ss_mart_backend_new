import { useEffect, useState } from 'react';
import axios from 'axios';
import { Loader2, X, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';

interface Deal {
    id: number;
    title: string;
    description: string | null;
    badge_label: string | null;
    bg_color: string;
    type: 'percentage' | 'fixed' | 'flat_price' | 'buy_x_get_y';
    value: number;
    buy_qty: number;
    get_qty: number;
    scope: 'product' | 'category' | 'bundle';
    priority: number;
    is_active: boolean;
    starts_at: string | null;
    ends_at: string | null;
    image: string | null;
    image_url: string | null;
    product_ids: number[];
    category_ids: number[];
}

interface Product {
    id: number;
    name: string;
    short_name: string | null;
    selling_price: number;
    image: string | null;
}

interface Category {
    id: number;
    name: string;
}

interface DealFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    deal: Deal | null;
    onSuccess: (deal: Deal, isNew: boolean) => void;
}

const TYPE_LABELS: Record<string, string> = {
    percentage: 'Percentage Discount',
    fixed: 'Fixed Amount Off',
    flat_price: 'Flat Sale Price',
    buy_x_get_y: 'Buy X Get Y Free',
};

const SCOPE_LABELS: Record<string, string> = {
    product: 'Specific Products',
    category: 'Entire Category',
    bundle: 'Product Bundle',
};

export default function DealFormDialog({ open, onOpenChange, deal, onSuccess }: DealFormDialogProps) {
    const defaultForm = {
        title: '',
        description: '',
        badge_label: '',
        bg_color: '#FF5733',
        type: 'percentage' as Deal['type'],
        value: '',
        buy_qty: '1',
        get_qty: '1',
        scope: 'product' as Deal['scope'],
        priority: '0',
        is_active: true,
        starts_at: '',
        ends_at: '',
        remove_image: false,
    };

    const [formData, setFormData] = useState(defaultForm);
    const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
    const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string>('');
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [productSearch, setProductSearch] = useState('');
    const [loadingData, setLoadingData] = useState(false);

    // Load products & categories once
    useEffect(() => {
        if (!open) return;
        setLoadingData(true);
        Promise.all([
            axios.get('/api/products/all'),
            axios.get('/api/categories'),
        ]).then(([prodRes, catRes]) => {
            // getAllForPOS returns { success, data: { products: [...], total } }
            setProducts(prodRes.data?.data?.products ?? []);
            // categories returns { success, data: [...] }
            setCategories(Array.isArray(catRes.data?.data) ? catRes.data.data : []);
        }).finally(() => setLoadingData(false));
    }, [open]);

    // Populate form when editing
    useEffect(() => {
        if (deal) {
            setFormData({
                title: deal.title,
                description: deal.description || '',
                badge_label: deal.badge_label || '',
                bg_color: deal.bg_color || '#FF5733',
                type: deal.type,
                value: String(deal.value),
                buy_qty: String(deal.buy_qty),
                get_qty: String(deal.get_qty),
                scope: deal.scope,
                priority: String(deal.priority),
                is_active: deal.is_active,
                starts_at: deal.starts_at ? deal.starts_at.slice(0, 16) : '',
                ends_at: deal.ends_at ? deal.ends_at.slice(0, 16) : '',
                remove_image: false,
            });
            setSelectedProductIds(deal.product_ids || []);
            setSelectedCategoryIds(deal.category_ids || []);
            setImagePreview(deal.image_url || '');
            setImageFile(null);
        } else {
            setFormData(defaultForm);
            setSelectedProductIds([]);
            setSelectedCategoryIds([]);
            setImagePreview('');
            setImageFile(null);
        }
        setErrors({});
    }, [deal, open]);

    const handleChange = (field: string, value: string | boolean) => {
        setFormData(prev => ({ ...prev, [field]: value }));
        if (errors[field]) setErrors(prev => { const e = { ...prev }; delete e[field]; return e; });
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImageFile(file);
        const reader = new FileReader();
        reader.onloadend = () => setImagePreview(reader.result as string);
        reader.readAsDataURL(file);
        if (errors.image) setErrors(prev => { const e = { ...prev }; delete e.image; return e; });
    };

    const removeImage = () => {
        setImageFile(null);
        setImagePreview('');
        setFormData(prev => ({ ...prev, remove_image: true }));
    };

    const toggleProduct = (id: number) => {
        setSelectedProductIds(prev =>
            prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
        );
    };

    const toggleCategory = (id: number) => {
        setSelectedCategoryIds(prev =>
            prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
        );
    };

    const filteredProducts = products.filter(p => {
        const search = productSearch.toLowerCase();
        return (p.name?.toLowerCase().includes(search)) ||
            (p.short_name?.toLowerCase().includes(search));
    });

    const handleSubmit = async () => {
        setLoading(true);
        setErrors({});

        const fd = new FormData();
        fd.append('title', formData.title);
        fd.append('description', formData.description);
        fd.append('badge_label', formData.badge_label);
        fd.append('bg_color', formData.bg_color);
        fd.append('type', formData.type);
        fd.append('value', formData.value);
        fd.append('buy_qty', formData.buy_qty);
        fd.append('get_qty', formData.get_qty);
        fd.append('scope', formData.scope);
        fd.append('priority', formData.priority);
        fd.append('is_active', formData.is_active ? '1' : '0');
        if (formData.starts_at) fd.append('starts_at', formData.starts_at);
        if (formData.ends_at) fd.append('ends_at', formData.ends_at);
        if (imageFile) fd.append('image', imageFile);
        if (formData.remove_image) fd.append('remove_image', '1');
        selectedProductIds.forEach(id => fd.append('product_ids[]', String(id)));
        selectedCategoryIds.forEach(id => fd.append('category_ids[]', String(id)));

        try {
            const url = deal ? `/admin/deals/${deal.id}` : '/admin/deals';
            const res = await axios.post(url, fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            onSuccess(res.data.data, !deal);
            onOpenChange(false);
        } catch (err: any) {
            if (err.response?.status === 422) {
                const valErrors: Record<string, string> = {};
                Object.entries(err.response.data.errors || {}).forEach(([k, v]) => {
                    valErrors[k] = (v as string[])[0];
                });
                setErrors(valErrors);
            }
        } finally {
            setLoading(false);
        }
    };

    const showProductPicker = formData.scope === 'product' || formData.scope === 'bundle';
    const showCategoryPicker = formData.scope === 'category';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle>{deal ? 'Edit Deal' : 'Create Deal'}</DialogTitle>
                    <DialogDescription>
                        {deal ? 'Update the deal details below.' : 'Configure a new deal for your store.'}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto pr-4">
                    <div className="space-y-5 py-1">

                        {/* Basic Info */}
                        <div className="space-y-3">
                            <div>
                                <Label>Title <span className="text-red-500">*</span></Label>
                                <Input
                                    value={formData.title}
                                    onChange={e => handleChange('title', e.target.value)}
                                    placeholder="e.g. Weekend Sale 20% Off"
                                    className="mt-1"
                                />
                                {errors.title && <p className="text-red-500 text-xs mt-1">{errors.title}</p>}
                            </div>

                            <div>
                                <Label>Description</Label>
                                <Textarea
                                    value={formData.description}
                                    onChange={e => handleChange('description', e.target.value)}
                                    placeholder="Optional description shown on the deal card"
                                    rows={2}
                                    className="mt-1"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label>Badge Label</Label>
                                    <Input
                                        value={formData.badge_label}
                                        onChange={e => handleChange('badge_label', e.target.value)}
                                        placeholder="🔥 20% OFF"
                                        className="mt-1"
                                    />
                                </div>
                                <div>
                                    <Label>Card Color (fallback)</Label>
                                    <div className="flex items-center gap-2 mt-1">
                                        <input
                                            type="color"
                                            value={formData.bg_color}
                                            onChange={e => handleChange('bg_color', e.target.value)}
                                            className="h-9 w-14 cursor-pointer rounded border p-0.5"
                                        />
                                        <Input
                                            value={formData.bg_color}
                                            onChange={e => handleChange('bg_color', e.target.value)}
                                            className="flex-1 font-mono text-sm"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Deal Type */}
                        <div className="space-y-3 border-t pt-4">
                            <h4 className="font-medium text-sm">Deal Configuration</h4>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label>Deal Type <span className="text-red-500">*</span></Label>
                                    <Select value={formData.type} onValueChange={v => handleChange('type', v)}>
                                        <SelectTrigger className="mt-1">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {Object.entries(TYPE_LABELS).map(([k, v]) => (
                                                <SelectItem key={k} value={k}>{v}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>
                                        {formData.type === 'percentage' ? 'Discount %' :
                                            formData.type === 'fixed' ? 'Amount Off (₹)' :
                                                formData.type === 'flat_price' ? 'Sale Price (₹)' : 'Value'}
                                        <span className="text-red-500"> *</span>
                                    </Label>
                                    <Input
                                        type="number"
                                        min="0"
                                        value={formData.value}
                                        onChange={e => handleChange('value', e.target.value)}
                                        placeholder={formData.type === 'percentage' ? '20' : '50'}
                                        className="mt-1"
                                        disabled={formData.type === 'buy_x_get_y'}
                                    />
                                    {errors.value && <p className="text-red-500 text-xs mt-1">{errors.value}</p>}
                                </div>
                            </div>

                            {formData.type === 'buy_x_get_y' && (
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <Label>Buy Quantity</Label>
                                        <Input type="number" min="1" value={formData.buy_qty} onChange={e => handleChange('buy_qty', e.target.value)} className="mt-1" />
                                    </div>
                                    <div>
                                        <Label>Get Quantity Free</Label>
                                        <Input type="number" min="1" value={formData.get_qty} onChange={e => handleChange('get_qty', e.target.value)} className="mt-1" />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Scope */}
                        <div className="space-y-3 border-t pt-4">
                            <h4 className="font-medium text-sm">Applied To</h4>
                            <div>
                                <Label>Scope <span className="text-red-500">*</span></Label>
                                <Select value={formData.scope} onValueChange={v => handleChange('scope', v)}>
                                    <SelectTrigger className="mt-1">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {Object.entries(SCOPE_LABELS).map(([k, v]) => (
                                            <SelectItem key={k} value={k}>{v}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            {showProductPicker && (
                                <div>
                                    <Label>Select Products</Label>
                                    <Input
                                        placeholder="Search products..."
                                        value={productSearch}
                                        onChange={e => setProductSearch(e.target.value)}
                                        className="mt-1 mb-2"
                                    />
                                    {selectedProductIds.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mb-2">
                                            {selectedProductIds.map(id => {
                                                const p = products.find(x => x.id === id);
                                                return p ? (
                                                    <Badge key={id} variant="secondary" className="gap-1 text-xs">
                                                        {p.name}
                                                        <button type="button" onClick={() => toggleProduct(id)}><X className="h-3 w-3" /></button>
                                                    </Badge>
                                                ) : null;
                                            })}
                                        </div>
                                    )}
                                    <div className="h-40 overflow-y-auto border rounded-md">
                                        <div className="p-1">
                                            {loadingData ? (
                                                <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div>
                                            ) : filteredProducts.length === 0 ? (
                                                <p className="text-center text-sm text-muted-foreground py-4">No products found</p>
                                            ) : filteredProducts.map(p => (
                                                <div
                                                    key={p.id}
                                                    onClick={() => toggleProduct(p.id)}
                                                    className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm transition-colors ${selectedProductIds.includes(p.id)
                                                        ? 'bg-primary/10 text-primary font-medium'
                                                        : 'hover:bg-muted'
                                                        }`}
                                                >
                                                    <div className="flex-1 min-w-0">
                                                        <p className="truncate">{p.name}</p>
                                                        {p.short_name && <p className="text-xs text-muted-foreground truncate">{p.short_name}</p>}
                                                    </div>
                                                    <span className="text-xs text-muted-foreground shrink-0">₹{p.selling_price}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {showCategoryPicker && (
                                <div>
                                    <Label>Select Categories</Label>
                                    <div className="mt-1 border rounded-md p-2 space-y-1 max-h-40 overflow-y-auto">
                                        {loadingData ? (
                                            <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div>
                                        ) : categories.map(cat => (
                                            <div
                                                key={cat.id}
                                                onClick={() => toggleCategory(cat.id)}
                                                className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer text-sm transition-colors ${selectedCategoryIds.includes(cat.id)
                                                    ? 'bg-primary/10 text-primary font-medium'
                                                    : 'hover:bg-muted'
                                                    }`}
                                            >
                                                {cat.name}
                                                {selectedCategoryIds.includes(cat.id) && <span className="ml-auto text-xs">✓</span>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Schedule & Priority */}
                        <div className="space-y-3 border-t pt-4">
                            <h4 className="font-medium text-sm">Schedule & Priority</h4>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label>Start Date</Label>
                                    <Input
                                        type="datetime-local"
                                        value={formData.starts_at}
                                        onChange={e => handleChange('starts_at', e.target.value)}
                                        className="mt-1"
                                    />
                                </div>
                                <div>
                                    <Label>End Date</Label>
                                    <Input
                                        type="datetime-local"
                                        value={formData.ends_at}
                                        onChange={e => handleChange('ends_at', e.target.value)}
                                        className="mt-1"
                                    />
                                    {errors.ends_at && <p className="text-red-500 text-xs mt-1">{errors.ends_at}</p>}
                                </div>
                            </div>
                            <div>
                                <Label>Priority <span className="text-muted-foreground text-xs">(higher wins conflicts)</span></Label>
                                <Input
                                    type="number"
                                    min="0"
                                    value={formData.priority}
                                    onChange={e => handleChange('priority', e.target.value)}
                                    className="mt-1 w-32"
                                />
                            </div>
                            <div className="flex items-center gap-3">
                                <Switch
                                    checked={formData.is_active}
                                    onCheckedChange={v => handleChange('is_active', v)}
                                    id="is-active"
                                />
                                <Label htmlFor="is-active">Active</Label>
                            </div>
                        </div>

                        {/* Image Upload */}
                        <div className="space-y-3 border-t pt-4">
                            <h4 className="font-medium text-sm">Deal Banner Image <span className="text-muted-foreground text-xs font-normal">(optional)</span></h4>
                            {imagePreview ? (
                                <div className="relative w-full h-36 rounded-lg overflow-hidden border">
                                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                                    <button
                                        type="button"
                                        onClick={removeImage}
                                        className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 hover:bg-black/80"
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                </div>
                            ) : (
                                <label className="flex flex-col items-center justify-center h-28 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                                    <Upload className="h-6 w-6 text-muted-foreground mb-1" />
                                    <span className="text-sm text-muted-foreground">Click to upload banner image</span>
                                    <span className="text-xs text-muted-foreground mt-0.5">PNG, JPG up to 2MB</span>
                                    <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                                </label>
                            )}
                            {errors.image && <p className="text-red-500 text-xs">{errors.image}</p>}
                        </div>

                    </div>
                </div>

                <DialogFooter className="pt-4 border-t">
                    <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} disabled={loading}>
                        {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                        {deal ? 'Update Deal' : 'Create Deal'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
