import { router } from '@inertiajs/react';
import {
    Search,
    RefreshCw,
    Pencil,
    Trash2,
    MoreVertical,
    Layers,
    ChevronsLeft,
    ChevronLeft,
    ChevronRight,
    ChevronsRight,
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

interface Product {
    id: number;
    pname: string;
    sname: string;
    cid: number;
    sid: number;
    category_name: string;
    subcategory_name: string;
    psdesc: string;
    pgms: string;
    unit?: string;
    is_weight_based?: number;
    weight_unit?: string | null;
    pprice: string;
    sprice: string;
    status: number;
    stock: string;
    min_order_qty?: number | string | null;
    max_order_qty?: number | string | null;
    pimg: string;
    discount: number;
    tax_percentage?: number;
    featured: number;
    Barcode: string;
}

interface ProductTableProps {
    data: Product[];
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    onEdit: (product: Product) => void;
    onRefresh?: () => void;
    onDelete?: (id: number) => void;
}

export default function ProductTable({
    data,
    pagination,
    onEdit,
    onRefresh,
    onDelete,
}: ProductTableProps) {
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(pagination.current_page);
    const [perPage, setPerPage] = useState(pagination.per_page);
    const [sortBy, setSortBy] = useState('product.id');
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
            '/admin/products',
            { search, page: currentPage, per_page: perPage, sort: column, order: newOrder },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        router.get(
            '/admin/products',
            { search, page, per_page: perPage, sort: sortBy, order: sortOrder },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handlePerPageChange = (value: string) => {
        setPerPage(parseInt(value));
        setCurrentPage(1);
        router.get(
            '/admin/products',
            { search, page: 1, per_page: value, sort: sortBy, order: sortOrder },
            { preserveState: true, preserveScroll: true }
        );
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
        setCurrentPage(1);
        router.get(
            '/admin/products',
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

    const handleDelete = async () => {
        if (!deleteId) return;

        setDeleting(true);
        try {
            const response = await axios.delete(`/admin/products/${deleteId}`);
            if (response.data.type === 'success') {
                const id = deleteId;
                setDeleteId(null);
                onDelete?.(id);
                onRefresh?.();
            }
        } catch (error) {
            console.error('Delete failed:', error);
        } finally {
            setDeleting(false);
        }
    };

    return (
        <>
            <Card>
                <CardHeader>
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <CardTitle>All Products</CardTitle>
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                            {/* Search */}
                            <div className="relative w-full sm:w-64">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search products..."
                                    value={search}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                    className="pl-8"
                                />
                            </div>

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

                            {/* Refresh Button */}
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={handleRefresh}
                                disabled={loading}
                                title="Refresh products"
                            >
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
                                    <TableHead className="w-[80px]">Image</TableHead>
                                    <TableHead
                                        className="hover:bg-muted/50 cursor-pointer select-none"
                                        onClick={() => handleSort('product.pname')}
                                    >
                                        <div className="flex items-center gap-1">
                                            Name
                                            {sortBy === 'product.pname' && (
                                                <span className="text-xs">
                                                    {sortOrder === 'asc' ? '↑' : '↓'}
                                                </span>
                                            )}
                                        </div>
                                    </TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead>Stock</TableHead>
                                    <TableHead>Weight / Unit</TableHead>
                                    <TableHead>Unit</TableHead>
                                    <TableHead
                                        className="hover:bg-muted/50 cursor-pointer select-none"
                                        onClick={() => handleSort('product.sprice')}
                                    >
                                        <div className="flex items-center gap-1">
                                            Price
                                            {sortBy === 'product.sprice' && (
                                                <span className="text-xs">
                                                    {sortOrder === 'asc' ? '↑' : '↓'}
                                                </span>
                                            )}
                                        </div>
                                    </TableHead>
                                    <TableHead
                                        className="hover:bg-muted/50 cursor-pointer select-none w-[100px]"
                                        onClick={() => handleSort('product.status')}
                                    >
                                        <div className="flex items-center gap-1">
                                            Status
                                            {sortBy === 'product.status' && (
                                                <span className="text-xs">
                                                    {sortOrder === 'asc' ? '↑' : '↓'}
                                                </span>
                                            )}
                                        </div>
                                    </TableHead>
                                    <TableHead className="w-[80px]">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={8}
                                            className="h-24 text-center text-muted-foreground"
                                        >
                                            No products found
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    data.map((product) => (
                                        <TableRow key={product.id}>
                                            <TableCell>
                                                <img
                                                    src={product.pimg}
                                                    alt={product.pname}
                                                    className="w-12 h-12 object-cover rounded"
                                                />
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-medium">{product.pname}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {product.sname}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="text-sm">{product.category_name}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {product.subcategory_name}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        product.stock === '0' ? 'destructive' : 'default'
                                                    }
                                                >
                                                    {product.stock}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <span className="text-sm">
                                                    {product.pgms}{product.is_weight_based ? ` ${product.weight_unit || 'kg'}` : ''}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <span className="text-sm">
                                                    {product.unit || 'g'}
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex flex-col gap-0.5">
                                                    <span className="font-medium">
                                                        ₹{parseFloat(product.sprice).toFixed(2)}
                                                    </span>
                                                    {product.pprice !== product.sprice && (
                                                        <span className="text-xs text-muted-foreground line-through">
                                                            ₹{parseFloat(product.pprice).toFixed(2)}
                                                        </span>
                                                    )}
                                                    {(product.tax_percentage ?? 0) > 0 && (() => {
                                                        const rate = Number(product.tax_percentage);
                                                        const taxAmt = parseFloat(product.sprice) * (rate / (100 + rate));
                                                        return (
                                                            <>
                                                                <span className="text-xs text-amber-600">
                                                                    incl. {rate}% GST
                                                                </span>
                                                                <span className="text-xs text-muted-foreground">
                                                                    GST: ₹{taxAmt.toFixed(2)}
                                                                </span>
                                                            </>
                                                        );
                                                    })()}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        product.status === 1 ? 'default' : 'secondary'
                                                    }
                                                >
                                                    {product.status === 1 ? 'Active' : 'Inactive'}
                                                </Badge>
                                            </TableCell>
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
                                                        <DropdownMenuItem onClick={() => onEdit(product)}>
                                                            <Pencil className="mr-2 h-4 w-4" />
                                                            Edit
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem onClick={() => router.visit(`/admin/products/${product.id}/variants`)}>
                                                            <Layers className="mr-2 h-4 w-4" />
                                                            Variants
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onClick={() => setDeleteId(product.id)}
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
                    {pagination.total > 0 && (
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">
                                Showing {pagination.from} to {pagination.to} of {pagination.total}{' '}
                                products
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
                                <div className="text-sm">
                                    Page {currentPage} of {pagination.last_page}
                                </div>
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
                    )}
                </CardContent>
            </Card>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the product
                            from the system.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={handleDelete}
                            disabled={deleting}
                            className="bg-red-600 hover:bg-red-700"
                        >
                            {deleting ? 'Deleting...' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
