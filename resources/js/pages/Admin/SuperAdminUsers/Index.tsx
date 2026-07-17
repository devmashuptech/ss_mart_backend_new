import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Plus, ShieldCheck, ToggleLeft, ToggleRight, Trash2, Pencil } from 'lucide-react';
import { useState } from 'react';
import type { BreadcrumbItem } from '@/types';

interface SuperAdminUser {
    id: number;
    name: string;
    email: string;
    phone: string;
    is_active: number;
    created_at: string;
}

interface Props {
    users: SuperAdminUser[];
    currentUserId: number;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Super Admin', href: '/admin/stores' },
    { title: 'Super Admin Users', href: '/admin/super-admin-users' },
];

export default function SuperAdminUsersIndex({ users, currentUserId }: Props) {
    const [toggling, setToggling] = useState<number | null>(null);
    const [deleting, setDeleting] = useState<number | null>(null);

    const handleToggleActive = (id: number) => {
        setToggling(id);
        router.post(
            `/admin/super-admin-users/${id}/toggle-active`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setToggling(null),
            },
        );
    };

    const handleDelete = (id: number) => {
        setDeleting(id);
        router.delete(`/admin/super-admin-users/${id}`, {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Super Admin Users" />

            <div className="space-y-6 p-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <ShieldCheck className="h-6 w-6 text-primary" />
                        <div>
                            <h1 className="text-2xl font-bold">Super Admin Users</h1>
                            <p className="text-sm text-muted-foreground">
                                {users.length} super admin{users.length !== 1 ? 's' : ''} registered
                            </p>
                        </div>
                    </div>
                    <Link href="/admin/super-admin-users/create">
                        <Button>
                            <Plus className="mr-2 h-4 w-4" />
                            New Super Admin
                        </Button>
                    </Link>
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <CardTitle>Super Admins</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-8">#</TableHead>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Phone</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Created</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {users.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={7}
                                            className="py-10 text-center text-muted-foreground"
                                        >
                                            No super admin users found.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    users.map((user) => {
                                        const isSelf = user.id === currentUserId;
                                        return (
                                            <TableRow key={user.id}>
                                                <TableCell className="text-muted-foreground">
                                                    {user.id}
                                                </TableCell>
                                                <TableCell className="font-medium">
                                                    {user.name}
                                                    {isSelf && (
                                                        <Badge
                                                            variant="outline"
                                                            className="ml-2 text-xs"
                                                        >
                                                            You
                                                        </Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell>{user.email}</TableCell>
                                                <TableCell>{user.phone}</TableCell>
                                                <TableCell>
                                                    {user.is_active ? (
                                                        <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                                                            Active
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="secondary">Inactive</Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell className="text-sm text-muted-foreground">
                                                    {new Date(user.created_at).toLocaleDateString()}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        {/* Edit */}
                                                        <Link href={`/admin/super-admin-users/${user.id}/edit`}>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                title="Edit"
                                                            >
                                                                <Pencil className="h-4 w-4" />
                                                            </Button>
                                                        </Link>

                                                        {/* Toggle active */}
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            title={
                                                                user.is_active
                                                                    ? 'Deactivate'
                                                                    : 'Activate'
                                                            }
                                                            disabled={
                                                                isSelf || toggling === user.id
                                                            }
                                                            onClick={() =>
                                                                handleToggleActive(user.id)
                                                            }
                                                        >
                                                            {user.is_active ? (
                                                                <ToggleRight className="h-4 w-4 text-green-600" />
                                                            ) : (
                                                                <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                                                            )}
                                                        </Button>

                                                        {/* Delete */}
                                                        {!isSelf && (
                                                            <AlertDialog>
                                                                <AlertDialogTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        title="Delete"
                                                                        disabled={
                                                                            deleting === user.id
                                                                        }
                                                                    >
                                                                        <Trash2 className="h-4 w-4 text-destructive" />
                                                                    </Button>
                                                                </AlertDialogTrigger>
                                                                <AlertDialogContent>
                                                                    <AlertDialogHeader>
                                                                        <AlertDialogTitle>
                                                                            Delete Super Admin?
                                                                        </AlertDialogTitle>
                                                                        <AlertDialogDescription>
                                                                            This will permanently
                                                                            delete{' '}
                                                                            <strong>
                                                                                {user.name}
                                                                            </strong>
                                                                            . This action cannot be
                                                                            undone.
                                                                        </AlertDialogDescription>
                                                                    </AlertDialogHeader>
                                                                    <AlertDialogFooter>
                                                                        <AlertDialogCancel>
                                                                            Cancel
                                                                        </AlertDialogCancel>
                                                                        <AlertDialogAction
                                                                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                                                            onClick={() =>
                                                                                handleDelete(user.id)
                                                                            }
                                                                        >
                                                                            Delete
                                                                        </AlertDialogAction>
                                                                    </AlertDialogFooter>
                                                                </AlertDialogContent>
                                                            </AlertDialog>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
