import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ShoppingCart, DollarSign, Receipt } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface Props {
    summary: { total_orders: number; total_revenue: number; total_cgst: number; total_sgst: number; total_igst: number } | null;
    byDay: Array<{ date: string; orders: number; revenue: number }>;
    topProducts: Array<{ product_name: string; qty_sold: number; revenue: number }>;
    filters: { from: string; to: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Sales Report', href: '/admin/reports/sales' },
];

export default function SalesReport({ summary, byDay, topProducts, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);

    const handleFilter = () => {
        router.get('/admin/reports/sales', { from, to }, { preserveState: true, replace: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Sales Report" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Sales Report</h1>
                        <p className="text-muted-foreground mt-2">Track sales revenue, tax collected, and product performance</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                {/* Summary */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Orders</CardTitle><ShoppingCart className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{summary?.total_orders ?? 0}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Revenue</CardTitle><DollarSign className="h-4 w-4 text-green-600" /></CardHeader><CardContent><div className="text-2xl font-bold">₹{Number(summary?.total_revenue ?? 0).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">CGST Collected</CardTitle><Receipt className="h-4 w-4 text-blue-600" /></CardHeader><CardContent><div className="text-2xl font-bold">₹{Number(summary?.total_cgst ?? 0).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">IGST Collected</CardTitle><Receipt className="h-4 w-4 text-purple-600" /></CardHeader><CardContent><div className="text-2xl font-bold">₹{Number(summary?.total_igst ?? 0).toLocaleString()}</div></CardContent></Card>
                </div>

                {/* Daily Breakdown */}
                <Card>
                    <CardHeader><CardTitle>Daily Breakdown</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Orders</TableHead><TableHead className="text-right">Revenue</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {byDay.map(r => (
                                        <TableRow key={r.date}>
                                            <TableCell>{r.date}</TableCell>
                                            <TableCell>{r.orders}</TableCell>
                                            <TableCell className="text-right font-medium">₹{Number(r.revenue).toLocaleString()}</TableCell>
                                        </TableRow>
                                    ))}
                                    {byDay.length === 0 && <TableRow><TableCell colSpan={3} className="h-24 text-center text-muted-foreground">No data</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                {/* Top Products */}
                <Card>
                    <CardHeader><CardTitle>Top Products by Revenue</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Qty Sold</TableHead><TableHead className="text-right">Revenue</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {topProducts.map((p, i) => (
                                        <TableRow key={i}>
                                            <TableCell>{p.product_name}</TableCell>
                                            <TableCell>{p.qty_sold}</TableCell>
                                            <TableCell className="text-right font-medium">₹{Number(p.revenue).toLocaleString()}</TableCell>
                                        </TableRow>
                                    ))}
                                    {topProducts.length === 0 && <TableRow><TableCell colSpan={3} className="h-24 text-center text-muted-foreground">No data</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

