import { Link } from '@inertiajs/react';
import ProductCard from '@/components/ProductCard';
import { useLayoutSettings } from '@/lib/layout';

export interface Product {
    id: number;
    pname: string;
    pprice: string;
    sprice: string;
    pimg: string;
    discount: number;
    stock: string;
}

interface Props {
    title: string;
    products: Product[];
    wishlistIds?: number[];
    viewAllHref?: string;
    viewAllLabel?: string;
    bgClass?: string;
}

const smColMap: Record<string, string> = {
    '1': 'grid-cols-1',
    '2': 'grid-cols-2',
    '3': 'grid-cols-3',
    '4': 'grid-cols-4',
    '5': 'grid-cols-5',
    '6': 'grid-cols-6',
};
const mdColMap: Record<string, string> = {
    '1': 'md:grid-cols-1',
    '2': 'md:grid-cols-2',
    '3': 'md:grid-cols-3',
    '4': 'md:grid-cols-4',
    '5': 'md:grid-cols-5',
    '6': 'md:grid-cols-6',
};
const lgColMap: Record<string, string> = {
    '1': 'lg:grid-cols-1',
    '2': 'lg:grid-cols-2',
    '3': 'lg:grid-cols-3',
    '4': 'lg:grid-cols-4',
    '5': 'lg:grid-cols-5',
    '6': 'lg:grid-cols-6',
};

/**
 * Generic reusable product grid section with a heading and optional "View All" link.
 * Used for Featured Products, Popular Products, search results, category pages, etc.
 */
export default function ProductSection({
    title,
    products,
    wishlistIds = [],
    viewAllHref,
    viewAllLabel = 'View All →',
    bgClass = '',
}: Props) {
    if (products.length === 0) return null;

    const { containerClass, productsPerRowSm, productsPerRowMd, productsPerRowLg } = useLayoutSettings();

    const gridClass = [
        smColMap[productsPerRowSm] ?? 'grid-cols-2',
        mdColMap[productsPerRowMd] ?? 'md:grid-cols-3',
        lgColMap[productsPerRowLg] ?? 'lg:grid-cols-4',
    ].join(' ');

    return (
        <section className={`py-12 ${bgClass}`}>
            <div className={containerClass}>
                <div className="flex justify-between items-center mb-8">
                    <h2 className="text-3xl font-bold text-foreground">{title}</h2>
                    {viewAllHref && (
                        <Link
                            href={viewAllHref}
                            className="text-primary hover:text-primary/80 hover:underline text-sm font-medium"
                        >
                            {viewAllLabel}
                        </Link>
                    )}
                </div>
                <div className={`grid ${gridClass} gap-6`}>
                    {products.map((product) => (
                        <ProductCard
                            key={product.id}
                            product={product}
                            isWishlisted={wishlistIds.includes(product.id)}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}
