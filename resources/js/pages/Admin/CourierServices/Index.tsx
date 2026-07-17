import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import CourierServiceTable from '@/components/admin/courier-services/CourierServiceTable';
import CourierServiceFormDialog from '@/components/admin/courier-services/CourierServiceFormDialog';
import { Truck, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import type { BreadcrumbItem } from '@/types';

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

interface CourierServicesIndexProps {
    couriers: {
        data: CourierService[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
}

const getBreadcrumbs = (): BreadcrumbItem[] => [
    { title: 'Courier Services', href: '/admin/courier-services' },
];

export default function CourierServicesIndex({ couriers }: CourierServicesIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingCourier, setEditingCourier] = useState<CourierService | null>(null);
    const [courierList, setCourierList] = useState<CourierService[]>(couriers.data);

    // Sync state with prop changes (for pagination, search, etc.)
    useEffect(() => {
        setCourierList(couriers.data);
    }, [couriers.data]);

    const handleCreate = () => {
        setEditingCourier(null);
        setFormOpen(true);
    };

    const handleEdit = (courier: CourierService) => {
        setEditingCourier(courier);
        setFormOpen(true);
    };

    const handleSuccess = (courier: CourierService, isNew: boolean) => {
        if (isNew) {
            // Add new courier to the list
            setCourierList((prev) => [courier, ...prev]);
        } else {
            // Update existing courier in the list
            setCourierList((prev) => prev.map((c) => (c.id === courier.id ? courier : c)));
        }
        // Refresh to update usage stats
        router.reload({ preserveScroll: true });
    };

    const handleDelete = (courierId: number) => {
        // Remove deleted courier from the list
        setCourierList((prev) => prev.filter((c) => c.id !== courierId));
        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleRefresh = () => {
        router.reload();
    };

    return (
        <AppLayout breadcrumbs={getBreadcrumbs()}>
            <Head title="Courier Services" />
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">Courier Services</h1>
                        <p className="text-gray-600 mt-2">
                            Manage courier partners for delivery operations
                        </p>
                    </div>
                    <Button onClick={handleCreate} className="flex items-center gap-2">
                        <Plus className="h-4 w-4" />
                        Add Courier
                    </Button>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-gray-600">
                                Total Couriers
                            </CardTitle>
                            <Truck className="h-4 w-4 text-gray-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{couriers.total}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-gray-600">
                                Active
                            </CardTitle>
                            <div className="h-3 w-3 rounded-full bg-green-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {courierList.filter((c) => c.status === 1).length}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-gray-600">
                                Inactive
                            </CardTitle>
                            <div className="h-3 w-3 rounded-full bg-gray-400" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                {courierList.filter((c) => c.status === 0).length}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Table */}
                <Card>
                    <CardContent className="p-0">
                        <CourierServiceTable
                            couriers={courierList}
                            pagination={couriers}
                            onEdit={handleEdit}
                            onDelete={handleDelete}
                            onRefresh={handleRefresh}
                        />
                    </CardContent>
                </Card>

                {/* Form Dialog */}
                <CourierServiceFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    courier={editingCourier}
                    onSuccess={handleSuccess}
                />
            </div>
        </AppLayout>
    );
}
