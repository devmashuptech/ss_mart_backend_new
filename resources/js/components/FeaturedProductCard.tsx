import React, { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { Heart, Minus, Plus, Share2, Star } from 'lucide-react';
import { cartService } from '@/lib/cart';
import { useCart } from '@/contexts/CartContext';
import axios from 'axios';
import { handleApiError, handleApiResponse } from '@/lib/toast';
import LoginPromptModal from '@/components/LoginPromptModal';
import { effectiveMinQty, effectiveMaxQty, maxQtyReachedMessage } from '@/lib/orderLimits';
import { toast } from 'sonner';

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
    min_order_qty?: number | string | null;
}

interface FeaturedProductCardProps {
    product: Product;
    isWishlisted?: boolean;
}

export default function FeaturedProductCard({ product, isWishlisted = false }: FeaturedProductCardProps) {
    const { auth, settings } = usePage().props as any;
    const showStockQty = settings?.show_stock_quantity === '1' || settings?.show_stock_quantity === true;
    const minQty = effectiveMinQty(product, settings);
    const maxOrderQty = effectiveMaxQty(product, settings);

    const isWeightBased = !!product.is_weight_based;
    const weightUnit = product.weight_unit || 'kg';
    const pricePerUnit = parseFloat(product.price_per_unit as string) || 0;

    const isOutOfStock = !isWeightBased && (parseInt(product.stock) === 0 || product.stock === 'Out of Stock');
    const stockQty = parseInt(product.stock) || 0;
    const hasDiscount = !isWeightBased && product.discount > 0;

    const [quantity, setQuantity] = useState(0);
    const [weightInput, setWeightInput] = useState('0.5');
    const [isLoading, setIsLoading] = useState(false);
    const [isTogglingWishlist, setIsTogglingWishlist] = useState(false);
    const [isInWishlist, setIsInWishlist] = useState(isWishlisted);
    const [showLoginModal, setShowLoginModal] = useState(false);
    const { updateCartCount, cartProductIds, addCartProductId } = useCart();

    useEffect(() => {
        setIsInWishlist(isWishlisted);
    }, [isWishlisted]);

    // Reflect server-side cart state on mount / when cartProductIds loads
    useEffect(() => {
        if (cartProductIds.has(product.id)) {
            setQuantity(minQty);
        }
    }, [cartProductIds, product.id, minQty]);

    const handleAddToCart = async () => {
        setIsLoading(true);
        try {
            const qty = isWeightBased ? parseFloat(weightInput) || 0.5 : minQty;
            const { cartCount, quantity: addedQty } = await cartService.addToCart(product.id, qty);
            updateCartCount(cartCount);
            setQuantity(addedQty);
            addCartProductId(product.id);
        } catch {
            // handled by cartService
        } finally {
            setIsLoading(false);
        }
    };

    const handleIncrement = async () => {
        const stockQty = parseInt(product.stock) || 0;
        const cap = maxOrderQty != null ? Math.min(stockQty, maxOrderQty) : stockQty;
        if (quantity >= cap) {
            toast.warning(
                maxQtyReachedMessage(
                    maxOrderQty != null && quantity >= maxOrderQty ? maxOrderQty : null,
                    product.pname,
                ),
            );
            return;
        }
        setIsLoading(true);
        try {
            const { cartCount } = await cartService.updateCart(product.id, quantity + 1);
            updateCartCount(cartCount);
            setQuantity((p) => p + 1);
        } catch {
        } finally {
            setIsLoading(false);
        }
    };

    const handleDecrement = async () => {
        setIsLoading(true);
        try {
            // Dropping below min removes the line instead of erroring
            const newQty = quantity <= minQty ? 0 : quantity - 1;
            const { cartCount } = await cartService.updateCart(product.id, newQty);
            updateCartCount(cartCount);
            setQuantity(newQty);
        } catch {
        } finally {
            setIsLoading(false);
        }
    };

    const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        const url = `${window.location.origin}/product/${product.id}`;
        try {
            if (navigator.share) {
                await navigator.share({ title: product.pname, url });
            } else {
                await navigator.clipboard.writeText(url);
                handleApiResponse({ type: 'success', message: 'Link copied to clipboard!' });
            }
        } catch {
            // user cancelled
        }
    };

    const handleWishlistToggle = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (isTogglingWishlist) return;
        if (!auth?.user) {
            setShowLoginModal(true);
            return;
        }
        setIsTogglingWishlist(true);
        try {
            const response = await axios.post('/customer/wishlist/toggle', { product_id: product.id });
            handleApiResponse(response.data);
            setIsInWishlist(response.data.wishlisted);
        } catch (error) {
            handleApiError(error);
        } finally {
            setIsTogglingWishlist(false);
        }
    };

    const sellingPrice = parseFloat(product.sprice);
    const originalPrice = parseFloat(product.pprice);

    return (
        <div className="group relative bg-card rounded-xl overflow-hidden border border-card-border/60 shadow-sm hover:shadow-md transition-all duration-300 flex flex-row min-h-[110px]">
            <LoginPromptModal open={showLoginModal} onClose={() => setShowLoginModal(false)} />

            {/* Image panel */}
            <Link href={`/product/${product.id}`} className="relative shrink-0 w-24 sm:w-28 bg-muted overflow-hidden">
                <img
                    src={product.pimg}
                    alt={product.pname}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {/* Featured ribbon */}
                <div className="absolute top-0 left-0 bg-primary text-primary-foreground text-[10px] font-bold px-2 py-1 flex items-center gap-1 rounded-br-xl">
                    <Star className="h-2.5 w-2.5 fill-current" />
                    FEATURED
                </div>
                {hasDiscount && (
                    <div className="absolute bottom-2 left-2 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-md">
                        {product.discount}% OFF
                    </div>
                )}
                {isOutOfStock && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <span className="bg-card text-foreground text-xs px-3 py-1 rounded-lg font-semibold">
                            Out of Stock
                        </span>
                    </div>
                )}
            </Link>

            {/* Content panel */}
            <div className="flex flex-col flex-1 p-3 gap-1 min-w-0">
                {/* Top row: action buttons */}
                <div className="flex items-start justify-between gap-2">
                    <Link href={`/product/${product.id}`} className="flex-1 min-w-0">
                        <h3 className="font-semibold text-sm leading-snug line-clamp-1 text-foreground group-hover:text-primary transition-colors">
                            {product.pname}
                        </h3>
                    </Link>
                    <div className="flex items-center gap-1 shrink-0">
                        <button
                            type="button"
                            onClick={handleWishlistToggle}
                            aria-label={isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                            className={`rounded-full p-1.5 shadow-sm transition ${isInWishlist ? 'text-destructive bg-destructive/10' : 'text-muted-foreground hover:text-destructive bg-muted/60'} ${isTogglingWishlist ? 'opacity-60 cursor-not-allowed' : ''}`}
                        >
                            <Heart className={`h-4 w-4 ${isInWishlist ? 'fill-current' : ''}`} />
                        </button>
                        <button
                            type="button"
                            onClick={handleShare}
                            aria-label="Share product"
                            className="rounded-full p-1.5 bg-muted/60 text-muted-foreground hover:text-primary shadow-sm transition"
                        >
                            <Share2 className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                {/* Weight / unit */}
                {product.pgms && (
                    <p className="text-xs text-muted-foreground -mt-1">
                        {product.pgms}{product.unit ? ` ${product.unit}` : ''}
                    </p>
                )}

                {/* Pricing */}
                <div className="flex items-baseline gap-1.5 flex-wrap">
                    {isWeightBased ? (
                        <>
                            <span className="text-base font-bold text-price-text">₹{pricePerUnit.toFixed(2)}</span>
                            <span className="text-xs text-muted-foreground">/ {weightUnit}</span>
                        </>
                    ) : (
                        <>
                            <span className="text-base font-bold text-price-text">₹{sellingPrice.toFixed(2)}</span>
                            {hasDiscount && (
                                <span className="text-xs text-muted-foreground line-through">₹{originalPrice.toFixed(2)}</span>
                            )}
                            {hasDiscount && (
                                <span className="text-xs font-semibold text-green-600 bg-green-50 dark:bg-green-950/30 px-1 py-0.5 rounded">
                                    Save ₹{(originalPrice - sellingPrice).toFixed(0)}
                                </span>
                            )}
                        </>
                    )}
                </div>

                {/* GST & stock */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    {Number(product.tax_percentage) > 0 && (
                        <span>Incl. {Number(product.tax_percentage)}% GST</span>
                    )}
                    {showStockQty && !isWeightBased ? (
                        <span className={`font-medium ${isOutOfStock ? 'text-destructive' : stockQty <= 5 ? 'text-yellow-600' : 'text-green-600'}`}>
                            {isOutOfStock ? 'Out of Stock' : `${stockQty} left`}
                        </span>
                    ) : (
                        !isOutOfStock && <span className="font-medium text-green-600">In Stock</span>
                    )}
                </div>

                {/* Cart controls — pushed to bottom */}
                <div className="mt-auto pt-1">
                    {isOutOfStock ? (
                        <span className="text-xs text-destructive font-medium">Currently unavailable</span>
                    ) : isWeightBased ? (
                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center border border-foreground/30 rounded-lg overflow-hidden">
                                <button
                                    type="button"
                                    onClick={e => { e.preventDefault(); setWeightInput(v => (Math.max(0.1, parseFloat(v || '0') - 0.1)).toFixed(1)); }}
                                    className="px-2 py-1.5 text-foreground hover:bg-foreground/10 transition"
                                >
                                    <Minus className="w-3 h-3" />
                                </button>
                                <input
                                    type="number"
                                    min="0.1"
                                    step="0.1"
                                    value={weightInput}
                                    onChange={(e) => setWeightInput(e.target.value)}
                                    onClick={(e) => e.preventDefault()}
                                    className="w-12 bg-transparent text-foreground text-sm text-center font-medium focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                    type="button"
                                    onClick={e => { e.preventDefault(); setWeightInput(v => (parseFloat(v || '0') + 0.1).toFixed(1)); }}
                                    className="px-2 py-1.5 text-foreground hover:bg-foreground/10 transition"
                                >
                                    <Plus className="w-3 h-3" />
                                </button>
                            </div>
                            <span className="text-xs text-muted-foreground">{weightUnit}</span>
                            <span className="text-xs text-price-text font-semibold">
                                ₹{(pricePerUnit * (parseFloat(weightInput) || 0)).toFixed(2)}
                            </span>
                            {quantity === 0 ? (
                                <button
                                    onClick={handleAddToCart}
                                    disabled={isLoading || !parseFloat(weightInput)}
                                    className="ml-auto bg-primary text-primary-foreground px-4 py-1.5 rounded-lg text-sm font-semibold hover:bg-primary/90 transition disabled:opacity-50"
                                >
                                    {isLoading ? 'Adding...' : 'Add to Cart'}
                                </button>
                            ) : (
                                <button
                                    onClick={() => router.visit('/cart')}
                                    className="ml-auto bg-green-600 text-white px-4 py-1.5 rounded-lg text-sm font-semibold hover:bg-green-700 transition"
                                >
                                    Buy Now
                                </button>
                            )}
                        </div>
                    ) : quantity === 0 ? (
                        <button
                            onClick={handleAddToCart}
                            disabled={isLoading}
                            className="w-full bg-primary text-primary-foreground py-2 rounded-xl text-sm font-semibold hover:bg-primary/90 active:scale-[0.98] transition disabled:opacity-50"
                        >
                            {isLoading ? 'Adding...' : 'Add to Cart'}
                        </button>
                    ) : (
                        <button
                            onClick={() => router.visit('/cart')}
                            className="w-full bg-green-600 text-white py-2 rounded-xl text-sm font-semibold hover:bg-green-700 active:scale-[0.98] transition"
                        >
                            Buy Now
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
