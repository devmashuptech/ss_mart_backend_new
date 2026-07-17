import { router } from '@inertiajs/react';
import {
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    MoreVertical,
    ChevronsLeft,
    ChevronLeft,
    ChevronRight,
    ChevronsRight,
    ExternalLink,
    Phone,
    Mail,
    MapPin,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import axios from 'axios';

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

interface CourierService {
    id: number;
    name: string;
    tracking_url: string | null;
    contact_number: string | null;
    contact_email: string | null;
    notes: string | null;
    status: number;
    pincode_count?: number;
    state_count?: number;
}

interface CourierServiceTableProps {
    couriers: CourierService[];
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    onEdit: (courier: CourierService) => void;
    onRefresh?: () => void;
    onDelete?: (id: number) => void;
}

export default function CourierServiceTable({
    couriers,
    pagination,
    onEdit,
    onRefresh,
    onDelete,
}: CourierServiceTableProps) {
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(pagination.current_page);
    const [perPage, setPerPage] = useState(pagination.per_page);
    const [sortBy, setSortBy] = useState('id');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    // Sync state with pagination changes
    useEffect(() => {
        setCurrentPage(pagination.current_page);
        setPerPage(pagination.per_page);
    }, [pagination.current_page, pagination.per_page]);

    const handleSort = (column: string) => {
        const newOrder = sortBy === column && sortOrder === 'asc' ? 'desc' : 'asc';
        setSortBy(column);
        setSortOrder(newOrder);
        router.get(
            '/admin/courier-services',
            { search, page: currentPage, per_page: perPage, sort: column, order: newOrder },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        router.get(
            '/admin/courier-services',
            { search, page, per_page: perPage, sort: sortBy, order: sortOrder },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handlePerPageChange = (value: string) => {
        setPerPage(parseInt(value));
        setCurrentPage(1);
        router.get(
            '/admin/courier-services',
            { search, page: 1, per_page: value, sort: sortBy, order: sortOrder },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
        setCurrentPage(1);
        router.get(
            '/admin/courier-services',
            { search: value, page: 1, per_page: perPage, sort: sortBy, order: sortOrder },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleRefresh = () => {
        setLoading(true);
        if (onRefresh) {
            onRefresh();
        } else {
            router.reload({
                preserveScroll: true,
                onFinish: () => setLoading(false),
            });
        }
    };

    const handleDeleteConfirm = async () => {
        if (!deleteId) return;
        setDeleting(true);

        try {
            const response = await axios.delete(`/admin/courier-services/${deleteId}`);
            if (response.data.success) {
                setDeleteId(null);
                if (onDelete) {
                    onDelete(deleteId);
                } else {
                    handleRefresh();
                }
            }
        } catch (error: any) {
            alert(error.response?.data?.message || 'Failed to delete courier service');
        } finally {
            setDeleting(false);
        }
    };

    const renderPaginationButtons = () => {
        const buttons = [];
        const { current_page, last_page } = pagination;
        const maxButtons = 5;
        let startPage = Math.max(1, current_page - Math.floor(maxButtons / 2));
        let endPage = Math.min(last_page, startPage + maxButtons - 1);

        if (endPage - startPage < maxButtons - 1) {
            startPage = Math.max(1, endPage - maxButtons + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            buttons.push(
                <Button
                    key={i}
                    variant={i === current_page ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handlePageChange(i)}
                    disabled={loading}
                >
                    {i}
                </Button>
            );
        }

        return buttons;
    };

    return (
        <div className="space-y-4 p-6">
            {/* Search and Actions */}
            <div className="flex items-center justify-between gap-4">
                <div className="relative flex-1 max-w-sm">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <Input
                        placeholder="Search by name, contact..."
                        value={search}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        className="pl-10"
                    />
                </div>
                <div className="flex items-center gap-2">
                    <Select value={perPage.toString()} onValueChange={handlePerPageChange}>
                        <SelectTrigger className="w-24">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="10">10</SelectItem>
                            <SelectItem value="25">25</SelectItem>
                            <SelectItem value="50">50</SelectItem>
                            <SelectItem value="100">100</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button
                        variant="outline"
                        size="icon"
                        onClick={handleRefresh}
                        disabled={loading}
                    >
                        <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                </div>
            </div>

            {/* Table */}
            <div className="rounded-lg border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead
                                className="cursor-pointer hover:bg-gray-50"
                                onClick={() => handleSort('name')}
                            >
                                Courier Name
                                {sortBy === 'name' && (
                                    <span className="ml-2">
                                        {sortOrder === 'asc' ? '↑' : '↓'}
                                    </span>
                                )}
                            </TableHead>
                            <TableHead>Contact Info</TableHead>
                            <TableHead>Tracking URL</TableHead>
                            <TableHead>Usage</TableHead>
                            <TableHead
                                className="cursor-pointer hover:bg-gray-50"
                                onClick={() => handleSort('status')}
                            >
                                Status
                                {sortBy === 'status' && (
                                    <span className="ml-2">
                                        {sortOrder === 'asc' ? '↑' : '↓'}
                                    </span>
                                )}
                            </TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {couriers.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center py-10 text-gray-500">
                                    No courier services found
                                </TableCell>
                            </TableRow>
                        ) : (
                            couriers.map((courier) => (
                                <TableRow key={courier.id}>
                                    <TableCell className="font-medium">{courier.name}</TableCell>
                                    <TableCell>
                                        <div className="space-y-1 text-sm">
                                            {courier.contact_number && (
                                                <div className="flex items-center gap-1 text-gray-600">
                                                    <Phone className="h-3 w-3" />
                                                    {courier.contact_number}
                                                </div>
                                            )}
                                            {courier.contact_email && (
                                                <div className="flex items-center gap-1 text-gray-600">
                                                    <Mail className="h-3 w-3" />
                                                    {courier.contact_email}
                                                </div>
                                            )}
                                            {!courier.contact_number && !courier.contact_email && (
                                                <span className="text-gray-400">-</span>
                                            )}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        {courier.tracking_url ? (
                                            <a
                                                href={courier.tracking_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-1 text-blue-600 hover:underline text-sm"
                                            >
                                                <ExternalLink className="h-3 w-3" />
                                                Track
                                            </a>
                                        ) : (
                                            <span className="text-gray-400">-</span>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2 text-sm">
                                            <Badge variant="outline" className="flex items-center gap-1">
                                                <MapPin className="h-3 w-3" />
                                                {courier.pincode_count || 0} pincodes
                                            </Badge>
                                            <Badge variant="outline" className="flex items-center gap-1">
                                                {courier.state_count || 0} states
                                            </Badge>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            variant={courier.status === 1 ? 'default' : 'secondary'}
                                            className={
                                                courier.status === 1
                                                    ? 'bg-green-100 text-green-800 hover:bg-green-200'
                                                    : 'bg-gray-100 text-gray-800'
                                            }
                                        >
                                            {courier.status === 1 ? 'Active' : 'Inactive'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon">
                                                    <MoreVertical className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem onClick={() => onEdit(courier)}>
                                                    <Pencil className="mr-2 h-4 w-4" />
                                                    Edit
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    onClick={() => setDeleteId(courier.id)}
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
            {pagination.last_page > 1 && (
                <div className="flex items-center justify-between">
                    <div className="text-sm text-gray-600">
                        Showing {pagination.from} to {pagination.to} of {pagination.total} results
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePageChange(1)}
                            disabled={currentPage === 1 || loading}
                        >
                            <ChevronsLeft className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePageChange(currentPage - 1)}
                            disabled={currentPage === 1 || loading}
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        {renderPaginationButtons()}
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePageChange(currentPage + 1)}
                            disabled={currentPage === pagination.last_page || loading}
                        >
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handlePageChange(pagination.last_page)}
                            disabled={currentPage === pagination.last_page || loading}
                        >
                            <ChevronsRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Courier Service</AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to delete this courier service? This action cannot be
                            undone. The courier cannot be deleted if it's assigned to any pincode or state.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDeleteConfirm}
                            disabled={deleting}
                            className="bg-red-600 hover:bg-red-700"
                        >
                            {deleting ? 'Deleting...' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
