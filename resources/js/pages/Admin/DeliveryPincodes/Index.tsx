import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import DeliveryPincodeTable from '@/components/admin/delivery-pincodes/DeliveryPincodeTable';
import DeliveryPincodeFormDialog from '@/components/admin/delivery-pincodes/DeliveryPincodeFormDialog';
import { MapPin, Plus, CheckCircle, XCircle, ToggleLeft, ToggleRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

interface DeliveryPincode {
    id: number;
    pincode: string;
    area_name: string;
    delivery_charge: number;
    courier_service_id?: number | null;
    courier_name?: string | null;
    status: number;
}

interface CourierService {
    id: number;
    name: string;
}

interface DeliveryPincodesIndexProps {
    pincodes: {
        data: DeliveryPincode[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    delivery_mode: string;
    stats: {
        total: number;
        active: number;
        inactive: number;
    };
    couriers: CourierService[];
}

const getBreadcrumbs = (): BreadcrumbItem[] => [
    { title: 'Delivery Pincodes', href: '/admin/delivery-pincodes' },
];

export default function DeliveryPincodesIndex({ pincodes, delivery_mode, stats, couriers }: DeliveryPincodesIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingPincode, setEditingPincode] = useState<DeliveryPincode | null>(null);
    const [pincodeList, setPincodeList] = useState<DeliveryPincode[]>(pincodes.data);
    const [totalCount, setTotalCount] = useState(stats.total);
    const [activeCount, setActiveCount] = useState(stats.active);
    const [inactiveCount, setInactiveCount] = useState(stats.inactive);
    const [currentMode, setCurrentMode] = useState(delivery_mode);
    const [togglingMode, setTogglingMode] = useState(false);

    // Sync state with prop changes (for pagination, search, etc.)
    useEffect(() => {
        setPincodeList(pincodes.data);
        setTotalCount(stats.total);
        setActiveCount(stats.active);
        setInactiveCount(stats.inactive);
    }, [pincodes.data, stats.total, stats.active, stats.inactive]);

    useEffect(() => {
        setCurrentMode(delivery_mode);
    }, [delivery_mode]);

    const handleToggleMode = async (newMode: string) => {
        if (togglingMode || newMode === currentMode) return;
        setTogglingMode(true);
        try {
            const response = await axios.post('/admin/delivery-mode', { mode: newMode });
            if (response.data.type === 'success') {
                setCurrentMode(newMode);
                if (newMode === 'state') {
                    router.visit('/admin/delivery-states');
                }
            }
        } catch (error) {
            console.error('Mode toggle failed:', error);
        } finally {
            setTogglingMode(false);
        }
    };

    const handleCreate = () => {
        setEditingPincode(null);
        setFormOpen(true);
    };

    const handleEdit = (pincode: DeliveryPincode) => {
        setEditingPincode(pincode);
        setFormOpen(true);
    };

    const handleSuccess = (pincode: DeliveryPincode, isNew: boolean) => {
        if (isNew) {
            // Add new pincode to the list
            setPincodeList((prev) => [pincode, ...prev]);
            setTotalCount((prev) => prev + 1);
            if (pincode.status === 1) {
                setActiveCount((prev) => prev + 1);
            } else {
                setInactiveCount((prev) => prev + 1);
            }
        } else {
            // Update existing pincode in the list
            setPincodeList((prev) => {
                const oldPincode = prev.find((p) => p.id === pincode.id);
                // Update counts if status changed
                if (oldPincode && oldPincode.status !== pincode.status) {
                    if (pincode.status === 1) {
                        setActiveCount((prevActive) => prevActive + 1);
                        setInactiveCount((prevInactive) => prevInactive - 1);
                    } else {
                        setActiveCount((prevActive) => prevActive - 1);
                        setInactiveCount((prevInactive) => prevInactive + 1);
                    }
                }
                return prev.map((p) => (p.id === pincode.id ? pincode : p));
            });
        }
        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleDelete = (pincodeId: number) => {
        // Find the pincode to check its status
        const deletedPincode = pincodeList.find((p) => p.id === pincodeId);

        // Remove deleted pincode from the list
        setPincodeList((prev) => prev.filter((p) => p.id !== pincodeId));
        setTotalCount((prev) => prev - 1);

        // Update status counts
        if (deletedPincode) {
            if (deletedPincode.status === 1) {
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
            <Head title="Delivery Pincodes" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Delivery Pincodes</h1>
                        <p className="text-muted-foreground mt-2">
                            Manage delivery pincodes and charges for your store
                        </p>
                    </div>
                    <Button onClick={handleCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Pincode
                    </Button>
                </div>

                {/* Delivery Mode Toggle */}
                <Card className={currentMode === 'pincode' ? 'border-primary' : ''}>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Delivery Restriction Mode</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground mb-4">
                            Choose whether delivery restrictions are based on{' '}
                            <strong>pincode</strong> or <strong>state</strong>. Only one mode is
                            active at a time.
                        </p>
                        <div className="flex gap-3">
                            <Button
                                variant={currentMode === 'pincode' ? 'default' : 'outline'}
                                size="sm"
                                disabled={togglingMode}
                                onClick={() => handleToggleMode('pincode')}
                            >
                                <ToggleLeft className="mr-2 h-4 w-4" />
                                Pincode Mode
                            </Button>
                            <Button
                                variant={currentMode === 'state' ? 'default' : 'outline'}
                                size="sm"
                                disabled={togglingMode}
                                onClick={() => handleToggleMode('state')}
                            >
                                <ToggleRight className="mr-2 h-4 w-4" />
                                State Mode
                            </Button>
                        </div>
                        {currentMode === 'pincode' && (
                            <p className="text-xs text-green-600 mt-3">
                                Currently in <strong>Pincode Mode</strong> — delivery charges and
                                availability are determined by the customer's pincode.
                            </p>
                        )}
                        {currentMode === 'state' && (
                            <p className="text-xs text-amber-600 mt-3">
                                Currently in <strong>State Mode</strong> — switching to Pincode
                                Mode will use this page's data for delivery validation.
                            </p>
                        )}
                    </CardContent>
                </Card>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Pincodes</CardTitle>
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active Pincodes</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{activeCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Inactive Pincodes</CardTitle>
                            <XCircle className="h-4 w-4 text-gray-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{inactiveCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Pincodes Table */}
                <DeliveryPincodeTable
                    data={pincodeList}
                    pagination={pincodes}
                    onEdit={handleEdit}
                    onRefresh={handleRefresh}
                    onDelete={handleDelete}
                />

                {/* Pincode Form Dialog */}
                <DeliveryPincodeFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    pincode={editingPincode}
                    onSuccess={handleSuccess}
                    couriers={couriers}
                />
            </div>
        </AppLayout>
    );
}
