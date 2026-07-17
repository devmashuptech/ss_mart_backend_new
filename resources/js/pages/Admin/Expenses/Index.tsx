import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Receipt, Search, Plus, Pencil, Trash2, FolderOpen, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Expenses', href: '/admin/expenses' }];

interface ExpenseCategory { id: number; name: string; }
interface Expense {
    id: number;
    expense_date: string;
    title: string;
    description: string | null;
    amount: number;
    payment_method: string;
    reference: string | null;
    category: ExpenseCategory | null;
}

const EMPTY_FORM = {
    expense_category_id: '', expense_date: new Date().toISOString().slice(0, 10),
    title: '', description: '', amount: '', payment_method: 'cash', reference: '',
};

const PAYMENT_METHODS = ['cash', 'bank', 'upi', 'cheque'];

export default function ExpensesIndex({
    expenses,
    categories,
    total,
    filters,
}: {
    expenses: { data: Expense[]; current_page: number; last_page: number; total: number };
    categories: ExpenseCategory[];
    total: number;
    filters: { search?: string; category_id?: string; from?: string; to?: string };
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [categoryFilter, setCategoryFilter] = useState(filters.category_id ?? '');
    const [from, setFrom] = useState(filters.from ?? '');
    const [to, setTo] = useState(filters.to ?? '');
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<Expense | null>(null);
    const [form, setForm] = useState({ ...EMPTY_FORM });
    const [saving, setSaving] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);

    const applyFilters = (extra: Record<string, any> = {}) => {
        router.get('/admin/expenses', {
            search: search || undefined,
            category_id: categoryFilter || undefined,
            from: from || undefined,
            to: to || undefined,
            ...extra,
        }, { preserveState: true, replace: true });
    };

    const openCreate = () => { setEditing(null); setForm({ ...EMPTY_FORM }); setShowForm(true); };
    const openEdit = (e: Expense) => {
        setEditing(e);
        setForm({
            expense_category_id: String(e.category?.id ?? ''),
            expense_date: e.expense_date,
            title: e.title,
            description: e.description ?? '',
            amount: String(e.amount),
            payment_method: e.payment_method,
            reference: e.reference ?? '',
        });
        setShowForm(true);
    };

    const save = async () => {
        setSaving(true);
        try {
            if (editing) {
                await axios.put(`/admin/expenses/${editing.id}`, form);
                toast.success('Expense updated.');
            } else {
                await axios.post('/admin/expenses', form);
                toast.success('Expense recorded.');
            }
            setShowForm(false);
            router.reload();
        } catch (err: any) {
            const errors = err.response?.data?.errors;
            if (errors) Object.values(errors).flat().forEach((m: any) => toast.error(m));
            else toast.error(err.response?.data?.message ?? 'Save failed');
        } finally { setSaving(false); }
    };

    const destroy = async (id: number) => {
        try {
            await axios.delete(`/admin/expenses/${id}`);
            toast.success('Expense deleted.');
            setDeleteId(null);
            router.reload();
        } catch { toast.error('Delete failed'); }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Expenses" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Expenses</h1>
                        <p className="text-muted-foreground mt-2">Track and manage business expenses</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" onClick={() => router.visit('/admin/expenses/categories')}>
                            <FolderOpen className="h-4 w-4 mr-2" />Categories
                        </Button>
                        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Add Expense</Button>
                    </div>
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <CardTitle>All Expenses</CardTitle>
                                <p className="text-sm text-muted-foreground mt-1">Filtered total: <span className="font-semibold text-orange-600">₹{Number(total).toLocaleString()}</span></p>
                            </div>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-48">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Search title..." className="pl-8" value={search}
                                        onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && applyFilters()} />
                                </div>
                                <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={categoryFilter}
                                    onChange={e => { setCategoryFilter(e.target.value); applyFilters({ category_id: e.target.value }); }}>
                                    <option value="">All Categories</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                                <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                                <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                                <Button variant="outline" onClick={() => applyFilters()}>Filter</Button>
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
                                        <TableHead>Title</TableHead>
                                        <TableHead>Category</TableHead>
                                        <TableHead>Amount</TableHead>
                                        <TableHead>Method</TableHead>
                                        <TableHead>Reference</TableHead>
                                        <TableHead className="w-[80px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {expenses.data.length === 0 ? (
                                        <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">No expenses found.</TableCell></TableRow>
                                    ) : expenses.data.map(e => (
                                        <TableRow key={e.id}>
                                            <TableCell className="text-muted-foreground">{e.expense_date ? new Date(e.expense_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</TableCell>
                                            <TableCell>
                                                <div className="font-medium">{e.title}</div>
                                                {e.description && <div className="text-xs text-muted-foreground">{e.description.slice(0, 60)}</div>}
                                            </TableCell>
                                            <TableCell>{e.category ? <Badge variant="outline">{e.category.name}</Badge> : <span className="text-muted-foreground">—</span>}</TableCell>
                                            <TableCell className="font-semibold text-orange-700">₹{Number(e.amount).toLocaleString()}</TableCell>
                                            <TableCell className="capitalize">{e.payment_method}</TableCell>
                                            <TableCell className="text-muted-foreground font-mono text-xs">{e.reference ?? '—'}</TableCell>
                                            <TableCell>
                                                <div className="flex gap-1">
                                                    <Button size="sm" variant="outline" onClick={() => openEdit(e)}><Pencil className="h-3 w-3" /></Button>
                                                    <Button size="sm" variant="destructive" onClick={() => setDeleteId(e.id)}><Trash2 className="h-3 w-3" /></Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{expenses.total} total records — Page {expenses.current_page} of {expenses.last_page}</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: 1 })} disabled={expenses.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: expenses.current_page - 1 })} disabled={expenses.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {expenses.current_page} of {expenses.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: expenses.current_page + 1 })} disabled={expenses.current_page >= expenses.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: expenses.last_page })} disabled={expenses.current_page >= expenses.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Add / Edit Modal */}
            {showForm && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl w-full max-w-lg">
                        <div className="p-6">
                            <h2 className="text-xl font-bold mb-4">{editing ? 'Edit Expense' : 'Record Expense'}</h2>
                            <div className="space-y-3">
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-sm font-medium">Date *</label>
                                        <Input type="date" value={form.expense_date} onChange={e => setForm(f => ({ ...f, expense_date: e.target.value }))} />
                                    </div>
                                    <div>
                                        <label className="text-sm font-medium">Amount (₹) *</label>
                                        <Input type="number" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-sm font-medium">Title *</label>
                                    <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-sm font-medium">Category</label>
                                        <select className="w-full border rounded-md px-3 py-2 text-sm" value={form.expense_category_id}
                                            onChange={e => setForm(f => ({ ...f, expense_category_id: e.target.value }))}>
                                            <option value="">Uncategorized</option>
                                            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-sm font-medium">Payment Method *</label>
                                        <select className="w-full border rounded-md px-3 py-2 text-sm" value={form.payment_method}
                                            onChange={e => setForm(f => ({ ...f, payment_method: e.target.value }))}>
                                            {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="text-sm font-medium">Reference</label>
                                    <Input value={form.reference} onChange={e => setForm(f => ({ ...f, reference: e.target.value }))} />
                                </div>
                                <div>
                                    <label className="text-sm font-medium">Description</label>
                                    <textarea className="w-full border rounded-md px-3 py-2 text-sm" rows={2}
                                        value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
                                </div>
                            </div>
                            <div className="flex justify-end gap-3 mt-4">
                                <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                                <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {deleteId && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl p-6 w-full max-w-sm">
                        <h3 className="text-lg font-bold mb-2">Delete Expense?</h3>
                        <p className="text-gray-600 mb-4">This action cannot be undone.</p>
                        <div className="flex gap-3 justify-end">
                            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
                            <Button variant="destructive" onClick={() => destroy(deleteId)}>Delete</Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
