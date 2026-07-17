import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FileText, DollarSign, CreditCard, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface PurchaseRow { id: number; invoice_number: string; purchase_date: string; supplier: string; total_amount: number; amount_paid: number; status: string; }
interface Props {
    summary: { total_bills: number; total_subtotal: number; total_tax: number; total_amount: number; total_paid: number; total_due: number } | null;
    bySupplier: Array<{ supplier: string; bills: number; amount: number }>;
    rows: { data: PurchaseRow[]; current_page: number; last_page: number; total: number };
    filters: { from: string; to: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Purchase Report', href: '/admin/reports/purchases' },
];

export default function PurchasesReport({ summary, bySupplier, rows, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);

    const handleFilter = () => router.get('/admin/reports/purchases', { from, to }, { preserveState: true, replace: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Purchase Report" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Purchase Report</h1>
                        <p className="text-muted-foreground mt-2">Track stock purchases, supplier payments, and dues</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Bills</CardTitle><FileText className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{summary?.total_bills ?? 0}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Amount</CardTitle><DollarSign className="h-4 w-4 text-blue-600" /></CardHeader><CardContent><div className="text-2xl font-bold">₹{Number(summary?.total_amount ?? 0).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Paid</CardTitle><CreditCard className="h-4 w-4 text-green-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-green-600">₹{Number(summary?.total_paid ?? 0).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Due</CardTitle><CreditCard className="h-4 w-4 text-red-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-red-600">₹{Number(summary?.total_due ?? 0).toLocaleString()}</div></CardContent></Card>
                </div>

                <Card>
                    <CardHeader><CardTitle>By Supplier</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Supplier</TableHead><TableHead>Bills</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {bySupplier.map((s, i) => <TableRow key={i}><TableCell>{s.supplier}</TableCell><TableCell>{s.bills}</TableCell><TableCell className="text-right font-medium">₹{Number(s.amount).toLocaleString()}</TableCell></TableRow>)}
                                    {bySupplier.length === 0 && <TableRow><TableCell colSpan={3} className="h-24 text-center text-muted-foreground">No data</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>All Purchases</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Date</TableHead><TableHead>Supplier</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">Paid</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {rows.data.map(r => (
                                        <TableRow key={r.id}>
                                            <TableCell className="font-mono text-xs">{r.invoice_number}</TableCell>
                                            <TableCell>{r.purchase_date}</TableCell>
                                            <TableCell>{r.supplier}</TableCell>
                                            <TableCell className="text-right">₹{Number(r.total_amount).toLocaleString()}</TableCell>
                                            <TableCell className="text-right text-green-600">₹{Number(r.amount_paid).toLocaleString()}</TableCell>
                                            <TableCell><Badge variant={r.status === 'received' ? 'default' : 'secondary'} className="text-xs">{r.status}</Badge></TableCell>
                                        </TableRow>
                                    ))}
                                    {rows.data.length === 0 && <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No purchases</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{rows.total} total — Page {rows.current_page} of {rows.last_page}</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/purchases', { from, to, page: 1 }, { preserveState: true, replace: true })} disabled={rows.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/purchases', { from, to, page: rows.current_page - 1 }, { preserveState: true, replace: true })} disabled={rows.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {rows.current_page} of {rows.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/purchases', { from, to, page: rows.current_page + 1 }, { preserveState: true, replace: true })} disabled={rows.current_page >= rows.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/purchases', { from, to, page: rows.last_page }, { preserveState: true, replace: true })} disabled={rows.current_page >= rows.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

