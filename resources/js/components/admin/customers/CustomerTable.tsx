import { router } from '@inertiajs/react';
import {
    Search,
    RefreshCw,
    Eye,
    Trash2,
    MoreVertical,
    ChevronsLeft,
    ChevronLeft,
    ChevronRight,
    ChevronsRight,
    User,
    Mail,
    Phone,
    UserCheck,
    UserX,
    ExternalLink,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';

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

interface Customer {
    id: number;
    name: string;
    email: string | null;
    phone: string;
    country_code: string;
    phone_verified_at: string | null;
    created_at: string;
    order_count: number;
    total_spent: number;
    is_active: number;
}

interface CustomerTableProps {
    data: Customer[];
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    onView?: (customer: Customer) => void;
    onRefresh?: () => void;
    onDelete?: (id: number) => void;
}

export default function CustomerTable({
    data,
    pagination,
    onRefresh,
}: CustomerTableProps) {
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(pagination.current_page);
    const [perPage, setPerPage] = useState(pagination.per_page);
    const [sortBy, setSortBy] = useState('created_at');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [statusFilter, setStatusFilter] = useState('all');
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    // Sync state with pagination changes
    useEffect(() => {
        setCurrentPage(pagination.current_page);
        setPerPage(pagination.per_page);
    }, [pagination.current_page, pagination.per_page]);

    const handleSort = (column: string) => {
        const newSortOrder = sortBy === column && sortOrder === 'desc' ? 'asc' : 'desc';
        setSortBy(column);
        setSortOrder(newSortOrder);
        fetchData(search, currentPage, perPage, column, newSortOrder, statusFilter);
    };

    const handleSearch = (value: string) => {
        setSearch(value);
        setCurrentPage(1);
        fetchData(value, 1, perPage, sortBy, sortOrder, statusFilter);
    };

    const handlePerPageChange = (value: string) => {
        const newPerPage = parseInt(value);
        setPerPage(newPerPage);
        setCurrentPage(1);
        fetchData(search, 1, newPerPage, sortBy, sortOrder, statusFilter);
    };

    const handleStatusFilter = (value: string) => {
        setStatusFilter(value);
        setCurrentPage(1);
        fetchData(search, 1, perPage, sortBy, sortOrder, value);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        fetchData(search, page, perPage, sortBy, sortOrder, statusFilter);
    };

    const fetchData = (
        searchTerm: string,
        page: number,
        limit: number,
        sort: string,
        order: string,
        status: string
    ) => {
        setLoading(true);
        router.get(
            '/admin/customers',
            {
                search: searchTerm || undefined,
                page,
                per_page: limit,
                sort_by: sort,
                sort_order: order,
                status: status !== 'all' ? status : undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                onFinish: () => setLoading(false),
            }
        );
    };

    const handleRefresh = () => {
        if (onRefresh) {
            onRefresh();
        } else {
            fetchData(search, currentPage, perPage, sortBy, sortOrder, statusFilter);
        }
    };

    const confirmDelete = (id: number) => {
        setDeleteId(id);
    };

    const handleDelete = async () => {
        if (!deleteId) return;

        setDeleting(true);
        try {
            const response = await axios.delete(`/admin/customers/${deleteId}`);
            handleApiResponse(response.data);
            setDeleteId(null);
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        } finally {
            setDeleting(false);
        }
    };

    const handleActivate = async (id: number) => {
        try {
            const response = await axios.patch(`/admin/customers/${id}/activate`);
            handleApiResponse(response.data);
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        }
    };

    const handleDeactivate = async (id: number) => {
        try {
            const response = await axios.patch(`/admin/customers/${id}/deactivate`);
            handleApiResponse(response.data);
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
        }).format(amount);
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const formatPhone = (countryCode: string, phone: string) => {
        return `${countryCode} ${phone}`;
    };

    return (
        <>
            <Card>
                <CardHeader className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <CardTitle>Customers</CardTitle>
                        <div className="flex items-center gap-2">
                            <div className="relative flex-1 sm:w-64">
                                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    placeholder="Search by name, email, phone..."
                                    value={search}
                                    onChange={(e) => handleSearch(e.target.value)}
                                    className="pl-9"
                                />
                            </div>
                            <Select value={statusFilter} onValueChange={handleStatusFilter}>
                                <SelectTrigger className="w-[140px]">
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Status</SelectItem>
                                    <SelectItem value="verified">Verified</SelectItem>
                                    <SelectItem value="unverified">Unverified</SelectItem>
                                </SelectContent>
                            </Select>
                            <Select value={perPage.toString()} onValueChange={handlePerPageChange}>
                                <SelectTrigger className="w-[100px]">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="10">10</SelectItem>
                                    <SelectItem value="25">25</SelectItem>
                                    <SelectItem value="50">50</SelectItem>
                                    <SelectItem value="100">100</SelectItem>
                                </SelectContent>
                            </Select>
                            <Button variant="outline" size="icon" onClick={handleRefresh} disabled={loading}>
                                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead
                                        className="cursor-pointer w-[80px]"
                                        onClick={() => handleSort('id')}
                                    >
                                        ID {sortBy === 'id' && (sortOrder === 'desc' ? '↓' : '↑')}
                                    </TableHead>
                                    <TableHead
                                        className="cursor-pointer"
                                        onClick={() => handleSort('name')}
                                    >
                                        Customer {sortBy === 'name' && (sortOrder === 'desc' ? '↓' : '↑')}
                                    </TableHead>
                                    <TableHead>Phone</TableHead>
                                    <TableHead className="w-[120px]">Status</TableHead>
                                    <TableHead
                                        className="cursor-pointer"
                                        onClick={() => handleSort('created_at')}
                                    >
                                        Joined {sortBy === 'created_at' && (sortOrder === 'desc' ? '↓' : '↑')}
                                    </TableHead>
                                    <TableHead className="w-[80px]">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                            No customers found
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    data.map((customer) => (
                                        <TableRow key={customer.id}>
                                            <TableCell className="font-medium">#{customer.id}</TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <div className="flex items-center gap-2">
                                                        <User className="h-4 w-4 text-muted-foreground" />
                                                        <span className="font-medium">{customer.name}</span>
                                                    </div>
                                                    {customer.email && (
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <Mail className="h-3 w-3 text-muted-foreground" />
                                                            <span className="text-xs text-muted-foreground">{customer.email}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Phone className="h-4 w-4 text-muted-foreground" />
                                                    <span>{formatPhone(customer.country_code, customer.phone)}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {customer.is_active === 1 ? (
                                                    <Badge className="bg-green-500">Active</Badge>
                                                ) : (
                                                    <Badge variant="warning">Inactive</Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>{formatDate(customer.created_at)}</TableCell>
                                            <TableCell>
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="icon">
                                                            <MoreVertical className="h-4 w-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem onClick={() => router.visit(`/admin/customers/${customer.id}`)}>
                                                            <ExternalLink className="mr-2 h-4 w-4" />
                                                            View Details
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        {customer.is_active === 1 ? (
                                                            <DropdownMenuItem
                                                                onClick={() => handleDeactivate(customer.id)}
                                                                className="text-orange-600"
                                                            >
                                                                <UserX className="mr-2 h-4 w-4" />
                                                                Deactivate
                                                            </DropdownMenuItem>
                                                        ) : (
                                                            <DropdownMenuItem
                                                                onClick={() => handleActivate(customer.id)}
                                                                className="text-green-600"
                                                            >
                                                                <UserCheck className="mr-2 h-4 w-4" />
                                                                Activate
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onClick={() => confirmDelete(customer.id)}
                                                            className="text-red-600"
                                                        >
                                                            <Trash2 className="mr-2 h-4 w-4" />
                                                            Delete
                                                        </DropdownMenuItem>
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
                    <div className="flex items-center justify-between mt-4">
                        <div className="text-sm text-muted-foreground">
                            Showing {pagination.from || 0} to {pagination.to || 0} of {pagination.total} results
                        </div>
                        <div className="flex items-center gap-2">
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => handlePageChange(1)}
                                disabled={currentPage === 1}
                            >
                                <ChevronsLeft className="h-4 w-4" />
                            </Button>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => handlePageChange(currentPage - 1)}
                                disabled={currentPage === 1}
                            >
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <span className="text-sm">
                                Page {currentPage} of {pagination.last_page}
                            </span>
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => handlePageChange(currentPage + 1)}
                                disabled={currentPage === pagination.last_page}
                            >
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                            <Button
                                variant="outline"
                                size="icon"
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
                            This will soft delete the customer. They will be hidden from the list but
                            their data will be preserved.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} disabled={deleting}>
                            {deleting ? 'Deleting...' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
