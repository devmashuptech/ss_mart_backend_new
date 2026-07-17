import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { FolderOpen, ArrowLeft, Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Expenses', href: '/admin/expenses' },
    { title: 'Categories', href: '/admin/expenses/categories' },
];

interface Category {
    id: number;
    name: string;
    description: string | null;
    is_active: boolean;
    expenses_count: number;
}

export default function ExpenseCategories({ categories }: { categories: Category[] }) {
    const [showAdd, setShowAdd] = useState(false);
    const [newName, setNewName] = useState('');
    const [newDesc, setNewDesc] = useState('');
    const [saving, setSaving] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editName, setEditName] = useState('');
    const [editDesc, setEditDesc] = useState('');
    const [deleteId, setDeleteId] = useState<number | null>(null);

    const handleAdd = async () => {
        if (!newName.trim()) return;
        setSaving(true);
        try {
            await axios.post('/admin/expenses/categories', { name: newName.trim(), description: newDesc.trim() || null });
            toast.success('Category created.');
            setNewName('');
            setNewDesc('');
            setShowAdd(false);
            router.reload();
        } catch (err: any) {
            const msg = err.response?.data?.errors?.name?.[0] ?? err.response?.data?.message ?? 'Failed to create.';
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    const startEdit = (cat: Category) => {
        setEditingId(cat.id);
        setEditName(cat.name);
        setEditDesc(cat.description ?? '');
    };

    const handleUpdate = async (id: number) => {
        if (!editName.trim()) return;
        try {
            await axios.put(`/admin/expenses/categories/${id}`, { name: editName.trim(), description: editDesc.trim() || null, is_active: true });
            toast.success('Category updated.');
            setEditingId(null);
            router.reload();
        } catch (err: any) {
            const msg = err.response?.data?.errors?.name?.[0] ?? err.response?.data?.message ?? 'Failed to update.';
            toast.error(msg);
        }
    };

    const handleToggleActive = async (cat: Category) => {
        try {
            await axios.put(`/admin/expenses/categories/${cat.id}`, { name: cat.name, is_active: !cat.is_active });
            toast.success(cat.is_active ? 'Category deactivated.' : 'Category activated.');
            router.reload();
        } catch {
            toast.error('Failed to update status.');
        }
    };

    const handleDelete = async (id: number) => {
        try {
            await axios.delete(`/admin/expenses/categories/${id}`);
            toast.success('Category deleted.');
            setDeleteId(null);
            router.reload();
        } catch (err: any) {
            toast.error(err.response?.data?.errors?.error ?? err.response?.data?.message ?? 'Cannot delete — category has expenses.');
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Expense Categories" />
            <div className="space-y-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Button variant="outline" size="sm" onClick={() => router.visit('/admin/expenses')}>
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                                <FolderOpen className="h-6 w-6 text-primary" />
                                Expense Categories
                            </h1>
                            <p className="text-muted-foreground text-sm mt-0.5">Organise expenses by type</p>
                        </div>
                    </div>
                    <Button onClick={() => setShowAdd(true)}>
                        <Plus className="h-4 w-4 mr-2" /> Add Category
                    </Button>
                </div>

                {/* Add form */}
                {showAdd && (
                    <Card className="border-primary/40">
                        <CardContent className="pt-5 space-y-3">
                            <p className="font-semibold text-sm">New Category</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">Name *</label>
                                    <Input
                                        placeholder="e.g. Utilities"
                                        value={newName}
                                        onChange={e => setNewName(e.target.value)}
                                        onKeyDown={e => e.key === 'Enter' && handleAdd()}
                                        autoFocus
                                    />
                                </div>
                                <div className="space-y-1">
                                    <label className="text-sm font-medium">Description</label>
                                    <Input
                                        placeholder="Optional"
                                        value={newDesc}
                                        onChange={e => setNewDesc(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="flex gap-2 justify-end">
                                <Button variant="outline" onClick={() => { setShowAdd(false); setNewName(''); setNewDesc(''); }}>Cancel</Button>
                                <Button onClick={handleAdd} disabled={saving || !newName.trim()}>
                                    {saving ? 'Saving…' : 'Create'}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">{categories.length} Categories</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        {categories.length === 0 ? (
                            <div className="py-12 text-center text-muted-foreground">
                                <FolderOpen className="h-10 w-10 mx-auto mb-3 opacity-30" />
                                <p>No categories yet. Add one to get started.</p>
                            </div>
                        ) : (
                            <table className="w-full text-sm">
                                <thead className="bg-muted border-b">
                                    <tr>
                                        <th className="px-4 py-2 text-left font-medium">Name</th>
                                        <th className="px-4 py-2 text-left font-medium">Description</th>
                                        <th className="px-4 py-2 text-center font-medium">Expenses</th>
                                        <th className="px-4 py-2 text-center font-medium">Status</th>
                                        <th className="px-4 py-2 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {categories.map(cat => (
                                        <tr key={cat.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                                            <td className="px-4 py-3">
                                                {editingId === cat.id ? (
                                                    <Input
                                                        value={editName}
                                                        onChange={e => setEditName(e.target.value)}
                                                        onKeyDown={e => e.key === 'Enter' && handleUpdate(cat.id)}
                                                        className="h-7 w-48"
                                                        autoFocus
                                                    />
                                                ) : (
                                                    <span className="font-medium">{cat.name}</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {editingId === cat.id ? (
                                                    <Input
                                                        value={editDesc}
                                                        onChange={e => setEditDesc(e.target.value)}
                                                        className="h-7 w-48"
                                                        placeholder="Optional"
                                                    />
                                                ) : (
                                                    cat.description ?? '—'
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <Badge variant="secondary">{cat.expenses_count}</Badge>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <button
                                                    onClick={() => handleToggleActive(cat)}
                                                    className={`text-xs px-2 py-0.5 rounded-full font-medium transition-colors ${cat.is_active ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                                                >
                                                    {cat.is_active ? 'Active' : 'Inactive'}
                                                </button>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {editingId === cat.id ? (
                                                    <div className="flex gap-1 justify-end">
                                                        <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                                                            <X className="h-3 w-3" />
                                                        </Button>
                                                        <Button size="sm" onClick={() => handleUpdate(cat.id)}>
                                                            <Check className="h-3 w-3" />
                                                        </Button>
                                                    </div>
                                                ) : deleteId === cat.id ? (
                                                    <div className="flex gap-1 justify-end items-center">
                                                        <span className="text-xs text-muted-foreground mr-1">Confirm?</span>
                                                        <Button size="sm" variant="outline" onClick={() => setDeleteId(null)}>No</Button>
                                                        <Button size="sm" variant="destructive" onClick={() => handleDelete(cat.id)}>Yes</Button>
                                                    </div>
                                                ) : (
                                                    <div className="flex gap-1 justify-end">
                                                        <Button size="sm" variant="outline" onClick={() => startEdit(cat)}>
                                                            <Pencil className="h-3 w-3" />
                                                        </Button>
                                                        <Button size="sm" variant="destructive" onClick={() => setDeleteId(cat.id)}>
                                                            <Trash2 className="h-3 w-3" />
                                                        </Button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
