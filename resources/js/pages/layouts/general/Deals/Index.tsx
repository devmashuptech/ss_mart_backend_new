import { Head, Link } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { Tag, Clock } from 'lucide-react';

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
    priority: number;
    ends_at: string | null;
    starts_at: string | null;
    image_url: string | null;
    product_count: number;
    category_count: number;
}

interface DealsProps {
    deals: Deal[];
    cartCount: number;
}

function formatDealSummary(deal: Deal): string {
    switch (deal.type) {
        case 'percentage': return `${deal.value}% off`;
        case 'fixed': return `₹${deal.value} off`;
        case 'flat_price': return `Flat ₹${deal.value}`;
        case 'buy_x_get_y': return `Buy ${deal.buy_qty} Get ${deal.get_qty} Free`;
        default: return 'Special offer';
    }
}

function DealCard({ deal }: { deal: Deal }) {
    const count = deal.scope === 'category' ? deal.category_count : deal.product_count;
    const countLabel = deal.scope === 'category'
        ? `${count} categor${count === 1 ? 'y' : 'ies'}`
        : `${count} product${count === 1 ? '' : 's'}`;

    const endsAt = deal.ends_at ? new Date(deal.ends_at) : null;
    const now = new Date();
    const diffHours = endsAt ? Math.max(0, Math.round((endsAt.getTime() - now.getTime()) / 3600000)) : null;

    return (
        <Link
            href={`/deals/${deal.id}`}
            className="group flex flex-col rounded-2xl overflow-hidden shadow-md hover:shadow-xl transition-shadow bg-card border border-card-border"
        >
            {/* Banner */}
            <div
                className="relative w-full h-44 flex items-center justify-center overflow-hidden"
                style={!deal.image_url ? { backgroundColor: deal.bg_color } : {}}
            >
                {deal.image_url ? (
                    <img
                        src={deal.image_url}
                        alt={deal.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                ) : (
                    <Tag className="h-14 w-14 text-white/60" />
                )}

                {deal.badge_label && (
                    <span className="absolute top-3 left-3 bg-white/90 text-gray-900 text-xs font-bold px-2.5 py-1 rounded-full shadow">
                        {deal.badge_label}
                    </span>
                )}
            </div>

            {/* Info */}
            <div className="flex flex-col flex-1 p-4 gap-2">
                <h3 className="font-bold text-base text-foreground leading-tight line-clamp-2 group-hover:text-primary transition-colors">
                    {deal.title}
                </h3>

                <div className="flex items-center gap-2 flex-wrap">
                    <span className="bg-primary/10 text-primary text-xs font-semibold px-2 py-0.5 rounded-full">
                        {formatDealSummary(deal)}
                    </span>
                    <span className="text-xs text-muted-foreground">{countLabel}</span>
                </div>

                {deal.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">{deal.description}</p>
                )}

                <div className="mt-auto pt-2 flex items-center justify-between text-xs text-muted-foreground">
                    {diffHours !== null ? (
                        <span className="flex items-center gap-1 text-amber-600 font-medium">
                            <Clock className="h-3 w-3" />
                            {diffHours < 24
                                ? `Ends in ~${diffHours}h`
                                : `Ends ${endsAt!.toLocaleDateString()}`}
                        </span>
                    ) : (
                        <span>Limited time offer</span>
                    )}
                    <span className="text-primary font-semibold group-hover:underline">Shop Now →</span>
                </div>
            </div>
        </Link>
    );
}

export default function DealsIndex({ deals, cartCount }: DealsProps) {
    return (
        <>
            <Head title="Deals & Offers" />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    {/* Hero */}
                    <section className="bg-primary py-14">
                        <div className="container mx-auto px-4 text-center">
                            <div className="inline-flex items-center justify-center bg-white/20 rounded-full p-4 mb-4">
                                <Tag className="h-8 w-8 text-white" />
                            </div>
                            <h1 className="text-4xl font-extrabold text-white mb-2">Deals & Offers</h1>
                            <p className="text-white/80 text-lg">Grab the best discounts before they expire!</p>
                        </div>
                    </section>

                    {/* Deals Grid */}
                    <section className="py-12">
                        <div className="container mx-auto px-4">
                            {deals.length === 0 ? (
                                <div className="text-center py-24">
                                    <Tag className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
                                    <h2 className="text-2xl font-bold text-foreground mb-2">No Active Deals</h2>
                                    <p className="text-muted-foreground mb-6">Check back soon for exciting offers!</p>
                                    <Link
                                        href="/products"
                                        className="inline-block bg-primary text-primary-foreground px-6 py-3 rounded-lg font-semibold hover:bg-primary/90 transition"
                                    >
                                        Browse Products
                                    </Link>
                                </div>
                            ) : (
                                <>
                                    <p className="text-muted-foreground mb-6">{deals.length} active deal{deals.length !== 1 ? 's' : ''} available</p>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                        {deals.map(deal => (
                                            <DealCard key={deal.id} deal={deal} />
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    </section>
                </main>

                <Footer />
            </div>
        </>
    );
}
