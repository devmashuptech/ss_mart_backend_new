import AppLayout from '@/layouts/app-layout';
import { Head, router } from '@inertiajs/react';
import axios from 'axios';
import { useState } from 'react';
import { FileCheck, FileX, Eye, Truck, Circle, BadgeCheck, RefreshCw, Upload } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Dialog,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { handleApiError, handleApiResponse } from '@/lib/toast';
import RiderIdCardPreview, { type RiderIdCardData } from '@/components/admin/RiderIdCardPreview';

interface RiderDocument {
    rider_id: number;
    name: string;
    phone: string;
    email: string | null;
    registration_source: 'admin' | 'self';
    documents_status: string;
    license_image_url: string | null;
    vehicle_image_url: string | null;
    profile_photo_url?: string | null;
    id_card_number?: string | null;
    id_card_expires_at?: string | null;
    documents_submitted_at: string | null;
    documents_verified_at: string | null;
    rejection_note: string | null;
    is_online: boolean;
    reject_blocked_until: string | null;
}

interface DeliveryDocumentsIndexProps {
    riders: RiderDocument[];
    stats: {
        total_riders: number;
        online: number;
        offline: number;
        pending: number;
        approved: number;
        rejected: number;
        total_with_documents: number;
        self_registered: number;
        admin_created: number;
    };
    filters: { status: string; source: string };
}

function statusBadge(status: string) {
    const map: Record<string, string> = {
        pending: 'bg-amber-100 text-amber-800',
        approved: 'bg-green-100 text-green-800',
        rejected: 'bg-red-100 text-red-800',
        missing: 'bg-gray-100 text-gray-800',
    };
    return (
        <Badge className={map[status] ?? 'bg-gray-100 text-gray-800'} variant="outline">
            {status}
        </Badge>
    );
}

function availabilityBadge(isOnline: boolean) {
    return isOnline ? (
        <Badge className="bg-green-100 text-green-800 border-green-200" variant="outline">
            <Circle className="h-2 w-2 mr-1 fill-green-500 text-green-500" />
            Online
        </Badge>
    ) : (
        <Badge className="bg-gray-100 text-gray-600 border-gray-200" variant="outline">
            <Circle className="h-2 w-2 mr-1 fill-gray-400 text-gray-400" />
            Offline
        </Badge>
    );
}

export default function DeliveryDocumentsIndex({
    riders = [],
    stats = {
        total_riders: 0,
        online: 0,
        offline: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        total_with_documents: 0,
        self_registered: 0,
        admin_created: 0,
    },
    filters = { status: 'all', source: 'all' },
}: DeliveryDocumentsIndexProps) {
    const [viewRider, setViewRider] = useState<RiderDocument | null>(null);
    const [rejectRider, setRejectRider] = useState<RiderDocument | null>(null);
    const [rejectNote, setRejectNote] = useState('');
    const [loading, setLoading] = useState(false);
    const [idCard, setIdCard] = useState<RiderIdCardData | null>(null);
    const [idCardLoading, setIdCardLoading] = useState(false);

    const onFilterChange = (key: 'status' | 'source', value: string) => {
        router.get(
            '/admin/delivery-documents',
            { ...filters, [key]: value },
            { preserveState: true },
        );
    };

    const approve = async (rider: RiderDocument) => {
        setLoading(true);
        try {
            const res = await axios.put(`/admin/delivery-documents/${rider.rider_id}/review`, {
                action: 'approve',
            });
            handleApiResponse(res.data);
            router.reload({ only: ['riders', 'stats'] });
            setViewRider({ ...rider, documents_status: 'approved', documents_verified_at: new Date().toISOString() });
            await loadIdCard(rider.rider_id);
        } catch (e) {
            handleApiError(e);
        } finally {
            setLoading(false);
        }
    };

    const reject = async () => {
        if (!rejectRider) return;
        setLoading(true);
        try {
            const res = await axios.put(
                `/admin/delivery-documents/${rejectRider.rider_id}/review`,
                { action: 'reject', note: rejectNote },
            );
            handleApiResponse(res.data);
            router.reload({ only: ['riders', 'stats'] });
            setRejectRider(null);
            setRejectNote('');
            setViewRider(null);
        } catch (e) {
            handleApiError(e);
        } finally {
            setLoading(false);
        }
    };

    const unblock = async (rider: RiderDocument) => {
        setLoading(true);
        try {
            const res = await axios.put(`/admin/delivery-documents/${rider.rider_id}/unblock`);
            handleApiResponse(res.data);
            router.reload({ only: ['riders', 'stats'] });
            setViewRider(null);
        } catch (e) {
            handleApiError(e);
        } finally {
            setLoading(false);
        }
    };

    const isRiderBlocked = (rider: RiderDocument) => {
        if (!rider.reject_blocked_until) return false;
        return new Date(rider.reject_blocked_until).getTime() > Date.now();
    };

    const loadIdCard = async (riderId: number) => {
        setIdCardLoading(true);
        setIdCard(null);
        try {
            const res = await axios.get(`/admin/delivery-documents/${riderId}/id-card`);
            setIdCard(res.data?.data ?? null);
        } catch {
            setIdCard(null);
        } finally {
            setIdCardLoading(false);
        }
    };

    const openRider = (rider: RiderDocument) => {
        setViewRider(rider);
        if (rider.documents_status === 'approved') {
            void loadIdCard(rider.rider_id);
        } else {
            setIdCard(null);
        }
    };

    const uploadIdCardPhoto = async (riderId: number, file: File) => {
        setIdCardLoading(true);
        try {
            const form = new FormData();
            form.append('photo', file);
            const res = await axios.post(`/admin/delivery-documents/${riderId}/id-card/photo`, form);
            handleApiResponse(res.data);
            setIdCard(res.data?.data ?? null);
            router.reload({ only: ['riders'] });
        } catch (e) {
            handleApiError(e);
        } finally {
            setIdCardLoading(false);
        }
    };

    const renewIdCard = async (riderId: number) => {
        setIdCardLoading(true);
        try {
            const res = await axios.post(`/admin/delivery-documents/${riderId}/id-card/renew`);
            handleApiResponse(res.data);
            setIdCard(res.data?.data ?? null);
        } catch (e) {
            handleApiError(e);
        } finally {
            setIdCardLoading(false);
        }
    };

    const regenerateQr = async (riderId: number) => {
        setIdCardLoading(true);
        try {
            const res = await axios.post(`/admin/delivery-documents/${riderId}/id-card/regenerate-qr`);
            handleApiResponse(res.data);
            setIdCard(res.data?.data ?? null);
        } catch (e) {
            handleApiError(e);
        } finally {
            setIdCardLoading(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Rider Details" />

            <div className="space-y-6">
                <div>
                    <h1 className="text-3xl font-bold">Rider Details</h1>
                    <p className="text-muted-foreground mt-1">
                        View delivery partner availability, profile info, and verify license and vehicle photos.
                    </p>
                </div>

                <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-8">
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Total Riders</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.total_riders}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Online</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">{stats.online}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Offline</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-gray-600">{stats.offline}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Total With Docs</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.total_with_documents}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Self-Registered</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.self_registered}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Admin-Created</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.admin_created}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-amber-600">{stats.pending}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Approved</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">{stats.approved}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-red-600">{stats.rejected}</div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <CardTitle className="flex items-center gap-2">
                            <Truck className="h-5 w-5" />
                            Delivery Partners
                        </CardTitle>
                        <div className="flex flex-wrap gap-2">
                            <div className="w-44">
                                <Select
                                    value={filters.status}
                                    onValueChange={(v) => onFilterChange('status', v)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All statuses</SelectItem>
                                        <SelectItem value="pending">Pending</SelectItem>
                                        <SelectItem value="approved">Approved</SelectItem>
                                        <SelectItem value="rejected">Rejected</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="w-44">
                                <Select
                                    value={filters.source}
                                    onValueChange={(v) => onFilterChange('source', v)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Source" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All riders</SelectItem>
                                        <SelectItem value="self">Self-registered</SelectItem>
                                        <SelectItem value="admin">Admin-created</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Rider</TableHead>
                                    <TableHead>Phone</TableHead>
                                    <TableHead>Availability</TableHead>
                                    <TableHead>Source</TableHead>
                                    <TableHead>Documents</TableHead>
                                    <TableHead>Submitted</TableHead>
                                    <TableHead>Verified</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {riders.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={8} className="text-center text-muted-foreground">
                                            No riders found for this filter.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    riders.map((rider) => (
                                        <TableRow key={rider.rider_id}>
                                            <TableCell className="font-medium">{rider.name}</TableCell>
                                            <TableCell>{rider.phone}</TableCell>
                                            <TableCell>{availabilityBadge(rider.is_online)}</TableCell>
                                            <TableCell>
                                                <Badge variant="outline">
                                                    {rider.registration_source === 'self'
                                                        ? 'Self-registered'
                                                        : 'Admin-created'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>{statusBadge(rider.documents_status)}</TableCell>
                                            <TableCell>
                                                {rider.documents_submitted_at
                                                    ? new Date(rider.documents_submitted_at).toLocaleString()
                                                    : '—'}
                                            </TableCell>
                                            <TableCell>
                                                {rider.documents_verified_at
                                                    ? new Date(rider.documents_verified_at).toLocaleString()
                                                    : '—'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => openRider(rider)}
                                                >
                                                    <Eye className="h-4 w-4 mr-1" />
                                                    View
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>

            <Dialog open={!!viewRider} onOpenChange={() => setViewRider(null)}>
                <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{viewRider?.name} — Rider Details</DialogTitle>
                    </DialogHeader>
                    {viewRider && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap gap-2">
                                {availabilityBadge(viewRider.is_online)}
                                {statusBadge(viewRider.documents_status)}
                                <Badge variant="outline">
                                    {viewRider.registration_source === 'self'
                                        ? 'Self-registered'
                                        : 'Admin-created'}
                                </Badge>
                            </div>
                            {viewRider.documents_verified_at && (
                                <p className="text-sm text-green-700">
                                    Verified on{' '}
                                    {new Date(viewRider.documents_verified_at).toLocaleString()}
                                </p>
                            )}
                            {viewRider.rejection_note && (
                                <p className="text-sm text-red-600">
                                    Rejection note: {viewRider.rejection_note}
                                </p>
                            )}
                            {viewRider && isRiderBlocked(viewRider) && (
                                <p className="text-sm text-amber-700">
                                    Blocked until{' '}
                                    {new Date(viewRider.reject_blocked_until!).toLocaleString()} due to
                                    daily reject limit.
                                </p>
                            )}
                            <div className="grid gap-4 md:grid-cols-2">
                                <div>
                                    <Label>Driving License</Label>
                                    {viewRider.license_image_url ? (
                                        <a
                                            href={viewRider.license_image_url}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <img
                                                src={viewRider.license_image_url}
                                                alt="License"
                                                className="mt-2 rounded border max-h-64 object-contain w-full"
                                            />
                                        </a>
                                    ) : (
                                        <p className="text-sm text-muted-foreground mt-2">Not uploaded</p>
                                    )}
                                </div>
                                <div>
                                    <Label>Vehicle Photo</Label>
                                    {viewRider.vehicle_image_url ? (
                                        <a
                                            href={viewRider.vehicle_image_url}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <img
                                                src={viewRider.vehicle_image_url}
                                                alt="Vehicle"
                                                className="mt-2 rounded border max-h-64 object-contain w-full"
                                            />
                                        </a>
                                    ) : (
                                        <p className="text-sm text-muted-foreground mt-2">Not uploaded</p>
                                    )}
                                </div>
                            </div>

                            {viewRider.documents_status === 'approved' && (
                                <div className="space-y-3 border-t pt-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <BadgeCheck className="h-5 w-5 text-emerald-700" />
                                            <Label className="text-base">Digital ID Card</Label>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={idCardLoading}
                                                onClick={() => renewIdCard(viewRider.rider_id)}
                                            >
                                                Renew 1 year
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={idCardLoading}
                                                onClick={() => regenerateQr(viewRider.rider_id)}
                                            >
                                                <RefreshCw className="mr-1 h-4 w-4" />
                                                Regenerate QR
                                            </Button>
                                            <Button type="button" variant="outline" size="sm" asChild disabled={idCardLoading}>
                                                <label className="cursor-pointer">
                                                    <Upload className="mr-1 h-4 w-4" />
                                                    Upload photo
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="hidden"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) {
                                                                void uploadIdCardPhoto(viewRider.rider_id, file);
                                                            }
                                                            e.currentTarget.value = '';
                                                        }}
                                                    />
                                                </label>
                                            </Button>
                                        </div>
                                    </div>
                                    {idCardLoading && !idCard ? (
                                        <p className="text-sm text-muted-foreground">Loading ID card...</p>
                                    ) : idCard ? (
                                        <RiderIdCardPreview card={idCard} />
                                    ) : (
                                        <p className="text-sm text-muted-foreground">
                                            ID card will appear after rider approval.
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                    <DialogFooter>
                        {viewRider && isRiderBlocked(viewRider) && (
                            <Button
                                variant="secondary"
                                disabled={loading}
                                onClick={() => unblock(viewRider)}
                            >
                                Unblock Rider
                            </Button>
                        )}
                        {viewRider?.registration_source === 'self' &&
                            viewRider.documents_status === 'pending' && (
                                <>
                                    <Button
                                        variant="outline"
                                        disabled={loading}
                                        onClick={() => {
                                            setRejectRider(viewRider);
                                            setRejectNote('');
                                        }}
                                    >
                                        <FileX className="h-4 w-4 mr-1" />
                                        Reject
                                    </Button>
                                    <Button disabled={loading} onClick={() => approve(viewRider)}>
                                        <FileCheck className="h-4 w-4 mr-1" />
                                        Approve
                                    </Button>
                                </>
                            )}
                        {viewRider &&
                            (viewRider.registration_source === 'admin' ||
                                viewRider.documents_status === 'approved' ||
                                viewRider.documents_status === 'rejected') && (
                                <p className="text-sm text-muted-foreground mr-auto">
                                    {viewRider.registration_source === 'admin'
                                        ? 'Admin-created riders: documents kept on record (view only).'
                                        : 'Documents retained on record after review.'}
                                </p>
                            )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={!!rejectRider} onOpenChange={() => setRejectRider(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Reject Documents</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-2">
                        <Label htmlFor="reject-note">Reason (shown to rider)</Label>
                        <Textarea
                            id="reject-note"
                            value={rejectNote}
                            onChange={(e) => setRejectNote(e.target.value)}
                            placeholder="e.g. License photo is blurry, please re-upload."
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectRider(null)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            disabled={loading || !rejectNote.trim()}
                            onClick={reject}
                        >
                            Reject Documents
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
