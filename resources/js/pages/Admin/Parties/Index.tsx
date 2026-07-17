import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Users, Search, Plus, Pencil, Trash2, BookOpen, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Parties / Suppliers', href: '/admin/parties' }];

const PARTY_TYPES = ['wholesaler', 'retailer', 'dealer', 'distributor', 'manufacturer', 'supplier'];

const TYPE_COLORS: Record<string, string> = {
    wholesaler: 'bg-blue-100 text-blue-700',
    retailer: 'bg-green-100 text-green-700',
    dealer: 'bg-purple-100 text-purple-700',
    distributor: 'bg-orange-100 text-orange-700',
    manufacturer: 'bg-red-100 text-red-700',
    supplier: 'bg-teal-100 text-teal-700',
};

interface Party {
    id: number;
    name: string;
    type: string;
    company_name: string | null;
    phone: string | null;
    email: string | null;
    city: string | null;
    state: string | null;
    gstin: string | null;
    credit_limit: number;
    opening_balance: number;
    is_active: boolean;
    deleted_at: string | null;
}

const EMPTY_FORM = {
    name: '', type: 'wholesaler', company_name: '', phone: '', email: '',
    address: '', city: '', state: '', pincode: '', gstin: '', pan: '',
    credit_limit: '', opening_balance: '', notes: '',
};

export default function PartiesIndex({
    parties,
    filters,
}: {
    parties: { data: Party[]; current_page: number; last_page: number; total: number };
    filters: { search?: string; type?: string };
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [typeFilter, setTypeFilter] = useState(filters.type ?? '');
    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<Party | null>(null);
    const [form, setForm] = useState({ ...EMPTY_FORM });
    const [saving, setSaving] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);

    const applyFilters = (extra: Record<string, any> = {}) => {
        router.get('/admin/parties', {
            search: search || undefined,
            type: typeFilter || undefined,
            ...extra,
        }, { preserveState: true, replace: true });
    };

    const openCreate = () => {
        setEditing(null);
        setForm({ ...EMPTY_FORM });
        setShowForm(true);
    };

    const openEdit = (p: Party) => {
        setEditing(p);
        setForm({
            name: p.name, type: p.type, company_name: p.company_name ?? '',
            phone: p.phone ?? '', email: p.email ?? '', address: '',
            city: p.city ?? '', state: p.state ?? '', pincode: '',
            gstin: p.gstin ?? '', pan: '', credit_limit: String(p.credit_limit),
            opening_balance: String(p.opening_balance), notes: '',
        });
        setShowForm(true);
    };

    const save = async () => {
        setSaving(true);
        try {
            if (editing) {
                await axios.put(`/admin/parties/${editing.id}`, form);
                toast.success('Party updated.');
            } else {
                await axios.post('/admin/parties', form);
                toast.success('Party created.');
            }
            setShowForm(false);
            router.reload();
        } catch (err: any) {
            const errors = err.response?.data?.errors;
            if (errors) {
                Object.values(errors).flat().forEach((m: any) => toast.error(m));
            } else {
                toast.error(err.response?.data?.message ?? 'Save failed');
            }
        } finally { setSaving(false); }
    };

    const destroy = async (id: number) => {
        try {
            await axios.delete(`/admin/parties/${id}`);
            toast.success('Party deleted.');
            setDeleteId(null);
            router.reload();
        } catch { toast.error('Delete failed'); }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Parties / Suppliers" />
            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Parties & Suppliers</h1>
                        <p className="text-muted-foreground mt-2">Manage suppliers, dealers, distributors and partners</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" />Add Party</Button>
                    </div>
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <CardTitle>All Parties ({parties.total})</CardTitle>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Search name, phone, company..." className="pl-8" value={search}
                                        onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && applyFilters()} />
                                </div>
                                <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={typeFilter}
                                    onChange={e => { setTypeFilter(e.target.value); applyFilters({ type: e.target.value }); }}>
                                    <option value="">All Types</option>
                                    {PARTY_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                                </select>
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
                                        <TableHead>Name</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Phone</TableHead>
                                        <TableHead>City</TableHead>
                                        <TableHead>GSTIN</TableHead>
                                        <TableHead>Credit Limit</TableHead>
                                        <TableHead className="w-[110px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {parties.data.length === 0 ? (
                                        <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">No parties found.</TableCell></TableRow>
                                    ) : parties.data.map(p => (
                                        <TableRow key={p.id}>
                                            <TableCell>
                                                <div className="font-medium">{p.name}</div>
                                                {p.company_name && <div className="text-xs text-muted-foreground">{p.company_name}</div>}
                                            </TableCell>
                                            <TableCell>
                                                <span className={`text-xs px-2 py-1 rounded-full font-medium ${TYPE_COLORS[p.type] ?? 'bg-gray-100 text-gray-700'}`}>{p.type}</span>
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">{p.phone ?? '—'}</TableCell>
                                            <TableCell className="text-muted-foreground">{[p.city, p.state].filter(Boolean).join(', ') || '—'}</TableCell>
                                            <TableCell className="font-mono text-xs">{p.gstin ?? '—'}</TableCell>
                                            <TableCell>₹{Number(p.credit_limit).toLocaleString()}</TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1">
                                                    <Button size="sm" variant="outline" onClick={() => router.visit(`/admin/parties/${p.id}/ledger`)}><BookOpen className="h-3 w-3" /></Button>
                                                    <Button size="sm" variant="outline" onClick={() => openEdit(p)}><Pencil className="h-3 w-3" /></Button>
                                                    <Button size="sm" variant="destructive" onClick={() => setDeleteId(p.id)}><Trash2 className="h-3 w-3" /></Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{parties.total} total parties — Page {parties.current_page} of {parties.last_page}</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: 1 })} disabled={parties.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: parties.current_page - 1 })} disabled={parties.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {parties.current_page} of {parties.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: parties.current_page + 1 })} disabled={parties.current_page >= parties.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: parties.last_page })} disabled={parties.current_page >= parties.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Create / Edit Modal */}
            {showForm && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="p-6">
                            <h2 className="text-xl font-bold mb-4">{editing ? 'Edit Party' : 'Add Party'}</h2>
                            <div className="grid grid-cols-2 gap-4">
                                {[
                                    ['name', 'Party Name *', 'text'],
                                    ['company_name', 'Company Name', 'text'],
                                    ['phone', 'Phone', 'tel'],
                                    ['email', 'Email', 'email'],
                                    ['gstin', 'GSTIN', 'text'],
                                    ['pan', 'PAN', 'text'],
                                    ['city', 'City', 'text'],
                                    ['state', 'State', 'text'],
                                    ['pincode', 'Pincode', 'text'],
                                    ['credit_limit', 'Credit Limit (₹)', 'number'],
                                ].map(([field, label, type]) => (
                                    <div key={field}>
                                        <label className="text-sm font-medium mb-1 block">{label}</label>
                                        <Input
                                            type={type}
                                            value={(form as any)[field]}
                                            onChange={e => setForm(f => ({ ...f, [field]: e.target.value }))}
                                        />
                                    </div>
                                ))}
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Type *</label>
                                    <select
                                        className="w-full border rounded-md px-3 py-2 text-sm"
                                        value={form.type}
                                        onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                                    >
                                        {PARTY_TYPES.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                                    </select>
                                </div>
                                {!editing && (
                                    <div>
                                        <label className="text-sm font-medium mb-1 block">Opening Balance (₹)</label>
                                        <Input
                                            type="number"
                                            value={form.opening_balance}
                                            onChange={e => setForm(f => ({ ...f, opening_balance: e.target.value }))}
                                            placeholder="Positive = we owe, Negative = they owe"
                                        />
                                    </div>
                                )}
                                <div className="col-span-2">
                                    <label className="text-sm font-medium mb-1 block">Address</label>
                                    <textarea
                                        className="w-full border rounded-md px-3 py-2 text-sm"
                                        rows={2}
                                        value={form.address}
                                        onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="text-sm font-medium mb-1 block">Notes</label>
                                    <textarea
                                        className="w-full border rounded-md px-3 py-2 text-sm"
                                        rows={2}
                                        value={form.notes}
                                        onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end gap-3 mt-6">
                                <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                                <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirm */}
            {deleteId && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl p-6 w-full max-w-sm">
                        <h3 className="text-lg font-bold mb-2">Delete Party?</h3>
                        <p className="text-gray-600 mb-4">This will soft-delete the party. Purchase history will be preserved.</p>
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
