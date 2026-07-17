import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { RotateCcw, Eye, CheckCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Purchases', href: '/admin/purchases' },
    { title: 'Purchase Returns', href: '/admin/purchases/returns' },
];

interface PurchaseReturnItem {
    id: number;
    product_name: string;
    quantity: number;
    purchase_price: number;
    total: number;
}

interface PurchaseReturn {
    id: number;
    return_number: string;
    return_date: string;
    total_amount: number;
    reason: string | null;
    status: 'pending' | 'approved';
    credit_note_number: string | null;
    created_at: string;
    purchase: { id: number; invoice_number: string } | null;
    party: { id: number; name: string } | null;
    items: PurchaseReturnItem[];
}

const STATUS_COLORS: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800',
    approved: 'bg-green-100 text-green-800',
};

export default function PurchaseReturns({
    returns,
    filters,
}: {
    returns: { data: PurchaseReturn[]; current_page: number; last_page: number; total: number };
    filters: { status?: string };
}) {
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');
    const [expandedId, setExpandedId] = useState<number | null>(null);
    const [approvingId, setApprovingId] = useState<number | null>(null);

    const applyFilters = (newStatus: string) => {
        setStatusFilter(newStatus);
        router.get('/admin/purchases/returns', { status: newStatus || undefined }, { preserveState: true, replace: true });
    };

    const handleApprove = async (ret: PurchaseReturn) => {
        if (!confirm(`Approve return ${ret.return_number}? This will restock items.`)) return;
        setApprovingId(ret.id);
        try {
            await axios.post(`/admin/purchase-returns/${ret.id}/approve`);
            toast.success(`Return ${ret.return_number} approved — stock updated.`);
            router.reload();
        } catch (e: any) {
            toast.error(e?.response?.data?.message || 'Failed to approve return.');
        } finally {
            setApprovingId(null);
        }
    };

    const goToPage = (page: number) => {
        router.get('/admin/purchases/returns', { status: statusFilter || undefined, page }, { preserveState: true, replace: true });
    };

    const fmt = (v: number | string) =>
        '₹' + parseFloat(String(v)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Purchase Returns" />
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Purchase Returns</h1>
                        <p className="text-muted-foreground mt-1">Manage supplier / purchase return requests</p>
                    </div>
                    <Button variant="outline" onClick={() => router.visit('/admin/purchases')}>
                        ← Back to Purchases
                    </Button>
                </div>

                {/* Filters */}
                <Card>
                    <CardContent className="pt-4 pb-4">
                        <div className="flex flex-wrap gap-2">
                            {['', 'pending', 'approved'].map((s) => (
                                <Button
                                    key={s}
                                    size="sm"
                                    variant={statusFilter === s ? 'default' : 'outline'}
                                    onClick={() => applyFilters(s)}
                                >
                                    {s === '' ? 'All' : s.charAt(0).toUpperCase() + s.slice(1)}
                                </Button>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <RotateCcw className="h-5 w-5" />
                            Returns ({returns.total})
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {returns.data.length === 0 ? (
                            <div className="text-center py-12 text-muted-foreground">
                                <RotateCcw className="h-10 w-10 mx-auto mb-3 opacity-30" />
                                <p>No purchase returns found.</p>
                            </div>
                        ) : (
                            <div className="rounded-md border overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Return #</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Supplier</TableHead>
                                            <TableHead>Purchase Ref</TableHead>
                                            <TableHead className="text-right">Amount</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Credit Note</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {returns.data.map((ret) => (
                                            <>
                                                <TableRow
                                                    key={ret.id}
                                                    className="cursor-pointer hover:bg-muted/50"
                                                    onClick={() => setExpandedId(expandedId === ret.id ? null : ret.id)}
                                                >
                                                    <TableCell className="font-medium">{ret.return_number}</TableCell>
                                                    <TableCell>{ret.return_date ? new Date(ret.return_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</TableCell>
                                                    <TableCell>{ret.party?.name ?? '—'}</TableCell>
                                                    <TableCell>
                                                        {ret.purchase ? (
                                                            <button
                                                                className="text-primary underline text-sm"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    router.visit(`/admin/purchases/${ret.purchase!.id}`);
                                                                }}
                                                            >
                                                                {ret.purchase.invoice_number}
                                                            </button>
                                                        ) : '—'}
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold">{fmt(ret.total_amount)}</TableCell>
                                                    <TableCell>
                                                        <Badge className={STATUS_COLORS[ret.status] ?? ''}>
                                                            {ret.status.charAt(0).toUpperCase() + ret.status.slice(1)}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-sm text-muted-foreground">
                                                        {ret.credit_note_number ?? '—'}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => setExpandedId(expandedId === ret.id ? null : ret.id)}
                                                            >
                                                                <Eye className="h-3.5 w-3.5 mr-1" />
                                                                Items
                                                            </Button>
                                                            {ret.status === 'pending' && (
                                                                <Button
                                                                    size="sm"
                                                                    className="bg-green-600 hover:bg-green-700 text-white"
                                                                    disabled={approvingId === ret.id}
                                                                    onClick={() => handleApprove(ret)}
                                                                >
                                                                    <CheckCircle className="h-3.5 w-3.5 mr-1" />
                                                                    {approvingId === ret.id ? 'Approving…' : 'Approve'}
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>

                                                {/* Expanded items row */}
                                                {expandedId === ret.id && (
                                                    <TableRow key={`${ret.id}-items`}>
                                                        <TableCell colSpan={8} className="bg-muted/30 p-4">
                                                            {ret.reason && (
                                                                <p className="text-sm text-muted-foreground mb-3">
                                                                    <span className="font-medium">Reason:</span> {ret.reason}
                                                                </p>
                                                            )}
                                                            <table className="w-full text-sm">
                                                                <thead>
                                                                    <tr className="border-b text-muted-foreground">
                                                                        <th className="text-left py-1 pr-4">Product</th>
                                                                        <th className="text-right py-1 pr-4">Qty</th>
                                                                        <th className="text-right py-1 pr-4">Unit Price</th>
                                                                        <th className="text-right py-1">Total</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {ret.items.map((item) => (
                                                                        <tr key={item.id} className="border-b last:border-0">
                                                                            <td className="py-1.5 pr-4">{item.product_name}</td>
                                                                            <td className="text-right pr-4">{item.quantity}</td>
                                                                            <td className="text-right pr-4">{fmt(item.purchase_price)}</td>
                                                                            <td className="text-right font-medium">{fmt(item.total)}</td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                                <tfoot>
                                                                    <tr>
                                                                        <td colSpan={3} className="text-right pt-2 font-semibold">Total</td>
                                                                        <td className="text-right pt-2 font-bold">{fmt(ret.total_amount)}</td>
                                                                    </tr>
                                                                </tfoot>
                                                            </table>
                                                        </TableCell>
                                                    </TableRow>
                                                )}
                                            </>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        )}

                        {/* Pagination */}
                        {returns.last_page > 1 && (
                            <div className="flex items-center justify-between mt-4">
                                <p className="text-sm text-muted-foreground">
                                    Page {returns.current_page} of {returns.last_page} — {returns.total} total
                                </p>
                                <div className="flex gap-1">
                                    <Button size="sm" variant="outline" disabled={returns.current_page === 1} onClick={() => goToPage(1)}><ChevronsLeft className="h-4 w-4" /></Button>
                                    <Button size="sm" variant="outline" disabled={returns.current_page === 1} onClick={() => goToPage(returns.current_page - 1)}><ChevronLeft className="h-4 w-4" /></Button>
                                    <Button size="sm" variant="outline" disabled={returns.current_page === returns.last_page} onClick={() => goToPage(returns.current_page + 1)}><ChevronRight className="h-4 w-4" /></Button>
                                    <Button size="sm" variant="outline" disabled={returns.current_page === returns.last_page} onClick={() => goToPage(returns.last_page)}><ChevronsRight className="h-4 w-4" /></Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
