import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import TimeSlotsTable from '@/components/admin/time-slots/TimeSlotsTable';
import { Clock, CheckCircle, XCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import type { BreadcrumbItem } from '@/types';

interface TimeSlot {
    id: number;
    min_time: string;
    max_time: string;
    status: number;
}

interface TimeSlotsIndexProps {
    slots: TimeSlot[];
    stats: {
        total: number;
        active: number;
        inactive: number;
    };
}

const getBreadcrumbs = (): BreadcrumbItem[] => [
    { title: 'Time Slots', href: '/admin/time-slots' },
];

export default function TimeSlotsIndex({ slots, stats }: TimeSlotsIndexProps) {
    const [slotList, setSlotList] = useState<TimeSlot[]>(slots);
    const [totalCount, setTotalCount] = useState(stats.total);
    const [activeCount, setActiveCount] = useState(stats.active);
    const [inactiveCount, setInactiveCount] = useState(stats.inactive);

    // Sync state with prop changes
    useEffect(() => {
        setSlotList(slots);
        setTotalCount(stats.total);
        setActiveCount(stats.active);
        setInactiveCount(stats.inactive);
    }, [slots, stats.total, stats.active, stats.inactive]);

    const handleToggle = (slotId: number, newStatus: number) => {
        // Update slot in the list
        setSlotList((prev) =>
            prev.map((slot) => (slot.id === slotId ? { ...slot, status: newStatus } : slot))
        );

        // Update counts
        if (newStatus === 1) {
            setActiveCount((prev) => prev + 1);
            setInactiveCount((prev) => prev - 1);
        } else {
            setActiveCount((prev) => prev - 1);
            setInactiveCount((prev) => prev + 1);
        }

        // Refresh to update data
        router.reload({ preserveScroll: true });
    };

    const handleRefresh = () => {
        router.reload();
    };

    return (
        <AppLayout breadcrumbs={getBreadcrumbs()}>
            <Head title="Time Slots" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Time Slots</h1>
                        <p className="text-muted-foreground mt-2">
                            Manage delivery time slots availability
                        </p>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Slots</CardTitle>
                            <Clock className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active Slots</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{activeCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Inactive Slots</CardTitle>
                            <XCircle className="h-4 w-4 text-gray-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{inactiveCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Time Slots Table */}
                <TimeSlotsTable
                    data={slotList}
                    onRefresh={handleRefresh}
                    onToggle={handleToggle}
                />
            </div>
        </AppLayout>
    );
}
