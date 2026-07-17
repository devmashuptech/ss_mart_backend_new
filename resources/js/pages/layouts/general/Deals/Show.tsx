import { Head, Link, router } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import ProductCard from '../components/ProductCard';
import { Tag, Clock, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';

interface DealProduct {
    id: number;
    pname: string;
    pprice: string;
    sprice: string;
    pimg: string;
    discount: number;
    stock: string;
    pgms?: string;
    unit?: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Deal {
    id: number;
    title: string;
    description: string | null;
    badge_label: string | null;
    bg_color: string;
    type: string;
    value: number;
    buy_qty: number;
    get_qty: number;
    scope: string;
    ends_at: string | null;
    starts_at: string | null;
    image_url: string | null;
}

interface DealsShowProps {
    deal: Deal;
    products: {
        data: DealProduct[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        links: PaginationLink[];
    };
    cartCount: number;
    wishlistIds: number[];
}

function formatDealSummary(deal: Deal): string {
    switch (deal.type) {
        case 'percentage': return `${deal.value}% off all items`;
        case 'fixed': return `₹${deal.value} off each item`;
        case 'flat_price': return `Flat ₹${deal.value} per item`;
        case 'buy_x_get_y': return `Buy ${deal.buy_qty}, Get ${deal.get_qty} Free`;
        default: return 'Special offer';
    }
}

export default function DealsShow({ deal, products, cartCount, wishlistIds }: DealsShowProps) {
    const endsAt = deal.ends_at ? new Date(deal.ends_at) : null;
    const now = new Date();
    const diffHours = endsAt ? Math.max(0, Math.round((endsAt.getTime() - now.getTime()) / 3600000)) : null;

    const goToPage = (url: string | null) => {
        if (!url) return;
        router.visit(url, { preserveScroll: true });
    };

    return (
        <>
            <Head title={deal.title} />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    {/* Deal Banner */}
                    <section
                        className="relative w-full overflow-hidden"
                        style={!deal.image_url ? { backgroundColor: deal.bg_color } : {}}
                    >
                        {deal.image_url ? (
                            <div className="relative w-full h-56 md:h-80">
                                <img
                                    src={deal.image_url}
                                    alt={deal.title}
                                    className="w-full h-full object-cover"
                                />
                                <div className="absolute inset-0 bg-black/40" />
                                <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-center px-4">
                                    <BannerContent deal={deal} diffHours={diffHours} endsAt={endsAt} />
                                </div>
                            </div>
                        ) : (
                            <div className="w-full py-16 px-4 text-center text-white">
                                <BannerContent deal={deal} diffHours={diffHours} endsAt={endsAt} />
                            </div>
                        )}
                    </section>

                    {/* Breadcrumb */}
                    <div className="container mx-auto px-4 py-4">
                        <Link
                            href="/deals"
                            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary transition-colors"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Back to all deals
                        </Link>
                    </div>

                    {/* Products */}
                    <section className="container mx-auto px-4 pb-16">
                        <div className="flex items-center justify-between mb-6">
                            <h2 className="text-xl font-bold text-foreground">
                                Products in this deal
                                <span className="text-muted-foreground font-normal text-base ml-2">
                                    ({products.total})
                                </span>
                            </h2>
                        </div>

                        {products.data.length === 0 ? (
                            <div className="text-center py-24">
                                <Tag className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                                <p className="text-muted-foreground">No products found for this deal.</p>
                            </div>
                        ) : (
                            <>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
                                    {products.data.map(product => (
                                        <ProductCard
                                            key={product.id}
                                            product={product}
                                            isWishlisted={wishlistIds.includes(product.id)}
                                        />
                                    ))}
                                </div>

                                {/* Pagination */}
                                {products.last_page > 1 && (
                                    <div className="flex justify-center items-center gap-2 mt-10">
                                        <button
                                            onClick={() => goToPage(products.links[0]?.url)}
                                            disabled={products.current_page === 1}
                                            className="p-2 rounded-lg border hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition"
                                        >
                                            <ChevronLeft className="h-4 w-4" />
                                        </button>

                                        {products.links.slice(1, -1).map((link, i) => (
                                            <button
                                                key={i}
                                                onClick={() => goToPage(link.url)}
                                                className={`min-w-[2.5rem] h-10 px-3 rounded-lg border text-sm font-medium transition ${link.active
                                                        ? 'bg-primary text-primary-foreground border-primary'
                                                        : 'hover:bg-muted'
                                                    }`}
                                                dangerouslySetInnerHTML={{ __html: link.label }}
                                            />
                                        ))}

                                        <button
                                            onClick={() => goToPage(products.links[products.links.length - 1]?.url)}
                                            disabled={products.current_page === products.last_page}
                                            className="p-2 rounded-lg border hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition"
                                        >
                                            <ChevronRight className="h-4 w-4" />
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </main>

                <Footer />
            </div>
        </>
    );
}

function BannerContent({
    deal,
    diffHours,
    endsAt,
}: {
    deal: Deal;
    diffHours: number | null;
    endsAt: Date | null;
}) {
    return (
        <>
            {deal.badge_label && (
                <span className="inline-block bg-white/20 border border-white/40 text-white text-sm font-bold px-3 py-1 rounded-full mb-3">
                    {deal.badge_label}
                </span>
            )}
            <h1 className="text-3xl md:text-5xl font-extrabold drop-shadow mb-2">{deal.title}</h1>
            <p className="text-lg md:text-2xl font-semibold opacity-90 mb-3">{formatDealSummary(deal)}</p>
            {deal.description && (
                <p className="text-sm md:text-base opacity-80 max-w-lg">{deal.description}</p>
            )}
            {diffHours !== null && (
                <span className="inline-flex items-center gap-1.5 mt-4 bg-white/20 border border-white/30 text-white text-sm font-medium px-3 py-1.5 rounded-full">
                    <Clock className="h-4 w-4" />
                    {diffHours < 24
                        ? `Ends in ~${diffHours} hour${diffHours === 1 ? '' : 's'}`
                        : `Ends ${endsAt!.toLocaleDateString()}`}
                </span>
            )}
        </>
    );
}
