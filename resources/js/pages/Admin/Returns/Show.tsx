import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, CheckCircle, XCircle, DollarSign, Wallet, CreditCard } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import type { BreadcrumbItem } from '@/types';

interface ReturnItem {
    id: number;
    product_name: string;
    quantity_returned: number;
    unit_price: string;
    return_reason: string;
    return_note: string | null;
}

interface ReturnDetail {
    id: number;
    online_order_id: number;
    order_no: string;
    total_amount: string;
    payment_method: string;
    customer_name: string;
    customer_email: string;
    customer_phone: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'REFUND_ISSUED';
    overall_note: string | null;
    admin_note: string | null;
    refund_issued_at: string | null;
    created_at: string;
    items: ReturnItem[];
}

interface ShowProps {
    return: ReturnDetail;
}

const STATUS_COLORS: Record<string, string> = {
    PENDING: 'bg-orange-100 text-orange-800',
    APPROVED: 'bg-teal-100 text-teal-800',
    REJECTED: 'bg-red-100 text-red-800',
    REFUND_ISSUED: 'bg-green-100 text-green-800',
};

const STATUS_LABELS: Record<string, string> = {
    PENDING: 'Pending',
    APPROVED: 'Approved',
    REJECTED: 'Rejected',
    REFUND_ISSUED: 'Refund Issued',
};

export default function ReturnShow({ return: ret }: ShowProps) {
    const [rejectNote, setRejectNote] = useState('');
    const [showApproveModal, setShowApproveModal] = useState(false);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [showRefundModal, setShowRefundModal] = useState(false);
    const [refundMethod, setRefundMethod] = useState<'wallet' | 'original'>(
        ret.payment_method === 'COD' ? 'wallet' : 'original'
    );
    const [loading, setLoading] = useState(false);

    const refundTotal = ret.items.reduce((sum, item) => sum + parseFloat(item.unit_price) * item.quantity_returned, 0);
    const [customRefundAmount, setCustomRefundAmount] = useState(refundTotal);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Dashboard', href: '/admin/dashboard' },
        { title: 'Returns', href: '/admin/returns' },
        { title: `Return #${ret.id}`, href: `/admin/returns/${ret.id}` },
    ];

    const handleApprove = async () => {
        setLoading(true);
        try {
            await axios.patch(`/admin/returns/${ret.id}/approve`);
            toast.success('Return approved successfully');
            setShowApproveModal(false);
            router.reload();
        } catch (error: any) {
            const msg = error?.response?.data?.message || 'Failed to approve return';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleReject = async () => {
        if (!rejectNote.trim()) { toast.error('Please provide a rejection reason'); return; }
        setLoading(true);
        try {
            await axios.patch(`/admin/returns/${ret.id}/reject`, { admin_note: rejectNote });
            toast.success('Return rejected');
            setShowRejectModal(false);
            setRejectNote('');
            router.reload();
        } catch (error: any) {
            const msg = error?.response?.data?.message || 'Failed to reject return';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleRefundIssued = async () => {
        // Validate refund amount
        if (customRefundAmount <= 0) {
            toast.error('Refund amount must be greater than zero');
            return;
        }
        if (customRefundAmount > refundTotal) {
            toast.error(`Refund amount cannot exceed ₹${refundTotal.toFixed(2)}`);
            return;
        }

        setLoading(true);
        try {
            await axios.patch(`/admin/returns/${ret.id}/refund-issued`, {
                refund_method: refundMethod,
                refund_amount: customRefundAmount
            });
            toast.success(
                refundMethod === 'wallet'
                    ? `₹${customRefundAmount.toFixed(2)} credited to customer wallet`
                    : 'Refund marked as issued via original payment method'
            );
            setShowRefundModal(false);
            router.reload();
        } catch (error: any) {
            const msg = error?.response?.data?.message || 'Failed to update refund status';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Head title={`Return #${ret.id}`} />
            <AppLayout breadcrumbs={breadcrumbs}>
                <div className="space-y-6">
                    {/* Page Header */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex items-center gap-4">
                            <Button variant="outline" size="sm" onClick={() => router.get('/admin/returns')}>
                                <ArrowLeft className="h-4 w-4 mr-1" />
                                Back
                            </Button>
                            <div>
                                <h1 className="text-3xl font-bold tracking-tight">Return #{ret.id}</h1>
                                <p className="text-muted-foreground mt-1">Order #{ret.order_no}</p>
                            </div>
                        </div>
                        <Badge className={`${STATUS_COLORS[ret.status] ?? ''} text-sm px-3 py-1 self-start`}>
                            {STATUS_LABELS[ret.status] ?? ret.status}
                        </Badge>
                    </div>

                    {/* Info Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Customer Card */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-sm font-medium">Customer Information</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Name</span>
                                    <span className="font-medium">{ret.customer_name}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Email</span>
                                    <span className="font-medium">{ret.customer_email}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Phone</span>
                                    <span className="font-medium">{ret.customer_phone}</span>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Order Card */}
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-sm font-medium">Order Details</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Order No</span>
                                    <span className="font-medium">#{ret.order_no}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Order Total</span>
                                    <span className="font-semibold">₹{parseFloat(ret.total_amount).toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Payment</span>
                                    <span className="font-medium">{ret.payment_method === 'COD' ? 'Cash on Delivery' : 'Online Payment'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Requested On</span>
                                    <span className="font-medium">{new Date(ret.created_at).toLocaleString('en-IN')}</span>
                                </div>
                                {ret.refund_issued_at && (
                                    <div className="flex justify-between">
                                        <span className="text-muted-foreground">Refund Issued</span>
                                        <span className="font-medium text-green-600">{new Date(ret.refund_issued_at).toLocaleString('en-IN')}</span>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Return Items Table */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <CardTitle>Return Items</CardTitle>
                                <span className="text-sm text-muted-foreground">
                                    Refund total:{' '}
                                    <span className="text-primary font-bold text-base">₹{refundTotal.toFixed(2)}</span>
                                </span>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Product</TableHead>
                                            <TableHead>Reason</TableHead>
                                            <TableHead className="text-right w-17.5">Qty</TableHead>
                                            <TableHead className="text-right w-27.5">Unit Price</TableHead>
                                            <TableHead className="text-right w-27.5">Subtotal</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {ret.items.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell>
                                                    <div>
                                                        <p className="font-medium">{item.product_name}</p>
                                                        {item.return_note && (
                                                            <p className="text-xs text-muted-foreground mt-0.5">{item.return_note}</p>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-sm text-muted-foreground">
                                                    {item.return_reason}
                                                </TableCell>
                                                <TableCell className="text-right font-medium">
                                                    {item.quantity_returned}
                                                </TableCell>
                                                <TableCell className="text-right text-muted-foreground">
                                                    ₹{parseFloat(item.unit_price).toFixed(2)}
                                                </TableCell>
                                                <TableCell className="text-right font-semibold">
                                                    ₹{(parseFloat(item.unit_price) * item.quantity_returned).toFixed(2)}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Notes */}
                    {(ret.overall_note || ret.admin_note) && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Notes</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4 text-sm">
                                {ret.overall_note && (
                                    <div>
                                        <p className="text-muted-foreground font-medium mb-1">Customer Note</p>
                                        <p className="text-foreground bg-muted/40 rounded-md p-3">{ret.overall_note}</p>
                                    </div>
                                )}
                                {ret.admin_note && (
                                    <div>
                                        <p className="text-muted-foreground font-medium mb-1">Admin Note</p>
                                        <p className="text-foreground bg-muted/40 rounded-md p-3">{ret.admin_note}</p>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {/* Actions */}
                    {(ret.status === 'PENDING' || ret.status === 'APPROVED') && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Actions</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {ret.status === 'PENDING' && (
                                    <div className="flex flex-wrap gap-3">
                                        <Button
                                            className="bg-teal-600 hover:bg-teal-700 text-white"
                                            onClick={() => setShowApproveModal(true)}
                                        >
                                            <CheckCircle className="h-4 w-4 mr-2" />
                                            Approve Return
                                        </Button>
                                        <Button
                                            variant="outline"
                                            className="border-red-300 text-red-600 hover:bg-red-50"
                                            onClick={() => { setRejectNote(''); setShowRejectModal(true); }}
                                        >
                                            <XCircle className="h-4 w-4 mr-2" />
                                            Reject Return
                                        </Button>
                                    </div>
                                )}
                                {ret.status === 'APPROVED' && (
                                    <Button
                                        className="bg-green-600 hover:bg-green-700 text-white"
                                        onClick={() => setShowRefundModal(true)}
                                    >
                                        <DollarSign className="h-4 w-4 mr-2" />
                                        Mark Refund as Issued
                                    </Button>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>

                {/* ── Approve Modal ─────────────────────────────────── */}
                {showApproveModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-card rounded-xl shadow-xl w-full max-w-sm">
                            <div className="px-6 pt-6 pb-4 flex flex-col items-center text-center gap-3">
                                <div className="h-12 w-12 rounded-full bg-teal-100 flex items-center justify-center">
                                    <CheckCircle className="h-6 w-6 text-teal-600" />
                                </div>
                                <h3 className="text-lg font-bold text-foreground">Approve Return Request?</h3>
                                <p className="text-sm text-muted-foreground">
                                    This will approve the return for Order <span className="font-semibold text-foreground">#{ret.order_no}</span>.
                                    The customer will be notified and you can then issue the refund manually.
                                </p>
                            </div>
                            <div className="px-6 pb-6 flex gap-3 justify-center">
                                <Button variant="outline" onClick={() => setShowApproveModal(false)} disabled={loading}>
                                    Cancel
                                </Button>
                                <Button
                                    className="bg-teal-600 hover:bg-teal-700 text-white"
                                    onClick={handleApprove}
                                    disabled={loading}
                                >
                                    {loading ? 'Approving...' : 'Yes, Approve'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Reject Modal ──────────────────────────────────── */}
                {showRejectModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
                            <div className="px-6 pt-6 pb-2 flex flex-col items-center text-center gap-3">
                                <div className="h-12 w-12 rounded-full bg-red-100 flex items-center justify-center">
                                    <XCircle className="h-6 w-6 text-red-600" />
                                </div>
                                <h3 className="text-lg font-bold text-foreground">Reject Return Request?</h3>
                                <p className="text-sm text-muted-foreground">
                                    Please provide a reason so the customer understands why their return for Order{' '}
                                    <span className="font-semibold text-foreground">#{ret.order_no}</span> was rejected.
                                </p>
                            </div>
                            <div className="px-6 pb-2">
                                <label className="block text-sm font-medium text-foreground mb-1">
                                    Rejection reason <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    value={rejectNote}
                                    onChange={(e) => setRejectNote(e.target.value)}
                                    rows={3}
                                    placeholder="e.g. Item shows signs of use beyond normal inspection..."
                                    className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                                />
                            </div>
                            <div className="px-6 pb-6 flex gap-3 justify-end">
                                <Button variant="outline" onClick={() => setShowRejectModal(false)} disabled={loading}>
                                    Cancel
                                </Button>
                                <Button
                                    className="bg-red-600 hover:bg-red-700 text-white"
                                    onClick={handleReject}
                                    disabled={!rejectNote.trim() || loading}
                                >
                                    {loading ? 'Rejecting...' : 'Confirm Reject'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Refund Issued Modal ───────────────────────────── */}
                {showRefundModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
                            <div className="px-6 pt-6 pb-4 flex flex-col items-center text-center gap-3">
                                <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                                    <DollarSign className="h-6 w-6 text-green-600" />
                                </div>
                                <h3 className="text-lg font-bold text-foreground">Process Refund</h3>
                                <p className="text-sm text-muted-foreground">
                                    Order total:{' '}
                                    <span className="font-semibold text-foreground">₹{refundTotal.toFixed(2)}</span>
                                    {' '}for Order{' '}
                                    <span className="font-semibold text-foreground">#{ret.order_no}</span>
                                </p>

                                {/* Refund Amount Input */}
                                <div className="w-full max-w-xs">
                                    <label className="block text-sm font-medium text-foreground mb-2">
                                        Refund Amount
                                    </label>
                                    <div className="relative">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">₹</span>
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            max={refundTotal}
                                            value={customRefundAmount}
                                            onChange={(e) => setCustomRefundAmount(parseFloat(e.target.value) || 0)}
                                            className="w-full pl-8 pr-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                                        />
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Max: ₹{refundTotal.toFixed(2)}
                                    </p>
                                </div>
                            </div>

                            {/* Refund method selector */}
                            <div className="px-6 pb-4">
                                <p className="text-sm font-medium mb-3 text-center">How will this refund be processed?</p>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        onClick={() => setRefundMethod('wallet')}
                                        className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 text-sm font-medium transition-colors ${refundMethod === 'wallet'
                                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                                            : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
                                            }`}
                                    >
                                        <Wallet className="h-5 w-5" />
                                        <span>Wallet Credit</span>
                                        <span className="text-xs font-normal opacity-75">Added to customer wallet</span>
                                    </button>
                                    <button
                                        onClick={() => setRefundMethod('original')}
                                        className={`flex flex-col items-center gap-2 rounded-lg border-2 p-4 text-sm font-medium transition-colors ${refundMethod === 'original'
                                            ? 'border-green-500 bg-green-50 text-green-700'
                                            : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
                                            }`}
                                    >
                                        <CreditCard className="h-5 w-5" />
                                        <span>Original Method</span>
                                        <span className="text-xs font-normal opacity-75">
                                            {ret.payment_method === 'COD' ? 'Cash refund' : 'Razorpay reversal'}
                                        </span>
                                    </button>
                                </div>
                                {refundMethod === 'wallet' && (
                                    <p className="mt-3 text-xs text-blue-600 bg-blue-50 rounded-md px-3 py-2">
                                        ₹{customRefundAmount.toFixed(2)} will be instantly credited to the customer's wallet balance.
                                    </p>
                                )}
                                {refundMethod === 'original' && ret.payment_method === 'COD' && (
                                    <p className="mt-3 text-xs text-amber-600 bg-amber-50 rounded-md px-3 py-2">
                                        COD order — ensure cash is physically returned to the customer.
                                    </p>
                                )}
                                {refundMethod === 'original' && ret.payment_method !== 'COD' && (
                                    <p className="mt-3 text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
                                        Process the refund manually via the Razorpay dashboard, then confirm here.
                                    </p>
                                )}
                            </div>

                            <div className="px-6 pb-6 flex gap-3 justify-center">
                                <Button variant="outline" onClick={() => setShowRefundModal(false)} disabled={loading}>
                                    Cancel
                                </Button>
                                <Button
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                    onClick={handleRefundIssued}
                                    disabled={loading}
                                >
                                    {loading ? 'Saving...' : refundMethod === 'wallet' ? 'Credit Wallet' : 'Confirm Refund Issued'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </AppLayout>
        </>
    );
}
