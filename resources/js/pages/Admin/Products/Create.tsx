import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import ProductFormPage from '@/components/admin/products/ProductFormPage';
import type { BreadcrumbItem } from '@/types';

interface Category { id: number; catname: string }
interface Subcategory { id: number; cat_id: number; name: string }
interface Brand { id: number; name: string }
interface GstRate { id: number; name: string; rate: number; cgst: number; sgst: number; igst: number }

interface ProductCreateProps {
    categories: Category[];
    subcategories: Subcategory[];
    brands: Brand[];
    gstRates: GstRate[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Products', href: '/admin/products' },
    { title: 'Create Product', href: '/admin/products/create' },
];

export default function ProductCreate({ categories, subcategories, brands, gstRates }: ProductCreateProps) {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Product" />
            <ProductFormPage
                categories={categories}
                subcategories={subcategories}
                brands={brands}
                gstRates={gstRates}
            />
        </AppLayout>
    );
}

