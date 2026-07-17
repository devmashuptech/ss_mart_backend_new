import { Head, router } from '@inertiajs/react';
import { Star } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import FeaturedProductCard from '../components/FeaturedProductCard';
import ProductCard from '../components/ProductCard';
import AppDownloadBanner from '../components/AppDownloadBanner';
import { useLayoutSettings } from '@/lib/layout';

interface Product {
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

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    products: {
        data: Product[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        links: PaginationLink[];
    };
    cartCount: number;
    wishlistIds?: number[];
}

const smColMap: Record<string, string> = { '1': 'grid-cols-1', '2': 'grid-cols-2', '3': 'grid-cols-3', '4': 'grid-cols-4', '5': 'grid-cols-5', '6': 'grid-cols-6' };
const mdColMap: Record<string, string> = { '1': 'md:grid-cols-1', '2': 'md:grid-cols-2', '3': 'md:grid-cols-3', '4': 'md:grid-cols-4', '5': 'md:grid-cols-5', '6': 'md:grid-cols-6' };
const lgColMap: Record<string, string> = { '1': 'lg:grid-cols-1', '2': 'lg:grid-cols-2', '3': 'lg:grid-cols-3', '4': 'lg:grid-cols-4', '5': 'lg:grid-cols-5', '6': 'lg:grid-cols-6' };

export default function FeaturedProducts({ products, cartCount, wishlistIds = [] }: Props) {
    const { featuredProductsLayout, productsPerRowSm, productsPerRowMd, productsPerRowLg } = useLayoutSettings();
    const isVertical = featuredProductsLayout === 'vertical';
    const verticalGridClass = [
        smColMap[productsPerRowSm] ?? 'grid-cols-2',
        mdColMap[productsPerRowMd] ?? 'md:grid-cols-3',
        lgColMap[productsPerRowLg] ?? 'lg:grid-cols-4',
    ].join(' ');

    return (
        <>
            <Head title="Featured Products" />
            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    {/* Page header */}
                    <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-b">
                        <div className="container mx-auto px-4 py-8">
                            <div className="flex items-center gap-3">
                                <div className="bg-primary p-2.5 rounded-xl shadow-md shadow-primary/30">
                                    <Star className="h-5 w-5 text-primary-foreground fill-current" />
                                </div>
                                <div>
                                    <p className="text-xs font-semibold text-primary uppercase tracking-widest">
                                        Hand-picked
                                    </p>
                                    <h1 className="text-3xl font-extrabold text-foreground leading-tight">
                                        Featured Products
                                    </h1>
                                </div>
                            </div>
                            <p className="text-muted-foreground mt-2 ml-1">
                                {products.total} {products.total === 1 ? 'product' : 'products'} curated for you
                            </p>
                        </div>
                    </div>

                    <div className="container mx-auto px-4 py-8">
                        {products.data.length === 0 ? (
                            <div className="bg-card rounded-xl shadow-sm p-16 text-center">
                                <Star className="h-16 w-16 mx-auto text-muted-foreground/40 mb-4" />
                                <h3 className="text-xl font-semibold text-foreground mb-2">
                                    No featured products yet
                                </h3>
                                <p className="text-muted-foreground">
                                    Check back soon — we're curating the best picks for you.
                                </p>
                            </div>
                        ) : (
                            <>
                                {isVertical ? (
                                    <div className={`grid ${verticalGridClass} gap-4 mb-8`}>
                                        {products.data.map((product) => (
                                            <ProductCard
                                                key={product.id}
                                                product={product}
                                                isWishlisted={wishlistIds.includes(product.id)}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                                        {products.data.map((product) => (
                                            <FeaturedProductCard
                                                key={product.id}
                                                product={product}
                                                isWishlisted={wishlistIds.includes(product.id)}
                                            />
                                        ))}
                                    </div>
                                )}

                                {/* Pagination */}
                                {products.last_page > 1 && (
                                    <div className="flex justify-center items-center gap-2 flex-wrap">
                                        {products.links.map((link, index) => (
                                            <button
                                                key={index}
                                                onClick={() => { if (link.url) router.get(link.url); }}
                                                disabled={!link.url || link.active}
                                                className={`px-4 py-2 rounded-lg font-medium text-sm ${link.active
                                                    ? 'bg-primary text-primary-foreground'
                                                    : link.url
                                                        ? 'bg-card text-foreground hover:bg-muted border border-border'
                                                        : 'bg-muted text-muted-foreground cursor-not-allowed'
                                                    }`}
                                                dangerouslySetInnerHTML={{ __html: link.label }}
                                            />
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </main>

                <AppDownloadBanner />
                <Footer />
            </div>
        </>
    );
}
