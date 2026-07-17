import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import ProductCard from '../components/ProductCard';
import { Search, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import AppDownloadBanner from '../components/AppDownloadBanner';

interface Product {
    id: number;
    pname: string;
    pprice: string;
    sprice: string;
    pimg: string;
    discount: number;
    stock: string;
}

interface Category {
    id: number;
    catname: string;
}

interface Subcategory {
    id: number;
    sname: string;
    cid: number;
}

type RawSubcategory = {
    id?: number;
    sname?: string;
    name?: string;
    cid?: number;
    cat_id?: number;
    category_id?: number;
};

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface ProductsProps {
    products: {
        data: Product[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        links: PaginationLink[];
    };
    categories: Category[];
    subcategories: Subcategory[];
    filters: {
        search?: string;
        category?: string;
        subcategory?: string;
        sort?: string;
        min_price?: string;
        max_price?: string;
    };
    cartCount: number;
    wishlistIds?: number[];
}

export default function Products({
    products,
    categories,
    subcategories,
    filters,
    cartCount,
    wishlistIds = [],
}: ProductsProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [selectedCategory, setSelectedCategory] = useState(filters.category || '');
    const [selectedSubcategory, setSelectedSubcategory] = useState(filters.subcategory || '');
    const [sortBy, setSortBy] = useState(filters.sort || '');
    const [minPrice, setMinPrice] = useState(filters.min_price || '');
    const [maxPrice, setMaxPrice] = useState(filters.max_price || '');
    const [showFilters, setShowFilters] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters();
    };

    const applyFilters = () => {
        const params: any = {};
        if (search) params.search = search;
        if (selectedCategory) params.category = selectedCategory;
        if (selectedSubcategory) params.subcategory = selectedSubcategory;
        if (sortBy) params.sort = sortBy;
        if (minPrice) params.min_price = minPrice;
        if (maxPrice) params.max_price = maxPrice;

        router.get('/products', params, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const clearFilters = () => {
        setSearch('');
        setSelectedCategory('');
        setSelectedSubcategory('');
        setSortBy('');
        setMinPrice('');
        setMaxPrice('');
        router.get('/products');
    };

    const normalizedSubcategories: Subcategory[] = Array.isArray(subcategories)
        ? (subcategories as RawSubcategory[])
            .map((sub) => ({
                id: Number(sub?.id),
                sname: String(sub?.sname ?? sub?.name ?? ''),
                cid: Number(sub?.cid ?? sub?.cat_id ?? sub?.category_id),
            }))
            .filter((sub) => Number.isFinite(sub.id) && Boolean(sub.sname) && Number.isFinite(sub.cid))
        : [];

    const filteredSubcategories = selectedCategory
        ? normalizedSubcategories.filter((sub) => String(sub?.cid ?? '') === selectedCategory)
        : normalizedSubcategories;

    return (
        <>
            <Head title="Products" />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    {/* Page Header */}
                    <div className="bg-card border-b shadow-sm">
                        <div className="container mx-auto px-4 py-6">
                            <h1 className="text-3xl font-bold text-foreground">All Products</h1>
                            <p className="text-muted-foreground mt-1">
                                {products.total} {products.total === 1 ? 'product' : 'products'} found
                            </p>
                        </div>
                    </div>

                    <div className="container mx-auto px-4 py-8">
                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                            {/* Filters Sidebar */}
                            <div className={`lg:col-span-1 ${showFilters ? 'block' : 'hidden lg:block'}`}>
                                <div className="bg-card rounded-lg shadow-sm p-6 sticky top-4">
                                    <div className="flex items-center justify-between mb-4">
                                        <h2 className="text-xl font-bold text-foreground">Filters</h2>
                                        <button
                                            onClick={clearFilters}
                                            className="text-sm text-primary hover:text-primary/80"
                                        >
                                            Clear All
                                        </button>
                                    </div>

                                    <div className="space-y-6">
                                        {/* Search */}
                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Search
                                            </label>
                                            <form onSubmit={handleSearch} className="flex gap-2">
                                                <input
                                                    type="text"
                                                    value={search}
                                                    onChange={(e) => setSearch(e.target.value)}
                                                    placeholder="Search products..."
                                                    className="flex-1 px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                />
                                                <Button type="submit" size="sm" className="bg-primary hover:bg-primary/90">
                                                    <Search className="h-4 w-4" />
                                                </Button>
                                            </form>
                                        </div>

                                        {/* Category Filter */}
                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Category
                                            </label>
                                            <select
                                                value={selectedCategory}
                                                onChange={(e) => {
                                                    setSelectedCategory(e.target.value);
                                                    setSelectedSubcategory('');
                                                }}
                                                className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                            >
                                                <option value="">All Categories</option>
                                                {categories.map((cat) => (
                                                    <option key={cat.id} value={cat.id}>
                                                        {cat.catname}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        {/* Subcategory Filter */}
                                        {selectedCategory && (
                                            <div>
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    Subcategory
                                                </label>
                                                <select
                                                    value={selectedSubcategory}
                                                    onChange={(e) => setSelectedSubcategory(e.target.value)}
                                                    className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                >
                                                    <option value="">All Subcategories</option>
                                                    {filteredSubcategories.map((sub) => (
                                                        <option key={sub.id} value={sub.id}>
                                                            {sub.sname}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        )}

                                        {/* Price Range */}
                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Price Range
                                            </label>
                                            <div className="flex gap-2">
                                                <input
                                                    type="number"
                                                    value={minPrice}
                                                    onChange={(e) => setMinPrice(e.target.value)}
                                                    placeholder="Min"
                                                    className="w-1/2 px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                />
                                                <input
                                                    type="number"
                                                    value={maxPrice}
                                                    onChange={(e) => setMaxPrice(e.target.value)}
                                                    placeholder="Max"
                                                    className="w-1/2 px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                />
                                            </div>
                                        </div>

                                        {/* Sort By */}
                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Sort By
                                            </label>
                                            <select
                                                value={sortBy}
                                                onChange={(e) => setSortBy(e.target.value)}
                                                className="w-full px-3 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                            >
                                                <option value="">Default</option>
                                                <option value="price_low">Price: Low to High</option>
                                                <option value="price_high">Price: High to Low</option>
                                                <option value="name_asc">Name: A to Z</option>
                                                <option value="name_desc">Name: Z to A</option>
                                                <option value="popular">Popularity</option>
                                                <option value="discount">Discount</option>
                                            </select>
                                        </div>

                                        <Button
                                            onClick={applyFilters}
                                            className="w-full bg-primary hover:bg-primary/90"
                                        >
                                            Apply Filters
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            {/* Products Grid */}
                            <div className="lg:col-span-3">
                                {/* Mobile Filter Toggle */}
                                <div className="lg:hidden mb-4">
                                    <Button
                                        onClick={() => setShowFilters(!showFilters)}
                                        variant="outline"
                                        className="w-full"
                                    >
                                        <SlidersHorizontal className="mr-2 h-4 w-4" />
                                        {showFilters ? 'Hide Filters' : 'Show Filters'}
                                    </Button>
                                </div>

                                {products.data.length === 0 ? (
                                    <div className="bg-card rounded-lg shadow-sm p-12 text-center">
                                        <div className="text-muted-foreground mb-4">
                                            <Search className="h-16 w-16 mx-auto" />
                                        </div>
                                        <h3 className="text-xl font-semibold text-foreground mb-2">
                                            No products found
                                        </h3>
                                        <p className="text-muted-foreground mb-4">
                                            Try adjusting your filters or search terms
                                        </p>
                                        <Button onClick={clearFilters} variant="outline">
                                            Clear Filters
                                        </Button>
                                    </div>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 mb-8">
                                            {products.data.map((product) => (
                                                <ProductCard
                                                    key={product.id}
                                                    product={product}
                                                    isWishlisted={wishlistIds.includes(product.id)}
                                                />
                                            ))}
                                        </div>

                                        {/* Pagination */}
                                        {products.last_page > 1 && (
                                            <div className="flex justify-center items-center gap-2">
                                                {products.links.map((link, index) => (
                                                    <button
                                                        key={index}
                                                        onClick={() => {
                                                            if (link.url) {
                                                                router.get(link.url);
                                                            }
                                                        }}
                                                        disabled={!link.url || link.active}
                                                        className={`px-4 py-2 rounded-lg font-medium ${link.active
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
                        </div>
                    </div>
                </main>

                <AppDownloadBanner />
                <Footer />
            </div>
        </>
    );
}
