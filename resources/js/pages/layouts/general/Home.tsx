import { Head, usePage } from '@inertiajs/react';
import Header from './components/Header';
import Footer from './components/Footer';
import BannerCarousel from './components/BannerCarousel';
import AppDownloadBanner from './components/AppDownloadBanner';
import FeaturesSection, { DEFAULT_FEATURES, type SiteFeature } from './components/sections/FeaturesSection';
import CategoriesSection, { type Category } from './components/sections/CategoriesSection';
import ProductSection, { type Product } from './components/sections/ProductSection';
import FeaturedProductSection from './components/sections/FeaturedProductSection';
import HotDealsSection, { type Deal } from './components/sections/HotDealsSection';
import CtaSection from './components/sections/CtaSection';

interface Banner {
    id: number;
    image: string;
    title: string | null;
    link: string | null;
}

interface HomeProps {
    cartCount?: number;
    banners?: Banner[];
    categories?: Category[];
    featuredProducts?: Product[];
    popularProducts?: Product[];
    activeDeals?: Deal[];
    wishlistIds?: number[];
}

interface HomeSection {
    key: string;
    enabled: boolean;
}

const DEFAULT_SECTION_ORDER: HomeSection[] = [
    { key: 'banner', enabled: true },
    { key: 'features', enabled: true },
    { key: 'app_download', enabled: true },
    { key: 'categories', enabled: true },
    { key: 'featured_products', enabled: true },
    { key: 'hot_deals', enabled: true },
    { key: 'popular_products', enabled: true },
    { key: 'cta', enabled: true },
];

export default function Home({
    cartCount = 0,
    banners = [],
    categories = [],
    featuredProducts = [],
    popularProducts = [],
    activeDeals = [],
    wishlistIds = [],
}: HomeProps) {
    const { settings } = usePage().props as unknown as { settings: Record<string, string> };

    const features: SiteFeature[] = (() => {
        try {
            const parsed = JSON.parse(settings?.site_features || '[]');
            return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_FEATURES;
        } catch {
            return DEFAULT_FEATURES;
        }
    })();

    const sectionOrder: HomeSection[] = (() => {
        try {
            const parsed = JSON.parse(settings?.home_sections_order || '[]');
            if (Array.isArray(parsed) && parsed.length > 0) {
                // Append any sections that exist in default but not in saved order
                const savedKeys = new Set(parsed.map((s: HomeSection) => s.key));
                const extra = DEFAULT_SECTION_ORDER.filter((s) => !savedKeys.has(s.key));
                return [...parsed, ...extra];
            }
        } catch { /* fall through */ }
        return DEFAULT_SECTION_ORDER;
    })();

    const renderSection = (key: string) => {
        switch (key) {
            case 'banner':
                return banners.length > 0 ? (
                    <section key="banner">
                        <BannerCarousel banners={banners} />
                    </section>
                ) : null;
            case 'features':
                return <FeaturesSection key="features" features={features} />;
            case 'app_download':
                return <AppDownloadBanner key="app_download" />;
            case 'categories':
                return <CategoriesSection key="categories" categories={categories} />;
            case 'featured_products':
                return (
                    <FeaturedProductSection
                        key="featured_products"
                        products={featuredProducts}
                        wishlistIds={wishlistIds}
                        viewAllHref="/products/featured"
                    />
                );
            case 'hot_deals':
                return <HotDealsSection key="hot_deals" deals={activeDeals} />;
            case 'popular_products':
                return (
                    <ProductSection
                        key="popular_products"
                        title="Popular Products"
                        products={popularProducts}
                        wishlistIds={wishlistIds}
                        viewAllHref="/products?sort=popular"
                    />
                );
            case 'cta':
                return <CtaSection key="cta" />;
            default:
                return null;
        }
    };

    return (
        <>
            <Head title="Home" />
            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />
                <main className="grow">
                    {sectionOrder
                        .filter((s) => s.enabled)
                        .map((s) => renderSection(s.key))}
                </main>
                <Footer />
            </div>
        </>
    );
}
