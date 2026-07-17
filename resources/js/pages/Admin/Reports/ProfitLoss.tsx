import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TrendingUp, DollarSign } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface Props {
    revenue: number;
    cogs: number;
    purchasesTotal: number;
    totalExpenses: number;
    refunds: number;
    grossProfit: number;
    netProfit: number;
    byMonth: Array<{ month: string; revenue: number }>;
    filters: { from: string; to: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Profit & Loss', href: '/admin/reports/profit-loss' },
];

const Row = ({ label, value, negative, bold, indent }: { label: string; value: number; negative?: boolean; bold?: boolean; indent?: boolean }) => (
    <div className={`flex justify-between items-center py-2 border-b ${bold ? 'font-bold text-base' : 'text-sm'} ${indent ? 'pl-6 text-gray-600' : ''}`}>
        <span>{label}</span>
        <span className={negative ? 'text-red-600' : value >= 0 ? 'text-gray-800' : 'text-red-600'}>
            {negative ? '–' : ''}₹{Math.abs(value).toLocaleString()}
        </span>
    </div>
);

export default function ProfitLoss({ revenue, cogs, purchasesTotal, totalExpenses, refunds, grossProfit, netProfit, byMonth, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const handleFilter = () => router.get('/admin/reports/profit-loss', { from, to }, { preserveState: true, replace: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Profit & Loss" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Profit &amp; Loss Statement</h1>
                        <p className="text-muted-foreground mt-2">Revenue, cost of goods sold, expenses, and net profit</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Revenue</CardTitle><TrendingUp className="h-4 w-4 text-green-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-green-700">₹{Number(revenue).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Gross Profit</CardTitle><DollarSign className={`h-4 w-4 ${grossProfit >= 0 ? 'text-blue-600' : 'text-orange-600'}`} /></CardHeader><CardContent><div className={`text-2xl font-bold ${grossProfit >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>₹{Number(grossProfit).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Net Profit</CardTitle><DollarSign className={`h-4 w-4 ${netProfit >= 0 ? 'text-indigo-600' : 'text-red-600'}`} /></CardHeader><CardContent><div className={`text-2xl font-bold ${netProfit >= 0 ? 'text-indigo-700' : 'text-red-700'}`}>₹{Number(netProfit).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Expenses</CardTitle><TrendingUp className="h-4 w-4 text-red-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-red-700">₹{Number(totalExpenses).toLocaleString()}</div></CardContent></Card>
                </div>

                <Card>
                    <CardHeader><CardTitle>P&L Statement</CardTitle></CardHeader>
                    <CardContent>
                        <div className="max-w-lg space-y-0">
                            <Row label="Gross Revenue" value={revenue} />
                            <Row label="Less: Refunds / Returns" value={refunds} negative indent />
                            <Row label="Net Revenue" value={revenue - refunds} bold />
                            <div className="mt-4" />
                            <Row label="Cost of Goods Sold (COGS)" value={cogs} negative />
                            <Row label="Gross Profit" value={grossProfit} bold />
                            <div className="mt-4" />
                            <Row label="Operating Expenses" value={totalExpenses} negative />
                            <Row label="Net Profit / (Loss)" value={netProfit} bold />
                        </div>
                        <p className="text-xs text-gray-400 mt-4">
                            Note: COGS is estimated from cost_price on order items. Purchases total (₹{Number(purchasesTotal).toLocaleString()}) includes all stock bought in this period.
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>Revenue by Month</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Revenue</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {byMonth.map(m => (
                                        <TableRow key={m.month}>
                                            <TableCell>{m.month}</TableCell>
                                            <TableCell className="text-right font-medium">₹{Number(m.revenue).toLocaleString()}</TableCell>
                                        </TableRow>
                                    ))}
                                    {byMonth.length === 0 && <TableRow><TableCell colSpan={2} className="h-24 text-center text-muted-foreground">No data</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

