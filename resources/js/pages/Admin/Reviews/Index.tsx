import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Star, CheckCircle, XCircle, Clock, Search, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, RefreshCw } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Product Reviews', href: '/admin/reviews' }];

interface Review {
    id: number;
    product_id: number;
    user_id: number;
    user_name: string;
    user_phone: string;
    product_name: string;
    product_image: string | null;
    rating: number;
    review: string | null;
    status: string;
    admin_note: string | null;
    verified_purchase: boolean;
    created_at: string;
}

const STATUS_COLORS: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
};

function StarRating({ rating }: { rating: number }) {
    return (
        <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map(s => (
                <Star key={s} className={`h-3.5 w-3.5 ${s <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`} />
            ))}
        </div>
    );
}

export default function ReviewsIndex({
    reviews,
    stats,
    filters,
}: {
    reviews: { data: Review[]; current_page: number; last_page: number; total: number };
    stats: { total: number; pending: number; approved: number; rejected: number; avg_rating: number };
    filters: { status?: string; rating?: string; search?: string };
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');
    const [ratingFilter, setRatingFilter] = useState(filters.rating ?? '');
    const [rejectReview, setRejectReview] = useState<Review | null>(null);
    const [rejectNote, setRejectNote] = useState('');

    const applyFilters = (extra: Record<string, any> = {}) => {
        router.get('/admin/reviews', {
            search: search || undefined,
            status: statusFilter || undefined,
            rating: ratingFilter || undefined,
            ...extra,
        }, { preserveState: true, replace: true });
    };

    const approve = async (review: Review) => {
        try {
            await axios.patch(`/admin/reviews/${review.id}/approve`);
            toast.success('Review approved.');
            router.reload();
        } catch { toast.error('Failed to approve'); }
    };

    const reject = async () => {
        if (!rejectReview) return;
        try {
            await axios.patch(`/admin/reviews/${rejectReview.id}/reject`, { admin_note: rejectNote });
            toast.success('Review rejected.');
            setRejectReview(null);
            setRejectNote('');
            router.reload();
        } catch { toast.error('Failed to reject'); }
    };

    const destroy = async (review: Review) => {
        if (!confirm('Delete this review?')) return;
        try {
            await axios.delete(`/admin/reviews/${review.id}`);
            toast.success('Review deleted.');
            router.reload();
        } catch { toast.error('Delete failed'); }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Product Reviews" />
            <div className="space-y-6">

                {/* Stats */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                    {[
                        { label: 'Total', value: stats.total, icon: Star, color: 'text-blue-600' },
                        { label: 'Pending', value: stats.pending, icon: Clock, color: 'text-yellow-600' },
                        { label: 'Approved', value: stats.approved, icon: CheckCircle, color: 'text-green-600' },
                        { label: 'Rejected', value: stats.rejected, icon: XCircle, color: 'text-red-600' },
                        { label: 'Avg Rating', value: stats.avg_rating > 0 ? `★ ${stats.avg_rating}` : '—', icon: Star, color: 'text-yellow-500' },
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
                            <CardTitle>All Reviews</CardTitle>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-52">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Search product or customer..." value={search} onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') applyFilters({ page: 1 }); }} className="pl-8" />
                                </div>
                                <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); applyFilters({ status: e.target.value || undefined, page: 1 }); }}
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                                    <option value="">All Status</option>
                                    <option value="pending">Pending</option>
                                    <option value="approved">Approved</option>
                                    <option value="rejected">Rejected</option>
                                </select>
                                <select value={ratingFilter} onChange={(e) => { setRatingFilter(e.target.value); applyFilters({ rating: e.target.value || undefined, page: 1 }); }}
                                    className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                                    <option value="">All Ratings</option>
                                    {[5, 4, 3, 2, 1].map(r => <option key={r} value={String(r)}>{r} Stars</option>)}
                                </select>
                                <Button variant="outline" size="icon" onClick={() => router.reload()}><RefreshCw className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Product</TableHead>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Rating</TableHead>
                                        <TableHead>Review</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead className="w-[130px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {reviews.data.length === 0 ? (
                                        <TableRow><TableCell colSpan={7} className="h-24 text-center text-muted-foreground">No reviews found.</TableCell></TableRow>
                                    ) : reviews.data.map((r) => (
                                        <TableRow key={r.id}>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    {r.product_image && <img src={r.product_image} className="h-8 w-8 rounded object-cover" alt="" />}
                                                    <span className="font-medium text-xs line-clamp-2 max-w-[120px]">{r.product_name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-medium">{r.user_name}</div>
                                                <div className="text-xs text-muted-foreground">{r.user_phone}</div>
                                                {r.verified_purchase && <Badge className="bg-blue-100 text-blue-700 border-0 text-xs mt-0.5">Verified</Badge>}
                                            </TableCell>
                                            <TableCell><StarRating rating={r.rating} /></TableCell>
                                            <TableCell className="max-w-[200px]">
                                                <p className="text-xs line-clamp-3 text-muted-foreground">{r.review ?? '—'}</p>
                                                {r.admin_note && <p className="text-xs text-red-600 mt-1">Note: {r.admin_note}</p>}
                                            </TableCell>
                                            <TableCell><Badge className={`${STATUS_COLORS[r.status]} border-0`}>{r.status}</Badge></TableCell>
                                            <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString('en-IN')}</TableCell>
                                            <TableCell>
                                                <div className="flex gap-1 flex-wrap">
                                                    {r.status !== 'approved' && (
                                                        <Button size="sm" variant="outline" className="text-green-700 border-green-200 hover:bg-green-50 text-xs" onClick={() => approve(r)}>Approve</Button>
                                                    )}
                                                    {r.status !== 'rejected' && (
                                                        <Button size="sm" variant="outline" className="text-orange-700 border-orange-200 hover:bg-orange-50 text-xs" onClick={() => { setRejectReview(r); setRejectNote(''); }}>Reject</Button>
                                                    )}
                                                    <Button size="sm" variant="ghost" className="text-red-600" onClick={() => destroy(r)}><X className="h-3.5 w-3.5" /></Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{reviews.total} total reviews</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: 1 })} disabled={reviews.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: reviews.current_page - 1 })} disabled={reviews.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {reviews.current_page} of {reviews.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: reviews.current_page + 1 })} disabled={reviews.current_page >= reviews.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: reviews.last_page })} disabled={reviews.current_page >= reviews.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Reject Modal */}
            {rejectReview && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl w-full max-w-sm">
                        <div className="flex items-center justify-between p-4 border-b">
                            <h2 className="font-semibold">Reject Review</h2>
                            <button onClick={() => setRejectReview(null)}><X className="h-5 w-5" /></button>
                        </div>
                        <div className="p-4">
                            <label className="text-sm font-medium">Reason / Note (optional)</label>
                            <Input value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="e.g. Inappropriate content" className="mt-1" />
                        </div>
                        <div className="flex justify-end gap-3 p-4 border-t">
                            <Button variant="outline" onClick={() => setRejectReview(null)}>Cancel</Button>
                            <Button variant="destructive" onClick={reject}>Reject Review</Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
