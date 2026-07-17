import { Link } from '@inertiajs/react';
import { Star } from 'lucide-react';
import FeaturedProductCard from '@/components/FeaturedProductCard';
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
    pgms?: string;
    unit?: string;
    tax_percentage?: number | string;
    is_weight_based?: number | boolean;
    weight_unit?: string;
    price_per_unit?: string | number;
}

interface Props {
    products: Product[];
    wishlistIds?: number[];
    viewAllHref?: string;
}

const smColMap: Record<string, string> = { '1': 'grid-cols-1', '2': 'grid-cols-2', '3': 'grid-cols-3', '4': 'grid-cols-4', '5': 'grid-cols-5', '6': 'grid-cols-6' };
const mdColMap: Record<string, string> = { '1': 'md:grid-cols-1', '2': 'md:grid-cols-2', '3': 'md:grid-cols-3', '4': 'md:grid-cols-4', '5': 'md:grid-cols-5', '6': 'md:grid-cols-6' };
const lgColMap: Record<string, string> = { '1': 'lg:grid-cols-1', '2': 'lg:grid-cols-2', '3': 'lg:grid-cols-3', '4': 'lg:grid-cols-4', '5': 'lg:grid-cols-5', '6': 'lg:grid-cols-6' };

export default function FeaturedProductSection({ products, wishlistIds = [], viewAllHref }: Props) {
    if (products.length === 0) return null;

    const { containerClass, featuredProductsLayout, productsPerRowSm, productsPerRowMd, productsPerRowLg } = useLayoutSettings();
    const isVertical = featuredProductsLayout === 'vertical';
    const verticalGridClass = [
        smColMap[productsPerRowSm] ?? 'grid-cols-2',
        mdColMap[productsPerRowMd] ?? 'md:grid-cols-3',
        lgColMap[productsPerRowLg] ?? 'lg:grid-cols-4',
    ].join(' ');

    return (
        <section className="py-8 bg-gradient-to-b from-primary/5 to-transparent dark:from-primary/10">
            <div className={containerClass}>
                {/* Section header */}
                <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary p-2 rounded-lg shadow-sm shadow-primary/30">
                            <Star className="h-4 w-4 text-primary-foreground fill-current" />
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold text-primary uppercase tracking-widest mb-0">
                                Hand-picked
                            </p>
                            <h2 className="text-2xl font-extrabold text-foreground leading-none">
                                Featured Products
                            </h2>
                        </div>
                    </div>
                    {viewAllHref && (
                        <Link
                            href={viewAllHref}
                            className="text-sm font-semibold text-primary hover:text-primary/80 hover:underline underline-offset-4 transition"
                        >
                            View All →
                        </Link>
                    )}
                </div>

                {isVertical ? (
                    <div className={`grid ${verticalGridClass} gap-3`}>
                        {products.map((product) => (
                            <ProductCard
                                key={product.id}
                                product={product}
                                isWishlisted={wishlistIds.includes(product.id)}
                            />
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {products.map((product) => (
                            <FeaturedProductCard
                                key={product.id}
                                product={product}
                                isWishlisted={wishlistIds.includes(product.id)}
                            />
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
