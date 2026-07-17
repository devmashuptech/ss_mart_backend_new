import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DollarSign, FileText } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface ExpenseRow { id: number; expense_date: string; category: string; amount: number; payment_method: string | null; description: string | null; reference_number: string | null; }
interface Props {
    rows: { data: ExpenseRow[]; current_page: number; last_page: number; total: number };
    byCategory: Array<{ category: string; count: number; total: number }>;
    total: number;
    categories: string[];
    filters: { from: string; to: string; category: string | null };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Expense Report', href: '/admin/reports/expenses' },
];

export default function ExpensesReport({ rows, byCategory, total, categories, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const [category, setCategory] = useState(filters.category ?? '');

    const handleFilter = () => router.get('/admin/reports/expenses', { from, to, category: category || undefined }, { preserveState: true, replace: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Expense Report" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Expense Report</h1>
                        <p className="text-muted-foreground mt-2">Analyse operating expenses by category and date range</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={category} onChange={e => setCategory(e.target.value)}>
                            <option value="">All Categories</option>
                            {categories.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Expenses</CardTitle><DollarSign className="h-4 w-4 text-red-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-red-600">₹{Number(total).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Entries</CardTitle><FileText className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{rows.total}</div></CardContent></Card>
                </div>

                <Card>
                    <CardHeader><CardTitle>By Category</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Category</TableHead><TableHead>Entries</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">% of Total</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {byCategory.map((c, i) => (
                                        <TableRow key={i}>
                                            <TableCell className="font-medium">{c.category}</TableCell>
                                            <TableCell>{c.count}</TableCell>
                                            <TableCell className="text-right">₹{Number(c.total).toLocaleString()}</TableCell>
                                            <TableCell className="text-right text-muted-foreground">{total > 0 ? ((c.total / total) * 100).toFixed(1) : 0}%</TableCell>
                                        </TableRow>
                                    ))}
                                    {byCategory.length === 0 && <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">No data</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>All Expenses ({rows.total})</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Category</TableHead><TableHead>Description</TableHead><TableHead>Method</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {rows.data.map(r => (
                                        <TableRow key={r.id}>
                                            <TableCell>{r.expense_date}</TableCell>
                                            <TableCell>{r.category}</TableCell>
                                            <TableCell className="max-w-xs truncate text-muted-foreground">{r.description}</TableCell>
                                            <TableCell className="text-xs text-muted-foreground">{r.payment_method}</TableCell>
                                            <TableCell className="text-right font-medium">₹{Number(r.amount).toLocaleString()}</TableCell>
                                        </TableRow>
                                    ))}
                                    {rows.data.length === 0 && <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No expenses</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

