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
import { Plus, Store, Pencil, ToggleLeft, ToggleRight } from 'lucide-react';
import { useState } from 'react';
import type { BreadcrumbItem } from '@/types';

interface StoreRow {
    id: number;
    name: string;
    slug: string;
    email: string;
    phone: string;
    city: string | null;
    state: string | null;
    is_active: number;
    created_at: string;
}

interface Pagination {
    data: StoreRow[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
}

interface Props {
    stores: Pagination;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Super Admin', href: '/admin/stores' },
    { title: 'Stores', href: '/admin/stores' },
];

export default function StoresIndex({ stores }: Props) {
    const [toggling, setToggling] = useState<number | null>(null);

    const handleToggleActive = (id: number, name: string, currentlyActive: boolean) => {
        const action = currentlyActive ? 'deactivate' : 'activate';
        if (!confirm(`Are you sure you want to ${action} "${name}"?`)) return;

        setToggling(id);
        router.post(
            `/admin/stores/${id}/toggle-active`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setToggling(null),
            },
        );
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stores — Super Admin" />

            <div className="space-y-6 p-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <Store className="h-6 w-6 text-primary" />
                        <div>
                            <h1 className="text-2xl font-bold">All Stores</h1>
                            <p className="text-sm text-muted-foreground">
                                {stores.total} store{stores.total !== 1 ? 's' : ''} registered
                            </p>
                        </div>
                    </div>
                    <Link href="/admin/stores/create">
                        <Button>
                            <Plus className="mr-2 h-4 w-4" />
                            New Store
                        </Button>
                    </Link>
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <CardTitle>Stores</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-8">#</TableHead>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Slug</TableHead>
                                    <TableHead>Email</TableHead>
                                    <TableHead>Phone</TableHead>
                                    <TableHead>Location</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Created</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {stores.data.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                                            No stores yet. Create the first one.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    stores.data.map((store) => (
                                        <TableRow key={store.id}>
                                            <TableCell className="text-muted-foreground">{store.id}</TableCell>
                                            <TableCell className="font-medium">{store.name}</TableCell>
                                            <TableCell>
                                                <code className="rounded bg-muted px-1 py-0.5 text-xs">
                                                    {store.slug}
                                                </code>
                                            </TableCell>
                                            <TableCell>{store.email}</TableCell>
                                            <TableCell>{store.phone}</TableCell>
                                            <TableCell>
                                                {[store.city, store.state].filter(Boolean).join(', ') || '—'}
                                            </TableCell>
                                            <TableCell>
                                                {store.is_active ? (
                                                    <Badge className="bg-green-100 text-green-800 hover:bg-green-100">
                                                        Active
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="secondary">Inactive</Badge>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-muted-foreground text-sm">
                                                {new Date(store.created_at).toLocaleDateString()}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Link href={`/admin/stores/${store.id}/edit`}>
                                                        <Button variant="ghost" size="icon" title="Edit">
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                    </Link>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        title={store.is_active ? 'Deactivate' : 'Activate'}
                                                        disabled={toggling === store.id}
                                                        onClick={() =>
                                                            handleToggleActive(
                                                                store.id,
                                                                store.name,
                                                                Boolean(store.is_active),
                                                            )
                                                        }
                                                    >
                                                        {store.is_active ? (
                                                            <ToggleRight className="h-4 w-4 text-green-600" />
                                                        ) : (
                                                            <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                                                        )}
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                {/* Pagination */}
                {stores.last_page > 1 && (
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                        <span>
                            Showing {stores.from ?? 0}–{stores.to ?? 0} of {stores.total}
                        </span>
                        <div className="flex gap-2">
                            {Array.from({ length: stores.last_page }, (_, i) => i + 1).map((page) => (
                                <Button
                                    key={page}
                                    variant={page === stores.current_page ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => router.get('/admin/stores', { page }, { preserveScroll: true })}
                                >
                                    {page}
                                </Button>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
