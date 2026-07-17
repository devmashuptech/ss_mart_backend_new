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
    Scale,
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
import type { WeightDeliveryRate } from './WeightDeliveryRateFormDialog';

interface WeightDeliveryRateTableProps {
    data: WeightDeliveryRate[];
    pagination: {
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    onEdit: (rate: WeightDeliveryRate) => void;
    onRefresh?: () => void;
    onDelete?: (id: number) => void;
    baseUrl?: string;
    extraParams?: Record<string, any>;
}

export default function WeightDeliveryRateTable({
    data,
    pagination,
    onEdit,
    onRefresh,
    onDelete,
    baseUrl = '/admin/delivery-criteria',
    extraParams = {},
}: WeightDeliveryRateTableProps) {
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(pagination.current_page);
    const [perPage, setPerPage] = useState(pagination.per_page);
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        setCurrentPage(pagination.current_page);
        setPerPage(pagination.per_page);
    }, [pagination.current_page, pagination.per_page]);

    const navigate = (params: Record<string, any>) => {
        setLoading(true);
        router.get(
            baseUrl,
            { ...extraParams, ...params },
            {
                preserveState: true,
                preserveScroll: true,
                onFinish: () => setLoading(false),
            }
        );
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        navigate({ tab: 'weight', page, per_page: perPage, search });
    };

    const handlePerPageChange = (val: string) => {
        const pp = parseInt(val);
        setPerPage(pp);
        setCurrentPage(1);
        navigate({ tab: 'weight', page: 1, per_page: pp, search });
    };

    const handleSearchChange = (val: string) => {
        setSearch(val);
        navigate({ tab: 'weight', page: 1, per_page: perPage, search: val });
    };

    const handleDelete = async () => {
        if (!deleteId) return;
        setDeleting(true);
        try {
            await axios.delete(`/admin/weight-delivery-rates/${deleteId}`);
            onDelete?.(deleteId);
        } catch (e) {
            console.error(e);
        } finally {
            setDeleting(false);
            setDeleteId(null);
        }
    };

    return (
        <>
            <Card>
                <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                        <CardTitle className="text-base flex items-center gap-2">
                            <Scale className="h-4 w-4" />
                            Weight Rates
                            <span className="text-xs font-normal text-muted-foreground ml-1">
                                ({pagination.from ?? 0}–{pagination.to ?? 0} of {pagination.total})
                            </span>
                        </CardTitle>
                        <div className="flex items-center gap-2">
                            <div className="relative">
                                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search state…"
                                    className="pl-8 h-8 w-48"
                                    value={search}
                                    onChange={(e) => handleSearchChange(e.target.value)}
                                />
                            </div>
                            <Select value={perPage.toString()} onValueChange={handlePerPageChange}>
                                <SelectTrigger className="h-8 w-20">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {[10, 25, 40, 100].map((n) => (
                                        <SelectItem key={n} value={n.toString()}>{n}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => onRefresh?.()}
                                disabled={loading}
                            >
                                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                            </Button>
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-10">ID</TableHead>
                                <TableHead>State / UT</TableHead>
                                <TableHead>Rate per kg</TableHead>
                                <TableHead>Billing Logic</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="w-10" />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                        No weight delivery rates yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                data.map((rate) => (
                                    <TableRow key={rate.id}>
                                        <TableCell className="text-muted-foreground text-xs">{rate.id}</TableCell>
                                        <TableCell className="font-medium">
                                            {rate.is_default ? (
                                                <span className="flex items-center gap-1.5">
                                                    🌐 <span>All Other States</span>
                                                    <Badge variant="outline" className="text-xs text-blue-600 border-blue-300">
                                                        Default
                                                    </Badge>
                                                </span>
                                            ) : (
                                                rate.state_name
                                            )}
                                        </TableCell>
                                        <TableCell className="font-semibold">
                                            ₹{rate.rate_per_kg.toFixed(2)}/kg
                                        </TableCell>
                                        <TableCell className="text-xs text-muted-foreground">
                                            ⌈weight kg⌉ × ₹{rate.rate_per_kg.toFixed(2)}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={rate.status === 1 ? 'default' : 'secondary'}
                                                className={
                                                    rate.status === 1
                                                        ? 'bg-green-100 text-green-800 hover:bg-green-100'
                                                        : 'bg-gray-100 text-gray-600'
                                                }
                                            >
                                                {rate.status === 1 ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                                        <MoreVertical className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem onClick={() => onEdit(rate)}>
                                                        <Pencil className="mr-2 h-4 w-4" />
                                                        Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="text-red-600"
                                                        onClick={() => setDeleteId(rate.id)}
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
                </CardContent>
            </Card>

            {/* Pagination */}
            {pagination.last_page > 1 && (
                <div className="flex items-center justify-between mt-4">
                    <p className="text-sm text-muted-foreground">
                        Page {currentPage} of {pagination.last_page}
                    </p>
                    <div className="flex items-center gap-1">
                        <Button variant="outline" size="icon" className="h-8 w-8"
                            onClick={() => handlePageChange(1)} disabled={currentPage === 1}>
                            <ChevronsLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="icon" className="h-8 w-8"
                            onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1}>
                            <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="icon" className="h-8 w-8"
                            onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === pagination.last_page}>
                            <ChevronRight className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="icon" className="h-8 w-8"
                            onClick={() => handlePageChange(pagination.last_page)} disabled={currentPage === pagination.last_page}>
                            <ChevronsRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            )}

            {/* Confirm Delete */}
            <AlertDialog open={deleteId !== null} onOpenChange={(o) => !o && setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete weight rate?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will permanently remove this rate. This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-red-600 hover:bg-red-700"
                            onClick={handleDelete}
                            disabled={deleting}
                        >
                            {deleting ? 'Deleting…' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
