import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

interface GstRate {
    id: number;
    name: string;
    rate: number;
    cgst: number;
    sgst: number;
    igst: number;
    is_active: boolean;
}

interface Props {
    rates: GstRate[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'GST Rates', href: '/admin/gst' },
];

export default function GSTIndex({ rates }: Props) {
    const [form, setForm] = useState({ name: '', rate: '', is_active: true });
    const [editId, setEditId] = useState<number | null>(null);
    const [editForm, setEditForm] = useState({ name: '', rate: '', is_active: true });
    const [saving, setSaving] = useState(false);

    const handleCreate = async () => {
        if (!form.name || !form.rate) { toast.error('Name and rate are required.'); return; }
        setSaving(true);
        try {
            await axios.post('/admin/gst', { ...form, rate: parseFloat(form.rate) });
            toast.success('GST rate created.');
            setForm({ name: '', rate: '', is_active: true });
            router.reload();
        } catch {
            toast.error('Failed to create.');
        } finally { setSaving(false); }
    };

    const handleUpdate = async (id: number) => {
        setSaving(true);
        try {
            await axios.put(`/admin/gst/${id}`, { ...editForm, rate: parseFloat(editForm.rate) });
            toast.success('Updated.');
            setEditId(null);
            router.reload();
        } catch {
            toast.error('Failed to update.');
        } finally { setSaving(false); }
    };

    const handleDelete = (id: number) => {
        if (!confirm('Delete this GST rate?')) return;
        router.delete(`/admin/gst/${id}`, {
            onSuccess: () => toast.success('Deleted.'),
            onError: () => toast.error('Delete failed.'),
        });
    };

    const handleToggle = async (id: number) => {
        try {
            await axios.post(`/admin/gst/${id}/toggle`);
            router.reload();
        } catch { toast.error('Failed.'); }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="GST Rate Management" />
            <div className="space-y-6">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">GST Rate Management</h1>
                    <p className="text-muted-foreground mt-2">Configure GST rates for intrastate and interstate supplies</p>
                </div>

                {/* Create Form */}
                <Card>
                    <CardHeader><CardTitle>Add New GST Rate</CardTitle></CardHeader>
                    <CardContent>
                        <div className="flex gap-3 flex-wrap">
                            <Input
                                placeholder="Name (e.g. GST 18%)"
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                                className="w-48"
                            />
                            <Input
                                type="number"
                                placeholder="Rate %"
                                value={form.rate}
                                onChange={e => setForm({ ...form, rate: e.target.value })}
                                className="w-28"
                            />
                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    checked={form.is_active}
                                    onChange={e => setForm({ ...form, is_active: e.target.checked })}
                                />
                                Active
                            </label>
                            <Button onClick={handleCreate} disabled={saving}>Add Rate</Button>
                        </div>
                        {form.rate && (
                            <p className="text-xs text-gray-500 mt-2">
                                Intrastate: CGST {(parseFloat(form.rate || '0') / 2).toFixed(2)}% + SGST {(parseFloat(form.rate || '0') / 2).toFixed(2)}% &nbsp;|&nbsp;
                                Interstate: IGST {form.rate}%
                            </p>
                        )}
                    </CardContent>
                </Card>

                {/* Rate Table */}
                <Card>
                    <CardHeader><CardTitle>Configured Rates</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Name</TableHead>
                                        <TableHead>Total %</TableHead>
                                        <TableHead>CGST %</TableHead>
                                        <TableHead>SGST %</TableHead>
                                        <TableHead>IGST %</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rates.map(r => (
                                        <TableRow key={r.id}>
                                            {editId === r.id ? (
                                                <>
                                                    <TableCell>
                                                        <Input value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} className="h-7 w-36" />
                                                    </TableCell>
                                                    <TableCell>
                                                        <Input type="number" value={editForm.rate} onChange={e => setEditForm({ ...editForm, rate: e.target.value })} className="h-7 w-20" />
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground">{(parseFloat(editForm.rate || '0') / 2).toFixed(2)}</TableCell>
                                                    <TableCell className="text-muted-foreground">{(parseFloat(editForm.rate || '0') / 2).toFixed(2)}</TableCell>
                                                    <TableCell className="text-muted-foreground">{editForm.rate}</TableCell>
                                                    <TableCell>
                                                        <label className="flex items-center gap-1 text-xs">
                                                            <input type="checkbox" checked={editForm.is_active} onChange={e => setEditForm({ ...editForm, is_active: e.target.checked })} />
                                                            Active
                                                        </label>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex gap-2">
                                                            <Button size="sm" onClick={() => handleUpdate(r.id)} disabled={saving}>Save</Button>
                                                            <Button size="sm" variant="outline" onClick={() => setEditId(null)}>Cancel</Button>
                                                        </div>
                                                    </TableCell>
                                                </>
                                            ) : (
                                                <>
                                                    <TableCell className="font-medium">{r.name}</TableCell>
                                                    <TableCell>{r.rate}%</TableCell>
                                                    <TableCell>{r.cgst}%</TableCell>
                                                    <TableCell>{r.sgst}%</TableCell>
                                                    <TableCell>{r.igst}%</TableCell>
                                                    <TableCell>
                                                        <Badge
                                                            className="cursor-pointer"
                                                            variant={r.is_active ? 'default' : 'secondary'}
                                                            onClick={() => handleToggle(r.id)}
                                                        >
                                                            {r.is_active ? 'Active' : 'Inactive'}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex gap-2">
                                                            <Button size="sm" variant="outline" onClick={() => { setEditId(r.id); setEditForm({ name: r.name, rate: String(r.rate), is_active: r.is_active }); }}>Edit</Button>
                                                            <Button size="sm" variant="destructive" onClick={() => handleDelete(r.id)}>Del</Button>
                                                        </div>
                                                    </TableCell>
                                                </>
                                            )}
                                        </TableRow>
                                    ))}
                                    {rates.length === 0 && (
                                        <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">No GST rates configured yet.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>GST Information</CardTitle></CardHeader>
                    <CardContent className="text-sm text-gray-600 space-y-1">
                        <p><strong>Intrastate supply</strong> (within same state): Tax split equally as CGST + SGST.</p>
                        <p><strong>Interstate supply</strong> (across states): Full tax as IGST only.</p>
                        <p>Common rates: 0%, 5%, 12%, 18%, 28%</p>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

