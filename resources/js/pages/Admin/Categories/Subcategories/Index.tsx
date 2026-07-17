import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import SubcategoriesTable from '@/components/admin/categories/SubcategoriesTable';
import SubcategoryFormDialog from '@/components/admin/categories/SubcategoryFormDialog';
import { FolderTree, Plus, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import type { BreadcrumbItem } from '@/types';

interface Category {
    id: number;
    catname: string;
    catimg: string;
}

interface Subcategory {
    id: number;
    name: string;
    img: string;
    cat_id: number;
}

interface SubcategoriesIndexProps {
    category: Category;
    subcategories: {
        data: Subcategory[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    stats: {
        total: number;
    };
}

const getBreadcrumbs = (category: Category): BreadcrumbItem[] => [
    { title: 'Categories', href: '/admin/categories' },
    { title: category.catname, href: `/admin/categories/${category.id}/subcategories` },
];

export default function SubcategoriesIndex({ category, subcategories, stats }: SubcategoriesIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingSubcategory, setEditingSubcategory] = useState<Subcategory | null>(null);
    const [subcategoryList, setSubcategoryList] = useState<Subcategory[]>(subcategories.data);
    const [totalCount, setTotalCount] = useState(stats.total);

    // Sync state with prop changes (for pagination, search, etc.)
    useEffect(() => {
        setSubcategoryList(subcategories.data);
        setTotalCount(stats.total);
    }, [subcategories.data, stats.total]);

    const handleCreate = () => {
        setEditingSubcategory(null);
        setFormOpen(true);
    };

    const handleEdit = (subcategory: Subcategory) => {
        setEditingSubcategory(subcategory);
        setFormOpen(true);
    };

    const handleSuccess = (subcategory: Subcategory, isNew: boolean) => {
        if (isNew) {
            // Add new subcategory to the list
            setSubcategoryList((prev) => [subcategory, ...prev]);
            setTotalCount((prev) => prev + 1);
        } else {
            // Update existing subcategory in the list
            setSubcategoryList((prev) =>
                prev.map((s) => (s.id === subcategory.id ? subcategory : s))
            );
        }
        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleDelete = (subcategoryId: number) => {
        // Remove deleted subcategory from the list
        setSubcategoryList((prev) => prev.filter((s) => s.id !== subcategoryId));
        setTotalCount((prev) => prev - 1);
        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleRefresh = () => {
        router.reload();
    };

    const handleBack = () => {
        router.get('/admin/categories');
    };

    return (
        <AppLayout breadcrumbs={getBreadcrumbs(category)}>
            <Head title={`${category.catname} - Subcategories`} />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={handleBack}
                                className="h-8 w-8"
                            >
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                            <h1 className="text-3xl font-bold tracking-tight">
                                {category.catname} - Subcategories
                            </h1>
                        </div>
                        <p className="text-muted-foreground mt-2 ml-10">
                            Manage subcategories for {category.catname}
                        </p>
                    </div>
                    <Button onClick={handleCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Subcategory
                    </Button>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">
                                Total Subcategories
                            </CardTitle>
                            <FolderTree className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Subcategories Table */}
                <SubcategoriesTable
                    data={subcategoryList}
                    categoryId={category.id}
                    pagination={subcategories}
                    onEdit={handleEdit}
                    onRefresh={handleRefresh}
                    onDelete={handleDelete}
                />

                {/* Subcategory Form Dialog */}
                <SubcategoryFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    subcategory={editingSubcategory}
                    categoryId={category.id}
                    categoryName={category.catname}
                    onSuccess={handleSuccess}
                />
            </div>
        </AppLayout>
    );
}
