import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Tag, CheckCircle, XCircle, Clock, Search, Plus, X, Pencil, Power, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, RefreshCw } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Coupons & Discounts', href: '/admin/coupons' }];

interface Coupon {
    id: number;
    code: string;
    name: string;
    description: string | null;
    type: string;
    value: number;
    max_discount: number | null;
    min_order_value: number | null;
    buy_quantity: number | null;
    get_quantity: number | null;
    first_order_only: boolean;
    usage_limit: number | null;
    per_user_limit: number | null;
    used_count: number;
    starts_at: string | null;
    expires_at: string | null;
    is_active: boolean;
}

const EMPTY_FORM = {
    code: '', name: '', description: '', type: 'flat', value: '', max_discount: '',
    min_order_value: '', buy_quantity: '', get_quantity: '', get_product_id: '',
    first_order_only: false, usage_limit: '', per_user_limit: '',
    starts_at: '', expires_at: '', is_active: true,
};

const TYPE_LABELS: Record<string, string> = {
    flat: 'Flat ₹ Off', percent: '% Off', free_shipping: 'Free Shipping', buy_x_get_y: 'Buy X Get Y',
};

export default function CouponsIndex({
    coupons,
    stats,
    filters,
}: {
    coupons: { data: Coupon[]; current_page: number; last_page: number; total: number };
    stats: { total: number; active: number; inactive: number; expired: number };
    filters: { search?: string; type?: string; status?: string };
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [typeFilter, setTypeFilter] = useState(filters.type ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');

    const [showForm, setShowForm] = useState(false);
    const [editing, setEditing] = useState<Coupon | null>(null);
    const [form, setForm] = useState({ ...EMPTY_FORM });
    const [saving, setSaving] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);

    const applyFilters = (extra: Record<string, any> = {}) => {
        router.get('/admin/coupons', {
            search: search || undefined,
            type: typeFilter || undefined,
            status: statusFilter || undefined,
            ...extra,
        }, { preserveState: true, replace: true });
    };

    const openCreate = () => {
        setEditing(null);
        setForm({ ...EMPTY_FORM });
        setShowForm(true);
    };

    const openEdit = (c: Coupon) => {
        setEditing(c);
        setForm({
            code: c.code, name: c.name, description: c.description ?? '', type: c.type,
            value: String(c.value), max_discount: c.max_discount ? String(c.max_discount) : '',
            min_order_value: c.min_order_value ? String(c.min_order_value) : '',
            buy_quantity: c.buy_quantity ? String(c.buy_quantity) : '',
            get_quantity: c.get_quantity ? String(c.get_quantity) : '',
            get_product_id: '', first_order_only: c.first_order_only,
            usage_limit: c.usage_limit ? String(c.usage_limit) : '',
            per_user_limit: c.per_user_limit ? String(c.per_user_limit) : '',
            starts_at: c.starts_at ? c.starts_at.substring(0, 16) : '',
            expires_at: c.expires_at ? c.expires_at.substring(0, 16) : '',
            is_active: c.is_active,
        });
        setShowForm(true);
    };

    const set = (key: string, value: any) => setForm(f => ({ ...f, [key]: value }));

    const submit = async () => {
        setSaving(true);
        try {
            const payload = {
                ...form,
                value: parseFloat(form.value) || 0,
                max_discount: form.max_discount ? parseFloat(form.max_discount) : null,
                min_order_value: form.min_order_value ? parseFloat(form.min_order_value) : null,
                buy_quantity: form.buy_quantity ? parseInt(form.buy_quantity) : null,
                get_quantity: form.get_quantity ? parseInt(form.get_quantity) : null,
                usage_limit: form.usage_limit ? parseInt(form.usage_limit) : null,
                per_user_limit: form.per_user_limit ? parseInt(form.per_user_limit) : null,
                starts_at: form.starts_at || null,
                expires_at: form.expires_at || null,
            };
            if (editing) {
                await axios.put(`/admin/coupons/${editing.id}`, payload);
                toast.success('Coupon updated.');
            } else {
                await axios.post('/admin/coupons', payload);
                toast.success('Coupon created.');
            }
            setShowForm(false);
            router.reload();
        } catch (err: any) {
            const errors = err.response?.data?.errors;
            if (errors) {
                Object.values(errors).flat().forEach((msg: any) => toast.error(msg));
            } else {
                toast.error(err.response?.data?.message ?? 'Save failed');
            }
        } finally { setSaving(false); }
    };

    const toggleStatus = async (c: Coupon) => {
        try {
            const res = await axios.patch(`/admin/coupons/${c.id}/toggle`);
            toast.success(res.data.message);
            router.reload();
        } catch { toast.error('Toggle failed'); }
    };

    const destroy = async (id: number) => {
        try {
            await axios.delete(`/admin/coupons/${id}`);
            toast.success('Coupon deleted.');
            setDeleteId(null);
            router.reload();
        } catch { toast.error('Delete failed'); }
    };

    const getCouponStatus = (c: Coupon) => {
        if (!c.is_active) return { label: 'Inactive', cls: 'bg-gray-100 text-gray-700' };
        if (c.expires_at && new Date(c.expires_at) < new Date()) return { label: 'Expired', cls: 'bg-red-100 text-red-700' };
        if (c.usage_limit && c.used_count >= c.usage_limit) return { label: 'Limit Reached', cls: 'bg-orange-100 text-orange-700' };
        return { label: 'Active', cls: 'bg-green-100 text-green-700' };
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Coupons & Discounts" />
            <div className="space-y-6">

                {/* Stats */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    {[
                        { label: 'Total Coupons', value: stats.total, icon: Tag, color: 'text-blue-600' },
                        { label: 'Active', value: stats.active, icon: CheckCircle, color: 'text-green-600' },
                        { label: 'Inactive', value: stats.inactive, icon: XCircle, color: 'text-gray-500' },
                        { label: 'Expired', value: stats.expired, icon: Clock, color: 'text-red-600' },
                    ].map(({ label, value, icon: Icon, color }) => (
                        <Card key={label}>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">{label}</CardTitle>
                                <Icon className={`h-4 w-4 ${color}`} />
                            </CardHeader>
                            <CardContent><div className="text-2xl font-bold">{value}</div></CardContent>
                        </Card>
                    ))}
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <CardTitle>All Coupons</CardTitle>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-56">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Search code or name..." value={search} onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') applyFilters({ page: 1 }); }} className="pl-8" />
                                </div>
                                <select value={typeFilter} onChange={(e) => { setTypeFilter(e.target.value); applyFilters({ type: e.target.value || undefined, page: 1 }); }}
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                                    <option value="">All Types</option>
                                    {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </select>
                                <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); applyFilters({ status: e.target.value || undefined, page: 1 }); }}
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                                    <option value="">All Status</option>
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                                <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Create Coupon</Button>
                                <Button variant="outline" size="icon" onClick={() => router.reload()}><RefreshCw className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Code</TableHead>
                                        <TableHead>Name</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Value</TableHead>
                                        <TableHead>Used</TableHead>
                                        <TableHead>Expires</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="w-[100px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {coupons.data.length === 0 ? (
                                        <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">No coupons found.</TableCell></TableRow>
                                    ) : coupons.data.map((c) => {
                                        const status = getCouponStatus(c);
                                        return (
                                            <TableRow key={c.id}>
                                                <TableCell className="font-mono font-semibold">{c.code}</TableCell>
                                                <TableCell>{c.name}</TableCell>
                                                <TableCell><Badge className="bg-blue-100 text-blue-800 border-0">{TYPE_LABELS[c.type]}</Badge></TableCell>
                                                <TableCell>
                                                    {c.type === 'flat' ? `₹${c.value}` :
                                                        c.type === 'percent' ? `${c.value}%${c.max_discount ? ` (max ₹${c.max_discount})` : ''}` :
                                                            c.type === 'free_shipping' ? '—' :
                                                                `Buy ${c.buy_quantity} Get ${c.get_quantity}`}
                                                </TableCell>
                                                <TableCell className="text-muted-foreground">{c.used_count}{c.usage_limit ? `/${c.usage_limit}` : ''}</TableCell>
                                                <TableCell className="text-muted-foreground text-xs">{c.expires_at ? new Date(c.expires_at).toLocaleDateString('en-IN') : 'Never'}</TableCell>
                                                <TableCell><Badge className={`${status.cls} border-0`}>{status.label}</Badge></TableCell>
                                                <TableCell>
                                                    <div className="flex gap-1">
                                                        <Button size="sm" variant="ghost" onClick={() => openEdit(c)}><Pencil className="h-3.5 w-3.5" /></Button>
                                                        <Button size="sm" variant="ghost" onClick={() => toggleStatus(c)} title={c.is_active ? 'Deactivate' : 'Activate'}><Power className={`h-3.5 w-3.5 ${c.is_active ? 'text-green-600' : 'text-gray-400'}`} /></Button>
                                                        <Button size="sm" variant="ghost" className="text-red-600 hover:text-red-700" onClick={() => setDeleteId(c.id)}><X className="h-3.5 w-3.5" /></Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{coupons.total} total coupons</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: 1 })} disabled={coupons.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: coupons.current_page - 1 })} disabled={coupons.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {coupons.current_page} of {coupons.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: coupons.current_page + 1 })} disabled={coupons.current_page >= coupons.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: coupons.last_page })} disabled={coupons.current_page >= coupons.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Form Modal */}
            {showForm && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between p-4 border-b">
                            <h2 className="text-lg font-semibold">{editing ? 'Edit Coupon' : 'Create Coupon'}</h2>
                            <button onClick={() => setShowForm(false)}><X className="h-5 w-5" /></button>
                        </div>
                        <div className="p-4 grid grid-cols-2 gap-4">
                            {!editing && (
                                <div className="col-span-2 sm:col-span-1">
                                    <label className="text-sm font-medium">Code (blank = auto-generate)</label>
                                    <Input value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="e.g. SAVE50" />
                                </div>
                            )}
                            <div className={editing ? 'col-span-2' : 'col-span-2 sm:col-span-1'}>
                                <label className="text-sm font-medium">Name *</label>
                                <Input value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. ₹50 Off First Order" />
                            </div>
                            <div className="col-span-2">
                                <label className="text-sm font-medium">Description</label>
                                <Input value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Short description" />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Type *</label>
                                <select value={form.type} onChange={(e) => set('type', e.target.value)}
                                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm">
                                    {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                                </select>
                            </div>
                            {form.type !== 'free_shipping' && form.type !== 'buy_x_get_y' && (
                                <div>
                                    <label className="text-sm font-medium">Value * {form.type === 'percent' ? '(%)' : '(₹)'}</label>
                                    <Input type="number" min="0" step="0.01" value={form.value} onChange={(e) => set('value', e.target.value)} />
                                </div>
                            )}
                            {form.type === 'percent' && (
                                <div>
                                    <label className="text-sm font-medium">Max Discount (₹)</label>
                                    <Input type="number" min="0" value={form.max_discount} onChange={(e) => set('max_discount', e.target.value)} placeholder="No cap" />
                                </div>
                            )}
                            {form.type === 'buy_x_get_y' && (<>
                                <div>
                                    <label className="text-sm font-medium">Buy Quantity</label>
                                    <Input type="number" min="1" value={form.buy_quantity} onChange={(e) => set('buy_quantity', e.target.value)} />
                                </div>
                                <div>
                                    <label className="text-sm font-medium">Get Quantity</label>
                                    <Input type="number" min="1" value={form.get_quantity} onChange={(e) => set('get_quantity', e.target.value)} />
                                </div>
                            </>)}
                            <div>
                                <label className="text-sm font-medium">Min Order Value (₹)</label>
                                <Input type="number" min="0" value={form.min_order_value} onChange={(e) => set('min_order_value', e.target.value)} placeholder="No minimum" />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Total Usage Limit</label>
                                <Input type="number" min="1" value={form.usage_limit} onChange={(e) => set('usage_limit', e.target.value)} placeholder="Unlimited" />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Per User Limit</label>
                                <Input type="number" min="1" value={form.per_user_limit} onChange={(e) => set('per_user_limit', e.target.value)} placeholder="Unlimited" />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Starts At</label>
                                <Input type="datetime-local" value={form.starts_at} onChange={(e) => set('starts_at', e.target.value)} />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Expires At</label>
                                <Input type="datetime-local" value={form.expires_at} onChange={(e) => set('expires_at', e.target.value)} />
                            </div>
                            <div className="col-span-2 flex items-center gap-4">
                                <label className="flex items-center gap-2 text-sm cursor-pointer">
                                    <input type="checkbox" checked={form.first_order_only} onChange={(e) => set('first_order_only', e.target.checked)} />
                                    First order only
                                </label>
                                <label className="flex items-center gap-2 text-sm cursor-pointer">
                                    <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} />
                                    Active
                                </label>
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 p-4 border-t">
                            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
                            <Button onClick={submit} disabled={saving}>{saving ? 'Saving...' : (editing ? 'Update' : 'Create')}</Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirm */}
            {deleteId && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl p-6 max-w-sm w-full text-center">
                        <p className="font-semibold mb-2">Delete this coupon?</p>
                        <p className="text-sm text-muted-foreground mb-4">This cannot be undone.</p>
                        <div className="flex justify-center gap-3">
                            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
                            <Button variant="destructive" onClick={() => destroy(deleteId)}>Delete</Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
