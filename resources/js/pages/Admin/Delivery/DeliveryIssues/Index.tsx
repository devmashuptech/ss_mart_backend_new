import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
import { useState } from 'react';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

interface DeliveryIssue {
    id: number;
    order_id: number;
    order_no?: string | null;
    order_status?: string | null;
    order_total: number;
    payment_method?: string | null;
    assignment_id: number;
    rider_id: number;
    rider_name?: string | null;
    rider_phone?: string | null;
    reason_code: string;
    reason_label: string;
    notes?: string | null;
    assignment_status_at_report: string;
    goods_with_rider: boolean;
    created_at?: string | null;
}

interface DeliveryIssuesProps {
    issues: DeliveryIssue[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Delivery Issues', href: '/admin/delivery-issues' },
];

export default function DeliveryIssuesIndex({ issues: initialIssues }: DeliveryIssuesProps) {
    const [issues, setIssues] = useState(initialIssues);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const refresh = async () => {
        const res = await axios.get('/admin/delivery-issues/list');
        setIssues(res.data?.data ?? []);
    };

    const resolve = async (id: number, action: 'cancel_order' | 'reassign' | 'returned_to_store') => {
        setBusyId(id);
        setMessage(null);
        setError(null);
        try {
            const res = await axios.post(`/admin/delivery-issues/${id}/resolve`, { action });
            setMessage(res.data?.message ?? 'Issue resolved.');
            await refresh();
            router.reload({ only: ['issues'] });
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } } };
            setError(err.response?.data?.message ?? 'Could not resolve this issue.');
        } finally {
            setBusyId(null);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Delivery Issues" />
            <div className="flex flex-col gap-6 p-4">
                <div className="flex items-center gap-3">
                    <AlertTriangle className="h-8 w-8 text-amber-600" />
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Delivery Issues</h1>
                        <p className="text-sm text-muted-foreground">
                            Rider-reported problems after pickup. Resolve by cancelling, reassigning, or confirming return to store.
                        </p>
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

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            Pending issues
                            <Badge variant="secondary">{issues.length}</Badge>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {issues.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No pending delivery issues.</p>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Order</TableHead>
                                        <TableHead>Rider</TableHead>
                                        <TableHead>Reason</TableHead>
                                        <TableHead>Stage</TableHead>
                                        <TableHead>Reported</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {issues.map((issue) => (
                                        <TableRow key={issue.id}>
                                            <TableCell>
                                                <div className="font-medium">#{issue.order_no ?? issue.order_id}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {issue.order_status} · ₹{issue.order_total.toFixed(0)}
                                                    {issue.goods_with_rider ? ' · goods with rider' : ''}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div>{issue.rider_name ?? '—'}</div>
                                                <div className="text-xs text-muted-foreground">{issue.rider_phone}</div>
                                            </TableCell>
                                            <TableCell>
                                                <div>{issue.reason_label}</div>
                                                {issue.notes && (
                                                    <div className="mt-1 text-xs text-muted-foreground">{issue.notes}</div>
                                                )}
                                            </TableCell>
                                            <TableCell>{issue.assignment_status_at_report.replaceAll('_', ' ')}</TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {issue.created_at
                                                    ? new Date(issue.created_at).toLocaleString()
                                                    : '—'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex flex-wrap justify-end gap-2">
                                                    {issue.goods_with_rider && (
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            disabled={busyId === issue.id}
                                                            onClick={() => resolve(issue.id, 'returned_to_store')}
                                                        >
                                                            Returned
                                                        </Button>
                                                    )}
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={busyId === issue.id}
                                                        onClick={() => resolve(issue.id, 'reassign')}
                                                    >
                                                        Reassign
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="destructive"
                                                        disabled={busyId === issue.id}
                                                        onClick={() => resolve(issue.id, 'cancel_order')}
                                                    >
                                                        Cancel order
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
