import { Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { ExternalLink, Facebook, Instagram, Menu, Search, ShoppingCart, Sparkles, User, X, Youtube } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useCart } from '@/contexts/CartContext';
import MarqueeBanner from './MarqueeBanner';
import SocialProofBar from './SocialProofBar';
import { useLayoutSettings } from '@/lib/layout';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';

interface CustomButton {
    id: string;
    label: string;
    icon: string;
    display: 'button' | 'link';
    variant: 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
    action: 'redirect' | 'modal';
    url: string;
    target: '_self' | '_blank';
    modal_title: string;
    modal_content: string;
}

const VARIANT_CLASSES: Record<string, string> = {
    default: 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition',
    secondary: 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition',
    outline: 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium border border-border bg-transparent hover:bg-accent hover:text-accent-foreground transition',
    ghost: 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium hover:bg-accent hover:text-accent-foreground transition',
    destructive: 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90 transition',
};

interface HeaderProps {
    cartCount?: number;
}

interface SearchProduct {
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

interface SearchBoxProps {
    containerRef: React.RefObject<HTMLDivElement>;
    query: string;
    setQuery: (v: string) => void;
    loading: boolean;
    showDropdown: boolean;
    results: SearchProduct[];
    searchedQuery: string;
    correctedQuery: string;
    handleSubmit: (e?: React.FormEvent) => void;
    handleKeyDown: (e: React.KeyboardEvent) => void;
    setResults: (v: SearchProduct[]) => void;
    setShowDropdown: (v: boolean) => void;
}

// Defined OUTSIDE Header so React never remounts the input on each keystroke
function SearchBox({
    containerRef,
    query,
    setQuery,
    loading,
    showDropdown,
    results,
    searchedQuery,
    correctedQuery,
    handleSubmit,
    handleKeyDown,
    setResults,
    setShowDropdown,
}: SearchBoxProps) {

    const showCorrection =
        !loading &&
        correctedQuery &&
        correctedQuery.toLowerCase() !== query.trim().toLowerCase();

    return (
        <div ref={containerRef} className="relative w-full">
            <form onSubmit={handleSubmit} className="relative">
                <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onFocus={() => query.trim().length >= 2 && setShowDropdown(true)}
                    onKeyDown={handleKeyDown}
                    placeholder="Describe what you are looking for..."
                    autoComplete="off"
                    className="w-full pl-10 pr-8 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent bg-white text-black text-sm placeholder:text-gray-500"
                />

                {loading ? (
                    <div className="absolute left-3 top-1/2 -translate-y-1/2">
                        <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                    </div>
                ) : (
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 w-4 h-4" />
                )}

                {query && (
                    <button
                        type="button"
                        onClick={() => {
                            setQuery('');
                            setResults([]);
                            setShowDropdown(false);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-black"
                    >
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </form>

            {showDropdown && query.trim().length >= 2 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 overflow-hidden text-black">

                    {/* Header */}
                    <div className="flex items-center gap-1.5 px-3 py-2 border-b border-gray-200 bg-gray-100">
                        <Sparkles className="w-3.5 h-3.5 text-black" />
                        <span className="text-xs font-medium text-black">
                            AI-powered search
                        </span>
                        {loading && (
                            <span className="ml-auto text-xs text-gray-500 animate-pulse">
                                Thinking...
                            </span>
                        )}
                    </div>

                    {/* Correction */}
                    {showCorrection && (
                        <div className="px-3 py-1.5 bg-gray-50 border-b border-gray-200 text-xs text-gray-600">
                            Showing results for:
                            <span className="font-medium text-black ml-1">
                                {correctedQuery}
                            </span>
                        </div>
                    )}

                    {/* Loading skeleton */}
                    {loading && results.length === 0 && (
                        <div className="p-3 space-y-2">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="flex gap-3 animate-pulse">
                                    <div className="w-11 h-11 rounded-md bg-gray-200" />
                                    <div className="flex-1 space-y-2">
                                        <div className="h-3 bg-gray-200 rounded w-3/4" />
                                        <div className="h-3 bg-gray-200 rounded w-1/2" />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Results */}
                    {results.length > 0 && (
                        <div className="max-h-72 overflow-y-auto divide-y divide-gray-200">
                            {results.slice(0, 6).map((product) => (
                                <button
                                    key={product.id}
                                    type="button"
                                    onClick={() => {
                                        setShowDropdown(false);
                                        setQuery('');
                                        router.visit(`/product/${product.id}`);
                                    }}
                                    className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-gray-100 transition text-left"
                                >
                                    <div className="w-11 h-11 rounded-md overflow-hidden border bg-gray-100">
                                        <img
                                            src={product.pimg}
                                            alt={product.pname}
                                            className="w-full h-full object-cover"
                                            onError={(e) => {
                                                (e.target as HTMLImageElement).style.display = 'none';
                                            }}
                                        />
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-black truncate">
                                            {product.pname}
                                        </p>
                                        <p className="text-xs text-gray-600 truncate">
                                            {product.pgms} {product.unit || ''}
                                        </p>
                                    </div>

                                    <div className="text-right">
                                        <p className="text-sm font-bold text-black">
                                            Rs.{parseFloat(product.sprice).toFixed(0)}
                                        </p>
                                        {product.discount > 0 && (
                                            <p className="text-xs text-gray-400 line-through">
                                                Rs.{parseFloat(product.pprice).toFixed(0)}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}

                    {/* No results */}
                    {!loading && results.length === 0 && searchedQuery && (
                        <div className="px-3 py-6 text-center text-sm text-gray-600">
                            No products found for
                            <span className="text-black font-medium ml-1">
                                "{searchedQuery}"
                            </span>
                        </div>
                    )}

                    {/* Bottom button */}
                    {(results.length > 0 || loading) && (
                        <button
                            type="button"
                            onClick={handleSubmit}
                            className="w-full px-3 py-2.5 text-xs font-medium text-black hover:bg-gray-100 border-t border-gray-200 transition flex items-center justify-center gap-1.5"
                        >
                            <Search className="w-3 h-3" />
                            {results.length > 6
                                ? `View all ${results.length} results for "${query}"`
                                : `Browse all products for "${query}"`}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

export default function Header({ cartCount: initialCartCount = 0 }: HeaderProps) {
    const { settings, layoutSettings, auth, nav_pages } = usePage().props as {
        settings: Record<string, string>;
        layoutSettings: Record<string, string>;
        auth?: { user: { name: string; email: string } };
        nav_pages?: { id: number; title: string; slug: string; show_in_header: boolean; show_in_footer: boolean }[];
    };
    const headerNavPages = (nav_pages ?? []).filter(p => p.show_in_header);
    const { containerClass } = useLayoutSettings();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const { cartCount } = useCart();

    const [query, setQuery] = useState('');
    const [results, setResults] = useState<SearchProduct[]>([]);
    const [loading, setLoading] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);
    const [searchedQuery, setSearchedQuery] = useState('');
    const [correctedQuery, setCorrectedQuery] = useState('');
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const searchContainerRef = useRef<HTMLDivElement>(null);
    const mobileSearchContainerRef = useRef<HTMLDivElement>(null);

    const showLogo = settings.display_logo !== '0';
    const showTitle = settings.display_title !== '0';
    const isSticky = layoutSettings?.sticky_header === undefined || layoutSettings?.sticky_header === '1';
    const searchSeparateRow = settings.search_separate_row === '1';

    const customButtons: CustomButton[] = (() => {
        try {
            const parsed = JSON.parse(settings.custom_buttons || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    })();

    const socialLocation = settings.social_links_location || 'footer';
    const showSocialInHeader = socialLocation === 'header' || socialLocation === 'both';

    const btnStyle = (btn: CustomButton): React.CSSProperties => ({
        ...(btn.bg_color ? { backgroundColor: btn.bg_color } : {}),
        ...(btn.text_color ? { color: btn.text_color } : {}),
    });

    const [activeModal, setActiveModal] = useState<CustomButton | null>(null);

    const runAiSearch = useCallback(async (q: string) => {
        setLoading(true);
        setShowDropdown(true);
        setSearchedQuery(q);
        setCorrectedQuery('');
        try {
            const { data } = await axios.post('/api/search/ai', { query: q });
            if (data.success) {
                setResults(data.products ?? []);
                setCorrectedQuery(data.corrected_query ?? q);
                setSearchedQuery(data.corrected_query ?? q);
            }
        } catch {
            setResults([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (debounceRef.current) clearTimeout(debounceRef.current);
        if (query.trim().length >= 2) {
            debounceRef.current = setTimeout(() => runAiSearch(query.trim()), 800);
        } else {
            setResults([]);
            setShowDropdown(false);
        }
        return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
    }, [query, runAiSearch]);

    useEffect(() => {
        const handler = (e: MouseEvent) => {
            const t = e.target as Node;
            const outside =
                (!searchContainerRef.current || !searchContainerRef.current.contains(t)) &&
                (!mobileSearchContainerRef.current || !mobileSearchContainerRef.current.contains(t));
            if (outside) setShowDropdown(false);
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleSubmit = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!query.trim()) return;
        setShowDropdown(false);
        router.visit(`/products?search=${encodeURIComponent(query.trim())}`);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleSubmit();
        if (e.key === 'Escape') setShowDropdown(false);
    };

    const searchBoxProps = {
        query, setQuery, loading, showDropdown, results,
        searchedQuery, correctedQuery, handleSubmit, handleKeyDown, setResults, setShowDropdown,
    };

    return (
        <>
            <MarqueeBanner />
            <header className={`store-header shadow-sm border-b border-border${isSticky ? ' sticky top-0 z-50' : ''}`}>
                <div className={containerClass}>
                    <div className="flex items-center justify-between h-16">
                        <Link href="/" className="flex items-center gap-2 flex-shrink-0">
                            {showLogo && settings.app_logo && (
                                <img
                                    src={settings.app_logo}
                                    alt={settings.app_name || 'Logo'}
                                    className="w-auto object-contain"
                                    style={{ height: settings.logo_height ? `${settings.logo_height}px` : '32px' }}
                                />
                            )}
                            {showTitle && (
                                <div className="flex flex-col leading-tight">
                                    <span className="text-xl md:text-2xl font-bold text-primary">
                                        {settings.site_title || settings.app_name || 'RetailDaddy'}
                                    </span>
                                    {settings.app_caption && (
                                        <span className="text-xs text-muted-foreground hidden sm:block">
                                            {settings.app_caption}
                                        </span>
                                    )}
                                </div>
                            )}
                        </Link>

                        {!searchSeparateRow && (
                            <div className="hidden md:flex flex-1 max-w-xl mx-8">
                                <SearchBox containerRef={searchContainerRef} {...searchBoxProps} />
                            </div>
                        )}

                        <nav className="hidden lg:flex items-center space-x-6">
                            <Link href="/" className="text-foreground hover:text-primary transition">Home</Link>
                            <Link href="/products" className="text-foreground hover:text-primary transition">Products</Link>
                            <Link href="/deals" className="text-primary font-semibold hover:text-primary/80 transition flex items-center gap-1">
                                🏷️ Deals
                            </Link>
                            <Link href="/about-us" className="text-foreground hover:text-primary transition">About</Link>
                            <Link href="/contact-us" className="text-foreground hover:text-primary transition">Contact</Link>
                            {/* -- Dynamic Web Pages (header) -- */}
                            {headerNavPages.map((page) => (
                                <Link key={page.id} href={`/${page.slug}`} className="text-foreground hover:text-primary transition">
                                    {page.title}
                                </Link>
                            ))}
                            {/* -- Custom Buttons -- */}
                            {customButtons.map((btn) =>
                                btn.action === 'redirect' ? (
                                    btn.display === 'button' ? (
                                        <a
                                            key={btn.id}
                                            href={btn.url}
                                            target={btn.target}
                                            rel={btn.target === '_blank' ? 'noopener noreferrer' : undefined}
                                            className={VARIANT_CLASSES[btn.variant] ?? VARIANT_CLASSES.default}
                                            style={btnStyle(btn)}
                                        >
                                            {btn.target === '_blank' && <ExternalLink className="w-3.5 h-3.5" />}
                                            {btn.label}
                                        </a>
                                    ) : (
                                        <a
                                            key={btn.id}
                                            href={btn.url}
                                            target={btn.target}
                                            rel={btn.target === '_blank' ? 'noopener noreferrer' : undefined}
                                            className="text-foreground hover:text-primary transition flex items-center gap-1"
                                        >
                                            {btn.target === '_blank' && <ExternalLink className="w-3.5 h-3.5" />}
                                            {btn.label}
                                        </a>
                                    )
                                ) : (
                                    btn.display === 'button' ? (
                                        <button
                                            key={btn.id}
                                            type="button"
                                            onClick={() => setActiveModal(btn)}
                                            className={VARIANT_CLASSES[btn.variant] ?? VARIANT_CLASSES.default}
                                            style={btnStyle(btn)}
                                        >
                                            {btn.label}
                                        </button>
                                    ) : (
                                        <button
                                            key={btn.id}
                                            type="button"
                                            onClick={() => setActiveModal(btn)}
                                            className="text-foreground hover:text-primary transition"
                                        >
                                            {btn.label}
                                        </button>
                                    )
                                )
                            )}
                            {/* -- Social Icons (header) -- */}
                            {showSocialInHeader && (settings.social_facebook || settings.social_instagram || settings.social_youtube) && (
                                <div className="flex items-center gap-1">
                                    {settings.social_facebook && (
                                        <a href={settings.social_facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="p-1.5 rounded-full hover:bg-accent transition">
                                            <Facebook className="w-4 h-4" />
                                        </a>
                                    )}
                                    {settings.social_instagram && (
                                        <a href={settings.social_instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="p-1.5 rounded-full hover:bg-accent transition">
                                            <Instagram className="w-4 h-4" />
                                        </a>
                                    )}
                                    {settings.social_youtube && (
                                        <a href={settings.social_youtube} target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="p-1.5 rounded-full hover:bg-accent transition">
                                            <Youtube className="w-4 h-4" />
                                        </a>
                                    )}
                                </div>
                            )}
                            {auth?.user ? (
                                <Link href="/customer/profile" className="flex items-center gap-2 text-foreground hover:text-primary transition">
                                    <User className="w-5 h-5" />
                                    <span>{auth.user.name.split(' ')[0]}</span>
                                </Link>
                            ) : (
                                <Link href="/login" className="text-foreground hover:text-primary transition">Login</Link>
                            )}
                            <Link href="/cart" className="relative">
                                <ShoppingCart className="w-6 h-6 text-foreground hover:text-primary transition" />
                                {cartCount > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-semibold">
                                        {cartCount > 99 ? '99+' : cartCount}
                                    </span>
                                )}
                            </Link>
                        </nav>

                        <div className="flex lg:hidden items-center gap-4">
                            <Link href="/cart" className="relative">
                                <ShoppingCart className="w-6 h-6 text-foreground hover:text-primary transition" />
                                {cartCount > 0 && (
                                    <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-semibold">
                                        {cartCount > 99 ? '99+' : cartCount}
                                    </span>
                                )}
                            </Link>
                            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="text-foreground hover:text-primary transition">
                                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                            </button>
                        </div>
                    </div>

                    {/* -- Separate search row (desktop only) -- */}
                    {searchSeparateRow && (
                        <div className="hidden md:flex pb-3">
                            <SearchBox containerRef={searchContainerRef} {...searchBoxProps} />
                        </div>
                    )}

                    <div className="md:hidden pb-4">
                        <SearchBox containerRef={mobileSearchContainerRef} {...searchBoxProps} />
                    </div>

                    {mobileMenuOpen && (
                        <nav className="lg:hidden border-t border-border py-4">
                            <div className="flex flex-col space-y-4">
                                <Link href="/" className="text-foreground hover:text-primary transition px-2 py-1" onClick={() => setMobileMenuOpen(false)}>Home</Link>
                                <Link href="/products" className="text-foreground hover:text-primary transition px-2 py-1" onClick={() => setMobileMenuOpen(false)}>Products</Link>
                                <Link href="/deals" className="text-primary font-semibold hover:text-primary/80 transition px-2 py-1" onClick={() => setMobileMenuOpen(false)}>??? Deals</Link>
                                <Link href="/about-us" className="text-foreground hover:text-primary transition px-2 py-1" onClick={() => setMobileMenuOpen(false)}>About</Link>
                                <Link href="/contact-us" className="text-foreground hover:text-primary transition px-2 py-1" onClick={() => setMobileMenuOpen(false)}>Contact</Link>
                                {/* -- Dynamic Web Pages (mobile header) -- */}
                                {headerNavPages.map((page) => (
                                    <Link key={page.id} href={`/${page.slug}`} className="text-foreground hover:text-primary transition px-2 py-1" onClick={() => setMobileMenuOpen(false)}>
                                        {page.title}
                                    </Link>
                                ))}
                                {/* -- Custom Buttons (mobile) -- */}
                                {customButtons.map((btn) =>
                                    btn.action === 'redirect' ? (
                                        <a
                                            key={btn.id}
                                            href={btn.url}
                                            target={btn.target}
                                            rel={btn.target === '_blank' ? 'noopener noreferrer' : undefined}
                                            className="text-foreground hover:text-primary transition px-2 py-1 flex items-center gap-1.5"
                                            style={btn.display === 'button' ? btnStyle(btn) : undefined}
                                            onClick={() => setMobileMenuOpen(false)}
                                        >
                                            {btn.target === '_blank' && <ExternalLink className="w-3.5 h-3.5" />}
                                            {btn.label}
                                        </a>
                                    ) : (
                                        <button
                                            key={btn.id}
                                            type="button"
                                            className="text-foreground hover:text-primary transition px-2 py-1 text-left flex items-center gap-1.5"
                                            style={btn.display === 'button' ? btnStyle(btn) : undefined}
                                            onClick={() => { setMobileMenuOpen(false); setActiveModal(btn); }}
                                        >
                                            {btn.label}
                                        </button>
                                    )
                                )}
                                {/* -- Social Icons (mobile header) -- */}
                                {showSocialInHeader && (settings.social_facebook || settings.social_instagram || settings.social_youtube) && (
                                    <div className="flex items-center gap-2 px-2 py-1">
                                        {settings.social_facebook && (
                                            <a href={settings.social_facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="p-1.5 rounded-full hover:bg-accent transition">
                                                <Facebook className="w-4 h-4" />
                                            </a>
                                        )}
                                        {settings.social_instagram && (
                                            <a href={settings.social_instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="p-1.5 rounded-full hover:bg-accent transition">
                                                <Instagram className="w-4 h-4" />
                                            </a>
                                        )}
                                        {settings.social_youtube && (
                                            <a href={settings.social_youtube} target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="p-1.5 rounded-full hover:bg-accent transition">
                                                <Youtube className="w-4 h-4" />
                                            </a>
                                        )}
                                    </div>
                                )}
                                {auth?.user ? (
                                    <Link href="/customer/profile" className="flex items-center gap-2 text-foreground hover:text-primary transition px-2 py-1" onClick={() => setMobileMenuOpen(false)}>
                                        <User className="w-5 h-5" />My Profile
                                    </Link>
                                ) : (
                                    <Link href="/login" className="text-foreground hover:text-primary transition px-2 py-1" onClick={() => setMobileMenuOpen(false)}>Login</Link>
                                )}
                            </div>
                        </nav>
                    )}
                </div>
            </header>
            <SocialProofBar />

            {/* -- Custom Button Modal -- */}
            <Dialog open={activeModal !== null} onOpenChange={(open) => { if (!open) setActiveModal(null); }}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>{activeModal?.modal_title || ''}</DialogTitle>
                        <DialogDescription className="sr-only">Custom content</DialogDescription>
                    </DialogHeader>
                    {activeModal?.modal_content ? (
                        <div
                            className="prose prose-sm dark:prose-invert max-w-none"
                            dangerouslySetInnerHTML={{ __html: activeModal.modal_content }}
                        />
                    ) : (
                        <p className="text-sm text-muted-foreground">(no content)</p>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}
