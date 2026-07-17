import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TrendingUp, TrendingDown, DollarSign, LayoutGrid, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

interface CashBookEntry {
    id: number;
    entry_date: string;
    account: string;
    type: string;
    category: string;
    amount: number;
    description: string | null;
    payment_method: string | null;
}

interface Summary {
    [account: string]: { inflow: number; outflow: number };
}

interface PaginatedEntries {
    data: CashBookEntry[];
    current_page: number;
    last_page: number;
    total: number;
}

interface Props {
    entries: PaginatedEntries;
    summary: Summary;
    filters: { from: string; to: string; account: string | null; type: string | null };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Cash Book', href: '/admin/cash-book' },
];

const CATEGORIES = ['Sales', 'Purchase', 'Expense', 'Salary', 'Rent', 'Utility', 'Tax', 'Loan', 'Refund', 'Other'];

export default function CashBookIndex({ entries, summary, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const [filterAccount, setFilterAccount] = useState(filters.account ?? '');
    const [filterType, setFilterType] = useState(filters.type ?? '');

    const [form, setForm] = useState({
        entry_date: new Date().toISOString().split('T')[0],
        account: 'cash',
        type: 'inflow',
        category: '',
        amount: '',
        description: '',
        payment_method: '',
    });
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);

    const handleFilter = () => {
        router.get('/admin/cash-book', { from, to, account: filterAccount || undefined, type: filterType || undefined }, {
            preserveState: true, replace: true,
        });
    };

    const handleAdd = async () => {
        if (!form.entry_date || !form.category || !form.amount) { toast.error('Date, category and amount are required.'); return; }
        setSaving(true);
        try {
            await axios.post('/admin/cash-book', { ...form, amount: parseFloat(form.amount) });
            toast.success('Entry recorded.');
            setForm({ entry_date: new Date().toISOString().split('T')[0], account: 'cash', type: 'inflow', category: '', amount: '', description: '', payment_method: '' });
            setShowForm(false);
            router.reload();
        } catch { toast.error('Failed to save entry.'); }
        finally { setSaving(false); }
    };

    const handleDelete = (id: number) => {
        if (!confirm('Delete this entry?')) return;
        router.delete(`/admin/cash-book/${id}`, {
            onSuccess: () => toast.success('Deleted.'),
            onError: () => toast.error('Delete failed.'),
        });
    };

    const allAccounts = ['cash', 'bank', 'upi'];
    const totalInflow = Object.values(summary).reduce((a, v) => a + (Number(v.inflow) || 0), 0);
    const totalOutflow = Object.values(summary).reduce((a, v) => a + (Number(v.outflow) || 0), 0);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Cash Book" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Cash Book</h1>
                        <p className="text-muted-foreground mt-2">Track cash, bank and UPI inflows and outflows</p>
                    </div>
                    <Button onClick={() => setShowForm(!showForm)}><Plus className="h-4 w-4 mr-2" />{showForm ? 'Cancel' : 'Add Entry'}</Button>
                </div>

                {/* Add Entry Form */}
                {showForm && (
                    <Card>
                        <CardHeader><CardTitle>New Entry</CardTitle></CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1">Date</label>
                                    <Input type="date" value={form.entry_date} onChange={e => setForm({ ...form, entry_date: e.target.value })} />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1">Account</label>
                                    <select className="w-full border rounded px-2 py-2 text-sm" value={form.account} onChange={e => setForm({ ...form, account: e.target.value })}>
                                        <option value="cash">Cash</option>
                                        <option value="bank">Bank</option>
                                        <option value="upi">UPI</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1">Type</label>
                                    <select className="w-full border rounded px-2 py-2 text-sm" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                                        <option value="inflow">Inflow (Money In)</option>
                                        <option value="outflow">Outflow (Money Out)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1">Category</label>
                                    <select className="w-full border rounded px-2 py-2 text-sm" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                                        <option value="">Select...</option>
                                        {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1">Amount (₹)</label>
                                    <Input type="number" placeholder="0.00" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} />
                                </div>
                                <div>
                                    <label className="text-xs text-gray-500 block mb-1">Payment Method</label>
                                    <Input placeholder="Cash / NEFT / UPI..." value={form.payment_method} onChange={e => setForm({ ...form, payment_method: e.target.value })} />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="text-xs text-gray-500 block mb-1">Description</label>
                                    <Input placeholder="Details..." value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                                </div>
                            </div>
                            <div className="mt-3">
                                <Button onClick={handleAdd} disabled={saving}>Save Entry</Button>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Summary Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Inflow</CardTitle>
                            <TrendingUp className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold text-green-700">₹{totalInflow.toLocaleString()}</div></CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Outflow</CardTitle>
                            <TrendingDown className="h-4 w-4 text-red-600" />
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold text-red-700">₹{totalOutflow.toLocaleString()}</div></CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Net Balance</CardTitle>
                            <DollarSign className={`h-4 w-4 ${totalInflow - totalOutflow >= 0 ? 'text-blue-600' : 'text-orange-600'}`} />
                        </CardHeader>
                        <CardContent><div className={`text-2xl font-bold ${totalInflow - totalOutflow >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>₹{(totalInflow - totalOutflow).toLocaleString()}</div></CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">By Account</CardTitle>
                            <LayoutGrid className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-xs mt-1 space-y-0.5">
                                {allAccounts.map(acc => (
                                    summary[acc] ? (
                                        <div key={acc} className="flex justify-between">
                                            <span className="capitalize font-medium">{acc}</span>
                                            <span className="text-green-600">+{(Number(summary[acc].inflow) || 0).toLocaleString()}</span>
                                            <span className="text-red-500">-{(Number(summary[acc].outflow) || 0).toLocaleString()}</span>
                                        </div>
                                    ) : null
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Entries Table */}
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <CardTitle>Cash Book Entries</CardTitle>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                                <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                                <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={filterAccount} onChange={e => setFilterAccount(e.target.value)}>
                                    <option value="">All Accounts</option>
                                    <option value="cash">Cash</option>
                                    <option value="bank">Bank</option>
                                    <option value="upi">UPI</option>
                                </select>
                                <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={filterType} onChange={e => setFilterType(e.target.value)}>
                                    <option value="">All Types</option>
                                    <option value="inflow">Inflow</option>
                                    <option value="outflow">Outflow</option>
                                </select>
                                <Button variant="outline" onClick={handleFilter}>Filter</Button>
                                <Button variant="outline" size="icon" onClick={() => router.reload()}><RefreshCw className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Account</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Category</TableHead>
                                        <TableHead>Description</TableHead>
                                        <TableHead className="text-right">Amount</TableHead>
                                        <TableHead className="w-[80px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {entries.data.length === 0 ? (
                                        <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">No entries for selected period.</TableCell></TableRow>
                                    ) : entries.data.map(e => (
                                        <TableRow key={e.id}>
                                            <TableCell>{e.entry_date}</TableCell>
                                            <TableCell className="capitalize">{e.account}</TableCell>
                                            <TableCell><Badge variant={e.type === 'inflow' ? 'default' : 'destructive'} className="text-xs">{e.type === 'inflow' ? '▲ In' : '▼ Out'}</Badge></TableCell>
                                            <TableCell>{e.category}</TableCell>
                                            <TableCell className="text-muted-foreground max-w-xs truncate">{e.description}</TableCell>
                                            <TableCell className={`text-right font-medium ${e.type === 'inflow' ? 'text-green-700' : 'text-red-600'}`}>
                                                {e.type === 'inflow' ? '+' : '-'}₹{Number(e.amount).toLocaleString()}
                                            </TableCell>
                                            <TableCell><Button size="sm" variant="destructive" onClick={() => handleDelete(e.id)}>Del</Button></TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{entries.total} entries — Page {entries.current_page} of {entries.last_page}</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/cash-book', { ...filters, page: 1 }, { preserveState: true, replace: true })} disabled={entries.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/cash-book', { ...filters, page: entries.current_page - 1 }, { preserveState: true, replace: true })} disabled={entries.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {entries.current_page} of {entries.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/cash-book', { ...filters, page: entries.current_page + 1 }, { preserveState: true, replace: true })} disabled={entries.current_page >= entries.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/cash-book', { ...filters, page: entries.last_page }, { preserveState: true, replace: true })} disabled={entries.current_page >= entries.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

