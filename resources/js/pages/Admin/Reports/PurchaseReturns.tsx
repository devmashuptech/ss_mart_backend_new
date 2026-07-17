import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { RotateCcw, Package, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface Row { id: number; return_date: string; return_number: string; supplier: string; total_amount: number; status: string; notes: string | null; }
interface Props {
    summary: { total: number; total_amount: number } | null;
    rows: { data: Row[]; current_page: number; last_page: number; total: number };
    filters: { from: string; to: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Purchase Returns', href: '/admin/reports/purchase-returns' },
];

export default function PurchaseReturns({ summary, rows, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const handleFilter = () => router.get('/admin/reports/purchase-returns', { from, to }, { preserveState: true, replace: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Purchase Returns Report" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Purchase Returns Report</h1>
                        <p className="text-muted-foreground mt-2">Track goods returned to suppliers</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Returns</CardTitle><RotateCcw className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{summary?.total ?? 0}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Value</CardTitle><Package className="h-4 w-4 text-blue-600" /></CardHeader><CardContent><div className="text-2xl font-bold">₹{Number(summary?.total_amount ?? 0).toLocaleString()}</div></CardContent></Card>
                </div>

                <Card>
                    <CardHeader><CardTitle>Purchase Returns ({rows.total})</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Return #</TableHead><TableHead>Supplier</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {rows.data.map(r => (
                                        <TableRow key={r.id}>
                                            <TableCell>{r.return_date}</TableCell>
                                            <TableCell className="font-mono text-xs">{r.return_number}</TableCell>
                                            <TableCell>{r.supplier}</TableCell>
                                            <TableCell><Badge variant={r.status === 'approved' ? 'default' : 'secondary'} className="text-xs">{r.status}</Badge></TableCell>
                                            <TableCell className="text-right font-medium">₹{Number(r.total_amount).toLocaleString()}</TableCell>
                                        </TableRow>
                                    ))}
                                    {rows.data.length === 0 && <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No returns</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{rows.total} total — Page {rows.current_page} of {rows.last_page}</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/purchase-returns', { from, to, page: 1 }, { preserveState: true, replace: true })} disabled={rows.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/purchase-returns', { from, to, page: rows.current_page - 1 }, { preserveState: true, replace: true })} disabled={rows.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {rows.current_page} of {rows.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/purchase-returns', { from, to, page: rows.current_page + 1 }, { preserveState: true, replace: true })} disabled={rows.current_page >= rows.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/purchase-returns', { from, to, page: rows.last_page }, { preserveState: true, replace: true })} disabled={rows.current_page >= rows.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

