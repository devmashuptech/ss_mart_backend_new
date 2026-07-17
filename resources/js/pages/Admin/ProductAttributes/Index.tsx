import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Sliders, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { useState, useEffect } from 'react';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import type { BreadcrumbItem } from '@/types';

interface AttributeValue {
    id?: number;
    value: string;
    color_code?: string;
}

interface Attribute {
    id: number;
    name: string;
    type: 'select' | 'color' | 'text';
    values: AttributeValue[];
}

interface Props {
    attributes: Attribute[];
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Product Attributes', href: '/admin/product-attributes' }];

export default function ProductAttributesIndex({ attributes: initialAttributes }: Props) {
    const [attributes, setAttributes] = useState<Attribute[]>(initialAttributes);
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<Attribute | null>(null);
    const [attrName, setAttrName] = useState('');
    const [attrType, setAttrType] = useState<'select' | 'color' | 'text'>('select');
    const [values, setValues] = useState<AttributeValue[]>([{ value: '', color_code: '' }]);
    const [saving, setSaving] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);

    useEffect(() => { setAttributes(initialAttributes); }, [initialAttributes]);

    const openCreate = () => {
        setEditing(null);
        setAttrName(''); setAttrType('select');
        setValues([{ value: '' }]);
        setFormOpen(true);
    };

    const openEdit = (attr: Attribute) => {
        setEditing(attr);
        setAttrName(attr.name);
        setAttrType(attr.type);
        setValues(attr.values.length > 0 ? attr.values : [{ value: '' }]);
        setFormOpen(true);
    };

    const addValue = () => setValues(prev => [...prev, { value: '' }]);
    const removeValue = (i: number) => setValues(prev => prev.filter((_, idx) => idx !== i));
    const updateValue = (i: number, field: keyof AttributeValue, val: string) =>
        setValues(prev => prev.map((v, idx) => idx === i ? { ...v, [field]: val } : v));

    const handleSave = async () => {
        if (!attrName.trim() || values.every(v => !v.value.trim())) return;
        setSaving(true);
        try {
            const payload = {
                name: attrName,
                type: attrType,
                values: values.filter(v => v.value.trim()).map(v => ({
                    id: v.id,
                    value: v.value,
                    color_code: v.color_code || null,
                })),
            };

            const url = editing ? `/admin/product-attributes/${editing.id}` : '/admin/product-attributes';
            const response = await axios.post(url, payload);
            handleApiResponse(response.data);

            if (response.data.type === 'success') {
                const saved: Attribute = response.data.data;
                if (editing) {
                    setAttributes(prev => prev.map(a => a.id === saved.id ? saved : a));
                } else {
                    setAttributes(prev => [...prev, saved]);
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
            const response = await axios.delete(`/admin/product-attributes/${id}`);
            handleApiResponse(response.data);
            if (response.data.type === 'success') {
                setAttributes(prev => prev.filter(a => a.id !== id));
                setDeleteId(null);
            }
        } catch (error) {
            handleApiError(error);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Product Attributes" />
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <Sliders className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Product Attributes</h1>
                            <p className="text-muted-foreground">Define variant attributes like Size, Color, Material</p>
                        </div>
                    </div>
                    <Button onClick={openCreate}>
                        <Plus className="h-4 w-4 mr-2" /> Add Attribute
                    </Button>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {attributes.length === 0 && (
                        <p className="text-muted-foreground col-span-full py-8 text-center">
                            No attributes yet. Create one to start adding variants to products.
                        </p>
                    )}
                    {attributes.map(attr => (
                        <Card key={attr.id}>
                            <CardHeader className="pb-2 flex flex-row items-start justify-between">
                                <div>
                                    <CardTitle className="text-base">{attr.name}</CardTitle>
                                    <span className="text-xs text-muted-foreground capitalize">{attr.type}</span>
                                </div>
                                <div className="flex gap-1">
                                    <Button size="sm" variant="ghost" onClick={() => openEdit(attr)}>Edit</Button>
                                    <Button size="sm" variant="destructive" onClick={() => setDeleteId(attr.id)}>
                                        <Trash2 className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="flex flex-wrap gap-2">
                                    {attr.values.map((v, i) => (
                                        <span key={i} className="inline-flex items-center gap-1 bg-muted rounded-full px-2 py-0.5 text-xs">
                                            {attr.type === 'color' && v.color_code && (
                                                <span className="w-3 h-3 rounded-full border" style={{ backgroundColor: v.color_code }} />
                                            )}
                                            {v.value}
                                        </span>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Create / Edit Dialog */}
                <Dialog open={formOpen} onOpenChange={setFormOpen}>
                    <DialogContent className="max-w-lg">
                        <DialogHeader>
                            <DialogTitle>{editing ? 'Edit Attribute' : 'Add Attribute'}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Attribute Name *</Label>
                                    <Input value={attrName} onChange={e => setAttrName(e.target.value)} placeholder="e.g. Size" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Type</Label>
                                    <Select value={attrType} onValueChange={(v: any) => setAttrType(v)}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="select">Select (Dropdown)</SelectItem>
                                            <SelectItem value="color">Color Swatch</SelectItem>
                                            <SelectItem value="text">Text</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label>Values *</Label>
                                    <Button type="button" size="sm" variant="outline" onClick={addValue}>
                                        <Plus className="h-3 w-3 mr-1" /> Add Value
                                    </Button>
                                </div>
                                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                                    {values.map((v, i) => (
                                        <div key={i} className="flex gap-2 items-center">
                                            <Input
                                                value={v.value}
                                                onChange={e => updateValue(i, 'value', e.target.value)}
                                                placeholder={`Value ${i + 1}`}
                                            />
                                            {attrType === 'color' && (
                                                <input
                                                    type="color"
                                                    value={v.color_code || '#000000'}
                                                    onChange={e => updateValue(i, 'color_code', e.target.value)}
                                                    className="h-9 w-10 rounded border cursor-pointer flex-shrink-0"
                                                />
                                            )}
                                            {values.length > 1 && (
                                                <Button type="button" size="icon" variant="ghost" onClick={() => removeValue(i)}>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <DialogFooter>
                            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                            <Button onClick={handleSave} disabled={saving || !attrName.trim()}>
                                {saving ? 'Saving...' : 'Save'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Delete Confirm */}
                <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
                    <DialogContent>
                        <DialogHeader><DialogTitle>Delete Attribute</DialogTitle></DialogHeader>
                        <p className="text-muted-foreground">Deleting this attribute will remove it from all product variants. This cannot be undone.</p>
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
