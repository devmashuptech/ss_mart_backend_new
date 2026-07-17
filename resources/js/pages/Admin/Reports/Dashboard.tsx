import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TrendingUp, TrendingDown, DollarSign, Users, Package, Award } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface DayRevenue { date: string; revenue: number; orders: number; }
interface CategoryRevenue { category: string; revenue: number; }
interface OrderStatus { status: string; count: number; }
interface Props {
    sales: { orders: number; revenue: number } | null;
    newCustomers: number;
    purchases: { bills: number; amount: number } | null;
    expenses: number;
    topCategories: CategoryRevenue[];
    revenueByDay: DayRevenue[];
    ordersByStatus: OrderStatus[];
    loyaltyStats: { accounts: number; total_points: number } | null;
    filters: { from: string; to: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Business Dashboard', href: '/admin/reports/dashboard' },
];

const STATUS_COLORS: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-700',
    processing: 'bg-blue-100 text-blue-700',
    shipped: 'bg-indigo-100 text-indigo-700',
    delivered: 'bg-green-100 text-green-700',
    cancelled: 'bg-red-100 text-red-700',
};

export default function BusinessDashboard({ sales, newCustomers, purchases, expenses, topCategories, revenueByDay, ordersByStatus, loyaltyStats, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);

    const handleFilter = () => router.get('/admin/reports/dashboard', { from, to }, { preserveState: true, replace: true });

    const grossProfit = (sales?.revenue ?? 0) - expenses;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Business Performance Dashboard" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Business Performance Dashboard</h1>
                        <p className="text-muted-foreground mt-2">High-level overview of revenue, expenses, customers, and inventory</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                {/* KPI Grid */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Revenue</CardTitle><TrendingUp className="h-4 w-4 text-green-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-green-700">₹{Number(sales?.revenue ?? 0).toLocaleString()}</div><p className="text-xs text-muted-foreground mt-1">{sales?.orders ?? 0} orders</p></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Expenses</CardTitle><TrendingDown className="h-4 w-4 text-red-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-red-700">₹{Number(expenses).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Est. Profit</CardTitle><DollarSign className={`h-4 w-4 ${grossProfit >= 0 ? 'text-blue-600' : 'text-orange-600'}`} /></CardHeader><CardContent><div className={`text-2xl font-bold ${grossProfit >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>₹{Number(grossProfit).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">New Customers</CardTitle><Users className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{newCustomers}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Purchases</CardTitle><Package className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">₹{Number(purchases?.amount ?? 0).toLocaleString()}</div><p className="text-xs text-muted-foreground mt-1">{purchases?.bills ?? 0} bills</p></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Loyalty Accounts</CardTitle><Award className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{loyaltyStats?.accounts ?? 0}</div><p className="text-xs text-muted-foreground mt-1">{loyaltyStats?.total_points ?? 0} pts</p></CardContent></Card>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Revenue by Day */}
                    <Card>
                        <CardHeader><CardTitle>Daily Revenue</CardTitle></CardHeader>
                        <CardContent>
                            <div className="rounded-md border max-h-64 overflow-y-auto">
                                <Table>
                                    <TableHeader className="sticky top-0 bg-card"><TableRow><TableHead>Date</TableHead><TableHead className="text-right">Orders</TableHead><TableHead className="text-right">Revenue</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {revenueByDay.map(r => (
                                            <TableRow key={r.date}>
                                                <TableCell>{r.date}</TableCell>
                                                <TableCell className="text-right">{r.orders}</TableCell>
                                                <TableCell className="text-right font-medium">₹{Number(r.revenue).toLocaleString()}</TableCell>
                                            </TableRow>
                                        ))}
                                        {revenueByDay.length === 0 && <TableRow><TableCell colSpan={3} className="h-24 text-center text-muted-foreground">No data</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Orders by Status */}
                    <Card>
                        <CardHeader><CardTitle>Orders by Status</CardTitle></CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                {ordersByStatus.map(s => (
                                    <div key={s.status} className="flex items-center justify-between">
                                        <span className={`px-2 py-0.5 rounded text-sm font-medium ${STATUS_COLORS[s.status] ?? 'bg-gray-100 text-gray-700'}`}>
                                            {s.status}
                                        </span>
                                        <span className="font-bold">{s.count}</span>
                                    </div>
                                ))}
                                {ordersByStatus.length === 0 && <p className="text-center text-muted-foreground py-4">No orders</p>}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Top Categories */}
                    <Card>
                        <CardHeader><CardTitle>Top Categories by Revenue</CardTitle></CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader><TableRow><TableHead>Category</TableHead><TableHead className="text-right">Revenue</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {topCategories.map((c, i) => (
                                            <TableRow key={i}>
                                                <TableCell>{c.category}</TableCell>
                                                <TableCell className="text-right font-medium">₹{Number(c.revenue).toLocaleString()}</TableCell>
                                            </TableRow>
                                        ))}
                                        {topCategories.length === 0 && <TableRow><TableCell colSpan={2} className="h-24 text-center text-muted-foreground">No data</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Quick Links to Other Reports */}
                    <Card>
                        <CardHeader><CardTitle>Quick Links</CardTitle></CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 gap-2">
                                {[
                                    ['Sales', '/admin/reports/sales'],
                                    ['Purchases', '/admin/reports/purchases'],
                                    ['Profit & Loss', '/admin/reports/profit-loss'],
                                    ['GST', '/admin/reports/gst'],
                                    ['Stock', '/admin/reports/stock'],
                                    ['Expenses', '/admin/reports/expenses'],
                                    ['Customer Ledger', '/admin/reports/customer-ledger'],
                                    ['Supplier Ledger', '/admin/reports/supplier-ledger'],
                                    ['Sale Returns', '/admin/reports/sale-returns'],
                                    ['Purchase Returns', '/admin/reports/purchase-returns'],
                                    ['Affiliate', '/admin/reports/affiliate'],
                                ].map(([label, href]) => (
                                    <a key={href} href={href} className="block px-3 py-2 bg-muted hover:bg-muted/80 rounded text-sm transition-colors">
                                        {label} →
                                    </a>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}

