import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import DealTable from '@/components/admin/deals/DealTable';
import DealFormDialog from '@/components/admin/deals/DealFormDialog';
import { Tag, Plus, CheckCircle, Clock, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import type { BreadcrumbItem } from '@/types';

interface Deal {
    id: number;
    title: string;
    description: string | null;
    badge_label: string | null;
    bg_color: string;
    type: 'percentage' | 'fixed' | 'flat_price' | 'buy_x_get_y';
    value: number;
    buy_qty: number;
    get_qty: number;
    scope: 'product' | 'category' | 'bundle';
    priority: number;
    is_active: boolean;
    starts_at: string | null;
    ends_at: string | null;
    image: string | null;
    image_url: string | null;
    product_ids: number[];
    category_ids: number[];
    product_count: number;
    category_count: number;
    created_at: string;
}

interface DealsIndexProps {
    deals: {
        data: Deal[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    stats: {
        total: number;
        active: number;
        expired: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Deals', href: '/admin/deals' },
];

export default function DealsIndex({ deals: dealsProp, stats: statsProp }: DealsIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
    const [dealList, setDealList] = useState<Deal[]>(dealsProp.data);
    const [stats, setStats] = useState(statsProp);

    useEffect(() => {
        setDealList(dealsProp.data);
        setStats(statsProp);
    }, [dealsProp.data, statsProp]);

    const handleCreate = () => {
        setEditingDeal(null);
        setFormOpen(true);
    };

    const handleEdit = (deal: Deal) => {
        setEditingDeal(deal);
        setFormOpen(true);
    };

    const handleSuccess = (deal: Deal, isNew: boolean) => {
        if (isNew) {
            setDealList(prev => [deal, ...prev]);
            setStats(prev => ({ ...prev, total: prev.total + 1, active: prev.active + (deal.is_active ? 1 : 0) }));
        } else {
            setDealList(prev => prev.map(d => d.id === deal.id ? deal : d));
        }
    };

    const handleDelete = (id: number) => {
        const deleted = dealList.find(d => d.id === id);
        setDealList(prev => prev.filter(d => d.id !== id));
        setStats(prev => ({
            ...prev,
            total: prev.total - 1,
            active: prev.active - (deleted?.is_active ? 1 : 0),
        }));
    };

    const handleToggle = (id: number, isActive: boolean) => {
        setDealList(prev => prev.map(d => d.id === id ? { ...d, is_active: isActive } : d));
        setStats(prev => ({
            ...prev,
            active: prev.active + (isActive ? 1 : -1),
        }));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Deals" />

            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Deals</h1>
                        <p className="text-muted-foreground mt-1">
                            Create and manage discounts, promotions, and special offers.
                        </p>
                    </div>
                    <Button onClick={handleCreate} className="shrink-0">
                        <Plus className="mr-2 h-4 w-4" />
                        Create Deal
                    </Button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">Total Deals</CardTitle>
                            <Tag className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <p className="text-2xl font-bold">{stats.total}</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">Active</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-500" />
                        </CardHeader>
                        <CardContent>
                            <p className="text-2xl font-bold text-green-600">{stats.active}</p>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">Expired</CardTitle>
                            <XCircle className="h-4 w-4 text-red-400" />
                        </CardHeader>
                        <CardContent>
                            <p className="text-2xl font-bold text-red-500">{stats.expired}</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Table */}
                <DealTable
                    deals={dealList}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onToggle={handleToggle}
                />
            </div>

            <DealFormDialog
                open={formOpen}
                onOpenChange={setFormOpen}
                deal={editingDeal}
                onSuccess={handleSuccess}
            />
        </AppLayout>
    );
}
