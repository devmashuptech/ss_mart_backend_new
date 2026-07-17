import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import DeliveryAreaTable from '@/components/admin/delivery-areas/DeliveryAreaTable';
import DeliveryAreaFormDialog from '@/components/admin/delivery-areas/DeliveryAreaFormDialog';
import { MapPin, Plus, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import type { BreadcrumbItem } from '@/types';

interface DeliveryArea {
    id: number;
    name: string;
    delivery_charge: string;
    status: number;
}

interface DeliveryAreasIndexProps {
    areas: {
        data: DeliveryArea[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    stats: {
        total: number;
        active: number;
        inactive: number;
    };
}

const getBreadcrumbs = (): BreadcrumbItem[] => [
    { title: 'Delivery Areas', href: '/admin/delivery-areas' },
];

export default function DeliveryAreasIndex({ areas, stats }: DeliveryAreasIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingArea, setEditingArea] = useState<DeliveryArea | null>(null);
    const [areaList, setAreaList] = useState<DeliveryArea[]>(areas.data);
    const [totalCount, setTotalCount] = useState(stats.total);
    const [activeCount, setActiveCount] = useState(stats.active);
    const [inactiveCount, setInactiveCount] = useState(stats.inactive);

    // Sync state with prop changes (for pagination, search, etc.)
    useEffect(() => {
        setAreaList(areas.data);
        setTotalCount(stats.total);
        setActiveCount(stats.active);
        setInactiveCount(stats.inactive);
    }, [areas.data, stats.total, stats.active, stats.inactive]);

    const handleCreate = () => {
        setEditingArea(null);
        setFormOpen(true);
    };

    const handleEdit = (area: DeliveryArea) => {
        setEditingArea(area);
        setFormOpen(true);
    };

    const handleSuccess = (area: DeliveryArea, isNew: boolean) => {
        if (isNew) {
            // Add new area to the list
            setAreaList((prev) => [area, ...prev]);
            setTotalCount((prev) => prev + 1);
            if (area.status === 1) {
                setActiveCount((prev) => prev + 1);
            } else {
                setInactiveCount((prev) => prev + 1);
            }
        } else {
            // Update existing area in the list
            setAreaList((prev) => {
                const oldArea = prev.find((a) => a.id === area.id);
                // Update counts if status changed
                if (oldArea && oldArea.status !== area.status) {
                    if (area.status === 1) {
                        setActiveCount((prevActive) => prevActive + 1);
                        setInactiveCount((prevInactive) => prevInactive - 1);
                    } else {
                        setActiveCount((prevActive) => prevActive - 1);
                        setInactiveCount((prevInactive) => prevInactive + 1);
                    }
                }
                return prev.map((a) => (a.id === area.id ? area : a));
            });
        }
        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleDelete = (areaId: number) => {
        // Find the area to check its status
        const deletedArea = areaList.find((a) => a.id === areaId);

        // Remove deleted area from the list
        setAreaList((prev) => prev.filter((a) => a.id !== areaId));
        setTotalCount((prev) => prev - 1);

        // Update status counts
        if (deletedArea) {
            if (deletedArea.status === 1) {
                setActiveCount((prev) => prev - 1);
            } else {
                setInactiveCount((prev) => prev - 1);
            }
        }

        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleRefresh = () => {
        router.reload();
    };

    return (
        <AppLayout breadcrumbs={getBreadcrumbs()}>
            <Head title="Delivery Areas" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Delivery Areas</h1>
                        <p className="text-muted-foreground mt-2">
                            Manage pin codes and delivery charges
                        </p>
                    </div>
                    <Button onClick={handleCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Delivery Area
                    </Button>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Areas</CardTitle>
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active Areas</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{activeCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Inactive Areas</CardTitle>
                            <XCircle className="h-4 w-4 text-gray-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{inactiveCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Delivery Areas Table */}
                <DeliveryAreaTable
                    data={areaList}
                    pagination={areas}
                    onEdit={handleEdit}
                    onRefresh={handleRefresh}
                    onDelete={handleDelete}
                />

                {/* Delivery Area Form Dialog */}
                <DeliveryAreaFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    area={editingArea}
                    onSuccess={handleSuccess}
                />
            </div>
        </AppLayout>
    );
}
