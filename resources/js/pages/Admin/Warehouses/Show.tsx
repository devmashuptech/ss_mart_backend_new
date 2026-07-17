import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Warehouse, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { BreadcrumbItem } from '@/types';

interface WarehouseDetail {
    id: number;
    name: string;
    address: string | null;
    is_default: boolean;
}

interface StockRow {
    id: number;
    product_id: number;
    variant_id: number | null;
    quantity: number;
    product_name: string;
    product_sku: string | null;
    variant_name: string | null;
    variant_sku: string | null;
}

interface PaginatedStock {
    data: StockRow[];
    current_page: number;
    last_page: number;
    total: number;
}

interface OtherWarehouse {
    id: number;
    name: string;
}

const EMPTY_TRANSFER = {
    to_warehouse_id: '',
    product_id: '',
    variant_id: '',
    quantity: '',
    notes: '',
};

export default function WarehouseShow({
    warehouse,
    stock,
    otherWarehouses,
}: {
    warehouse: WarehouseDetail;
    stock: PaginatedStock;
    otherWarehouses: OtherWarehouse[];
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Warehouses', href: '/admin/warehouses' },
        { title: warehouse.name, href: `/admin/warehouses/${warehouse.id}` },
    ];

    const [transferRow, setTransferRow] = useState<StockRow | null>(null);
    const [transferForm, setTransferForm] = useState(EMPTY_TRANSFER);
    const [processing, setProcessing] = useState(false);

    const openTransfer = (row: StockRow) => {
        setTransferForm({
            ...EMPTY_TRANSFER,
            product_id: String(row.product_id),
            variant_id: row.variant_id ? String(row.variant_id) : '',
        });
        setTransferRow(row);
    };

    const handleTransfer = () => {
        if (!transferForm.to_warehouse_id || !transferForm.quantity) {
            toast.error('Select destination warehouse and enter quantity.');
            return;
        }
        setProcessing(true);
        router.post(
            '/admin/warehouse-transfers',
            {
                from_warehouse_id: warehouse.id,
                to_warehouse_id: Number(transferForm.to_warehouse_id),
                product_id: Number(transferForm.product_id),
                variant_id: transferForm.variant_id ? Number(transferForm.variant_id) : null,
                quantity: Number(transferForm.quantity),
                notes: transferForm.notes || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setTransferRow(null);
                    toast.success('Transfer completed.');
                },
                onError: (e) => toast.error(Object.values(e)[0] as string),
                onFinish: () => setProcessing(false),
            }
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Warehouse — ${warehouse.name}`} />

            <div className="p-6 space-y-6">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="sm" onClick={() => router.visit('/admin/warehouses')}>
                        <ArrowLeft className="w-4 h-4 mr-1" /> Back
                    </Button>
                    <div>
                        <div className="flex items-center gap-2">
                            <Warehouse className="w-5 h-5 text-muted-foreground" />
                            <h1 className="text-2xl font-bold">{warehouse.name}</h1>
                            {warehouse.is_default && <Badge variant="secondary">Default</Badge>}
                        </div>
                        {warehouse.address && (
                            <p className="text-sm text-muted-foreground mt-0.5">{warehouse.address}</p>
                        )}
                    </div>
                </div>

                {/* Stock table */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            Stock at this location
                            <span className="text-muted-foreground font-normal text-sm ml-2">
                                ({stock.total} SKU{stock.total !== 1 ? 's' : ''})
                            </span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        {stock.data.length === 0 ? (
                            <p className="text-center text-muted-foreground py-12 text-sm">
                                No stock recorded at this warehouse yet.
                            </p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Product</TableHead>
                                        <TableHead>SKU</TableHead>
                                        <TableHead>Variant</TableHead>
                                        <TableHead className="text-right">Qty</TableHead>
                                        {otherWarehouses.length > 0 && (
                                            <TableHead className="text-right">Transfer</TableHead>
                                        )}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {stock.data.map((row) => (
                                        <TableRow key={row.id}>
                                            <TableCell className="font-medium">{row.product_name}</TableCell>
                                            <TableCell className="text-muted-foreground text-sm">
                                                {row.variant_sku ?? row.product_sku ?? '—'}
                                            </TableCell>
                                            <TableCell className="text-sm">
                                                {row.variant_name ?? '—'}
                                            </TableCell>
                                            <TableCell className="text-right font-semibold">
                                                {Number(row.quantity).toFixed(2)}
                                            </TableCell>
                                            {otherWarehouses.length > 0 && (
                                                <TableCell className="text-right">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => openTransfer(row)}
                                                    >
                                                        <ArrowRight className="w-3.5 h-3.5 mr-1" />
                                                        Transfer
                                                    </Button>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>

                {/* Pagination */}
                {stock.last_page > 1 && (
                    <div className="flex justify-center gap-2">
                        {Array.from({ length: stock.last_page }, (_, i) => i + 1).map((p) => (
                            <Button
                                key={p}
                                size="sm"
                                variant={p === stock.current_page ? 'default' : 'outline'}
                                onClick={() =>
                                    router.get(`/admin/warehouses/${warehouse.id}`, { page: p }, { preserveScroll: true })
                                }
                            >
                                {p}
                            </Button>
                        ))}
                    </div>
                )}
            </div>

            {/* Transfer Modal */}
            <Dialog open={!!transferRow} onOpenChange={(open) => !open && setTransferRow(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Transfer Stock</DialogTitle>
                    </DialogHeader>
                    {transferRow && (
                        <div className="space-y-4 py-2">
                            <div className="rounded-md bg-muted/50 px-4 py-3 text-sm space-y-1">
                                <p className="font-medium">{transferRow.product_name}</p>
                                {transferRow.variant_name && (
                                    <p className="text-muted-foreground">Variant: {transferRow.variant_name}</p>
                                )}
                                <p className="text-muted-foreground">
                                    Available at <strong>{warehouse.name}</strong>:{' '}
                                    <strong>{Number(transferRow.quantity).toFixed(2)}</strong> units
                                </p>
                            </div>

                            <div>
                                <Label>Destination Warehouse</Label>
                                <Select
                                    value={transferForm.to_warehouse_id}
                                    onValueChange={(v) => setTransferForm({ ...transferForm, to_warehouse_id: v })}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select destination" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {otherWarehouses.map((wh) => (
                                            <SelectItem key={wh.id} value={String(wh.id)}>
                                                {wh.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div>
                                <Label>Quantity to Transfer</Label>
                                <Input
                                    type="number"
                                    min="0.001"
                                    step="0.001"
                                    max={transferRow.quantity}
                                    value={transferForm.quantity}
                                    onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
                                    placeholder="0"
                                />
                            </div>

                            <div>
                                <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
                                <Input
                                    value={transferForm.notes}
                                    onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                                    placeholder="Reason for transfer"
                                />
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setTransferRow(null)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleTransfer}
                            disabled={processing || !transferForm.to_warehouse_id || !transferForm.quantity}
                        >
                            Transfer
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
