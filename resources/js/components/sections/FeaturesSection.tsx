import {
    Award,
    CheckCircle,
    Clock,
    CreditCard,
    Gift,
    Headphones,
    Heart,
    Leaf,
    Package,
    Phone,
    Shield,
    ShoppingCart,
    Star,
    ThumbsUp,
    TrendingUp,
    Truck,
    type LucideIcon,
    Zap,
} from 'lucide-react';
import { useLayoutSettings } from '@/lib/layout';

export interface SiteFeature {
    icon: string;
    title: string;
    subtitle: string;
}

export const FEATURE_ICONS: Record<string, LucideIcon> = {
    TrendingUp, Clock, Shield, ShoppingCart, Truck, Star, Package,
    Zap, Award, Gift, CreditCard, Phone, Heart, CheckCircle,
    Headphones, Leaf, ThumbsUp,
};

export const DEFAULT_FEATURES: SiteFeature[] = [
    { icon: 'TrendingUp', title: 'Best Prices', subtitle: 'Competitive pricing' },
    { icon: 'Clock', title: 'Fast Delivery', subtitle: 'Same day delivery' },
    { icon: 'Shield', title: 'Quality Products', subtitle: 'Fresh & verified' },
    { icon: 'ShoppingCart', title: 'Easy Shopping', subtitle: 'Simple checkout' },
];

interface Props {
    features?: SiteFeature[];
}

export default function FeaturesSection({ features }: Props) {
    const items = features && features.length > 0 ? features : DEFAULT_FEATURES;
    const { containerClass } = useLayoutSettings();

    const count = Math.min(items.length, 4);
    const gridClass =
        count === 1 ? 'grid-cols-1' :
            count === 2 ? 'grid-cols-1 sm:grid-cols-2' :
                count === 3 ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' :
                    'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

    return (
        <section className="py-12 bg-card">
            <div className={containerClass}>
                <div className={`grid gap-6 ${gridClass}`}>
                    {items.map((f, i) => {
                        const IconComp = FEATURE_ICONS[f.icon] ?? TrendingUp;
                        return (
                            <div key={i} className="flex items-center space-x-4 p-4 rounded-lg hover:bg-muted transition">
                                <div
                                    className="p-3 rounded-full shrink-0"
                                    style={{
                                        backgroundColor: 'var(--icon-bg, var(--primary))',
                                        border: '1px solid var(--icon-border, transparent)',
                                    }}
                                >
                                    <IconComp className="w-6 h-6" style={{ color: 'var(--icon-color, var(--primary-foreground))' }} />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-foreground">{f.title}</h3>
                                    <p className="text-sm text-muted-foreground">{f.subtitle}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
