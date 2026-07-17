import React from 'react';
import { Head, Link } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import BannerCarousel from '../components/BannerCarousel';
import ProductCard from '../components/ProductCard';
import { ChevronRight } from 'lucide-react';

interface Banner {
    id: number;
    image: string;
    title: string | null;
    link: string | null;
}

interface Category {
    id: number;
    catname: string;
    catimg: string;
}

interface Subcategory {
    id: number;
    cat_id: number;
    name: string;
    img: string;
}

interface Product {
    id: number;
    pname: string;
    sname: string;
    pprice: string;
    sprice: string;
    pimg: string;
    pgms: string;
    unit?: string;
    discount: number;
    stock: string;
}

interface ShowProps {
    category: Category;
    subcategory?: Subcategory;
    subcategories: Subcategory[];
    products: Product[];
    cartCount: number;
    banners: Banner[];
    wishlistIds?: number[];
}

export default function Show({ category, subcategory, subcategories, products, cartCount, banners, wishlistIds = [] }: ShowProps) {
    return (
        <>
            <Head title={subcategory ? `${subcategory.name} - ${category.catname}` : category.catname} />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                {/* Banner */}
                {banners && banners.length > 0 && (
                    <BannerCarousel banners={banners} />
                )}

                <main className="flex-grow">
                    {/* Breadcrumb */}
                    <div className="bg-card border-b shadow-sm">
                        <div className="container mx-auto px-4 py-3">
                            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                                <Link href="/" className="hover:text-primary">
                                    Home
                                </Link>
                                <ChevronRight className="h-4 w-4" />
                                <Link href={`/category/${category.id}`} className="hover:text-primary">
                                    {category.catname}
                                </Link>
                                {subcategory && (
                                    <>
                                        <ChevronRight className="h-4 w-4" />
                                        <span className="text-foreground font-medium">{subcategory.name}</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="container mx-auto px-4 py-8">
                        {/* Category Header with Image */}
                        <div className="mb-8">
                            <div className="flex items-start gap-6">
                                {/* Category/Subcategory Image */}
                                <div className="flex-shrink-0">
                                    <img
                                        src={subcategory ? subcategory.img : category.catimg}
                                        alt={subcategory ? subcategory.name : category.catname}
                                        className="w-32 h-32 object-cover rounded-lg shadow-md"
                                    />
                                </div>
                                {/* Category/Subcategory Info */}
                                <div className="flex-1">
                                    <h1 className="text-4xl font-bold text-foreground mb-2">
                                        {subcategory ? subcategory.name : category.catname}
                                    </h1>
                                    <p className="text-muted-foreground">
                                        {products.length} {products.length === 1 ? 'product' : 'products'} available
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                            {/* Sidebar - Subcategories Filter */}
                            <aside className="lg:col-span-1">
                                <div className="bg-card rounded-lg border border-card-border/60 shadow-sm p-6 sticky top-4">
                                    <h2 className="text-lg font-semibold mb-4">Subcategories</h2>
                                    <div className="space-y-2">
                                        <Link
                                            href={`/category/${category.id}`}
                                            className={`flex items-center gap-3 px-4 py-2 rounded-lg transition ${!subcategory
                                                ? 'bg-primary text-primary-foreground'
                                                : 'hover:bg-muted text-foreground'
                                                }`}
                                        >
                                            <img
                                                src={category.catimg}
                                                alt={category.catname}
                                                className="w-10 h-10 object-cover rounded"
                                            />
                                            <span>All Products</span>
                                        </Link>
                                        {subcategories.map((sub) => (
                                            <Link
                                                key={sub.id}
                                                href={`/category/${category.id}/subcategory/${sub.id}`}
                                                className={`flex items-center gap-3 px-4 py-2 rounded-lg transition ${subcategory?.id === sub.id
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'hover:bg-muted text-foreground'
                                                    }`}
                                            >
                                                <img
                                                    src={sub.img}
                                                    alt={sub.name}
                                                    className="w-10 h-10 object-cover rounded"
                                                />
                                                <span>{sub.name}</span>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            </aside>

                            {/* Products Grid */}
                            <div className="lg:col-span-3">
                                {products.length > 0 ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
                                        {products.map((product) => (
                                            <ProductCard
                                                key={product.id}
                                                product={product}
                                                isWishlisted={wishlistIds.includes(product.id)}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="bg-card rounded-lg shadow-sm p-12 text-center">
                                        <div className="mb-4">
                                            <svg
                                                className="mx-auto h-24 w-24 text-muted-foreground"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={1}
                                                    d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                                                />
                                            </svg>
                                        </div>
                                        <h3 className="text-xl font-semibold text-foreground mb-2">
                                            No Products Found
                                        </h3>
                                        <p className="text-muted-foreground mb-6">
                                            There are currently no products in this {subcategory ? 'subcategory' : 'category'}.
                                        </p>
                                        <Link
                                            href="/"
                                            className="inline-block bg-primary text-primary-foreground px-6 py-3 rounded-lg hover:bg-primary/90 transition"
                                        >
                                            Continue Shopping
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </main>

                <Footer />
            </div>
        </>
    );
}
