import { Head, Link } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useLayoutSettings } from '@/lib/layout';
import { ChevronRight, LayoutGrid, LayoutList } from 'lucide-react';

interface Category {
    id: number;
    catname: string;
    catimg: string;
    product_count?: number;
}

interface Props {
    categories: Category[];
    cartCount?: number;
}

export default function CategoriesIndex({ categories, cartCount = 0 }: Props) {
    const { containerClass, categoriesPageLayout } = useLayoutSettings();

    return (
        <>
            <Head title="All Categories" />
            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />
                <main className="grow py-10">
                    <div className={containerClass}>
                        {/* Page Header */}
                        <div className="flex items-center justify-between mb-8 gap-4 flex-wrap">
                            <div>
                                <h1 className="text-3xl font-bold text-foreground">All Categories</h1>
                                <p className="text-sm text-muted-foreground mt-1">
                                    {categories.length} {categories.length === 1 ? 'category' : 'categories'} available
                                </p>
                            </div>

                            {/* Breadcrumb */}
                            <nav className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                <Link href="/" className="hover:text-foreground transition">Home</Link>
                                <ChevronRight className="w-3.5 h-3.5" />
                                <span className="text-foreground font-medium">Categories</span>
                            </nav>
                        </div>

                        {/* Layout indicator badge */}
                        <div className="flex items-center gap-2 mb-6">
                            {categoriesPageLayout === 'grid' ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                                    <LayoutGrid className="w-3.5 h-3.5" />
                                    Grid View
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium">
                                    <LayoutList className="w-3.5 h-3.5" />
                                    List View
                                </span>
                            )}
                        </div>

                        {categories.length === 0 ? (
                            <div className="text-center py-24 text-muted-foreground">No categories found.</div>
                        ) : categoriesPageLayout === 'grid' ? (
                            /* ── Grid Layout ── */
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5">
                                {categories.map((category) => (
                                    <Link
                                        key={category.id}
                                        href={`/category/${category.id}`}
                                        className="group"
                                    >
                                        <div className="bg-card rounded-xl p-4 border border-card-border/60 shadow-sm hover:shadow-md hover:border-card-border transition text-center flex flex-col items-center">
                                            <div className="w-20 h-20 mx-auto mb-3 rounded-full overflow-hidden bg-muted shrink-0">
                                                {category.catimg ? (
                                                    <img
                                                        src={category.catimg}
                                                        alt={category.catname}
                                                        className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-2xl bg-primary/10 text-primary font-bold">
                                                        {category.catname.charAt(0).toUpperCase()}
                                                    </div>
                                                )}
                                            </div>
                                            <h3 className="font-semibold text-sm text-foreground line-clamp-2 leading-snug">
                                                {category.catname}
                                            </h3>
                                            {category.product_count !== undefined && (
                                                <p className="text-xs text-muted-foreground mt-1">
                                                    {category.product_count} {category.product_count === 1 ? 'product' : 'products'}
                                                </p>
                                            )}
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            /* ── List Layout ── */
                            <div className="flex flex-col gap-3">
                                {categories.map((category) => (
                                    <Link
                                        key={category.id}
                                        href={`/category/${category.id}`}
                                        className="group"
                                    >
                                        <div className="bg-card rounded-xl border border-card-border/60 shadow-sm hover:shadow-md hover:border-card-border transition flex items-center gap-4 p-4">
                                            {/* Thumbnail */}
                                            <div className="w-16 h-16 rounded-lg overflow-hidden bg-muted shrink-0">
                                                {category.catimg ? (
                                                    <img
                                                        src={category.catimg}
                                                        alt={category.catname}
                                                        className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-xl bg-primary/10 text-primary font-bold">
                                                        {category.catname.charAt(0).toUpperCase()}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Info */}
                                            <div className="flex-1 min-w-0">
                                                <h3 className="font-semibold text-foreground text-base truncate">
                                                    {category.catname}
                                                </h3>
                                                {category.product_count !== undefined && (
                                                    <p className="text-sm text-muted-foreground mt-0.5">
                                                        {category.product_count} {category.product_count === 1 ? 'product' : 'products'}
                                                    </p>
                                                )}
                                            </div>

                                            {/* Arrow */}
                                            <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition shrink-0" />
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        )}
                    </div>
                </main>
                <Footer />
            </div>
        </>
    );
}
