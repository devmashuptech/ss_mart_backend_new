import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Layers, Plus, Trash2, ExternalLink, ImageIcon, Upload, X, GripVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import type { BreadcrumbItem } from '@/types';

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
    image: string | null;
    status: number;
    images: VariantImage[];
    attribute_values: AttributeValue[];
}

interface Attribute {
    id: number;
    name: string;
    type: string;
    values: Array<{ id: number; value: string; color_code: string | null }>;
}

interface Product {
    id: number;
    pname: string;
    Barcode: string;
}

interface Props {
    product: Product;
    variants: Variant[];
    attributes: Attribute[];
}

const getBreadcrumbs = (product: Product): BreadcrumbItem[] => [
    { title: 'Products', href: '/admin/products' },
    { title: product.pname, href: '/admin/products' },
    { title: 'Variants', href: `/admin/products/${product.id}/variants` },
];

const emptyForm = {
    sku: '',
    price: '',
    sale_price: '',
    stock: '0',
    status: '1',
    attribute_value_ids: [] as number[],
    orderedIds: [] as number[],   // current display order of existing image IDs
    deleteIds: [] as number[],    // existing image IDs to delete
    newFiles: [] as File[],       // new files queued for upload
};

export default function ProductVariants({ product, variants: initialVariants, attributes }: Props) {
    const [variants, setVariants] = useState<Variant[]>(initialVariants);
    const [formOpen, setFormOpen] = useState(false);
    const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
    const [form, setForm] = useState({ ...emptyForm });
    const [saving, setSaving] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [dropzoneActive, setDropzoneActive] = useState(false);
    const [dragIdx, setDragIdx] = useState<number | null>(null);
    const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => { setVariants(initialVariants); }, [initialVariants]);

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

    /* â”€â”€ image helpers â”€â”€ */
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

    /* â”€â”€ existing-image drag-to-reorder â”€â”€ */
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

    /* â”€â”€ attribute toggle â”€â”€ */
    const toggleAttributeValue = (id: number) =>
        setForm(prev => {
            const ids = prev.attribute_value_ids;
            return { ...prev, attribute_value_ids: ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id] };
        });

    /* â”€â”€ save â”€â”€ */
    const handleSave = async () => {
        if (!form.price) return;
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
                ? `/admin/products/${product.id}/variants/${editingVariant.id}`
                : `/admin/products/${product.id}/variants`;

            const response = await axios.post(url, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
            handleApiResponse(response.data);

            if (response.data.type === 'success') {
                const saved: Variant = response.data.data;
                if (editingVariant) {
                    setVariants(prev => prev.map(v => v.id === saved.id ? saved : v));
                } else {
                    setVariants(prev => [...prev, saved]);
                }
                setFormOpen(false);
                router.reload();
            }
        } catch (error) {
            handleApiError(error);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: number) => {
        try {
            const response = await axios.delete(`/admin/products/${product.id}/variants/${id}`);
            handleApiResponse(response.data);
            if (response.data.type === 'success') {
                setVariants(prev => prev.filter(v => v.id !== id));
                setDeleteId(null);
            }
        } catch (error) {
            handleApiError(error);
        }
    };

    const getVariantLabel = (v: Variant) =>
        v.attribute_values.map(av => `${av.attribute.name}: ${av.value}`).join(', ') || 'No attributes';

    // Existing images in current form order (not marked for deletion)
    const existingInForm = (): VariantImage[] =>
        form.orderedIds
            .map(id => editingVariant?.images?.find(img => img.id === id))
            .filter((img): img is VariantImage => img !== undefined);

    return (
        <AppLayout breadcrumbs={getBreadcrumbs(product)}>
            <Head title={`Variants â€” ${product.pname}`} />
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <Layers className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Variants</h1>
                            <p className="text-muted-foreground flex items-center gap-1">
                                {product.pname}
                                <a href="/admin/products" className="ml-1 text-primary hover:underline">
                                    <ExternalLink className="h-3 w-3 inline" />
                                </a>
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => router.visit('/admin/product-attributes')}>
                            Manage Attributes
                        </Button>
                        <Button onClick={openCreate}>
                            <Plus className="h-4 w-4 mr-2" /> Add Variant
                        </Button>
                    </div>
                </div>

                {variants.length === 0 ? (
                    <Card>
                        <CardContent className="py-12 text-center text-muted-foreground">
                            No variants yet. Add attributes first, then create variants.
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid gap-4">
                        {variants.map(variant => {
                            const imgs = [...(variant.images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
                            return (
                                <Card key={variant.id}>
                                    <CardContent className="pt-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                                        <div className="flex flex-col gap-2">
                                            <div className="space-y-1">
                                                <p className="font-medium">{getVariantLabel(variant)}</p>
                                                <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                                                    {variant.sku && <span>SKU: {variant.sku}</span>}
                                                    <span>Price: ₹{variant.price.toFixed(2)}</span>
                                                    {variant.sale_price && <span>Sale: ₹{variant.sale_price.toFixed(2)}</span>}
                                                    <span>Stock: {variant.stock}</span>
                                                    <span className={variant.status === 1 ? 'text-green-600' : 'text-gray-400'}>
                                                        {variant.status === 1 ? 'Active' : 'Inactive'}
                                                    </span>
                                                </div>
                                                <div className="flex flex-wrap gap-1 mt-1">
                                                    {variant.attribute_values.map(av => (
                                                        <span key={av.id} className="inline-flex items-center gap-1 bg-muted rounded-full px-2 py-0.5 text-xs">
                                                            {av.attribute.type === 'color' && av.color_code && (
                                                                <span className="w-2.5 h-2.5 rounded-full border" style={{ backgroundColor: av.color_code }} />
                                                            )}
                                                            {av.attribute.name}: {av.value}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                            {/* Image strip â€” below variant info */}
                                            <div className="flex gap-1">
                                                {imgs.length > 0 ? imgs.slice(0, 4).map((img, i) => (
                                                    <div key={img.id} className="relative">
                                                        <img src={img.url} alt="" className="w-14 h-14 object-cover rounded-lg border" />
                                                        {i === 3 && imgs.length > 4 && (
                                                            <div className="absolute inset-0 bg-black/50 rounded-lg flex items-center justify-center text-white text-xs font-bold">
                                                                +{imgs.length - 4}
                                                            </div>
                                                        )}
                                                    </div>
                                                )) : (
                                                    <div className="w-14 h-14 rounded-lg border bg-muted flex items-center justify-center">
                                                        <ImageIcon className="h-5 w-5 text-muted-foreground" />
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex gap-2 shrink-0">
                                            <Button size="sm" variant="outline" onClick={() => openEdit(variant)}>Edit</Button>
                                            <Button size="sm" variant="destructive" onClick={() => setDeleteId(variant.id)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                )}

                {/* â”€â”€ Variant Form Dialog â”€â”€ */}
                <Dialog open={formOpen} onOpenChange={setFormOpen}>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>{editingVariant ? 'Edit Variant' : 'Add Variant'}</DialogTitle>
                        </DialogHeader>

                        <div className="space-y-5">
                            {/* Attributes */}
                            {attributes.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    No attributes yet.{' '}
                                    <a href="/admin/product-attributes" className="text-primary underline">Create attributes first</a>.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    <Label>Attribute Values *</Label>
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
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>SKU</Label>
                                    <Input value={form.sku} onChange={e => setForm(p => ({ ...p, sku: e.target.value }))} placeholder="Optional" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Stock *</Label>
                                    <Input type="number" min="0" value={form.stock} onChange={e => setForm(p => ({ ...p, stock: e.target.value }))} />
                                </div>
                                <div className="space-y-2">
                                    <Label>Price (₹) *</Label>
                                    <Input type="number" step="0.01" value={form.price} onChange={e => setForm(p => ({ ...p, price: e.target.value }))} placeholder="199.00" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Sale Price (₹)</Label>
                                    <Input type="number" step="0.01" value={form.sale_price} onChange={e => setForm(p => ({ ...p, sale_price: e.target.value }))} placeholder="Optional" />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label>Status</Label>
                                <Select value={form.status} onValueChange={v => setForm(p => ({ ...p, status: v }))}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">Active</SelectItem>
                                        <SelectItem value="0">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* â”€â”€ Images â”€â”€ */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <Label>Images</Label>
                                    {(existingInForm().length + form.newFiles.length) > 0 && (
                                        <span className="text-xs text-muted-foreground">
                                            {existingInForm().length + form.newFiles.length} image{existingInForm().length + form.newFiles.length !== 1 ? 's' : ''}
                                            {existingInForm().length > 1 && ' Â· drag to reorder'}
                                        </span>
                                    )}
                                </div>

                                {/* Existing images â€” draggable grid */}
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
                                                className={`relative group w-24 h-24 rounded-lg border overflow-hidden cursor-grab active:cursor-grabbing transition-all ${dragOverIdx === idx ? 'ring-2 ring-primary scale-105' : ''}`}
                                            >
                                                <img src={img.url} alt="" className="w-full h-full object-cover" />
                                                {idx === 0 && (
                                                    <div className="absolute bottom-0 inset-x-0 bg-primary/80 text-primary-foreground text-[10px] text-center py-0.5 font-medium">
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
                                            <div key={idx} className="relative group w-24 h-24 rounded-lg border overflow-hidden">
                                                <img src={URL.createObjectURL(file)} alt={file.name} className="w-full h-full object-cover" />
                                                <div className="absolute bottom-0 inset-x-0 bg-green-600/85 text-white text-[10px] text-center py-0.5 font-medium">
                                                    New
                                                </div>
                                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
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
                                    className={`flex flex-col items-center justify-center h-24 border-2 border-dashed rounded-lg cursor-pointer select-none transition-colors ${dropzoneActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary hover:bg-muted/40'}`}
                                >
                                    <Upload className="h-5 w-5 text-muted-foreground mb-1" />
                                    <span className="text-sm text-muted-foreground">
                                        {dropzoneActive ? 'Drop to add images' : 'Drag & drop or click to add images'}
                                    </span>
                                    <span className="text-xs text-muted-foreground">PNG, JPG, WebP Â· max 4 MB each</span>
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
                            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                            <Button onClick={handleSave} disabled={saving || !form.price}>
                                {saving ? 'Saving...' : 'Save Variant'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Delete Confirm */}
                <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
                    <DialogContent>
                        <DialogHeader><DialogTitle>Delete Variant</DialogTitle></DialogHeader>
                        <p className="text-muted-foreground">This will permanently delete the variant and all its images. This cannot be undone.</p>
                        <DialogFooter>
                            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                            <Button variant="destructive" onClick={() => deleteId && handleDelete(deleteId)}>Delete</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
