import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { CheckCircle2, FolderPlus, Layout, Palette, Pencil, Plus, SlidersHorizontal, Tag, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
import type { BreadcrumbItem } from '@/types';
import { toast } from 'sonner';
import { useRef, useState } from 'react';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';

interface LayoutCategory {
    id: number;
    name: string;
    slug: string;
    description: string | null;
}

interface LayoutItem {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    preview_image: string | null;
    is_active: boolean;
    is_default: boolean;
    custom_css: string | null;
    created_at: string;
    updated_at: string;
    categories: LayoutCategory[];
}

interface LayoutsIndexProps {
    layouts: LayoutItem[];
    categories: LayoutCategory[];
    isSuperAdmin: boolean;
}

// ── Auto-scrolling preview image ────────────────────────────────────────────
function LayoutPreviewImage({
    src,
    alt,
    layoutId,
    isSuperAdmin,
    onUploaded,
}: {
    src: string | null;
    alt: string;
    layoutId: number;
    isSuperAdmin: boolean;
    onUploaded: (url: string) => void;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const imgRef = useRef<HTMLImageElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const [uploading, setUploading] = useState(false);

    const handleMouseEnter = () => {
        if (!imgRef.current || !containerRef.current) return;
        const imgH = imgRef.current.scrollHeight;
        const contH = containerRef.current.clientHeight;
        const dist = imgH - contH;
        if (dist <= 0) return;
        const dur = Math.max(2, dist / 90);
        imgRef.current.style.transition = `transform ${dur}s linear`;
        imgRef.current.style.transform = `translateY(-${dist}px)`;
    };

    const handleMouseLeave = () => {
        if (!imgRef.current) return;
        imgRef.current.style.transition = 'transform 0.5s ease-in-out';
        imgRef.current.style.transform = 'translateY(0)';
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const fd = new FormData();
        fd.append('thumbnail', file);
        setUploading(true);
        axios.post(`/admin/layouts/${layoutId}/thumbnail`, fd, {
            headers: { 'Content-Type': 'multipart/form-data', Accept: 'application/json' },
        }).then((res) => {
            toast.success(res.data?.message ?? 'Thumbnail updated.');
            onUploaded(res.data.url);
        }).catch(() => {
            toast.error('Upload failed. Please try again.');
        }).finally(() => {
            setUploading(false);
            if (fileRef.current) fileRef.current.value = '';
        });
    };

    return (
        <div className="relative group/preview">
            <div
                ref={containerRef}
                className="aspect-video bg-muted overflow-hidden"
                onMouseEnter={src ? handleMouseEnter : undefined}
                onMouseLeave={src ? handleMouseLeave : undefined}
            >
                {src ? (
                    <img
                        ref={imgRef}
                        src={src}
                        alt={alt}
                        className="w-full h-auto block will-change-transform"
                        style={{ transform: 'translateY(0)' }}
                    />
                ) : (
                    <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground">
                        <Layout className="h-12 w-12" />
                        <span className="text-sm font-medium">{alt}</span>
                    </div>
                )}
            </div>
            {isSuperAdmin && (
                <>
                    <input
                        ref={fileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleFileChange}
                    />
                    <button
                        type="button"
                        disabled={uploading}
                        onClick={() => fileRef.current?.click()}
                        className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-md bg-black/60 px-2.5 py-1.5 text-xs font-medium text-white opacity-0 group-hover/preview:opacity-100 transition-opacity hover:bg-black/80 disabled:opacity-50"
                    >
                        <Upload className="h-3 w-3" />
                        {uploading ? 'Uploading…' : 'Upload Thumbnail'}
                    </button>
                </>
            )}
        </div>
    );
}

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Layouts', href: '/admin/layouts' }];

export default function LayoutsIndex({ layouts: initialLayouts, categories: initialCategories, isSuperAdmin }: LayoutsIndexProps) {
    const { flash } = usePage().props as unknown as { flash: { success?: string } };
    const [layouts, setLayouts] = useState<LayoutItem[]>(initialLayouts);
    const [categories, setCategories] = useState<LayoutCategory[]>(initialCategories);

    // ── Create Layout dialog ─────────────────────────────────────────────
    const [layoutDialogOpen, setLayoutDialogOpen] = useState(false);
    const [layoutName, setLayoutName] = useState('');
    const [layoutSlug, setLayoutSlug] = useState('');
    const [layoutDescription, setLayoutDescription] = useState('');
    const [layoutCategoryIds, setLayoutCategoryIds] = useState<number[]>([]);
    const [savingLayout, setSavingLayout] = useState(false);

    const openCreateLayout = () => {
        setLayoutName(''); setLayoutSlug(''); setLayoutDescription(''); setLayoutCategoryIds([]);
        setLayoutDialogOpen(true);
    };

    const toSlug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const handleLayoutNameChange = (value: string) => {
        setLayoutName(value);
        setLayoutSlug(toSlug(value));
    };

    const toggleCategoryId = (id: number) => {
        setLayoutCategoryIds(prev =>
            prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
        );
    };

    const handleCreateLayout = async () => {
        setSavingLayout(true);
        try {
            const res = await axios.post('/admin/layouts', {
                name: layoutName,
                slug: layoutSlug,
                description: layoutDescription || null,
                category_ids: layoutCategoryIds,
            });
            handleApiResponse(res.data);
            if (res.data.type === 'success') {
                setLayouts(prev => [...prev, res.data.data]);
                setLayoutDialogOpen(false);
            }
        } catch (err) {
            handleApiError(err);
        } finally {
            setSavingLayout(false);
        }
    };

    const handleDeleteLayout = async (layout: LayoutItem) => {
        if (!confirm(`Delete layout "${layout.name}"? This cannot be undone.`)) return;
        try {
            const res = await axios.delete(`/admin/layouts/${layout.id}`);
            handleApiResponse(res.data);
            if (res.data.type === 'success') {
                setLayouts(prev => prev.filter(l => l.id !== layout.id));
            }
        } catch (err) {
            handleApiError(err);
        }
    };

    // ── Create Category dialog ───────────────────────────────────────────
    const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<LayoutCategory | null>(null);
    const [catName, setCatName] = useState('');
    const [catDescription, setCatDescription] = useState('');
    const [savingCategory, setSavingCategory] = useState(false);

    const openCreateCategory = () => {
        setEditingCategory(null);
        setCatName(''); setCatDescription('');
        setCategoryDialogOpen(true);
    };

    const openEditCategory = (cat: LayoutCategory) => {
        setEditingCategory(cat);
        setCatName(cat.name);
        setCatDescription(cat.description ?? '');
        setCategoryDialogOpen(true);
    };

    const handleSaveCategory = async () => {
        setSavingCategory(true);
        try {
            let res;
            if (editingCategory) {
                res = await axios.put(`/admin/layout-categories/${editingCategory.id}`, {
                    name: catName,
                    description: catDescription || null,
                });
            } else {
                res = await axios.post('/admin/layout-categories', {
                    name: catName,
                    description: catDescription || null,
                });
            }
            handleApiResponse(res.data);
            if (res.data.type === 'success') {
                const saved: LayoutCategory = res.data.data;
                if (editingCategory) {
                    setCategories(prev => prev.map(c => c.id === saved.id ? saved : c));
                } else {
                    setCategories(prev => [...prev, saved]);
                }
                setCategoryDialogOpen(false);
            }
        } catch (err) {
            handleApiError(err);
        } finally {
            setSavingCategory(false);
        }
    };

    const handleDeleteCategory = async (cat: LayoutCategory) => {
        if (!confirm(`Delete category "${cat.name}"?`)) return;
        try {
            const res = await axios.delete(`/admin/layout-categories/${cat.id}`);
            handleApiResponse(res.data);
            if (res.data.type === 'success') {
                setCategories(prev => prev.filter(c => c.id !== cat.id));
            }
        } catch (err) {
            handleApiError(err);
        }
    };

    const updateThumbnail = (id: number, url: string) => {
        setLayouts((prev) => prev.map((l) => l.id === id ? { ...l, preview_image: url } : l));
    };

    // ── Edit Layout dialog ──────────────────────────────────────────
    const [editLayoutDialogOpen, setEditLayoutDialogOpen] = useState(false);
    const [editingLayout, setEditingLayout] = useState<LayoutItem | null>(null);
    const [editLayoutName, setEditLayoutName] = useState('');
    const [editLayoutDescription, setEditLayoutDescription] = useState('');
    const [editLayoutCategoryIds, setEditLayoutCategoryIds] = useState<number[]>([]);
    const [savingEditLayout, setSavingEditLayout] = useState(false);

    const openEditLayout = (layout: LayoutItem) => {
        setEditingLayout(layout);
        setEditLayoutName(layout.name);
        setEditLayoutDescription(layout.description ?? '');
        setEditLayoutCategoryIds(layout.categories.map(c => c.id));
        setEditLayoutDialogOpen(true);
    };

    const toggleEditCategoryId = (id: number) => {
        setEditLayoutCategoryIds(prev =>
            prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
        );
    };

    const handleUpdateLayout = async () => {
        if (!editingLayout) return;
        setSavingEditLayout(true);
        try {
            const res = await axios.put(`/admin/layouts/${editingLayout.id}`, {
                name: editLayoutName,
                description: editLayoutDescription || null,
                category_ids: editLayoutCategoryIds,
            });
            handleApiResponse(res.data);
            if (res.data.type === 'success') {
                const updated: LayoutItem = { ...editingLayout, ...res.data.data };
                setLayouts(prev => prev.map(l => l.id === updated.id ? updated : l));
                setEditLayoutDialogOpen(false);
            }
        } catch (err) {
            handleApiError(err);
        } finally {
            setSavingEditLayout(false);
        }
    };

    // ── Filtering & display ──────────────────────────────────────────────
    const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
    const [perRow, setPerRow] = useState<number>(3);

    const filteredLayouts = selectedCategory === null
        ? layouts
        : layouts.filter(l => l.categories.some(c => c.id === selectedCategory));

    const handleActivate = (layout: LayoutItem) => {
        if (layout.is_active) return;
        router.post(`/admin/layouts/${layout.id}/activate`, {}, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success(`Layout "${layout.name}" activated successfully.`);
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Layouts" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Storefront Layouts</h1>
                        <p className="text-muted-foreground mt-2">
                            Choose a layout preset for your storefront. Switching layouts instantly changes
                            the entire customer-facing design.
                        </p>
                    </div>
                    {isSuperAdmin && (
                        <div className="flex items-center gap-2 shrink-0">
                            <Button variant="outline" onClick={openCreateCategory}>
                                <FolderPlus className="mr-2 h-4 w-4" />
                                New Category
                            </Button>
                            <Button onClick={openCreateLayout}>
                                <Plus className="mr-2 h-4 w-4" />
                                New Layout
                            </Button>
                        </div>
                    )}
                </div>

                {/* Stats */}
                <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Layouts</CardTitle>
                            <Palette className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{layouts.length}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active Layout</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {layouts.find((l) => l.is_active)?.name ?? '—'}
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Categories</CardTitle>
                            <Tag className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{categories.length}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Category sidebar + cards */}
                <div className="flex flex-col md:flex-row gap-6">

                    {/* Left: category filter sidebar */}
                    {categories.length > 0 && (
                        <aside className="w-full md:w-48 shrink-0">
                            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 px-2">Categories</p>
                            <div className="flex flex-col gap-0.5">
                                <button
                                    type="button"
                                    onClick={() => setSelectedCategory(null)}
                                    className={`flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${selectedCategory === null
                                        ? 'bg-primary text-primary-foreground'
                                        : 'hover:bg-muted text-foreground'
                                        }`}
                                >
                                    <span>All</span>
                                    <span className="text-xs opacity-70">{layouts.length}</span>
                                </button>
                                {categories.map(cat => {
                                    const count = layouts.filter(l => l.categories.some(c => c.id === cat.id)).length;
                                    return (
                                        <div key={cat.id} className="group/cat relative flex items-center">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedCategory(cat.id)}
                                                className={`flex flex-1 items-center justify-between rounded-md px-3 py-2 text-sm transition-colors ${selectedCategory === cat.id
                                                    ? 'bg-primary text-primary-foreground font-medium'
                                                    : 'hover:bg-muted text-foreground'
                                                    }`}
                                            >
                                                <span>{cat.name}</span>
                                                <span className="text-xs opacity-70">{count}</span>
                                            </button>
                                            {isSuperAdmin && (
                                                <div className="absolute right-1 hidden group-hover/cat:flex items-center gap-0.5 bg-background rounded shadow-sm border px-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditCategory(cat)}
                                                        className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                                                        title="Edit"
                                                    >
                                                        <SlidersHorizontal className="h-3 w-3" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteCategory(cat)}
                                                        className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                                                        title="Delete"
                                                    >
                                                        <Trash2 className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </aside>
                    )}

                    {/* Right: per-row control + cards */}
                    <div className="flex-1 min-w-0">
                        {/* Items per row */}
                        <div className="flex items-center gap-3 mb-4">
                            <span className="text-sm text-muted-foreground shrink-0">Items per row:</span>
                            <div className="flex items-center gap-1">
                                {[1, 2, 3, 4].map(n => (
                                    <button
                                        key={n}
                                        type="button"
                                        onClick={() => setPerRow(n)}
                                        className={`h-7 w-7 rounded text-sm font-medium transition-colors ${perRow === n
                                            ? 'bg-primary text-primary-foreground'
                                            : 'border hover:bg-muted'
                                            }`}
                                    >
                                        {n}
                                    </button>
                                ))}
                            </div>
                            {selectedCategory !== null && (
                                <span className="text-xs text-muted-foreground ml-2">
                                    {filteredLayouts.length} layout{filteredLayouts.length !== 1 ? 's' : ''}
                                </span>
                            )}
                        </div>

                        {/* Layout Cards */}
                        <div
                            className="grid gap-4"
                            style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }}
                        >
                            {filteredLayouts.map((layout) => (
                                <Card
                                    key={layout.id}
                                    className={`relative overflow-hidden transition-all min-w-0 flex flex-col ${layout.is_active
                                        ? 'ring-2 ring-primary shadow-lg'
                                        : 'hover:shadow-md'
                                        }`}
                                >
                                    {/* Preview Image with auto-scroll on hover */}
                                    <LayoutPreviewImage
                                        src={layout.preview_image}
                                        alt={layout.name}
                                        layoutId={layout.id}
                                        isSuperAdmin={isSuperAdmin}
                                        onUploaded={(url) => updateThumbnail(layout.id, url)}
                                    />

                                    <CardHeader className="pb-2">
                                        <div className="flex items-start justify-between gap-1 min-w-0">
                                            <CardTitle className="text-sm font-semibold truncate min-w-0">{layout.name}</CardTitle>
                                            <div className="flex gap-1 shrink-0">
                                                {layout.is_default && (
                                                    <Badge variant="outline" className="text-xs px-1.5 py-0">Default</Badge>
                                                )}
                                                {layout.is_active && (
                                                    <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 text-xs px-1.5 py-0">
                                                        Active
                                                    </Badge>
                                                )}
                                            </div>
                                        </div>
                                        {layout.description && (
                                            <CardDescription className="text-xs line-clamp-2">{layout.description}</CardDescription>
                                        )}
                                        {layout.categories.length > 0 && (
                                            <div className="flex flex-wrap gap-1 mt-1">
                                                {layout.categories.map(cat => (
                                                    <Badge key={cat.id} variant="secondary" className="text-xs px-1.5 py-0">
                                                        {cat.name}
                                                    </Badge>
                                                ))}
                                            </div>
                                        )}
                                    </CardHeader>

                                    <CardContent className="pt-0 mt-auto">
                                        <code className="block text-xs text-muted-foreground bg-muted px-2 py-1 rounded mb-2 truncate">
                                            {layout.slug}
                                        </code>
                                        <div className="flex flex-col gap-1.5">
                                            <Link href={`/admin/layouts/${layout.id}/customize`} className="w-full">
                                                <Button size="sm" variant="outline" className="w-full">
                                                    <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />
                                                    Customize
                                                </Button>
                                            </Link>
                                            <div className="flex items-center gap-1.5">
                                                {layout.is_active ? (
                                                    <Button size="sm" variant="outline" className="flex-1" disabled>
                                                        <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                                        Active
                                                    </Button>
                                                ) : (
                                                    <Button
                                                        size="sm"
                                                        className="flex-1"
                                                        onClick={() => handleActivate(layout)}
                                                    >
                                                        Activate
                                                    </Button>
                                                )}
                                                {isSuperAdmin && (
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        className="shrink-0"
                                                        title="Edit layout"
                                                        onClick={() => openEditLayout(layout)}
                                                    >
                                                        <Pencil className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                                {isSuperAdmin && !layout.is_active && (
                                                    <Button
                                                        size="sm"
                                                        variant="ghost"
                                                        className="text-destructive hover:text-destructive shrink-0"
                                                        onClick={() => handleDeleteLayout(layout)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Create Layout Dialog */}
            <Dialog open={layoutDialogOpen} onOpenChange={setLayoutDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>New Layout</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="layout-name">Name <span className="text-destructive">*</span></Label>
                            <Input
                                id="layout-name"
                                value={layoutName}
                                onChange={e => handleLayoutNameChange(e.target.value)}
                                placeholder="e.g. Modern Store"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="layout-slug">Slug <span className="text-destructive">*</span></Label>
                            <Input
                                id="layout-slug"
                                value={layoutSlug}
                                onChange={e => setLayoutSlug(toSlug(e.target.value))}
                                placeholder="e.g. modern-store"
                            />
                            <p className="text-xs text-muted-foreground">Lowercase letters, numbers, hyphens only.</p>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="layout-description">Description</Label>
                            <Textarea
                                id="layout-description"
                                value={layoutDescription}
                                onChange={e => setLayoutDescription(e.target.value)}
                                rows={2}
                                placeholder="Optional description…"
                            />
                        </div>
                        {categories.length > 0 && (
                            <div className="space-y-1.5">
                                <Label>Categories</Label>
                                <div className="flex flex-wrap gap-2">
                                    {categories.map(cat => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => toggleCategoryId(cat.id)}
                                            className={`rounded-full border px-3 py-1 text-sm transition-colors ${layoutCategoryIds.includes(cat.id)
                                                ? 'bg-primary text-primary-foreground border-primary'
                                                : 'bg-muted/50 hover:bg-muted'
                                                }`}
                                        >
                                            {cat.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={savingLayout}>Cancel</Button>
                        </DialogClose>
                        <Button onClick={handleCreateLayout} disabled={savingLayout || !layoutName || !layoutSlug}>
                            {savingLayout ? 'Creating…' : 'Create Layout'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Edit Layout Dialog */}
            <Dialog open={editLayoutDialogOpen} onOpenChange={setEditLayoutDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Layout</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-layout-name">Name <span className="text-destructive">*</span></Label>
                            <Input
                                id="edit-layout-name"
                                value={editLayoutName}
                                onChange={e => setEditLayoutName(e.target.value)}
                                placeholder="e.g. Modern Store"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-layout-description">Description</Label>
                            <Textarea
                                id="edit-layout-description"
                                value={editLayoutDescription}
                                onChange={e => setEditLayoutDescription(e.target.value)}
                                rows={2}
                                placeholder="Optional description…"
                            />
                        </div>
                        {categories.length > 0 && (
                            <div className="space-y-1.5">
                                <Label>Categories</Label>
                                <div className="flex flex-wrap gap-2">
                                    {categories.map(cat => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => toggleEditCategoryId(cat.id)}
                                            className={`rounded-full border px-3 py-1 text-sm transition-colors ${editLayoutCategoryIds.includes(cat.id)
                                                    ? 'bg-primary text-primary-foreground border-primary'
                                                    : 'bg-muted/50 hover:bg-muted'
                                                }`}
                                        >
                                            {cat.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={savingEditLayout}>Cancel</Button>
                        </DialogClose>
                        <Button onClick={handleUpdateLayout} disabled={savingEditLayout || !editLayoutName}>
                            {savingEditLayout ? 'Saving…' : 'Save Changes'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Edit Layout Dialog */}
            <Dialog open={editLayoutDialogOpen} onOpenChange={setEditLayoutDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Edit Layout</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-layout-name">Name <span className="text-destructive">*</span></Label>
                            <Input
                                id="edit-layout-name"
                                value={editLayoutName}
                                onChange={e => setEditLayoutName(e.target.value)}
                                placeholder="e.g. Modern Store"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-layout-description">Description</Label>
                            <Textarea
                                id="edit-layout-description"
                                value={editLayoutDescription}
                                onChange={e => setEditLayoutDescription(e.target.value)}
                                rows={2}
                                placeholder="Optional description…"
                            />
                        </div>
                        {categories.length > 0 && (
                            <div className="space-y-1.5">
                                <Label>Categories</Label>
                                <div className="flex flex-wrap gap-2">
                                    {categories.map(cat => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => toggleEditCategoryId(cat.id)}
                                            className={`rounded-full border px-3 py-1 text-sm transition-colors ${editLayoutCategoryIds.includes(cat.id)
                                                    ? 'bg-primary text-primary-foreground border-primary'
                                                    : 'bg-muted/50 hover:bg-muted'
                                                }`}
                                        >
                                            {cat.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={savingEditLayout}>Cancel</Button>
                        </DialogClose>
                        <Button onClick={handleUpdateLayout} disabled={savingEditLayout || !editLayoutName}>
                            {savingEditLayout ? 'Saving…' : 'Save Changes'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Create / Edit Category Dialog */}
            <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle>{editingCategory ? 'Edit Category' : 'New Category'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="cat-name">Name <span className="text-destructive">*</span></Label>
                            <Input
                                id="cat-name"
                                value={catName}
                                onChange={e => setCatName(e.target.value)}
                                placeholder="e.g. E-commerce"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="cat-description">Description</Label>
                            <Textarea
                                id="cat-description"
                                value={catDescription}
                                onChange={e => setCatDescription(e.target.value)}
                                rows={2}
                                placeholder="Optional description…"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={savingCategory}>Cancel</Button>
                        </DialogClose>
                        <Button onClick={handleSaveCategory} disabled={savingCategory || !catName}>
                            {savingCategory ? 'Saving…' : editingCategory ? 'Save Changes' : 'Create Category'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
