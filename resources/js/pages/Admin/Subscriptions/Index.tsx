import AppLayout from '@/layouts/app-layout';
import { Head, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, XCircle, Clock, Ban, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import { useState } from 'react';
import { Link } from '@inertiajs/react';

interface SubscriptionPlan {
    id: number;
    name: string;
}

interface Subscription {
    id: number;
    store_id: number;
    store_name: string;
    plan: SubscriptionPlan | null;
    start_date: string;
    end_date: string;
    status: 'trial' | 'active' | 'expired' | 'cancelled' | 'suspended';
    payment_method: string;
    amount_paid: number;
    created_at: string;
}

interface Props {
    subscriptions: Subscription[];
}

export default function Index({ subscriptions }: Props) {
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const filteredSubscriptions = subscriptions.filter((sub) => {
        const planName = sub.plan ? sub.plan.name : 'Trial';
        const matchesSearch =
            planName.toLowerCase().includes(search.toLowerCase()) ||
            sub.status.toLowerCase().includes(search.toLowerCase()) ||
            (sub.store_name ?? '').toLowerCase().includes(search.toLowerCase());

        const matchesStatus = statusFilter === 'all' || sub.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'active':
                return <CheckCircle className="h-4 w-4 text-green-600" />;
            case 'trial':
                return <Clock className="h-4 w-4 text-blue-600" />;
            case 'expired':
                return <XCircle className="h-4 w-4 text-red-600" />;
            case 'suspended':
                return <Ban className="h-4 w-4 text-yellow-600" />;
            default:
                return <XCircle className="h-4 w-4 text-gray-600" />;
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active':
                return 'bg-green-100 text-green-800';
            case 'trial':
                return 'bg-blue-100 text-blue-800';
            case 'expired':
                return 'bg-red-100 text-red-800';
            case 'cancelled':
                return 'bg-gray-100 text-gray-800';
            case 'suspended':
                return 'bg-yellow-100 text-yellow-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    const handleActivate = (id: number) => {
        if (confirm('Are you sure you want to manually activate this subscription?')) {
            router.post(`/admin/subscriptions/${id}/activate`);
        }
    };

    const handleSuspend = (id: number) => {
        if (confirm('Are you sure you want to suspend this subscription?')) {
            router.post(`/admin/subscriptions/${id}/suspend`);
        }
    };

    const handleCancel = (id: number) => {
        if (confirm('Are you sure you want to cancel this subscription? This action cannot be undone.')) {
            router.post(`/admin/subscriptions/${id}/cancel`);
        }
    };

    return (
        <AppLayout>
            <Head title="All Subscriptions" />

            <div className="py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="mb-6">
                        <h2 className="text-2xl font-bold">All Subscriptions</h2>
                        <p className="mt-1 text-sm text-muted-foreground">All subscriptions across every store</p>

                        <Card>
                            <CardHeader>
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                                    <div>
                                        <CardTitle>Subscription Management</CardTitle>
                                        <CardDescription>{subscriptions.length} total subscription{subscriptions.length !== 1 ? 's' : ''} across all stores</CardDescription>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                                        <Input
                                            placeholder="Search by plan or status..."
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            className="w-full sm:w-64"
                                        />
                                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                                            <SelectTrigger className="w-full sm:w-40">
                                                <SelectValue placeholder="Filter by status" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All Status</SelectItem>
                                                <SelectItem value="trial">Trial</SelectItem>
                                                <SelectItem value="active">Active</SelectItem>
                                                <SelectItem value="expired">Expired</SelectItem>
                                                <SelectItem value="suspended">Suspended</SelectItem>
                                                <SelectItem value="cancelled">Cancelled</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {filteredSubscriptions.length === 0 ? (
                                    <div className="text-center py-12">
                                        <p className="text-gray-500">No subscriptions found</p>
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Store</TableHead>
                                                <TableHead>Plan</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>Start Date</TableHead>
                                                <TableHead>End Date</TableHead>
                                                <TableHead>Amount</TableHead>
                                                <TableHead className="text-right">Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredSubscriptions.map((subscription) => (
                                                <TableRow key={subscription.id}>
                                                    <TableCell>
                                                        <span className="font-medium">{subscription.store_name}</span>
                                                        <br />
                                                        <span className="text-xs text-muted-foreground">ID #{subscription.store_id}</span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <span className="font-medium">
                                                            {subscription.plan ? subscription.plan.name : 'Trial Plan'}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge className={getStatusColor(subscription.status)}>
                                                            <span className="flex items-center gap-1">
                                                                {getStatusIcon(subscription.status)}
                                                                {subscription.status.toUpperCase()}
                                                            </span>
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        {format(new Date(subscription.start_date), 'MMM dd, yyyy')}
                                                    </TableCell>
                                                    <TableCell>
                                                        {format(new Date(subscription.end_date), 'MMM dd, yyyy')}
                                                    </TableCell>
                                                    <TableCell>
                                                        ₹{subscription.amount_paid.toLocaleString('en-IN')}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-2">
                                                            <Link
                                                                href={`/admin/subscribe?store_id=${subscription.store_id}`}
                                                            >
                                                                <Button size="sm" variant="outline" title="Subscribe / Renew">
                                                                    <CreditCard className="h-4 w-4 mr-1" />
                                                                    {subscription.status === 'active' || subscription.status === 'trial'
                                                                        ? 'Renew'
                                                                        : 'Subscribe'}
                                                                </Button>
                                                            </Link>
                                                            {(subscription.status === 'expired' || subscription.status === 'suspended') && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() => handleActivate(subscription.id)}
                                                                >
                                                                    Activate
                                                                </Button>
                                                            )}
                                                            {subscription.status === 'active' && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() => handleSuspend(subscription.id)}
                                                                >
                                                                    Suspend
                                                                </Button>
                                                            )}
                                                            {subscription.status !== 'cancelled' && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    className="text-red-600 hover:bg-red-50"
                                                                    onClick={() => handleCancel(subscription.id)}
                                                                >
                                                                    Cancel
                                                                </Button>
                                                            )}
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
                </div>
            </div>
        </AppLayout>
    );
}
