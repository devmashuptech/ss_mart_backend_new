import AppLayout from '@/layouts/app-layout';
import StoreUserTable from '@/components/admin/store-users/StoreUserTable';
import { Head } from '@inertiajs/react';
import { ShieldCheck, Truck, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface StoreUser {
    id: number;
    name: string;
    email: string | null;
    phone: string;
    country_code: string;
    role: 'admin' | 'deliver_boy';
    is_active: number;
    phone_verified_at: string | null;
    created_at: string;
}

interface StoreUsersIndexProps {
    users: {
        data: StoreUser[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    stats: {
        total: number;
        admins: number;
        deliver_boys: number;
    };
}

export default function StoreUsersIndex({
    users = {
        data: [],
        current_page: 1,
        last_page: 1,
        per_page: 10,
        total: 0,
        from: 0,
        to: 0,
    },
    stats = { total: 0, admins: 0, deliver_boys: 0 },
}: StoreUsersIndexProps) {
    return (
        <AppLayout>
            <Head title="Store Users" />

            <div className="space-y-6">
                {/* Header */}
                <div>
                    <h1 className="text-3xl font-bold">Store Users</h1>
                    <p className="text-muted-foreground mt-1">
                        Manage admin and delivery boy accounts for your store
                    </p>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-6 md:grid-cols-3">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Total Store Users</CardTitle>
                            <Users className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.total}</div>
                            <p className="text-xs text-muted-foreground mt-1">Admins + Delivery Boys</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Admins</CardTitle>
                            <ShieldCheck className="h-4 w-4 text-purple-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-purple-600">{stats.admins}</div>
                            <p className="text-xs text-muted-foreground mt-1">Admin role users</p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium">Delivery Boys</CardTitle>
                            <Truck className="h-4 w-4 text-blue-500" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-blue-500">{stats.deliver_boys}</div>
                            <p className="text-xs text-muted-foreground mt-1">Delivery staff accounts</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Table */}
                <StoreUserTable
                    data={users.data}
                    pagination={{
                        current_page: users.current_page,
                        last_page: users.last_page,
                        per_page: users.per_page,
                        total: users.total,
                        from: users.from,
                        to: users.to,
                    }}
                />
            </div>
        </AppLayout>
    );
}
