import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import type { BreadcrumbItem } from '@/types';

interface PurchaseItem {
    id: number;
    product_id: number | null;
    variant_id: number | null;
    product_name: string;
    sku: string | null;
    quantity: number;
    unit: string | null;
    purchase_price: number;
    total: number;
    returned_qty: number;
    returnable_qty: number;
}

interface Purchase {
    id: number;
    invoice_number: string;
    purchase_date: string;
    party: { id: number; name: string };
    items: PurchaseItem[];
}

export default function CreateReturn({ purchase }: { purchase: Purchase }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Purchases', href: '/admin/purchases' },
        { title: purchase.invoice_number, href: `/admin/purchases/${purchase.id}` },
        { title: 'Create Return', href: `/admin/purchases/${purchase.id}/return` },
    ];

    const returnableItems = purchase.items.filter(i => i.returnable_qty > 0);

    const [returnDate, setReturnDate] = useState(new Date().toISOString().slice(0, 10));
    const [reason, setReason] = useState('');
    const [selected, setSelected] = useState<Record<number, boolean>>(
        Object.fromEntries(returnableItems.map(i => [i.id, true]))
    );
    const [quantities, setQuantities] = useState<Record<number, string>>(
        Object.fromEntries(returnableItems.map(i => [i.id, String(i.returnable_qty)]))
    );
    const [saving, setSaving] = useState(false);

    const toggleItem = (id: number, checked: boolean) => {
        setSelected(prev => ({ ...prev, [id]: checked }));
    };

    const setQty = (id: number, val: string) => {
        setQuantities(prev => ({ ...prev, [id]: val }));
    };

    const selectedItems = returnableItems.filter(i => selected[i.id]);

    const lineTotal = (item: PurchaseItem) => {
        const qty = parseFloat(quantities[item.id] ?? '0') || 0;
        return qty * Number(item.purchase_price);
    };

    const grandTotal = selectedItems.reduce((sum, item) => sum + lineTotal(item), 0);

    const handleSubmit = async () => {
        if (selectedItems.length === 0) {
            toast.error('Select at least one item to return.');
            return;
        }

        for (const item of selectedItems) {
            const qty = parseFloat(quantities[item.id] ?? '0');
            if (!qty || qty <= 0) {
                toast.error(`Enter a valid quantity for "${item.product_name}".`);
                return;
            }
            if (qty > item.returnable_qty) {
                toast.error(`Quantity for "${item.product_name}" exceeds returnable qty (${item.returnable_qty}).`);
                return;
            }
        }

        setSaving(true);
        try {
            const payload = {
                return_date: returnDate,
                reason: reason || null,
                items: selectedItems.map(item => {
                    const qty = parseFloat(quantities[item.id]);
                    return {
                        purchase_item_id: item.id,
                        product_id: item.product_id,
                        variant_id: item.variant_id,
                        product_name: item.product_name,
                        quantity: qty,
                        purchase_price: Number(item.purchase_price),
                        total: parseFloat((qty * Number(item.purchase_price)).toFixed(2)),
                    };
                }),
            };

            const response = await axios.post(`/admin/purchases/${purchase.id}/return`, payload);

            if (response.data?.type === 'success' || response.status === 302 || response.status === 200) {
                toast.success('Return created successfully.');
                router.visit(`/admin/purchases/${purchase.id}`);
            } else {
                toast.success('Return created.');
                router.visit(`/admin/purchases/${purchase.id}`);
            }
        } catch (err: any) {
            const msg = err?.response?.data?.message || 'Failed to create return.';
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Return — ${purchase.invoice_number}`} />
            <div className="p-6 space-y-6 max-w-4xl">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="sm" onClick={() => router.visit(`/admin/purchases/${purchase.id}`)}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold flex items-center gap-2">
                            <RotateCcw className="h-6 w-6 text-primary" />
                            Create Return
                        </h1>
                        <p className="text-muted-foreground text-sm">
                            {purchase.invoice_number} · {purchase.party.name}
                        </p>
                    </div>
                </div>

                {/* Return Details */}
                <Card>
                    <CardHeader><CardTitle className="text-base">Return Details</CardTitle></CardHeader>
                    <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                            <Label>Return Date *</Label>
                            <Input type="date" value={returnDate} onChange={e => setReturnDate(e.target.value)} />
                        </div>
                        <div className="space-y-1">
                            <Label>Reason</Label>
                            <Textarea
                                value={reason}
                                onChange={e => setReason(e.target.value)}
                                placeholder="Optional reason for return"
                                className="resize-none"
                                rows={2}
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Items */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            Select Items to Return
                            <span className="ml-2 text-sm font-normal text-muted-foreground">
                                ({selectedItems.length} of {returnableItems.length} selected)
                            </span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        {returnableItems.length === 0 ? (
                            <p className="px-4 py-6 text-muted-foreground text-sm">All items have already been returned.</p>
                        ) : (
                            <table className="w-full text-sm">
                                <thead className="bg-muted border-b">
                                    <tr>
                                        <th className="px-4 py-2 w-8"></th>
                                        <th className="px-4 py-2 text-left font-medium">Product</th>
                                        <th className="px-4 py-2 text-right font-medium">Orig. Qty</th>
                                        <th className="px-4 py-2 text-right font-medium">Already Returned</th>
                                        <th className="px-4 py-2 text-right font-medium">Returnable</th>
                                        <th className="px-4 py-2 text-right font-medium">Return Qty</th>
                                        <th className="px-4 py-2 text-right font-medium">Price</th>
                                        <th className="px-4 py-2 text-right font-medium">Total</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {returnableItems.map(item => {
                                        const isSelected = selected[item.id] ?? false;
                                        const qty = parseFloat(quantities[item.id] ?? '0') || 0;
                                        const total = qty * Number(item.purchase_price);
                                        return (
                                            <tr key={item.id} className={`border-b transition-colors ${isSelected ? '' : 'opacity-40'}`}>
                                                <td className="px-4 py-3">
                                                    <Checkbox
                                                        checked={isSelected}
                                                        onCheckedChange={(v) => toggleItem(item.id, !!v)}
                                                    />
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="font-medium">{item.product_name}</div>
                                                    {item.sku && <div className="text-xs text-muted-foreground font-mono">{item.sku}</div>}
                                                </td>
                                                <td className="px-4 py-3 text-right">{item.quantity} {item.unit ?? ''}</td>
                                                <td className="px-4 py-3 text-right text-orange-600">{item.returned_qty > 0 ? item.returned_qty : '—'}</td>
                                                <td className="px-4 py-3 text-right font-medium text-green-700">{item.returnable_qty}</td>
                                                <td className="px-4 py-3 text-right">
                                                    <Input
                                                        type="number"
                                                        min="0.001"
                                                        max={item.returnable_qty}
                                                        step="any"
                                                        value={quantities[item.id] ?? ''}
                                                        onChange={e => setQty(item.id, e.target.value)}
                                                        disabled={!isSelected}
                                                        className="w-24 text-right"
                                                    />
                                                </td>
                                                <td className="px-4 py-3 text-right">₹{Number(item.purchase_price).toLocaleString()}</td>
                                                <td className="px-4 py-3 text-right font-semibold">₹{total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot className="border-t bg-muted/50">
                                    <tr>
                                        <td colSpan={7} className="px-4 py-3 text-right font-semibold">Return Total</td>
                                        <td className="px-4 py-3 text-right font-bold text-lg">
                                            ₹{grandTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        )}
                    </CardContent>
                </Card>

                {/* Actions */}
                <div className="flex justify-end gap-3">
                    <Button variant="outline" onClick={() => router.visit(`/admin/purchases/${purchase.id}`)}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleSubmit}
                        disabled={saving || selectedItems.length === 0 || returnableItems.length === 0}
                    >
                        <RotateCcw className="h-4 w-4 mr-2" />
                        {saving ? 'Saving…' : 'Create Return'}
                    </Button>
                </div>
            </div>
        </AppLayout>
    );
}
