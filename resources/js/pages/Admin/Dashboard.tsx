import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';

export default function AdminDashboard() {
    return (
        <AppLayout>
            <Head title="Dashboard" />

            <div className="space-y-6">
                <div>
                    <h1 className="text-2xl font-bold">Admin Dashboard</h1>
                    <p className="text-muted-foreground mt-2">
                        Welcome to the admin panel. Manage your ecommerce store from here.
                    </p>
                </div>

                {/* Placeholder content */}
                <div className="grid grid-cols-1 gap-6">
                    <div className="bg-card rounded-lg border p-6">
                        <h2 className="text-lg font-semibold mb-2">Overview</h2>
                        <p className="text-muted-foreground">
                            Dashboard content will be added here.
                        </p>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
