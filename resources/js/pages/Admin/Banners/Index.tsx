import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import BannerTable from '@/components/admin/banners/BannerTable';
import BannerFormDialog from '@/components/admin/banners/BannerFormDialog';
import { Image, Plus, CheckCircle, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import type { BreadcrumbItem } from '@/types';

interface Banner {
    id: number;
    title: string | null;
    image: string;
    link: string | null;
    status: number;
    created_at: string;
}

interface BannersIndexProps {
    banners: {
        data: Banner[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    stats: {
        total: number;
        active: number;
        inactive: number;
    };
}

const getBreadcrumbs = (): BreadcrumbItem[] => [{ title: 'Banners', href: '/admin/banners' }];

export default function BannersIndex({ banners, stats }: BannersIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
    const [bannerList, setBannerList] = useState<Banner[]>(banners.data);
    const [totalCount, setTotalCount] = useState(stats.total);
    const [activeCount, setActiveCount] = useState(stats.active);
    const [inactiveCount, setInactiveCount] = useState(stats.inactive);

    // Sync state with prop changes (for pagination, search, etc.)
    useEffect(() => {
        setBannerList(banners.data);
        setTotalCount(stats.total);
        setActiveCount(stats.active);
        setInactiveCount(stats.inactive);
    }, [banners.data, stats.total, stats.active, stats.inactive]);

    const handleCreate = () => {
        setEditingBanner(null);
        setFormOpen(true);
    };

    const handleEdit = (banner: Banner) => {
        setEditingBanner(banner);
        setFormOpen(true);
    };

    const handleSuccess = (banner: Banner, isNew: boolean) => {
        if (isNew) {
            // Add new banner to the list
            setBannerList((prev) => [banner, ...prev]);
            setTotalCount((prev) => prev + 1);
            if (banner.status === 1) {
                setActiveCount((prev) => prev + 1);
            } else {
                setInactiveCount((prev) => prev + 1);
            }
        } else {
            // Update existing banner in the list
            setBannerList((prev) => {
                const oldBanner = prev.find((b) => b.id === banner.id);
                // Update counts if status changed
                if (oldBanner && oldBanner.status !== banner.status) {
                    if (banner.status === 1) {
                        setActiveCount((prevActive) => prevActive + 1);
                        setInactiveCount((prevInactive) => prevInactive - 1);
                    } else {
                        setActiveCount((prevActive) => prevActive - 1);
                        setInactiveCount((prevInactive) => prevInactive + 1);
                    }
                }
                return prev.map((b) => (b.id === banner.id ? banner : b));
            });
        }
        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleDelete = (bannerId: number) => {
        // Find the banner to check its status
        const deletedBanner = bannerList.find((b) => b.id === bannerId);

        // Remove deleted banner from the list
        setBannerList((prev) => prev.filter((b) => b.id !== bannerId));
        setTotalCount((prev) => prev - 1);

        // Update status counts
        if (deletedBanner) {
            if (deletedBanner.status === 1) {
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
            <Head title="Banners" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Banners</h1>
                        <p className="text-muted-foreground mt-2">
                            Manage promotional banners for your store
                        </p>
                    </div>
                    <Button onClick={handleCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Banner
                    </Button>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Banners</CardTitle>
                            <Image className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active Banners</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{activeCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Inactive Banners</CardTitle>
                            <XCircle className="h-4 w-4 text-gray-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{inactiveCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Banners Table */}
                <BannerTable
                    data={bannerList}
                    pagination={banners}
                    onEdit={handleEdit}
                    onRefresh={handleRefresh}
                    onDelete={handleDelete}
                />

                {/* Banner Form Dialog */}
                <BannerFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    banner={editingBanner}
                    onSuccess={handleSuccess}
                />
            </div>
        </AppLayout>
    );
}
