import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Bookmark, Plus, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import type { BreadcrumbItem } from '@/types';

interface Brand {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    logo: string | null;
    status: number;
}

interface BrandsIndexProps {
    brands: {
        data: Brand[];
        current_page: number;
        last_page: number;
        total: number;
    };
    stats: { total: number; active: number; inactive: number };
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Brands', href: '/admin/brands' }];

export default function BrandsIndex({ brands, stats }: BrandsIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<Brand | null>(null);
    const [list, setList] = useState<Brand[]>(brands.data);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [status, setStatus] = useState('1');
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [logoPreview, setLogoPreview] = useState('');
    const [saving, setSaving] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);

    useEffect(() => { setList(brands.data); }, [brands.data]);

    const openCreate = () => {
        setEditing(null);
        setName(''); setDescription(''); setStatus('1');
        setLogoFile(null); setLogoPreview('');
        setFormOpen(true);
    };

    const openEdit = (brand: Brand) => {
        setEditing(brand);
        setName(brand.name);
        setDescription(brand.description || '');
        setStatus(brand.status.toString());
        setLogoFile(null);
        setLogoPreview(brand.logo || '');
        setFormOpen(true);
    };

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setLogoFile(file);
            const reader = new FileReader();
            reader.onloadend = () => setLogoPreview(reader.result as string);
            reader.readAsDataURL(file);
        }
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            const data = new FormData();
            data.append('name', name);
            data.append('description', description);
            data.append('status', status);
            if (logoFile) data.append('logo', logoFile);

            const url = editing ? `/admin/brands/${editing.id}` : '/admin/brands';
            const response = await axios.post(url, data, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            handleApiResponse(response.data);

            if (response.data.type === 'success') {
                const saved: Brand = response.data.data;
                if (editing) {
                    setList(prev => prev.map(b => b.id === saved.id ? saved : b));
                } else {
                    setList(prev => [saved, ...prev]);
                }
                setFormOpen(false);
                router.reload();
            }
        } catch (error) {
            handleApiError(error);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: number) => {
        try {
            const response = await axios.delete(`/admin/brands/${id}`);
            handleApiResponse(response.data);
            if (response.data.type === 'success') {
                setList(prev => prev.filter(b => b.id !== id));
                setDeleteId(null);
                router.reload();
            }
        } catch (error) {
            handleApiError(error);
        }
    };

    const handleToggle = async (brand: Brand) => {
        try {
            const response = await axios.post(`/admin/brands/${brand.id}/toggle-status`);
            handleApiResponse(response.data);
            if (response.data.type === 'success') {
                setList(prev => prev.map(b => b.id === brand.id ? response.data.data : b));
            }
        } catch (error) {
            handleApiError(error);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Brands" />
            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <Bookmark className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Brands</h1>
                            <p className="text-muted-foreground">Manage product brands</p>
                        </div>
                    </div>
                    <Button onClick={openCreate}>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Brand
                    </Button>
                </div>

                {/* Stats */}
                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Total</CardTitle>
                            <Bookmark className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold">{stats.total}</div></CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Active</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold">{stats.active}</div></CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Inactive</CardTitle>
                            <XCircle className="h-4 w-4 text-gray-500" />
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold">{stats.inactive}</div></CardContent>
                    </Card>
                </div>

                {/* Brand list */}
                <Card>
                    <CardContent className="pt-4">
                        {list.length === 0 ? (
                            <p className="text-center text-muted-foreground py-8">No brands yet. Click "Add Brand" to create one.</p>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {list.map(brand => (
                                    <div key={brand.id} className="border rounded-lg p-4 flex gap-3 items-start">
                                        {brand.logo ? (
                                            <img src={brand.logo} alt={brand.name} className="w-12 h-12 object-contain rounded border" />
                                        ) : (
                                            <div className="w-12 h-12 bg-muted rounded flex items-center justify-center">
                                                <Bookmark className="h-5 w-5 text-muted-foreground" />
                                            </div>
                                        )}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <p className="font-semibold truncate">{brand.name}</p>
                                                <span className={`text-xs px-1.5 py-0.5 rounded-full ${brand.status === 1 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                                    {brand.status === 1 ? 'Active' : 'Inactive'}
                                                </span>
                                            </div>
                                            {brand.description && (
                                                <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{brand.description}</p>
                                            )}
                                            <div className="flex gap-2 mt-3">
                                                <Button size="sm" variant="outline" onClick={() => openEdit(brand)}>Edit</Button>
                                                <Button size="sm" variant="ghost" onClick={() => handleToggle(brand)}>
                                                    {brand.status === 1 ? 'Deactivate' : 'Activate'}
                                                </Button>
                                                <Button size="sm" variant="destructive" onClick={() => setDeleteId(brand.id)}>Delete</Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* Create / Edit Dialog */}
                <Dialog open={formOpen} onOpenChange={setFormOpen}>
                    <DialogContent className="max-w-md">
                        <DialogHeader>
                            <DialogTitle>{editing ? 'Edit Brand' : 'Add Brand'}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label>Brand Name *</Label>
                                <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Amul" />
                            </div>
                            <div className="space-y-2">
                                <Label>Description</Label>
                                <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional brand description" rows={3} />
                            </div>
                            <div className="space-y-2">
                                <Label>Logo</Label>
                                {logoPreview && (
                                    <img src={logoPreview} alt="Logo preview" className="w-16 h-16 object-contain border rounded mb-2" />
                                )}
                                <Input type="file" accept="image/*" onChange={handleLogoChange} />
                            </div>
                            <div className="space-y-2">
                                <Label>Status</Label>
                                <Select value={status} onValueChange={setStatus}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">Active</SelectItem>
                                        <SelectItem value="0">Inactive</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button variant="outline">Cancel</Button>
                            </DialogClose>
                            <Button onClick={handleSave} disabled={saving || !name.trim()}>
                                {saving ? 'Saving...' : 'Save'}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Delete Confirmation */}
                <Dialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
                    <DialogContent>
                        <DialogHeader><DialogTitle>Delete Brand</DialogTitle></DialogHeader>
                        <p className="text-muted-foreground">This will remove the brand from all associated products. This action cannot be undone.</p>
                        <DialogFooter>
                            <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                            <Button variant="destructive" onClick={() => deleteId && handleDelete(deleteId)}>Delete</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
