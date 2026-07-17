import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import DeliveryStateTable from '@/components/admin/delivery-states/DeliveryStateTable';
import DeliveryStateFormDialog from '@/components/admin/delivery-states/DeliveryStateFormDialog';
import type { DeliveryState } from '@/components/admin/delivery-states/DeliveryStateFormDialog';
import { MapPin, Plus, CheckCircle, XCircle, ToggleLeft, ToggleRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

interface DeliveryStatesIndexProps {
    states: {
        data: DeliveryState[];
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
    couriers: { id: number; name: string }[];
}

const getBreadcrumbs = (): BreadcrumbItem[] => [
    { title: 'Delivery States', href: '/admin/delivery-states' },
];

export default function DeliveryStatesIndex({ states, delivery_mode, stats, couriers }: DeliveryStatesIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingState, setEditingState] = useState<DeliveryState | null>(null);
    const [stateList, setStateList] = useState<DeliveryState[]>(states.data);
    const [totalCount, setTotalCount] = useState(stats.total);
    const [activeCount, setActiveCount] = useState(stats.active);
    const [inactiveCount, setInactiveCount] = useState(stats.inactive);
    const [currentMode, setCurrentMode] = useState(delivery_mode);
    const [togglingMode, setTogglingMode] = useState(false);

    useEffect(() => {
        setStateList(states.data);
        setTotalCount(stats.total);
        setActiveCount(stats.active);
        setInactiveCount(stats.inactive);
    }, [states.data, stats.total, stats.active, stats.inactive]);

    useEffect(() => {
        setCurrentMode(delivery_mode);
    }, [delivery_mode]);

    const handleCreate = () => {
        setEditingState(null);
        setFormOpen(true);
    };

    const handleEdit = (state: DeliveryState) => {
        setEditingState(state);
        setFormOpen(true);
    };

    const handleSuccess = (state: DeliveryState, isNew: boolean) => {
        if (isNew) {
            setStateList((prev) => [state, ...prev]);
            setTotalCount((prev) => prev + 1);
            if (state.status === 1) {
                setActiveCount((prev) => prev + 1);
            } else {
                setInactiveCount((prev) => prev + 1);
            }
        } else {
            setStateList((prev) => {
                const oldState = prev.find((s) => s.id === state.id);
                if (oldState && oldState.status !== state.status) {
                    if (state.status === 1) {
                        setActiveCount((prevActive) => prevActive + 1);
                        setInactiveCount((prevInactive) => prevInactive - 1);
                    } else {
                        setActiveCount((prevActive) => prevActive - 1);
                        setInactiveCount((prevInactive) => prevInactive + 1);
                    }
                }
                return prev.map((s) => (s.id === state.id ? state : s));
            });
        }
        router.reload({ preserveScroll: true });
    };

    const handleDelete = (stateId: number) => {
        const deletedState = stateList.find((s) => s.id === stateId);
        setStateList((prev) => prev.filter((s) => s.id !== stateId));
        setTotalCount((prev) => prev - 1);
        if (deletedState) {
            if (deletedState.status === 1) {
                setActiveCount((prev) => prev - 1);
            } else {
                setInactiveCount((prev) => prev - 1);
            }
        }
        router.reload({ preserveScroll: true });
    };

    const handleRefresh = () => {
        router.reload();
    };

    const handleToggleMode = async (newMode: string) => {
        if (togglingMode || newMode === currentMode) return;
        setTogglingMode(true);
        try {
            const response = await axios.post('/admin/delivery-mode', { mode: newMode });
            if (response.data.type === 'success') {
                setCurrentMode(newMode);
                if (newMode === 'pincode') {
                    router.visit('/admin/delivery-pincodes');
                }
            }
        } catch (error) {
            console.error('Mode toggle failed:', error);
        } finally {
            setTogglingMode(false);
        }
    };

    return (
        <AppLayout breadcrumbs={getBreadcrumbs()}>
            <Head title="Delivery States" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Delivery States</h1>
                        <p className="text-muted-foreground mt-2">
                            Manage delivery states and charges for your store
                        </p>
                    </div>
                    <Button onClick={handleCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add State
                    </Button>
                </div>

                {/* Delivery Mode Toggle */}
                <Card className={currentMode === 'state' ? 'border-primary' : ''}>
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
                            <p className="text-xs text-amber-600 mt-3">
                                Currently in <strong>Pincode Mode</strong> — switching to State Mode
                                will use this page's data for delivery validation.
                            </p>
                        )}
                        {currentMode === 'state' && (
                            <p className="text-xs text-green-600 mt-3">
                                Currently in <strong>State Mode</strong> — delivery charges and
                                availability are determined by the customer's state.
                            </p>
                        )}
                    </CardContent>
                </Card>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total States</CardTitle>
                            <MapPin className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active States</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{activeCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Inactive States</CardTitle>
                            <XCircle className="h-4 w-4 text-gray-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{inactiveCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* States Table */}
                <DeliveryStateTable
                    data={stateList}
                    pagination={states}
                    onEdit={handleEdit}
                    onRefresh={handleRefresh}
                    onDelete={handleDelete}
                />

                {/* State Form Dialog */}
                <DeliveryStateFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    state={editingState}
                    onSuccess={handleSuccess}
                    couriers={couriers}
                />
            </div>
        </AppLayout>
    );
}
