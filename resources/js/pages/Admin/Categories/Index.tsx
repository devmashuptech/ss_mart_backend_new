import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import CategoriesTable from '@/components/admin/categories/CategoriesTable';
import CategoryFormDialog from '@/components/admin/categories/CategoryFormDialog';
import { FolderTree, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import type { BreadcrumbItem } from '@/types';

interface Category {
    id: number;
    catname: string;
    catimg: string;
}

interface CategoriesIndexProps {
    categories: {
        data: Category[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
    };
    stats: {
        total: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Categories', href: '/admin/categories' },
];
export default function CategoriesIndex({ categories, stats }: CategoriesIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<Category | null>(null);
    const [categoryList, setCategoryList] = useState<Category[]>(categories.data);
    const [totalCount, setTotalCount] = useState(stats.total);

    // Sync state with prop changes (for pagination, search, etc.)
    useEffect(() => {
        setCategoryList(categories.data);
        setTotalCount(stats.total);
    }, [categories.data, stats.total]);

    const handleCreate = () => {
        setEditingCategory(null);
        setFormOpen(true);
    };

    const handleEdit = (category: Category) => {
        setEditingCategory(category);
        setFormOpen(true);
    };

    const handleSuccess = (category: Category, isNew: boolean) => {
        if (isNew) {
            // Add new category to the list
            setCategoryList((prev) => [category, ...prev]);
            setTotalCount((prev) => prev + 1);
        } else {
            // Update existing category in the list
            setCategoryList((prev) =>
                prev.map((c) => (c.id === category.id ? category : c))
            );
        }
        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleRefresh = () => {
        router.reload();
    };

    return (
        <AppLayout
            breadcrumbs={breadcrumbs}
        >
            <Head title="Categories" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Categories</h1>
                        <p className="text-muted-foreground mt-2">
                            Manage product categories
                        </p>
                    </div>
                    <Button onClick={handleCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Category
                    </Button>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Total Categories
                            </CardTitle>
                            <FolderTree className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Categories Table */}
                <CategoriesTable
                    data={categoryList}
                    pagination={categories}
                    onEdit={handleEdit}
                    onRefresh={handleRefresh}
                />

                {/* Category Form Dialog */}
                <CategoryFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    category={editingCategory}
                    onSuccess={handleSuccess}
                />
            </div>
        </AppLayout>
    );
}
