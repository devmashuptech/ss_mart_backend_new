import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Layers, Plus, Trash2, ImageIcon, Upload, X, GripVertical, Pencil, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import { handleApiError } from '@/lib/toast';
import { toast } from 'sonner';

/* ── Types ── */
interface AttributeValue {
    id: number;
    attribute_id: number;
    value: string;
    color_code: string | null;
    attribute: { id: number; name: string; type: string };
}

interface VariantImage {
    id: number;
    url: string;
    sort_order: number;
}

interface Variant {
    id: number;
    product_id: number;
    sku: string | null;
    price: number;
    sale_price: number | null;
    stock: number;
    status: number;
    image: string | null;
    images: VariantImage[];
    attribute_values: AttributeValue[];
}

interface Attribute {
    id: number;
    name: string;
    type: string;
    values: Array<{ id: number; value: string; color_code: string | null }>;
}

interface Props {
    productId: number;
}

const emptyForm = {
    sku: '',
    price: '',
    sale_price: '',
    stock: '0',
    status: '1',
    attribute_value_ids: [] as number[],
    orderedIds: [] as number[],
    deleteIds: [] as number[],
    newFiles: [] as File[],
};

export default function ProductVariantsPanel({ productId }: Props) {
    const [variants, setVariants] = useState<Variant[]>([]);
    const [attributes, setAttributes] = useState<Attribute[]>([]);
    const [loading, setLoading] = useState(true);

    const [formOpen, setFormOpen] = useState(false);
    const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
    const [form, setForm] = useState({ ...emptyForm });
    const [saving, setSaving] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);

    const [dropzoneActive, setDropzoneActive] = useState(false);
    const [dragIdx, setDragIdx] = useState<number | null>(null);
    const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    /* ── Fetch data when productId changes ── */
    useEffect(() => {
        if (!productId) return;
        setLoading(true);
        Promise.all([
            axios.get(`/admin/products/${productId}/variants/api`),
            axios.get('/admin/product-attributes/api'),
        ])
            .then(([varRes, attrRes]) => {
                setVariants(varRes.data);
                setAttributes(attrRes.data);
            })
            .catch(() => toast.error('Failed to load variants'))
            .finally(() => setLoading(false));
    }, [productId]);

    /* ── Open forms ── */
    const openCreate = () => {
        setEditingVariant(null);
        setForm({ ...emptyForm });
        setFormOpen(true);
    };

    const openEdit = (variant: Variant) => {
        setEditingVariant(variant);
        const sorted = [...(variant.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
        setForm({
            sku: variant.sku || '',
            price: variant.price.toString(),
            sale_price: variant.sale_price?.toString() || '',
            stock: variant.stock.toString(),
            status: variant.status.toString(),
            attribute_value_ids: variant.attribute_values.map(av => av.id),
            orderedIds: sorted.map(img => img.id),
            deleteIds: [],
            newFiles: [],
        });
        setFormOpen(true);
    };

    /* ── Image helpers ── */
    const addFiles = (files: FileList | File[]) => {
        const imgs = Array.from(files).filter(f => f.type.startsWith('image/'));
        setForm(p => ({ ...p, newFiles: [...p.newFiles, ...imgs] }));
    };

    const removeNewFile = (idx: number) =>
        setForm(p => ({ ...p, newFiles: p.newFiles.filter((_, i) => i !== idx) }));

    const markDelete = (id: number) =>
        setForm(p => ({
            ...p,
            deleteIds: [...p.deleteIds, id],
            orderedIds: p.orderedIds.filter(oid => oid !== id),
        }));

    /* ── Drag-to-reorder existing images ── */
    const onImgDragStart = (e: React.DragEvent, idx: number) => {
        setDragIdx(idx);
        e.dataTransfer.effectAllowed = 'move';
    };
    const onImgDragOver = (e: React.DragEvent, idx: number) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setDragOverIdx(idx);
    };
    const onImgDrop = (e: React.DragEvent, dropIdx: number) => {
        e.preventDefault();
        if (dragIdx === null || dragIdx === dropIdx) { setDragIdx(null); setDragOverIdx(null); return; }
        setForm(p => {
            const ids = [...p.orderedIds];
            const [moved] = ids.splice(dragIdx, 1);
            ids.splice(dropIdx, 0, moved);
            return { ...p, orderedIds: ids };
        });
        setDragIdx(null);
        setDragOverIdx(null);
    };

    /* ── Attribute toggle ── */
    const toggleAttributeValue = (id: number) =>
        setForm(prev => {
            const ids = prev.attribute_value_ids;
            return { ...prev, attribute_value_ids: ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id] };
        });

    /* ── Save ── */
    const handleSave = async () => {
        if (!form.price) { toast.error('Price is required'); return; }
        if (form.attribute_value_ids.length === 0) { toast.error('Select at least one attribute value'); return; }
        setSaving(true);
        try {
            const fd = new FormData();
            if (form.sku) fd.append('sku', form.sku);
            fd.append('price', form.price);
            if (form.sale_price) fd.append('sale_price', form.sale_price);
            fd.append('stock', form.stock);
            fd.append('status', form.status);
            form.attribute_value_ids.forEach(id => fd.append('attribute_value_ids[]', String(id)));
            form.newFiles.forEach(f => fd.append('images[]', f));
            form.deleteIds.forEach(id => fd.append('delete_image_ids[]', String(id)));
            form.orderedIds.forEach(id => fd.append('image_order[]', String(id)));

            const url = editingVariant
                ? `/admin/products/${productId}/variants/${editingVariant.id}`
                : `/admin/products/${productId}/variants`;

            const response = await axios.post(url, fd, { headers: { 'Content-Type': 'multipart/form-data' } });

            if (response.data.type === 'success') {
                toast.success(response.data.message);
                const saved: Variant = response.data.data;
                if (editingVariant) {
                    setVariants(prev => prev.map(v => v.id === saved.id ? saved : v));
                } else {
                    setVariants(prev => [...prev, saved]);
                }
                setFormOpen(false);
            } else {
                toast.error(response.data.message || 'Failed to save variant');
            }
        } catch (error) {
            handleApiError(error);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: number) => {
        try {
            const response = await axios.delete(`/admin/products/${productId}/variants/${id}`);
            if (response.data.type === 'success') {
                toast.success(response.data.message);
                setVariants(prev => prev.filter(v => v.id !== id));
                setDeleteId(null);
            }
        } catch (error) {
            handleApiError(error);
        }
    };

    const getVariantLabel = (v: Variant) =>
        v.attribute_values.map(av => `${av.attribute.name}: ${av.value}`).join(', ') || 'No attributes';

    const existingInForm = (): VariantImage[] =>
        form.orderedIds
            .map(id => editingVariant?.images?.find(img => img.id === id))
            .filter((img): img is VariantImage => img !== undefined);

    /* ── Render ── */
    if (loading) {
        return (
            <div className="flex items-center justify-center py-12 text-sm text-muted-foreground">
                Loading variants...
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <p className="text-sm text-muted-foreground">
                        {variants.length === 0
                            ? 'No variants yet.'
                            : `${variants.length} variant${variants.length !== 1 ? 's' : ''}`}
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button type="button" variant="outline" size="sm" asChild>
                        <a href="/admin/product-attributes" target="_blank" rel="noopener noreferrer">
                            Manage Attributes
                        </a>
                    </Button>
                    <Button type="button" size="sm" onClick={openCreate}>
                        <Plus className="h-4 w-4 mr-1" /> Add Variant
                    </Button>
                </div>
            </div>

            {attributes.length === 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
                    No attributes exist yet.{' '}
                    <a href="/admin/product-attributes" target="_blank" rel="noopener noreferrer" className="underline font-medium">
                        Create attributes first
                    </a>{' '}
                    before adding variants.
                </div>
            )}

            {variants.length === 0 ? (
                <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
                    <Layers className="mx-auto h-8 w-8 mb-2 opacity-30" />
                    No variants yet. Click "Add Variant" to create one.
                </div>
            ) : (
                <div className="space-y-2">
                    {variants.map(variant => {
                        const imgs = [...(variant.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
                        return (
                            <div key={variant.id} className="flex items-start justify-between gap-3 rounded-lg border p-3">
                                <div className="flex gap-3 min-w-0">
                                    {/* Thumbnail */}
                                    {imgs.length > 0 ? (
                                        <img src={imgs[0].url} alt="" className="w-12 h-12 object-cover rounded-md border shrink-0" />
                                    ) : (
                                        <div className="w-12 h-12 rounded-md border bg-muted flex items-center justify-center shrink-0">
                                            <ImageIcon className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                    )}
                                    <div className="min-w-0">
                                        <p className="font-medium text-sm truncate">{getVariantLabel(variant)}</p>
                                        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground mt-0.5">
                                            {variant.sku && <span>SKU: {variant.sku}</span>}
                                            <span>₹{Number(variant.price).toFixed(2)}</span>
                                            {variant.sale_price && <span className="text-green-600">Sale: ₹{Number(variant.sale_price).toFixed(2)}</span>}
                                            <span>Stock: {variant.stock}</span>
                                            <span className={variant.status === 1 ? 'text-green-600' : 'text-gray-400'}>
                                                {variant.status === 1 ? 'Active' : 'Inactive'}
                                            </span>
                                        </div>
                                        {imgs.length > 1 && (
                                            <p className="text-xs text-muted-foreground mt-1">{imgs.length} images</p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                    <Button type="button" size="sm" variant="outline" onClick={() => openEdit(variant)}>
                                        <Pencil className="h-3 w-3" />
                                    </Button>
                                    <Button type="button" size="sm" variant="destructive" onClick={() => setDeleteId(variant.id)}>
                                        <Trash2 className="h-3 w-3" />
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ── Variant Form Dialog ── */}
            <Dialog open={formOpen} onOpenChange={setFormOpen}>
                <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{editingVariant ? 'Edit Variant' : 'Add Variant'}</DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4">
                        {/* Attributes */}
                        {attributes.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                No attributes yet.{' '}
                                <a href="/admin/product-attributes" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                                    Create attributes first
                                </a>.
                            </p>
                        ) : (
                            <div className="space-y-3">
                                <Label>Attribute Values <span className="text-destructive">*</span></Label>
                                {attributes.map(attr => (
                                    <div key={attr.id} className="space-y-1">
                                        <p className="text-sm font-medium">{attr.name}</p>
                                        <div className="flex flex-wrap gap-2">
                                            {attr.values.map(v => (
                                                <button
                                                    key={v.id}
                                                    type="button"
                                                    onClick={() => toggleAttributeValue(v.id)}
                                                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm border transition ${form.attribute_value_ids.includes(v.id)
                                                        ? 'bg-primary text-primary-foreground border-primary'
                                                        : 'bg-background border-border hover:bg-muted'
                                                        }`}
                                                >
                                                    {attr.type === 'color' && v.color_code && (
                                                        <span className="w-3 h-3 rounded-full border border-white" style={{ backgroundColor: v.color_code }} />
                                                    )}
                                                    {v.value}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Fields */}
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label>Price (₹) <span className="text-destructive">*</span></Label>
                                <Input type="number" step="0.01" value={form.price} onChange={e => setForm(p => ({ ...p, price: e.target.value }))} placeholder="199.00" />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Sale Price (₹)</Label>
                                <Input type="number" step="0.01" value={form.sale_price} onChange={e => setForm(p => ({ ...p, sale_price: e.target.value }))} placeholder="Optional" />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Stock <span className="text-destructive">*</span></Label>
                                <Input type="number" min="0" value={form.stock} onChange={e => setForm(p => ({ ...p, stock: e.target.value }))} />
                            </div>
                            <div className="space-y-1.5">
                                <Label>SKU</Label>
                                <Input value={form.sku} onChange={e => setForm(p => ({ ...p, sku: e.target.value }))} placeholder="Optional" />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Status</Label>
                            <Select value={form.status} onValueChange={v => setForm(p => ({ ...p, status: v }))}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1">Active</SelectItem>
                                    <SelectItem value="0">Inactive</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Images */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label>Images</Label>
                                {(existingInForm().length + form.newFiles.length) > 0 && (
                                    <span className="text-xs text-muted-foreground">
                                        {existingInForm().length + form.newFiles.length} image{(existingInForm().length + form.newFiles.length) !== 1 ? 's' : ''}
                                        {existingInForm().length > 1 && ' · drag to reorder'}
                                    </span>
                                )}
                            </div>

                            {/* Existing images */}
                            {existingInForm().length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    {existingInForm().map((img, idx) => (
                                        <div
                                            key={img.id}
                                            draggable
                                            onDragStart={e => onImgDragStart(e, idx)}
                                            onDragOver={e => onImgDragOver(e, idx)}
                                            onDrop={e => onImgDrop(e, idx)}
                                            onDragEnd={() => { setDragIdx(null); setDragOverIdx(null); }}
                                            className={`relative group w-20 h-20 rounded-lg border overflow-hidden cursor-grab active:cursor-grabbing transition-all ${dragOverIdx === idx ? 'ring-2 ring-primary scale-105' : ''}`}
                                        >
                                            <img src={img.url} alt="" className="w-full h-full object-cover" />
                                            {idx === 0 && (
                                                <div className="absolute bottom-0 inset-x-0 bg-primary/80 text-primary-foreground text-[10px] text-center py-0.5">
                                                    Primary
                                                </div>
                                            )}
                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                                            <button
                                                type="button"
                                                onClick={() => markDelete(img.id)}
                                                className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full w-5 h-5 items-center justify-center hidden group-hover:flex shadow transition"
                                            >
                                                <X className="w-3 h-3" />
                                            </button>
                                            <div className="absolute top-1 left-1 hidden group-hover:block">
                                                <GripVertical className="w-4 h-4 text-white drop-shadow" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* New file previews */}
                            {form.newFiles.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    {form.newFiles.map((file, idx) => (
                                        <div key={idx} className="relative group w-20 h-20 rounded-lg border overflow-hidden">
                                            <img src={URL.createObjectURL(file)} alt={file.name} className="w-full h-full object-cover" />
                                            <div className="absolute bottom-0 inset-x-0 bg-green-600/85 text-white text-[10px] text-center py-0.5">New</div>
                                            <button
                                                type="button"
                                                onClick={() => removeNewFile(idx)}
                                                className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full w-5 h-5 items-center justify-center hidden group-hover:flex shadow transition"
                                            >
                                                <X className="w-3 h-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Drop zone */}
                            <div
                                role="button"
                                tabIndex={0}
                                onClick={() => fileInputRef.current?.click()}
                                onKeyDown={e => e.key === 'Enter' && fileInputRef.current?.click()}
                                onDragOver={e => { e.preventDefault(); setDropzoneActive(true); }}
                                onDragLeave={() => setDropzoneActive(false)}
                                onDrop={e => {
                                    e.preventDefault();
                                    setDropzoneActive(false);
                                    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
                                }}
                                className={`flex flex-col items-center justify-center h-20 border-2 border-dashed rounded-lg cursor-pointer select-none transition-colors ${dropzoneActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary hover:bg-muted/40'}`}
                            >
                                <Upload className="h-4 w-4 text-muted-foreground mb-1" />
                                <span className="text-xs text-muted-foreground">
                                    {dropzoneActive ? 'Drop images here' : 'Drag & drop or click to add images'}
                                </span>
                            </div>
                            <input
                                type="file"
                                accept="image/*"
                                multiple
                                ref={fileInputRef}
                                className="hidden"
                                onChange={e => {
                                    if (e.target.files?.length) addFiles(e.target.files);
                                    e.target.value = '';
                                }}
                            />
                        </div>
                    </div>

                    <DialogFooter className="mt-2">
                        <DialogClose asChild>
                            <Button type="button" variant="outline">Cancel</Button>
                        </DialogClose>
                        <Button type="button" onClick={handleSave} disabled={saving || !form.price}>
                            {saving ? 'Saving...' : (editingVariant ? 'Update Variant' : 'Add Variant')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Delete Confirm Dialog ── */}
            <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete Variant</DialogTitle>
                    </DialogHeader>
                    <p className="text-sm text-muted-foreground">
                        This will permanently delete the variant and all its images. This cannot be undone.
                    </p>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="outline">Cancel</Button>
                        </DialogClose>
                        <Button type="button" variant="destructive" onClick={() => deleteId && handleDelete(deleteId)}>
                            Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
