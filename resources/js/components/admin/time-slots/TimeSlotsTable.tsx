import { router } from '@inertiajs/react';
import { RefreshCw, Clock } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';

interface TimeSlot {
    id: number;
    min_time: string;
    max_time: string;
    status: number;
}

interface TimeSlotsTableProps {
    data: TimeSlot[];
    onRefresh?: () => void;
    onToggle?: (id: number, newStatus: number) => void;
}

export default function TimeSlotsTable({ data, onRefresh, onToggle }: TimeSlotsTableProps) {
    const [loading, setLoading] = useState(false);
    const [toggling, setToggling] = useState<number | null>(null);

    const handleRefresh = () => {
        setLoading(true);
        if (onRefresh) {
            onRefresh();
            setTimeout(() => setLoading(false), 500);
        } else {
            router.reload({
                preserveScroll: true,
                onFinish: () => setLoading(false),
            });
        }
    };

    const handleToggle = async (slot: TimeSlot) => {
        setToggling(slot.id);
        try {
            const response = await axios.put(`/admin/time-slots/${slot.id}/toggle`);
            if (response.data.type === 'success') {
                onToggle?.(slot.id, response.data.data.status);
                onRefresh?.();
            }
        } catch (error) {
            console.error('Toggle failed:', error);
        } finally {
            setToggling(null);
        }
    };

    const formatTimeSlot = (minTime: string, maxTime: string) => {
        return `${minTime} - ${maxTime}`;
    };

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <CardTitle>All Time Slots</CardTitle>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        {/* Refresh Button */}
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={handleRefresh}
                            disabled={loading}
                            title="Refresh time slots"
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
                                <TableHead className="w-[80px]">ID</TableHead>
                                <TableHead>
                                    <div className="flex items-center gap-1">
                                        <Clock className="h-4 w-4" />
                                        Time Slot
                                    </div>
                                </TableHead>
                                <TableHead className="w-[120px]">Status</TableHead>
                                <TableHead className="w-[120px] text-right">Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center py-8">
                                        <div className="flex items-center justify-center">
                                            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : data.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={4}
                                        className="text-center py-8 text-muted-foreground"
                                    >
                                        No time slots found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                data.map((slot) => (
                                    <TableRow key={slot.id}>
                                        <TableCell className="font-medium">{slot.id}</TableCell>
                                        <TableCell className="font-medium">
                                            {formatTimeSlot(slot.min_time, slot.max_time)}
                                        </TableCell>
                                        <TableCell>
                                            {slot.status === 1 ? (
                                                <Badge variant="default" className="bg-green-600">
                                                    Active
                                                </Badge>
                                            ) : (
                                                <Badge variant="secondary">Inactive</Badge>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <span className="text-sm text-muted-foreground">
                                                    {slot.status === 1 ? 'Active' : 'Inactive'}
                                                </span>
                                                <Switch
                                                    checked={slot.status === 1}
                                                    onCheckedChange={() => handleToggle(slot)}
                                                    disabled={toggling === slot.id}
                                                />
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                {/* Info Message */}
                <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <p className="text-sm text-blue-600">
                        <strong>Note:</strong> Time slots cannot be added, edited, or deleted. You can
                        only activate or deactivate existing slots using the toggle switch.
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}
