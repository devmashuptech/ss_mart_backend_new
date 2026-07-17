import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Warehouse, Package, ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Warehouses', href: '/admin/warehouses' }];

interface WarehouseItem {
    id: number;
    name: string;
    address: string | null;
    is_default: boolean;
    sku_count: number;
    total_units: number;
}

const EMPTY_FORM = { name: '', address: '', is_default: false };

export default function WarehousesIndex({ warehouses }: { warehouses: WarehouseItem[] }) {
    const [showCreate, setShowCreate] = useState(false);
    const [editTarget, setEditTarget] = useState<WarehouseItem | null>(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [processing, setProcessing] = useState(false);

    const openCreate = () => {
        setForm(EMPTY_FORM);
        setShowCreate(true);
    };

    const openEdit = (wh: WarehouseItem) => {
        setForm({ name: wh.name, address: wh.address ?? '', is_default: wh.is_default });
        setEditTarget(wh);
    };

    const handleSubmit = () => {
        setProcessing(true);
        if (editTarget) {
            router.put(`/admin/warehouses/${editTarget.id}`, form, {
                preserveScroll: true,
                onSuccess: () => { setEditTarget(null); toast.success('Warehouse updated.'); },
                onError: (e) => toast.error(Object.values(e)[0] as string),
                onFinish: () => setProcessing(false),
            });
        } else {
            router.post('/admin/warehouses', form, {
                preserveScroll: true,
                onSuccess: () => { setShowCreate(false); toast.success('Warehouse created.'); },
                onError: (e) => toast.error(Object.values(e)[0] as string),
                onFinish: () => setProcessing(false),
            });
        }
    };

    const handleDelete = (wh: WarehouseItem) => {
        if (!confirm(`Delete warehouse "${wh.name}"? This cannot be undone.`)) return;
        router.delete(`/admin/warehouses/${wh.id}`, {
            preserveScroll: true,
            onSuccess: () => toast.success('Warehouse deleted.'),
            onError: (e) => toast.error(Object.values(e)[0] as string),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Warehouses" />

            <div className="p-6 space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-bold">Warehouses</h1>
                        <p className="text-muted-foreground text-sm mt-1">
                            Manage your stock locations and view per-warehouse inventory.
                        </p>
                    </div>
                    <Button onClick={openCreate}>
                        <Plus className="w-4 h-4 mr-2" /> Add Warehouse
                    </Button>
                </div>

                {/* Cards */}
                {warehouses.length === 0 ? (
                    <Card>
                        <CardContent className="py-16 text-center text-muted-foreground">
                            <Warehouse className="w-12 h-12 mx-auto mb-3 opacity-30" />
                            No warehouses yet. Add one to start tracking per-location stock.
                        </CardContent>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {warehouses.map((wh) => (
                            <Card key={wh.id} className="relative">
                                <CardHeader className="pb-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Warehouse className="w-5 h-5 text-muted-foreground shrink-0" />
                                            <CardTitle className="text-base leading-tight">{wh.name}</CardTitle>
                                        </div>
                                        {wh.is_default && (
                                            <Badge variant="secondary" className="text-xs shrink-0">Default</Badge>
                                        )}
                                    </div>
                                    {wh.address && (
                                        <p className="text-xs text-muted-foreground mt-1 ml-7">{wh.address}</p>
                                    )}
                                </CardHeader>
                                <CardContent>
                                    <div className="flex gap-4 text-sm mb-4">
                                        <div>
                                            <p className="text-muted-foreground text-xs">SKUs</p>
                                            <p className="font-semibold">{wh.sku_count}</p>
                                        </div>
                                        <div>
                                            <p className="text-muted-foreground text-xs">Total Units</p>
                                            <p className="font-semibold">{Number(wh.total_units).toFixed(2)}</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="flex-1"
                                            onClick={() => router.visit(`/admin/warehouses/${wh.id}`)}
                                        >
                                            <Package className="w-3.5 h-3.5 mr-1" /> View Stock
                                        </Button>
                                        <Button size="sm" variant="ghost" onClick={() => openEdit(wh)}>
                                            <Pencil className="w-3.5 h-3.5" />
                                        </Button>
                                        {!wh.is_default && (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="text-destructive hover:text-destructive"
                                                onClick={() => handleDelete(wh)}
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </Button>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>

            {/* Create / Edit Dialog */}
            <Dialog open={showCreate || !!editTarget} onOpenChange={(open) => {
                if (!open) { setShowCreate(false); setEditTarget(null); }
            }}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{editTarget ? 'Edit Warehouse' : 'Add Warehouse'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div>
                            <Label>Name</Label>
                            <Input
                                value={form.name}
                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                placeholder="e.g. Main Warehouse, Delhi Godown"
                                maxLength={100}
                            />
                        </div>
                        <div>
                            <Label>Address <span className="text-muted-foreground text-xs">(optional)</span></Label>
                            <textarea
                                className="w-full border rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                                rows={3}
                                value={form.address}
                                onChange={(e) => setForm({ ...form, address: e.target.value })}
                                placeholder="Full address"
                            />
                        </div>
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                            <input
                                type="checkbox"
                                checked={form.is_default}
                                onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                                className="rounded"
                            />
                            Set as default warehouse
                        </label>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => { setShowCreate(false); setEditTarget(null); }}>
                            Cancel
                        </Button>
                        <Button onClick={handleSubmit} disabled={!form.name.trim() || processing}>
                            {editTarget ? 'Save Changes' : 'Create'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
