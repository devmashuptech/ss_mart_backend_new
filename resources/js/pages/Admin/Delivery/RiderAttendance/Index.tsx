import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CalendarDays, FileDown } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

interface MonthlyAttendanceRow {
    rider_id: number;
    rider_name: string;
    rider_phone?: string | null;
    present_days: number;
    leave_days: number;
    work_seconds: number;
    break_seconds: number;
    effective_seconds: number;
}

interface DailyAttendanceRow {
    rider_id: number;
    rider_name: string;
    rider_phone?: string | null;
    is_leave: boolean;
    has_session: boolean;
    status?: string | null;
    check_in_at?: string | null;
    check_out_at?: string | null;
    work_seconds: number;
    break_seconds: number;
    effective_seconds: number;
}

interface LeaveRequest {
    id: number;
    rider_id: number;
    rider_name?: string | null;
    rider_phone?: string | null;
    leave_type: string;
    start_date: string;
    end_date: string;
    reason?: string | null;
    status: string;
    created_at?: string | null;
}

interface RiderAttendanceProps {
    view: 'monthly' | 'daily';
    year: number;
    month: number;
    date: string;
    attendance: MonthlyAttendanceRow[] | DailyAttendanceRow[];
    leaveRequests: LeaveRequest[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Rider Attendance', href: '/admin/rider-attendance' },
];

function formatHours(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
}

function formatTime(iso?: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
    });
}

const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

function formatDisplayDate(date: string): string {
    return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function shiftDate(date: string, deltaDays: number): string {
    const next = new Date(`${date}T00:00:00`);
    next.setDate(next.getDate() + deltaDays);
    return next.toISOString().slice(0, 10);
}

export default function RiderAttendanceIndex({
    view: initialView,
    year: initialYear,
    month: initialMonth,
    date: initialDate,
    attendance: initialAttendance,
    leaveRequests: initialLeaveRequests,
}: RiderAttendanceProps) {
    const [view, setView] = useState<'monthly' | 'daily'>(initialView);
    const [year, setYear] = useState(initialYear);
    const [month, setMonth] = useState(initialMonth);
    const [date, setDate] = useState(initialDate);
    const [attendance, setAttendance] = useState(initialAttendance);
    const [leaveRequests, setLeaveRequests] = useState(initialLeaveRequests);
    const [busyLeaveId, setBusyLeaveId] = useState<number | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const syncPage = (nextView: 'monthly' | 'daily', params: Record<string, string | number>) => {
        router.get('/admin/rider-attendance', { view: nextView, ...params }, {
            preserveState: true,
            replace: true,
        });
    };

    const loadMonthly = async (nextYear: number, nextMonth: number) => {
        setView('monthly');
        setYear(nextYear);
        setMonth(nextMonth);
        const res = await axios.get('/admin/rider-attendance/report', {
            params: { view: 'monthly', year: nextYear, month: nextMonth },
        });
        setAttendance(res.data?.data ?? []);
        syncPage('monthly', { year: nextYear, month: nextMonth, date });
    };

    const loadDaily = async (nextDate: string) => {
        setView('daily');
        setDate(nextDate);
        const res = await axios.get('/admin/rider-attendance/daily', {
            params: { date: nextDate },
        });
        setAttendance(res.data?.data ?? []);
        syncPage('daily', { year, month, date: nextDate });
    };

    const shiftMonth = (delta: number) => {
        const next = new Date(year, month - 1 + delta, 1);
        loadMonthly(next.getFullYear(), next.getMonth() + 1);
    };

    const shiftDay = (delta: number) => {
        loadDaily(shiftDate(date, delta));
    };

    const refreshLeave = async () => {
        const res = await axios.get('/admin/rider-attendance/leave');
        setLeaveRequests(res.data?.data ?? []);
    };

    const reviewLeave = async (id: number, status: 'approved' | 'rejected') => {
        setBusyLeaveId(id);
        setMessage(null);
        setError(null);
        try {
            const res = await axios.post(`/admin/rider-attendance/leave/${id}/review`, { status });
            setMessage(res.data?.message ?? 'Leave request updated.');
            await refreshLeave();
            if (view === 'daily') {
                await loadDaily(date);
            } else {
                await loadMonthly(year, month);
            }
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } } };
            setError(err.response?.data?.message ?? 'Could not update leave request.');
        } finally {
            setBusyLeaveId(null);
        }
    };

    const monthlyRows = attendance as MonthlyAttendanceRow[];
    const dailyRows = attendance as DailyAttendanceRow[];

    const downloadCsv = (targetView: 'monthly' | 'daily') => {
        const params = new URLSearchParams({
            view: targetView,
            format: 'csv',
        });

        if (targetView === 'monthly') {
            params.set('year', String(year));
            params.set('month', String(month));
        } else {
            params.set('date', date);
        }

        window.location.href = `/admin/rider-attendance/export?${params.toString()}`;
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Rider Attendance" />
            <div className="flex flex-col gap-6 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <CalendarDays className="h-8 w-8 text-emerald-700" />
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Rider Attendance</h1>
                            <p className="text-sm text-muted-foreground">
                                Daily and monthly attendance from rider check-in/out and breaks. Effective hours = online − break.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {view === 'monthly' ? (
                            <Button type="button" variant="outline" onClick={() => downloadCsv('monthly')}>
                                <FileDown className="mr-2 h-4 w-4" />
                                Monthly CSV
                            </Button>
                        ) : (
                            <Button type="button" variant="outline" onClick={() => downloadCsv('daily')}>
                                <FileDown className="mr-2 h-4 w-4" />
                                Daily CSV
                            </Button>
                        )}
                    </div>
                </div>

                {message && (
                    <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                        {message}
                    </div>
                )}
                {error && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        {error}
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex rounded-lg border bg-muted/40 p-1">
                        <Button
                            type="button"
                            size="sm"
                            variant={view === 'daily' ? 'default' : 'ghost'}
                            onClick={() => loadDaily(date)}
                        >
                            Daily
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant={view === 'monthly' ? 'default' : 'ghost'}
                            onClick={() => loadMonthly(year, month)}
                        >
                            Monthly
                        </Button>
                    </div>

                    {view === 'monthly' ? (
                        <div className="flex items-center gap-3">
                            <Button variant="outline" size="sm" onClick={() => shiftMonth(-1)}>&lt;</Button>
                            <span className="min-w-40 text-center text-sm font-semibold">
                                {monthNames[month - 1]} {year}
                            </span>
                            <Button variant="outline" size="sm" onClick={() => shiftMonth(1)}>&gt;</Button>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center gap-3">
                            <Button variant="outline" size="sm" onClick={() => shiftDay(-1)}>&lt;</Button>
                            <div className="min-w-[220px] text-center text-sm font-semibold">
                                {formatDisplayDate(date)}
                            </div>
                            <Button variant="outline" size="sm" onClick={() => shiftDay(1)}>&gt;</Button>
                            <Input
                                type="date"
                                value={date}
                                onChange={(e) => loadDaily(e.target.value)}
                                className="w-[160px]"
                            />
                        </div>
                    )}
                </div>

                <Tabs defaultValue="attendance">
                    <TabsList>
                        <TabsTrigger value="attendance">
                            {view === 'daily' ? 'Daily attendance' : 'Monthly attendance'}
                        </TabsTrigger>
                        <TabsTrigger value="leave">
                            Leave requests
                            <Badge variant="secondary" className="ml-2">{leaveRequests.length}</Badge>
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="attendance">
                        <Card>
                            <CardHeader>
                                <CardTitle>
                                    {view === 'daily' ? 'Daily rider summary' : 'Monthly rider summary'}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {attendance.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No attendance data found.</p>
                                ) : view === 'monthly' ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Rider</TableHead>
                                                <TableHead>Present days</TableHead>
                                                <TableHead>Leave days</TableHead>
                                                <TableHead>Online</TableHead>
                                                <TableHead>Break</TableHead>
                                                <TableHead>Effective</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {monthlyRows.map((row) => (
                                                <TableRow key={row.rider_id}>
                                                    <TableCell>
                                                        <div className="font-medium">{row.rider_name}</div>
                                                        {row.rider_phone && (
                                                            <div className="text-xs text-muted-foreground">{row.rider_phone}</div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>{row.present_days}</TableCell>
                                                    <TableCell>{row.leave_days}</TableCell>
                                                    <TableCell>{formatHours(row.work_seconds)}</TableCell>
                                                    <TableCell>{formatHours(row.break_seconds)}</TableCell>
                                                    <TableCell>{formatHours(row.effective_seconds)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Rider</TableHead>
                                                <TableHead>Leave</TableHead>
                                                <TableHead>Check-in</TableHead>
                                                <TableHead>Check-out</TableHead>
                                                <TableHead>Online</TableHead>
                                                <TableHead>Break</TableHead>
                                                <TableHead>Effective</TableHead>
                                                <TableHead>Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {dailyRows.map((row) => (
                                                <TableRow key={row.rider_id}>
                                                    <TableCell>
                                                        <div className="font-medium">{row.rider_name}</div>
                                                        {row.rider_phone && (
                                                            <div className="text-xs text-muted-foreground">{row.rider_phone}</div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        {row.is_leave ? (
                                                            <Badge variant="outline" className="text-amber-700">Leave</Badge>
                                                        ) : '—'}
                                                    </TableCell>
                                                    <TableCell>{formatTime(row.check_in_at)}</TableCell>
                                                    <TableCell>{formatTime(row.check_out_at)}</TableCell>
                                                    <TableCell>{formatHours(row.work_seconds)}</TableCell>
                                                    <TableCell>{formatHours(row.break_seconds)}</TableCell>
                                                    <TableCell>{formatHours(row.effective_seconds)}</TableCell>
                                                    <TableCell className="capitalize">
                                                        {row.has_session ? (row.status?.replaceAll('_', ' ') ?? '—') : '—'}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="leave">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    Pending leave
                                    <Badge variant="secondary">{leaveRequests.length}</Badge>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {leaveRequests.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No pending leave requests.</p>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Rider</TableHead>
                                                <TableHead>Type</TableHead>
                                                <TableHead>Dates</TableHead>
                                                <TableHead>Reason</TableHead>
                                                <TableHead className="text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {leaveRequests.map((leave) => (
                                                <TableRow key={leave.id}>
                                                    <TableCell>
                                                        <div className="font-medium">{leave.rider_name}</div>
                                                        {leave.rider_phone && (
                                                            <div className="text-xs text-muted-foreground">{leave.rider_phone}</div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="capitalize">{leave.leave_type}</TableCell>
                                                    <TableCell>
                                                        {leave.start_date} → {leave.end_date}
                                                    </TableCell>
                                                    <TableCell className="max-w-xs truncate">{leave.reason || '—'}</TableCell>
                                                    <TableCell className="text-right space-x-2">
                                                        <Button
                                                            size="sm"
                                                            disabled={busyLeaveId === leave.id}
                                                            onClick={() => reviewLeave(leave.id, 'approved')}
                                                        >
                                                            Approve
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={busyLeaveId === leave.id}
                                                            onClick={() => reviewLeave(leave.id, 'rejected')}
                                                        >
                                                            Reject
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </AppLayout>
    );
}
