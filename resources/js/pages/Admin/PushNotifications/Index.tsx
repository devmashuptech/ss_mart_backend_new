import { useState, useRef, useEffect } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Bell, Plus, Trash2, RefreshCw, CheckCircle2, Clock, Search,
    XCircle, Loader2, ImageIcon, Send, Smartphone, Monitor, Tablet,
    MoreVertical, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight,
} from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import type { BreadcrumbItem } from '@/types';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Campaign {
    id: number;
    name: string;
    title: string;
    body: string;
    image_url: string | null;
    target: 'all' | 'android' | 'ios' | 'web';
    status: 'queued' | 'running' | 'completed' | 'failed';
    total_count: number;
    sent_count: number;
    failed_count: number;
    created_at: string;
}

interface PaginatedCampaigns {
    data: Campaign[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Stats { total: number; running: number; completed: number; failed: number; }
interface DeviceCounts { all: number; android: number; ios: number; web: number; }

interface Filters { search: string; sort_by: string; sort_order: string; per_page: number; status_filter: string; target_filter: string; }

interface Props {
    campaigns: PaginatedCampaigns;
    stats: Stats;
    deviceCounts: DeviceCounts;
    filters: Filters;
}

const getBreadcrumbs = (): BreadcrumbItem[] => [
    { title: 'Communication', href: '#' },
    { title: 'Push Notifications', href: '/admin/push-notifications' },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: Campaign['status'] }) {
    const map: Record<Campaign['status'], { label: string; cls: string; icon: React.ReactNode }> = {
        queued: { label: 'Queued', cls: 'bg-blue-100 text-blue-700 border-blue-200', icon: <Clock className="w-3 h-3" /> },
        running: { label: 'Sending', cls: 'bg-amber-100 text-amber-700 border-amber-200', icon: <Loader2 className="w-3 h-3 animate-spin" /> },
        completed: { label: 'Completed', cls: 'bg-green-100 text-green-700 border-green-200', icon: <CheckCircle2 className="w-3 h-3" /> },
        failed: { label: 'Failed', cls: 'bg-red-100 text-red-700 border-red-200', icon: <XCircle className="w-3 h-3" /> },
    };
    const s = map[status];
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${s.cls}`}>
            {s.icon}{s.label}
        </span>
    );
}

function TargetBadge({ target }: { target: Campaign['target'] }) {
    const map = {
        all: { label: 'All Devices', icon: <Bell className="w-3 h-3" />, cls: 'bg-primary/10 text-primary border-primary/20' },
        android: { label: 'Android', icon: <Smartphone className="w-3 h-3" />, cls: 'bg-green-100 text-green-700 border-green-200' },
        ios: { label: 'iOS', icon: <Tablet className="w-3 h-3" />, cls: 'bg-slate-100 text-slate-700 border-slate-200' },
        web: { label: 'Web', icon: <Monitor className="w-3 h-3" />, cls: 'bg-blue-100 text-blue-700 border-blue-200' },
    };
    const t = map[target];
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${t.cls}`}>
            {t.icon}{t.label}
        </span>
    );
}

// ── Create Campaign Dialog ────────────────────────────────────────────────────

interface CreateDialogProps { open: boolean; deviceCounts: DeviceCounts; onClose: () => void; }

function CreateCampaignDialog({ open, deviceCounts, onClose }: CreateDialogProps) {
    const [name, setName] = useState('');
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [target, setTarget] = useState<Campaign['target']>('all');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setImageFile(file);
        const reader = new FileReader();
        reader.onloadend = () => setImagePreview(reader.result as string);
        reader.readAsDataURL(file);
    }

    function resetForm() {
        setName(''); setTitle(''); setBody(''); setTarget('all');
        setImageFile(null); setImagePreview(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
    }

    function handleClose() { resetForm(); onClose(); }

    async function handleSubmit() {
        if (!name.trim()) { toast.error('Campaign name is required.'); return; }
        if (!title.trim()) { toast.error('Notification title is required.'); return; }
        if (!body.trim()) { toast.error('Message body is required.'); return; }

        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('name', name.trim());
            fd.append('title', title.trim());
            fd.append('body', body.trim());
            fd.append('target', target);
            if (imageFile) fd.append('image', imageFile);

            const res = await axios.post('/admin/push-notifications', fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            toast.success(res.data?.message ?? 'Campaign queued!');
            handleClose();
            router.reload({ only: ['campaigns', 'stats'] });
        } catch (err: unknown) {
            toast.error(
                (err as { response?: { data?: { message?: string } } })?.response?.data?.message
                ?? 'Failed to create campaign.'
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Bell className="w-5 h-5 text-primary" />
                        New Push Notification Campaign
                    </DialogTitle>
                    <DialogDescription>
                        Compose and send a push notification to your users. Processed immediately after creation.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 pt-1">
                    <div className="space-y-1.5">
                        <Label htmlFor="pn-name">Campaign Name <span className="text-destructive">*</span></Label>
                        <Input id="pn-name" placeholder="e.g. Summer Sale Announcement"
                            value={name} onChange={(e) => setName(e.target.value)} />
                        <p className="text-xs text-muted-foreground">Friendly label for your own reference.</p>
                    </div>

                    <div className="space-y-1.5">
                        <Label>Target Platform <span className="text-destructive">*</span></Label>
                        <Select value={target} onValueChange={(v) => setTarget(v as Campaign['target'])}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Devices ({deviceCounts.all})</SelectItem>
                                <SelectItem value="android">Android ({deviceCounts.android})</SelectItem>
                                <SelectItem value="ios">iOS ({deviceCounts.ios})</SelectItem>
                                <SelectItem value="web">Web ({deviceCounts.web})</SelectItem>
                            </SelectContent>
                        </Select>
                        {deviceCounts[target] === 0 && (
                            <p className="text-xs text-amber-600">⚠️ No active FCM tokens for this platform.</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="pn-title">Notification Title <span className="text-destructive">*</span></Label>
                        <Input id="pn-title" placeholder="e.g. 🎉 Up to 50% Off Today!"
                            value={title} onChange={(e) => setTitle(e.target.value)} maxLength={255} />
                        <p className="text-xs text-muted-foreground text-right">{title.length}/255</p>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="pn-body">Message <span className="text-destructive">*</span></Label>
                        <Textarea id="pn-body" rows={3}
                            placeholder="e.g. Shop now and save big on all products. Offer ends midnight!"
                            value={body} onChange={(e) => setBody(e.target.value)}
                            maxLength={1000} className="resize-none" />
                        <p className="text-xs text-muted-foreground text-right">{body.length}/1000</p>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="pn-image" className="flex items-center gap-1.5">
                            <ImageIcon className="w-4 h-4 text-muted-foreground" />
                            Notification Image
                            <span className="text-xs text-muted-foreground font-normal">(optional)</span>
                        </Label>
                        <div className="flex items-center gap-3">
                            <Input id="pn-image" ref={fileInputRef} type="file"
                                accept="image/jpeg,image/png,image/jpg,image/webp"
                                onChange={handleImageChange} className="cursor-pointer" />
                            {imagePreview && (
                                <button type="button"
                                    className="text-xs text-destructive hover:underline whitespace-nowrap"
                                    onClick={() => {
                                        setImageFile(null); setImagePreview(null);
                                        if (fileInputRef.current) fileInputRef.current.value = '';
                                    }}>
                                    Remove
                                </button>
                            )}
                        </div>
                        {imagePreview && (
                            <div className="rounded-lg border overflow-hidden bg-muted/40">
                                <img src={imagePreview} alt="preview" className="w-full h-36 object-cover" />
                            </div>
                        )}
                        <p className="text-xs text-muted-foreground">Supported on Android &amp; some iOS/Web. Max 2 MB.</p>
                    </div>

                    {(title || body) && (
                        <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
                            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Preview</p>
                            <div className="flex items-start gap-2">
                                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                    <Bell className="w-4 h-4 text-primary" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold leading-tight truncate">{title || 'Title'}</p>
                                    <p className="text-xs text-muted-foreground line-clamp-2">{body || 'Message'}</p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <DialogFooter className="pt-2">
                    <Button variant="outline" onClick={handleClose} disabled={submitting}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={submitting}>
                        {submitting
                            ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending…</>
                            : <><Send className="w-4 h-4 mr-2" />Send Campaign</>
                        }
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function PushNotificationsIndex({ campaigns, stats, deviceCounts, filters }: Props) {
    const [createOpen, setCreateOpen] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [resending, setResending] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [tableLoading, setTableLoading] = useState(false);

    // Datatable state — mirrors BannerTable pattern
    const [search, setSearch] = useState(filters.search ?? '');
    const [currentPage, setCurrentPage] = useState(campaigns.current_page);
    const [perPage, setPerPage] = useState(campaigns.per_page);
    const [sortBy, setSortBy] = useState(filters.sort_by ?? 'id');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>((filters.sort_order as 'asc' | 'desc') ?? 'desc');
    const [statusFilter, setStatusFilter] = useState(filters.status_filter ?? 'all');
    const [targetFilter, setTargetFilter] = useState(filters.target_filter ?? 'all');

    useEffect(() => {
        setCurrentPage(campaigns.current_page);
        setPerPage(campaigns.per_page);
    }, [campaigns.current_page, campaigns.per_page]);

    function navigate(extra: Record<string, unknown> = {}) {
        setTableLoading(true);
        router.get(
            '/admin/push-notifications',
            {
                search, page: currentPage, per_page: perPage,
                sort_by: sortBy, sort_order: sortOrder,
                status_filter: statusFilter, target_filter: targetFilter,
                ...extra,
            },
            { preserveState: true, preserveScroll: true, onFinish: () => setTableLoading(false) }
        );
    }

    function handleSort(col: string) {
        const order = sortBy === col && sortOrder === 'asc' ? 'desc' : 'asc';
        setSortBy(col); setSortOrder(order);
        navigate({ sort_by: col, sort_order: order, page: 1 });
    }

    function handleSearch(val: string) { setSearch(val); setCurrentPage(1); navigate({ search: val, page: 1 }); }
    function handlePerPage(val: string) { setPerPage(parseInt(val)); setCurrentPage(1); navigate({ per_page: val, page: 1 }); }
    function handlePage(page: number) { setCurrentPage(page); navigate({ page }); }
    function handleStatusFilter(val: string) { setStatusFilter(val); setCurrentPage(1); navigate({ status_filter: val, page: 1 }); }
    function handleTargetFilter(val: string) { setTargetFilter(val); setCurrentPage(1); navigate({ target_filter: val, page: 1 }); }

    function handleRefresh() {
        setTableLoading(true);
        router.reload({ only: ['campaigns', 'stats'], onFinish: () => setTableLoading(false) });
    }

    async function handleResend(id: number) {
        setResending(id);
        try {
            const res = await axios.post(`/admin/push-notifications/${id}/resend`);
            toast.success(res.data?.message ?? 'Campaign resent!');
            router.reload({ only: ['campaigns', 'stats'] });
        } catch (err: unknown) {
            toast.error(
                (err as { response?: { data?: { message?: string } } })?.response?.data?.message
                ?? 'Failed to resend.'
            );
        } finally {
            setResending(null);
        }
    }

    async function handleDelete() {
        if (!deleteId) return;
        setDeleting(true);
        try {
            const res = await axios.delete(`/admin/push-notifications/${deleteId}`);
            toast.success(res.data?.message ?? 'Campaign deleted.');
            setDeleteId(null);
            router.reload({ only: ['campaigns', 'stats'] });
        } catch (err: unknown) {
            toast.error(
                (err as { response?: { data?: { message?: string } } })?.response?.data?.message
                ?? 'Failed to delete.'
            );
        } finally {
            setDeleting(false);
        }
    }

    function SortIcon({ col }: { col: string }) {
        if (sortBy !== col) return null;
        return <span className="text-xs ml-0.5">{sortOrder === 'asc' ? '↑' : '↓'}</span>;
    }

    return (
        <AppLayout breadcrumbs={getBreadcrumbs()}>
            <Head title="Push Notifications" />

            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <Bell className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Push Notifications</h1>
                            <p className="text-muted-foreground text-sm">
                                Send push notification campaigns to your users by platform.
                            </p>
                        </div>
                    </div>
                    <Button onClick={() => setCreateOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        New Campaign
                    </Button>
                </div>

                {/* Stats */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Campaigns</CardTitle>
                            <Bell className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold">{stats.total}</div></CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active / Running</CardTitle>
                            <Loader2 className="h-4 w-4 text-amber-500" />
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold">{stats.running}</div></CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Completed</CardTitle>
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                        </CardHeader>
                        <CardContent><div className="text-2xl font-bold">{stats.completed}</div></CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">FCM Devices</CardTitle>
                            <Smartphone className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{deviceCounts.all}</div>
                            <div className="text-xs text-muted-foreground mt-1 flex gap-3 flex-wrap">
                                <span>Android: {deviceCounts.android}</span>
                                <span>iOS: {deviceCounts.ios}</span>
                                <span>Web: {deviceCounts.web}</span>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Datatable */}
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap sm:justify-between">
                            <CardTitle>Campaign History</CardTitle>
                            <div className="flex flex-wrap items-center gap-2">
                                {/* Search */}
                                <div className="relative w-full sm:w-56">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Search campaigns…" value={search}
                                        onChange={(e) => handleSearch(e.target.value)} className="pl-8" />
                                </div>

                                {/* Status filter */}
                                <Select value={statusFilter} onValueChange={handleStatusFilter}>
                                    <SelectTrigger className="w-[130px]"><SelectValue placeholder="All Statuses" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Statuses</SelectItem>
                                        <SelectItem value="completed">Completed</SelectItem>
                                        <SelectItem value="queued">Queued</SelectItem>
                                        <SelectItem value="running">Running</SelectItem>
                                        <SelectItem value="failed">Failed</SelectItem>
                                    </SelectContent>
                                </Select>

                                {/* Target filter */}
                                <Select value={targetFilter} onValueChange={handleTargetFilter}>
                                    <SelectTrigger className="w-[130px]"><SelectValue placeholder="All Platforms" /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Platforms</SelectItem>
                                        <SelectItem value="all_devices">All Devices</SelectItem>
                                        <SelectItem value="android">Android</SelectItem>
                                        <SelectItem value="ios">iOS</SelectItem>
                                        <SelectItem value="web">Web</SelectItem>
                                    </SelectContent>
                                </Select>

                                {/* Per-page */}
                                <Select value={perPage.toString()} onValueChange={handlePerPage}>
                                    <SelectTrigger className="w-[90px]"><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="10">10</SelectItem>
                                        <SelectItem value="25">25</SelectItem>
                                        <SelectItem value="50">50</SelectItem>
                                        <SelectItem value="100">100</SelectItem>
                                    </SelectContent>
                                </Select>

                                {/* Refresh */}
                                <Button variant="outline" size="icon" onClick={handleRefresh}
                                    disabled={tableLoading} title="Refresh table">
                                    <RefreshCw className={`h-4 w-4 ${tableLoading ? 'animate-spin' : ''}`} />
                                </Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="rounded-md border mx-6">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-12 cursor-pointer hover:bg-muted/50 select-none"
                                            onClick={() => handleSort('id')}>
                                            <div className="flex items-center gap-1">ID<SortIcon col="id" /></div>
                                        </TableHead>
                                        <TableHead className="cursor-pointer hover:bg-muted/50 select-none"
                                            onClick={() => handleSort('name')}>
                                            <div className="flex items-center gap-1">Campaign<SortIcon col="name" /></div>
                                        </TableHead>
                                        <TableHead className="cursor-pointer hover:bg-muted/50 select-none"
                                            onClick={() => handleSort('target')}>
                                            <div className="flex items-center gap-1">Platform<SortIcon col="target" /></div>
                                        </TableHead>
                                        <TableHead className="w-20">Image</TableHead>
                                        <TableHead className="cursor-pointer hover:bg-muted/50 select-none"
                                            onClick={() => handleSort('sent_count')}>
                                            <div className="flex items-center gap-1">Delivered<SortIcon col="sent_count" /></div>
                                        </TableHead>
                                        <TableHead className="cursor-pointer hover:bg-muted/50 select-none"
                                            onClick={() => handleSort('status')}>
                                            <div className="flex items-center gap-1">Status<SortIcon col="status" /></div>
                                        </TableHead>
                                        <TableHead className="cursor-pointer hover:bg-muted/50 select-none"
                                            onClick={() => handleSort('created_at')}>
                                            <div className="flex items-center gap-1">Sent On<SortIcon col="created_at" /></div>
                                        </TableHead>
                                        <TableHead className="w-12 text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {tableLoading ? (
                                        <TableRow>
                                            <TableCell colSpan={8} className="text-center py-10">
                                                <div className="flex items-center justify-center">
                                                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ) : campaigns.data.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={8} className="text-center py-14 text-muted-foreground">
                                                <Bell className="h-10 w-10 mx-auto mb-3 opacity-20" />
                                                <p className="font-medium">No campaigns found</p>
                                                <p className="text-sm">Create your first push notification campaign to get started.</p>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        campaigns.data.map((c) => (
                                            <TableRow key={c.id}>
                                                <TableCell className="font-medium text-muted-foreground">{c.id}</TableCell>
                                                <TableCell>
                                                    <div>
                                                        <p className="font-medium text-sm">{c.name}</p>
                                                        <p className="text-xs text-muted-foreground line-clamp-1">{c.title}</p>
                                                        <p className="text-xs text-muted-foreground line-clamp-1">{c.body}</p>
                                                    </div>
                                                </TableCell>
                                                <TableCell><TargetBadge target={c.target} /></TableCell>
                                                <TableCell>
                                                    {c.image_url
                                                        ? <img src={c.image_url} alt="img" className="h-10 w-16 rounded object-cover border" />
                                                        : <span className="text-xs text-muted-foreground">—</span>
                                                    }
                                                </TableCell>
                                                <TableCell>
                                                    {c.total_count > 0 ? (
                                                        <div className="text-sm">
                                                            <span className="font-medium text-green-600">{c.sent_count.toLocaleString()}</span>
                                                            <span className="text-muted-foreground"> / {c.total_count.toLocaleString()}</span>
                                                            {c.failed_count > 0 && (
                                                                <div className="text-xs text-red-500">{c.failed_count.toLocaleString()} failed</div>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-muted-foreground">—</span>
                                                    )}
                                                </TableCell>
                                                <TableCell><StatusBadge status={c.status} /></TableCell>
                                                <TableCell>
                                                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                                                        {new Date(c.created_at).toLocaleDateString('en-IN', {
                                                            day: '2-digit', month: 'short', year: 'numeric',
                                                        })}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="icon" className="h-8 w-8">
                                                                <MoreVertical className="h-4 w-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                            <DropdownMenuSeparator />
                                                            {c.status === 'completed' && (
                                                                <DropdownMenuItem
                                                                    onClick={() => handleResend(c.id)}
                                                                    disabled={resending === c.id}
                                                                >
                                                                    {resending === c.id
                                                                        ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                        : <RefreshCw className="mr-2 h-4 w-4" />
                                                                    }
                                                                    Resend
                                                                </DropdownMenuItem>
                                                            )}
                                                            {(c.status === 'completed' || c.status === 'failed') && (
                                                                <DropdownMenuItem
                                                                    onClick={() => setDeleteId(c.id)}
                                                                    className="text-red-600"
                                                                >
                                                                    <Trash2 className="mr-2 h-4 w-4" />
                                                                    Delete
                                                                </DropdownMenuItem>
                                                            )}
                                                            {(c.status === 'queued' || c.status === 'running') && (
                                                                <DropdownMenuItem disabled>
                                                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                                    Processing…
                                                                </DropdownMenuItem>
                                                            )}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        {/* Pagination footer */}
                        <div className="flex items-center justify-between px-6 py-4">
                            <div className="text-sm text-muted-foreground">
                                Showing {campaigns.from ?? 0}–{campaigns.to ?? 0} of {campaigns.total} campaigns
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Button variant="outline" size="icon"
                                    onClick={() => handlePage(1)} disabled={currentPage === 1}>
                                    <ChevronsLeft className="h-4 w-4" />
                                </Button>
                                <Button variant="outline" size="icon"
                                    onClick={() => handlePage(currentPage - 1)} disabled={currentPage === 1}>
                                    <ChevronLeft className="h-4 w-4" />
                                </Button>
                                <div className="text-sm px-2">
                                    Page {currentPage} of {campaigns.last_page}
                                </div>
                                <Button variant="outline" size="icon"
                                    onClick={() => handlePage(currentPage + 1)} disabled={currentPage === campaigns.last_page}>
                                    <ChevronRight className="h-4 w-4" />
                                </Button>
                                <Button variant="outline" size="icon"
                                    onClick={() => handlePage(campaigns.last_page)} disabled={currentPage === campaigns.last_page}>
                                    <ChevronsRight className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Create dialog */}
            <CreateCampaignDialog
                open={createOpen}
                deviceCounts={deviceCounts}
                onClose={() => setCreateOpen(false)}
            />

            {/* Delete confirmation */}
            <AlertDialog open={deleteId !== null} onOpenChange={(v) => { if (!v) setDeleteId(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Campaign</AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to delete this campaign? This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDelete}
                            disabled={deleting}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </AppLayout>
    );
}
