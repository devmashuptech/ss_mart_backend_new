import { router, usePage } from '@inertiajs/react';
import {
    Search,
    Eye,
    Trash2,
    MoreVertical,
    ChevronsLeft,
    ChevronLeft,
    ChevronRight,
    ChevronsRight,
    Printer,
} from 'lucide-react';
import { useState, useEffect } from 'react';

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
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
    ORDER_STATUS_COLORS,
    ORDER_STATUS_OPTIONS,
    formatFulfillmentType,
    formatOrderStatus,
    getFulfillmentTypeColor,
} from '@/lib/orderStatus';
import type { SharedData } from '@/types';

interface Order {
    id: number;
    order_no: string;
    user_id: number | null;
    guest_phone: string | null;
    total_amount: string;
    delivery_charge: string;
    discount_amount?: string;
    payment_method: string;
    status: string;
    time_slot_id: number | null;
    delivery_notes: string | null;
    is_exported_to_pos: number;
    is_delivery_charge_pending?: number;
    fulfillment_type?: string | null;
    created_at: string;
    user_name?: string;
    user_email?: string;
    user_phone?: string | null;
    user_country_code?: string | null;
    full_address?: string | null;
    city?: string | null;
    pincode?: string | null;
    state?: string | null;
    time_slot?: string;
}

interface OrderTableProps {
    orders: Order[];
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    onView: (order: Order) => void;
    onStatusUpdate: (id: number, status: string) => void;
    onDelete?: (id: number) => void;
    onPrint?: (order: Order, variant: 'normal' | 'thermal-80' | 'thermal-58') => void;
}

const STATUS_COLORS = ORDER_STATUS_COLORS;

const STATUS_OPTIONS = ORDER_STATUS_OPTIONS;

export default function OrderTable({
    orders,
    pagination,
    onView,
    onStatusUpdate,
    onDelete,
    onPrint,
}: OrderTableProps) {
    const { deliveryPartnerEnabled } = usePage<SharedData>().props;
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(pagination.current_page);
    const [perPage, setPerPage] = useState(pagination.per_page);
    const [sortBy, setSortBy] = useState('id');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [statusFilter, setStatusFilter] = useState('all');
    const [deleteId, setDeleteId] = useState<number | null>(null);

    useEffect(() => {
        setCurrentPage(pagination.current_page);
        setPerPage(pagination.per_page);
    }, [pagination.current_page, pagination.per_page]);

    const handleSort = (column: string) => {
        const newOrder = sortBy === column && sortOrder === 'asc' ? 'desc' : 'asc';
        setSortBy(column);
        setSortOrder(newOrder);
        router.get(
            '/admin/orders',
            { search, page: currentPage, per_page: perPage, sort: column, order: newOrder, status: statusFilter !== 'all' ? statusFilter : undefined },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        router.get(
            '/admin/orders',
            { search, page, per_page: perPage, sort: sortBy, order: sortOrder, status: statusFilter !== 'all' ? statusFilter : undefined },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handlePerPageChange = (value: string) => {
        setPerPage(parseInt(value));
        setCurrentPage(1);
        router.get(
            '/admin/orders',
            { search, page: 1, per_page: value, sort: sortBy, order: sortOrder, status: statusFilter !== 'all' ? statusFilter : undefined },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
        setCurrentPage(1);
        router.get(
            '/admin/orders',
            { search: value, page: 1, per_page: perPage, sort: sortBy, order: sortOrder, status: statusFilter !== 'all' ? statusFilter : undefined },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleStatusFilterChange = (value: string) => {
        setStatusFilter(value);
        setCurrentPage(1);
        router.get(
            '/admin/orders',
            { search, page: 1, per_page: perPage, sort: sortBy, order: sortOrder, status: value !== 'all' ? value : undefined },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleDelete = () => {
        if (deleteId && onDelete) {
            onDelete(deleteId);
            setDeleteId(null);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const formatCurrency = (amount: string) => {
        return `₹${parseFloat(amount).toFixed(2)}`;
    };

    return (
        <>
            <Card>
                <CardHeader>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <CardTitle>All Orders</CardTitle>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            {/* Search */}
                            <div className="relative w-full sm:w-64">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search orders..."
                                    value={search}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                    className="pl-8"
                                />
                            </div>

                            {/* Status Filter */}
                            <Select value={statusFilter} onValueChange={handleStatusFilterChange}>
                                <SelectTrigger className="w-full sm:w-[150px]">
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Status</SelectItem>
                                    {STATUS_OPTIONS.map((status) => (
                                        <SelectItem key={status} value={status}>
                                            {formatOrderStatus(status)}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            {/* Per Page Selector */}
                            <Select value={perPage.toString()} onValueChange={handlePerPageChange}>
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
                                    <TableHead
                                        className="hover:bg-muted/50 cursor-pointer select-none w-[80px]"
                                        onClick={() => handleSort('id')}
                                    >
                                        <div className="flex items-center gap-1">
                                            ID
                                            {sortBy === 'id' && (
                                                <span className="text-xs">
                                                    {sortOrder === 'asc' ? '↑' : '↓'}
                                                </span>
                                            )}
                                        </div>
                                    </TableHead>
                                    <TableHead
                                        className="hover:bg-muted/50 cursor-pointer select-none w-[120px]"
                                        onClick={() => handleSort('order_no')}
                                    >
                                        <div className="flex items-center gap-1">
                                            Order No
                                            {sortBy === 'order_no' && (
                                                <span className="text-xs">
                                                    {sortOrder === 'asc' ? '↑' : '↓'}
                                                </span>
                                            )}
                                        </div>
                                    </TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead>Delivery Address</TableHead>
                                    <TableHead
                                        className="hover:bg-muted/50 cursor-pointer select-none"
                                        onClick={() => handleSort('total_amount')}
                                    >
                                        <div className="flex items-center gap-1">
                                            Amount
                                            {sortBy === 'total_amount' && (
                                                <span className="text-xs">
                                                    {sortOrder === 'asc' ? '↑' : '↓'}
                                                </span>
                                            )}
                                        </div>
                                    </TableHead>
                                    <TableHead>Payment</TableHead>
                                    {deliveryPartnerEnabled && (
                                        <TableHead className="w-[100px]">Delivery</TableHead>
                                    )}
                                    <TableHead className="w-[190px]">Status</TableHead>
                                    <TableHead
                                        className="hover:bg-muted/50 cursor-pointer select-none"
                                        onClick={() => handleSort('created_at')}
                                    >
                                        <div className="flex items-center gap-1">
                                            Date
                                            {sortBy === 'created_at' && (
                                                <span className="text-xs">
                                                    {sortOrder === 'asc' ? '↑' : '↓'}
                                                </span>
                                            )}
                                        </div>
                                    </TableHead>
                                    <TableHead className="w-[80px] text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {orders.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={deliveryPartnerEnabled ? 10 : 9} className="text-center py-8 text-muted-foreground">
                                            No orders found
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    orders.map((order) => (
                                        <TableRow key={order.id}>
                                            <TableCell className="font-medium">#{order.id}</TableCell>
                                            <TableCell className="font-medium">{order.order_no}</TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span className="font-medium">
                                                        {order.user_name || 'Guest'}
                                                    </span>
                                                    <span className="text-sm text-muted-foreground">
                                                        {order.user_phone
                                                            ? `+${(order.user_country_code || '+91').replace(/^\+/, '')} ${order.user_phone}`
                                                            : order.guest_phone || '—'}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-sm">
                                                {order.full_address ? (
                                                    <div className="flex flex-col">
                                                        <span>{order.full_address}</span>
                                                        {(order.city || order.pincode) && (
                                                            <span className="text-xs text-muted-foreground">
                                                                {[order.city, order.pincode].filter(Boolean).join(', ')}
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : '—'}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span className="font-semibold">
                                                        {formatCurrency(order.total_amount)}
                                                    </span>
                                                    {parseFloat(order.delivery_charge) > 0 && (
                                                        <span className="text-xs text-muted-foreground">
                                                            +{formatCurrency(order.delivery_charge)} delivery
                                                        </span>
                                                    )}
                                                    {order.discount_amount && parseFloat(order.discount_amount) > 0 && (
                                                        <span className="text-xs font-medium text-green-600 mt-0.5">
                                                            −{formatCurrency(order.discount_amount)} saved
                                                        </span>
                                                    )}
                                                    {deliveryPartnerEnabled && order.is_delivery_charge_pending === 1 && (
                                                        <span className="text-xs font-medium text-amber-600 mt-0.5">
                                                            📦 Delivery charge pending
                                                        </span>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="text-xs">
                                                    {order.payment_method}
                                                </Badge>
                                            </TableCell>
                                            {deliveryPartnerEnabled && (
                                            <TableCell>
                                                <Badge
                                                    className={`text-xs ${getFulfillmentTypeColor(order.fulfillment_type)}`}
                                                >
                                                    {formatFulfillmentType(order.fulfillment_type)}
                                                </Badge>
                                            </TableCell>
                                            )}
                                            <TableCell className="align-middle">
                                                <Select
                                                    value={order.status}
                                                    onValueChange={(value) => onStatusUpdate(order.id, value)}
                                                >
                                                    <SelectTrigger
                                                        className={`h-8 min-w-[168px] max-w-[190px] border-0 px-2 py-1 text-xs font-medium leading-none shadow-none [&>svg]:opacity-70 ${STATUS_COLORS[order.status as keyof typeof STATUS_COLORS] ?? 'bg-muted text-foreground'}`}
                                                    >
                                                        <SelectValue>{formatOrderStatus(order.status)}</SelectValue>
                                                    </SelectTrigger>
                                                    <SelectContent align="start">
                                                        {STATUS_OPTIONS.map((status) => (
                                                            <SelectItem key={status} value={status}>
                                                                {formatOrderStatus(status)}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </TableCell>
                                            <TableCell className="text-sm text-muted-foreground">
                                                {formatDate(order.created_at)}
                                            </TableCell>
                                            <TableCell>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" className="h-8 w-8 p-0">
                                                            <MoreVertical className="h-4 w-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                        <DropdownMenuItem onClick={() => onView(order)}>
                                                            <Eye className="mr-2 h-4 w-4" />
                                                            View Details
                                                        </DropdownMenuItem>
                                                        {onPrint && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">Print Receipt</DropdownMenuLabel>
                                                                <DropdownMenuItem onClick={() => onPrint(order, 'normal')}>
                                                                    <Printer className="mr-2 h-4 w-4" />
                                                                    Normal (A4)
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem onClick={() => onPrint(order, 'thermal-80')}>
                                                                    <Printer className="mr-2 h-4 w-4" />
                                                                    Thermal 80mm
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem onClick={() => onPrint(order, 'thermal-58')}>
                                                                    <Printer className="mr-2 h-4 w-4" />
                                                                    Thermal 58mm
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                        <DropdownMenuSeparator />
                                                        {onDelete && (
                                                            <DropdownMenuItem
                                                                className="text-red-600"
                                                                onClick={() => setDeleteId(order.id)}
                                                            >
                                                                <Trash2 className="mr-2 h-4 w-4" />
                                                                Delete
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

                    {/* Pagination */}
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                        <p className="text-sm text-muted-foreground">
                            Showing {pagination.from || 0} to {pagination.to || 0} of {pagination.total} results
                        </p>

                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handlePageChange(1)}
                                disabled={currentPage === 1}
                            >
                                <ChevronsLeft className="h-4 w-4" />
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handlePageChange(currentPage - 1)}
                                disabled={currentPage === 1}
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <div className="text-sm font-medium">
                                Page {currentPage} of {pagination.last_page}
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handlePageChange(currentPage + 1)}
                                disabled={currentPage === pagination.last_page}
                            >
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handlePageChange(pagination.last_page)}
                                disabled={currentPage === pagination.last_page}
                            >
                                <ChevronsRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the order.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
