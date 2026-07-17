import { Link } from '@inertiajs/react';
import { ArrowRight, Clock, Tag } from 'lucide-react';
import { useLayoutSettings } from '@/lib/layout';

export interface Deal {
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
    image_url: string | null;
    preview_image: string | null;
    product_count: number;
    category_count: number;
}

const PALETTES = [
    { bg: 'bg-orange-50 dark:bg-orange-950/30', label: 'text-orange-600', border: 'border-orange-100 dark:border-orange-900/40' },
    { bg: 'bg-green-50 dark:bg-green-950/30', label: 'text-green-600', border: 'border-green-100 dark:border-green-900/40' },
    { bg: 'bg-amber-50 dark:bg-amber-950/30', label: 'text-amber-600', border: 'border-amber-100 dark:border-amber-900/40' },
];

function discountLabel(deal: Deal): string {
    if (deal.badge_label) return deal.badge_label;
    switch (deal.type) {
        case 'percentage': return `${deal.value}% Off`;
        case 'fixed': return `₹${deal.value} Off`;
        case 'flat_price': return `Flat ₹${deal.value}`;
        default: return `Buy ${deal.buy_qty} Get ${deal.get_qty} Free`;
    }
}

interface Props {
    deals: Deal[];
    /** Max number of deals to display. Defaults to 3. */
    limit?: number;
    title?: string;
    showViewAll?: boolean;
}

export default function HotDealsSection({ deals, limit = 3, title = 'Hot Deals', showViewAll = true }: Props) {
    if (deals.length === 0) return null;

    const visible = deals.slice(0, limit);
    const { containerClass } = useLayoutSettings();

    return (
        <section className="py-16 bg-white dark:bg-card">
            <div className={containerClass}>
                <div className="flex justify-between items-center mb-8">
                    <div className="flex items-center gap-3">
                        <div className="bg-primary/10 p-2 rounded-lg">
                            <Tag className="h-6 w-6 text-primary" />
                        </div>
                        <h2 className="text-3xl font-bold text-foreground">{title}</h2>
                    </div>
                    {showViewAll && (
                        <Link href="/deals" className="text-primary hover:text-primary/80 hover:underline text-sm font-medium">
                            View All →
                        </Link>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {visible.map((deal, idx) => {
                        const p = PALETTES[idx % PALETTES.length];
                        const endsAt = deal.ends_at ? new Date(deal.ends_at) : null;
                        const diffHours = endsAt
                            ? Math.max(0, Math.round((endsAt.getTime() - Date.now()) / 3600000))
                            : null;

                        return (
                            <Link
                                key={deal.id}
                                href={`/deals/${deal.id}`}
                                className={`flex items-center justify-between gap-4 p-5 rounded-2xl border cursor-pointer group transition-shadow hover:shadow-md ${p.bg} ${p.border}`}
                            >
                                {/* Left: text */}
                                <div className="flex flex-col gap-2 flex-1 min-w-0">
                                    <span className={`text-sm font-semibold ${p.label}`}>
                                        {discountLabel(deal)}
                                    </span>
                                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 leading-snug line-clamp-2">
                                        {deal.title}
                                    </h3>
                                    {deal.description && (
                                        <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-1">
                                            {deal.description}
                                        </p>
                                    )}
                                    <span className="inline-flex items-center gap-1.5 text-primary font-semibold text-sm group-hover:gap-2.5 transition-all mt-1">
                                        Shop Now
                                        <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                                    </span>
                                    {diffHours !== null && (
                                        <span className="flex items-center gap-1 text-amber-600 dark:text-amber-400 text-xs font-medium">
                                            <Clock className="h-3 w-3" />
                                            {diffHours < 24
                                                ? `Ends in ~${diffHours}h`
                                                : `Ends ${endsAt!.toLocaleDateString()}`}
                                        </span>
                                    )}
                                </div>

                                {/* Right: image */}
                                <div className="w-24 h-24 md:w-28 md:h-28 rounded-2xl overflow-hidden shrink-0">
                                    {deal.preview_image ? (
                                        <img
                                            src={deal.preview_image}
                                            alt={deal.title}
                                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                                        />
                                    ) : (
                                        <div
                                            className="w-full h-full flex items-center justify-center"
                                            style={{ backgroundColor: deal.bg_color }}
                                        >
                                            <Tag className="h-10 w-10 text-white/70" />
                                        </div>
                                    )}
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
