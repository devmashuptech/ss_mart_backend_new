import { router } from '@inertiajs/react';
import {
    Search,
    RefreshCw,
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
    PlusCircle,
    Pencil,
    ShieldCheck,
    Truck,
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
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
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
import { Label } from '@/components/ui/label';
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

interface StoreUser {
    id: number;
    name: string;
    email: string | null;
    phone: string;
    country_code: string;
    role: 'admin' | 'deliver_boy';
    is_active: number;
    phone_verified_at: string | null;
    created_at: string;
}

interface Pagination {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface UserFormState {
    name: string;
    email: string;
    phone: string;
    country_code: string;
    role: 'admin' | 'deliver_boy';
    password: string;
}

const emptyForm: UserFormState = {
    name: '',
    email: '',
    phone: '',
    country_code: '+91',
    role: 'deliver_boy',
    password: '',
};

export default function StoreUserTable({
    data,
    pagination,
}: {
    data: StoreUser[];
    pagination: Pagination;
}) {
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(pagination.current_page);
    const [perPage, setPerPage] = useState(pagination.per_page);
    const [sortBy, setSortBy] = useState('created_at');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const [roleFilter, setRoleFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');

    // Delete
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    // Create / Edit dialog
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<StoreUser | null>(null);
    const [form, setForm] = useState<UserFormState>(emptyForm);
    const [formErrors, setFormErrors] = useState<Partial<UserFormState>>({});
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        setCurrentPage(pagination.current_page);
        setPerPage(pagination.per_page);
    }, [pagination.current_page, pagination.per_page]);

    // ── Fetch helpers ─────────────────────────────────────────────
    const fetchData = (
        searchTerm: string,
        page: number,
        limit: number,
        sort: string,
        order: string,
        role: string,
        status: string
    ) => {
        setLoading(true);
        router.get(
            '/admin/store-users',
            {
                search: searchTerm || undefined,
                page,
                per_page: limit,
                sort_by: sort,
                sort_order: order,
                role: role !== 'all' ? role : undefined,
                status: status !== 'all' ? status : undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                onFinish: () => setLoading(false),
            }
        );
    };

    const handleSort = (column: string) => {
        const newOrder = sortBy === column && sortOrder === 'desc' ? 'asc' : 'desc';
        setSortBy(column);
        setSortOrder(newOrder);
        fetchData(search, currentPage, perPage, column, newOrder, roleFilter, statusFilter);
    };

    const handleSearch = (value: string) => {
        setSearch(value);
        setCurrentPage(1);
        fetchData(value, 1, perPage, sortBy, sortOrder, roleFilter, statusFilter);
    };

    const handlePerPageChange = (value: string) => {
        const n = parseInt(value);
        setPerPage(n);
        setCurrentPage(1);
        fetchData(search, 1, n, sortBy, sortOrder, roleFilter, statusFilter);
    };

    const handleRoleFilter = (value: string) => {
        setRoleFilter(value);
        setCurrentPage(1);
        fetchData(search, 1, perPage, sortBy, sortOrder, value, statusFilter);
    };

    const handleStatusFilter = (value: string) => {
        setStatusFilter(value);
        setCurrentPage(1);
        fetchData(search, 1, perPage, sortBy, sortOrder, roleFilter, value);
    };

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        fetchData(search, page, perPage, sortBy, sortOrder, roleFilter, statusFilter);
    };

    // ── Delete ─────────────────────────────────────────────────────
    const handleDelete = async () => {
        if (!deleteId) return;
        setDeleting(true);
        try {
            const response = await axios.delete(`/admin/store-users/${deleteId}`);
            handleApiResponse(response.data);
            setDeleteId(null);
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        } finally {
            setDeleting(false);
        }
    };

    // ── Activate / Deactivate ──────────────────────────────────────
    const handleActivate = async (id: number) => {
        try {
            const response = await axios.patch(`/admin/store-users/${id}/activate`);
            handleApiResponse(response.data);
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        }
    };

    const handleDeactivate = async (id: number) => {
        try {
            const response = await axios.patch(`/admin/store-users/${id}/deactivate`);
            handleApiResponse(response.data);
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        }
    };

    // ── Create / Edit dialog ───────────────────────────────────────
    const openCreate = () => {
        setEditingUser(null);
        setForm(emptyForm);
        setFormErrors({});
        setDialogOpen(true);
    };

    const openEdit = (user: StoreUser) => {
        setEditingUser(user);
        setForm({
            name: user.name,
            email: user.email ?? '',
            phone: user.phone,
            country_code: user.country_code,
            role: user.role,
            password: '',
        });
        setFormErrors({});
        setDialogOpen(true);
    };

    const handleFormChange = (key: keyof UserFormState, value: string) => {
        setForm((prev) => ({ ...prev, [key]: value }));
        setFormErrors((prev) => ({ ...prev, [key]: undefined }));
    };

    const handleSubmit = async () => {
        setSubmitting(true);
        setFormErrors({});
        try {
            let response;
            if (editingUser) {
                response = await axios.put(`/admin/store-users/${editingUser.id}`, form);
            } else {
                response = await axios.post('/admin/store-users', form);
            }
            handleApiResponse(response.data);
            setDialogOpen(false);
            router.reload({ preserveScroll: true });
        } catch (error: any) {
            if (error?.response?.status === 422 && error.response.data?.errors) {
                setFormErrors(error.response.data.errors);
            } else {
                handleApiError(error);
            }
        } finally {
            setSubmitting(false);
        }
    };

    // ── Helpers ────────────────────────────────────────────────────
    const formatDate = (d: string) =>
        new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

    const roleBadge = (role: StoreUser['role']) =>
        role === 'admin' ? (
            <Badge className="bg-purple-600 text-white gap-1">
                <ShieldCheck className="h-3 w-3" /> Admin
            </Badge>
        ) : (
            <Badge className="bg-blue-500 text-white gap-1">
                <Truck className="h-3 w-3" /> Delivery Boy
            </Badge>
        );

    return (
        <>
            <Card>
                <CardHeader className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <CardTitle>Store Users</CardTitle>
                        <div className="flex flex-wrap items-center gap-2">
                            {/* Search */}
                            <div className="relative flex-1 min-w-[200px]">
                                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    placeholder="Search by name, email, phone..."
                                    value={search}
                                    onChange={(e) => handleSearch(e.target.value)}
                                    className="pl-9"
                                />
                            </div>
                            {/* Role filter */}
                            <Select value={roleFilter} onValueChange={handleRoleFilter}>
                                <SelectTrigger className="w-[140px]">
                                    <SelectValue placeholder="Role" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Roles</SelectItem>
                                    <SelectItem value="admin">Admin</SelectItem>
                                    <SelectItem value="deliver_boy">Delivery Boy</SelectItem>
                                </SelectContent>
                            </Select>
                            {/* Status filter */}
                            <Select value={statusFilter} onValueChange={handleStatusFilter}>
                                <SelectTrigger className="w-[130px]">
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Status</SelectItem>
                                    <SelectItem value="active">Active</SelectItem>
                                    <SelectItem value="inactive">Inactive</SelectItem>
                                </SelectContent>
                            </Select>
                            {/* Per page */}
                            <Select value={perPage.toString()} onValueChange={handlePerPageChange}>
                                <SelectTrigger className="w-[90px]">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="10">10</SelectItem>
                                    <SelectItem value="25">25</SelectItem>
                                    <SelectItem value="50">50</SelectItem>
                                </SelectContent>
                            </Select>
                            {/* Refresh */}
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() =>
                                    fetchData(search, currentPage, perPage, sortBy, sortOrder, roleFilter, statusFilter)
                                }
                                disabled={loading}
                            >
                                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                            </Button>
                            {/* Add user */}
                            <Button onClick={openCreate} className="gap-2">
                                <PlusCircle className="h-4 w-4" />
                                Add User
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
                                        className="cursor-pointer w-[70px]"
                                        onClick={() => handleSort('id')}
                                    >
                                        ID {sortBy === 'id' && (sortOrder === 'desc' ? '↓' : '↑')}
                                    </TableHead>
                                    <TableHead
                                        className="cursor-pointer"
                                        onClick={() => handleSort('name')}
                                    >
                                        User {sortBy === 'name' && (sortOrder === 'desc' ? '↓' : '↑')}
                                    </TableHead>
                                    <TableHead>Phone</TableHead>
                                    <TableHead className="w-[130px]">Role</TableHead>
                                    <TableHead className="w-[110px]">Status</TableHead>
                                    <TableHead
                                        className="cursor-pointer"
                                        onClick={() => handleSort('created_at')}
                                    >
                                        Created {sortBy === 'created_at' && (sortOrder === 'desc' ? '↓' : '↑')}
                                    </TableHead>
                                    <TableHead className="w-[80px]">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="text-center py-10 text-muted-foreground">
                                            No store users found
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    data.map((user) => (
                                        <TableRow key={user.id}>
                                            <TableCell className="font-medium">#{user.id}</TableCell>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <div className="flex items-center gap-2">
                                                        <User className="h-4 w-4 text-muted-foreground shrink-0" />
                                                        <span className="font-medium">{user.name}</span>
                                                    </div>
                                                    {user.email && (
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                                                            <span className="text-xs text-muted-foreground">{user.email}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Phone className="h-4 w-4 text-muted-foreground" />
                                                    <span>{user.country_code} {user.phone}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>{roleBadge(user.role)}</TableCell>
                                            <TableCell>
                                                {user.is_active === 1 ? (
                                                    <Badge className="bg-green-500 text-white">Active</Badge>
                                                ) : (
                                                    <Badge variant="secondary">Inactive</Badge>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-sm">{formatDate(user.created_at)}</TableCell>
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
                                                        <DropdownMenuItem onClick={() => openEdit(user)}>
                                                            <Pencil className="mr-2 h-4 w-4" />
                                                            Edit
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        {user.is_active === 1 ? (
                                                            <DropdownMenuItem
                                                                onClick={() => handleDeactivate(user.id)}
                                                                className="text-orange-600"
                                                            >
                                                                <UserX className="mr-2 h-4 w-4" />
                                                                Deactivate
                                                            </DropdownMenuItem>
                                                        ) : (
                                                            <DropdownMenuItem
                                                                onClick={() => handleActivate(user.id)}
                                                                className="text-green-600"
                                                            >
                                                                <UserCheck className="mr-2 h-4 w-4" />
                                                                Activate
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onClick={() => setDeleteId(user.id)}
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
                            <Button variant="outline" size="icon" onClick={() => handlePageChange(1)} disabled={currentPage === 1}>
                                <ChevronsLeft className="h-4 w-4" />
                            </Button>
                            <Button variant="outline" size="icon" onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage === 1}>
                                <ChevronLeft className="h-4 w-4" />
                            </Button>
                            <span className="text-sm">Page {currentPage} of {pagination.last_page}</span>
                            <Button variant="outline" size="icon" onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage === pagination.last_page}>
                                <ChevronRight className="h-4 w-4" />
                            </Button>
                            <Button variant="outline" size="icon" onClick={() => handlePageChange(pagination.last_page)} disabled={currentPage === pagination.last_page}>
                                <ChevronsRight className="h-4 w-4" />
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Delete Confirmation */}
            <AlertDialog open={deleteId !== null} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete store user?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will soft-delete the user. Their data will be preserved but they
                            will no longer be able to log in.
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

            {/* Create / Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle>{editingUser ? 'Edit Store User' : 'Add Store User'}</DialogTitle>
                    </DialogHeader>

                    <div className="space-y-4 py-2">
                        {/* Name */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="su-name">Full Name *</Label>
                            <Input
                                id="su-name"
                                value={form.name}
                                onChange={(e) => handleFormChange('name', e.target.value)}
                                placeholder="John Doe"
                            />
                            {formErrors.name && <p className="text-xs text-red-500">{formErrors.name}</p>}
                        </div>

                        {/* Email */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="su-email">Email</Label>
                            <Input
                                id="su-email"
                                type="email"
                                value={form.email}
                                onChange={(e) => handleFormChange('email', e.target.value)}
                                placeholder="john@example.com"
                            />
                            {formErrors.email && <p className="text-xs text-red-500">{formErrors.email}</p>}
                        </div>

                        {/* Phone */}
                        <div className="grid grid-cols-[100px_1fr] gap-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="su-cc">Country Code *</Label>
                                <Input
                                    id="su-cc"
                                    value={form.country_code}
                                    onChange={(e) => handleFormChange('country_code', e.target.value)}
                                    placeholder="+91"
                                />
                                {formErrors.country_code && <p className="text-xs text-red-500">{formErrors.country_code}</p>}
                            </div>
                            <div className="grid gap-1.5">
                                <Label htmlFor="su-phone">Phone *</Label>
                                <Input
                                    id="su-phone"
                                    value={form.phone}
                                    onChange={(e) => handleFormChange('phone', e.target.value)}
                                    placeholder="9876543210"
                                />
                                {formErrors.phone && <p className="text-xs text-red-500">{formErrors.phone}</p>}
                            </div>
                        </div>

                        {/* Role */}
                        <div className="grid gap-1.5">
                            <Label>Role *</Label>
                            <Select
                                value={form.role}
                                onValueChange={(v) => handleFormChange('role', v as 'admin' | 'deliver_boy')}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="admin">Admin</SelectItem>
                                    <SelectItem value="deliver_boy">Delivery Boy</SelectItem>
                                </SelectContent>
                            </Select>
                            {formErrors.role && <p className="text-xs text-red-500">{formErrors.role}</p>}
                        </div>

                        {/* Password */}
                        <div className="grid gap-1.5">
                            <Label htmlFor="su-password">
                                {editingUser ? 'New Password (leave blank to keep current)' : 'Password *'}
                            </Label>
                            <Input
                                id="su-password"
                                type="password"
                                value={form.password}
                                onChange={(e) => handleFormChange('password', e.target.value)}
                                placeholder="••••••••"
                            />
                            {formErrors.password && <p className="text-xs text-red-500">{formErrors.password}</p>}
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={submitting}>
                            Cancel
                        </Button>
                        <Button onClick={handleSubmit} disabled={submitting}>
                            {submitting ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
