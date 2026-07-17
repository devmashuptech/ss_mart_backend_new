import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
    RotateCcw,
    Clock,
    CheckCircle,
    XCircle,
    DollarSign,
    Search,
    MoreVertical,
    Eye,
    ChevronsLeft,
    ChevronLeft,
    ChevronRight,
    ChevronsRight,
    Wallet,
    CreditCard,
} from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import type { BreadcrumbItem } from '@/types';

interface ReturnRequest {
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
    item_count: number;
    created_at: string;
}

interface ReturnsIndexProps {
    returns: {
        data: ReturnRequest[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    stats: {
        total: number;
        pending: number;
        approved: number;
        rejected: number;
        refund_issued: number;
    };
    filters: {
        status?: string;
        search?: string;
        per_page?: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Returns', href: '/admin/returns' },
];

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

export default function ReturnsIndex({ returns, stats, filters }: ReturnsIndexProps) {
    const [search, setSearch] = useState(filters?.search ?? '');
    const [statusFilter, setStatusFilter] = useState(filters?.status ?? 'all');
    const [perPage, setPerPage] = useState(String(returns.per_page ?? 15));
    const [currentPage, setCurrentPage] = useState(returns.current_page);
    const [loading, setLoading] = useState<number | null>(null);

    // Approve / refund-issued dialogs
    const [approveId, setApproveId] = useState<number | null>(null);
    const [refundReturn, setRefundReturn] = useState<ReturnRequest | null>(null);
    const [refundMethod, setRefundMethod] = useState<'wallet' | 'original'>('original');
    const [customRefundAmount, setCustomRefundAmount] = useState<number>(0);

    // Reject modal
    const [rejectId, setRejectId] = useState<number | null>(null);
    const [rejectNote, setRejectNote] = useState('');

    useEffect(() => {
        setCurrentPage(returns.current_page);
    }, [returns.current_page]);

    const navigate = (params: Record<string, any>) => {
        router.get('/admin/returns', params, { preserveState: true, replace: true });
    };

    const handleSearch = (value: string) => {
        setSearch(value);
        navigate({ search: value || undefined, status: statusFilter !== 'all' ? statusFilter : undefined, per_page: perPage, page: 1 });
    };

    const handleStatusFilterChange = (value: string) => {
        setStatusFilter(value);
        navigate({ search: search || undefined, status: value !== 'all' ? value : undefined, per_page: perPage, page: 1 });
    };

    const handlePerPageChange = (value: string) => {
        setPerPage(value);
        navigate({ search: search || undefined, status: statusFilter !== 'all' ? statusFilter : undefined, per_page: value, page: 1 });
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        navigate({ search: search || undefined, status: statusFilter !== 'all' ? statusFilter : undefined, per_page: perPage, page });
    };

    const handleApprove = async () => {
        if (!approveId) return;
        setLoading(approveId);
        try {
            await axios.patch(`/admin/returns/${approveId}/approve`);
            toast.success('Return approved');
            setApproveId(null);
            router.reload();
        } catch (error: any) {
            toast.error(error?.response?.data?.message || 'Failed to approve return');
        } finally {
            setLoading(null);
        }
    };

    const handleReject = async () => {
        if (!rejectId || !rejectNote.trim()) { toast.error('Please provide a rejection note'); return; }
        setLoading(rejectId);
        try {
            await axios.patch(`/admin/returns/${rejectId}/reject`, { admin_note: rejectNote });
            toast.success('Return rejected');
            setRejectId(null);
            setRejectNote('');
            router.reload();
        } catch (error: any) {
            toast.error(error?.response?.data?.message || 'Failed to reject return');
        } finally {
            setLoading(null);
        }
    };

    const handleRefundIssued = async () => {
        if (!refundReturn) return;

        // Validate refund amount
        const maxRefund = parseFloat(refundReturn.total_amount);
        if (customRefundAmount <= 0) {
            toast.error('Refund amount must be greater than zero');
            return;
        }
        if (customRefundAmount > maxRefund) {
            toast.error(`Refund amount cannot exceed ₹${maxRefund.toFixed(2)}`);
            return;
        }

        setLoading(refundReturn.id);
        try {
            await axios.patch(`/admin/returns/${refundReturn.id}/refund-issued`, {
                refund_method: refundMethod,
                refund_amount: customRefundAmount
            });
            toast.success(
                refundMethod === 'wallet'
                    ? `₹${customRefundAmount.toFixed(2)} credited to customer wallet`
                    : 'Refund marked as issued via original payment method'
            );
            setRefundReturn(null);
            router.reload();
        } catch (error: any) {
            toast.error(error?.response?.data?.message || 'Failed to update refund status');
        } finally {
            setLoading(null);
        }
    };

    const formatDate = (dateString: string) =>
        new Date(dateString).toLocaleString('en-IN', {
            year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        });

    return (
        <>
            <Head title="Returns Management" />
            <AppLayout breadcrumbs={breadcrumbs}>
                <div className="space-y-6">
                    {/* Page Title */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">Returns</h1>
                            <p className="text-muted-foreground mt-2">
                                Review and process customer return requests
                            </p>
                        </div>
                    </div>

                    {/* Stats Cards */}
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total Returns</CardTitle>
                                <RotateCcw className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{stats.total}</div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Pending</CardTitle>
                                <Clock className="h-4 w-4 text-orange-600" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-orange-600">{stats.pending}</div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Approved</CardTitle>
                                <CheckCircle className="h-4 w-4 text-teal-600" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-teal-600">{stats.approved}</div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Rejected</CardTitle>
                                <XCircle className="h-4 w-4 text-red-600" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-red-600">{stats.rejected}</div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Refund Issued</CardTitle>
                                <DollarSign className="h-4 w-4 text-green-600" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold text-green-600">{stats.refund_issued}</div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Table Card */}
                    <Card>
                        <CardHeader>
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <CardTitle>All Return Requests</CardTitle>
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                    <div className="relative w-full sm:w-64">
                                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            placeholder="Search order, customer..."
                                            value={search}
                                            onChange={(e) => handleSearch(e.target.value)}
                                            className="pl-8"
                                        />
                                    </div>
                                    <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
                                        <SelectTrigger className="w-full sm:w-[160px]">
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Status</SelectItem>
                                            <SelectItem value="PENDING">Pending</SelectItem>
                                            <SelectItem value="APPROVED">Approved</SelectItem>
                                            <SelectItem value="REJECTED">Rejected</SelectItem>
                                            <SelectItem value="REFUND_ISSUED">Refund Issued</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Select value={perPage} onValueChange={handlePerPageChange}>
                                        <SelectTrigger className="w-full sm:w-[100px]">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="10">10</SelectItem>
                                            <SelectItem value="25">25</SelectItem>
                                            <SelectItem value="50">50</SelectItem>
                                            <SelectItem value="100">100</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[70px]">ID</TableHead>
                                            <TableHead>Order No</TableHead>
                                            <TableHead>Customer</TableHead>
                                            <TableHead>Items</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead className="w-[60px] text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {returns.data.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                                                    No return requests found
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            returns.data.map((ret) => (
                                                <TableRow key={ret.id}>
                                                    <TableCell className="font-medium">#{ret.id}</TableCell>
                                                    <TableCell className="font-medium">{ret.order_no}</TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-col">
                                                            <span className="font-medium">{ret.customer_name}</span>
                                                            <span className="text-sm text-muted-foreground">{ret.customer_email}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        {ret.item_count} item{ret.item_count !== 1 ? 's' : ''}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge className={STATUS_COLORS[ret.status] ?? 'bg-muted text-foreground'}>
                                                            {STATUS_LABELS[ret.status] ?? ret.status}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-sm text-muted-foreground">
                                                        {formatDate(ret.created_at)}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" className="h-8 w-8 p-0">
                                                                    <MoreVertical className="h-4 w-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                                <DropdownMenuItem onClick={() => router.get(`/admin/returns/${ret.id}`)}>
                                                                    <Eye className="mr-2 h-4 w-4" />
                                                                    View Details
                                                                </DropdownMenuItem>
                                                                {ret.status === 'PENDING' && (
                                                                    <>
                                                                        <DropdownMenuSeparator />
                                                                        <DropdownMenuItem
                                                                            className="text-teal-600 focus:text-teal-600"
                                                                            onClick={() => setApproveId(ret.id)}
                                                                        >
                                                                            <CheckCircle className="mr-2 h-4 w-4" />
                                                                            Approve
                                                                        </DropdownMenuItem>
                                                                        <DropdownMenuItem
                                                                            className="text-red-600 focus:text-red-600"
                                                                            onClick={() => { setRejectId(ret.id); setRejectNote(''); }}
                                                                        >
                                                                            <XCircle className="mr-2 h-4 w-4" />
                                                                            Reject
                                                                        </DropdownMenuItem>
                                                                    </>
                                                                )}
                                                                {ret.status === 'APPROVED' && (
                                                                    <>
                                                                        <DropdownMenuSeparator />
                                                                        <DropdownMenuItem
                                                                            className="text-green-600 focus:text-green-600"
                                                                            onClick={() => {
                                                                                setRefundReturn(ret);
                                                                                setCustomRefundAmount(parseFloat(ret.total_amount));
                                                                                setRefundMethod(ret.payment_method === 'COD' ? 'wallet' : 'original');
                                                                            }}
                                                                        >
                                                                            <DollarSign className="mr-2 h-4 w-4" />
                                                                            Mark Refund Issued
                                                                        </DropdownMenuItem>
                                                                    </>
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

                            {/* Pagination */}
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                                <p className="text-sm text-muted-foreground">
                                    Showing {returns.from || 0} to {returns.to || 0} of {returns.total} results
                                </p>
                                <div className="flex items-center gap-2">
                                    <Button variant="outline" size="sm" onClick={() => handlePageChange(1)} disabled={currentPage === 1}>
                                        <ChevronsLeft className="h-4 w-4" />
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1}>
                                        <ChevronLeft className="h-4 w-4" />
                                    </Button>
                                    <div className="text-sm font-medium">
                                        Page {currentPage} of {returns.last_page}
                                    </div>
                                    <Button variant="outline" size="sm" onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === returns.last_page}>
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => handlePageChange(returns.last_page)} disabled={currentPage === returns.last_page}>
                                        <ChevronsRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Approve AlertDialog */}
                <AlertDialog open={approveId !== null} onOpenChange={() => setApproveId(null)}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Approve Return Request?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This will approve the return request. The customer will be notified and you can then issue the refund manually.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                                onClick={handleApprove}
                                className="bg-teal-600 hover:bg-teal-700"
                                disabled={loading !== null}
                            >
                                {loading !== null ? 'Approving...' : 'Yes, Approve'}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>

                {/* Refund Issued Modal */}
                {refundReturn !== null && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
                            <div className="px-6 pt-6 pb-4 flex flex-col items-center text-center gap-3">
                                <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                                    <DollarSign className="h-6 w-6 text-green-600" />
                                </div>
                                <h3 className="text-lg font-bold text-foreground">Process Refund</h3>
                                <p className="text-sm text-muted-foreground">
                                    Order total:{' '}
                                    <span className="font-semibold text-foreground">₹{parseFloat(refundReturn.total_amount).toFixed(2)}</span>
                                    {' '}for Order{' '}
                                    <span className="font-semibold text-foreground">#{refundReturn.order_no}</span>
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
                                            max={parseFloat(refundReturn.total_amount)}
                                            value={customRefundAmount}
                                            onChange={(e) => setCustomRefundAmount(parseFloat(e.target.value) || 0)}
                                            className="w-full pl-8 pr-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
                                        />
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Max: ₹{parseFloat(refundReturn.total_amount).toFixed(2)}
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
                                            {refundReturn.payment_method === 'COD' ? 'Cash refund' : 'Razorpay reversal'}
                                        </span>
                                    </button>
                                </div>
                                {refundMethod === 'wallet' && (
                                    <p className="mt-3 text-xs text-blue-600 bg-blue-50 rounded-md px-3 py-2">
                                        ₹{customRefundAmount.toFixed(2)} will be instantly credited to the customer's wallet balance.
                                    </p>
                                )}
                                {refundMethod === 'original' && refundReturn.payment_method === 'COD' && (
                                    <p className="mt-3 text-xs text-amber-600 bg-amber-50 rounded-md px-3 py-2">
                                        COD order — ensure cash is physically returned to the customer.
                                    </p>
                                )}
                                {refundMethod === 'original' && refundReturn.payment_method !== 'COD' && (
                                    <p className="mt-3 text-xs text-muted-foreground bg-muted/50 rounded-md px-3 py-2">
                                        Process the refund manually via the Razorpay dashboard, then confirm here.
                                    </p>
                                )}
                            </div>

                            <div className="px-6 pb-6 flex gap-3 justify-center">
                                <Button variant="outline" onClick={() => setRefundReturn(null)} disabled={loading !== null}>
                                    Cancel
                                </Button>
                                <Button
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                    onClick={handleRefundIssued}
                                    disabled={loading !== null}
                                >
                                    {loading !== null ? 'Saving...' : refundMethod === 'wallet' ? 'Credit Wallet' : 'Confirm Refund Issued'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Reject Modal */}
                {rejectId !== null && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
                            <div className="px-6 py-4 border-b">
                                <h3 className="text-base font-bold text-foreground">Reject Return Request</h3>
                            </div>
                            <div className="px-6 py-4">
                                <label className="block text-sm font-medium text-foreground mb-1">
                                    Reason for rejection <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    value={rejectNote}
                                    onChange={(e) => setRejectNote(e.target.value)}
                                    rows={3}
                                    placeholder="Explain why this return is being rejected..."
                                    className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                                />
                            </div>
                            <div className="px-6 py-4 border-t flex justify-end gap-3">
                                <Button variant="outline" size="sm" onClick={() => setRejectId(null)}>
                                    Cancel
                                </Button>
                                <Button
                                    size="sm"
                                    className="bg-red-600 hover:bg-red-700 text-white"
                                    disabled={!rejectNote.trim() || loading === rejectId}
                                    onClick={handleReject}
                                >
                                    {loading === rejectId ? 'Rejecting...' : 'Reject'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </AppLayout>
        </>
    );
}
