import React, { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { Heart, Minus, Plus, Share2 } from 'lucide-react';
import { cartService } from '@/lib/cart';
import { useCart } from '@/contexts/CartContext';
import axios from 'axios';
import { handleApiError, handleApiResponse } from '@/lib/toast';
import LoginPromptModal from '@/components/LoginPromptModal';
import { effectiveMinQty } from '@/lib/orderLimits';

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

interface ProductCardProps {
    product: Product;
    isWishlisted?: boolean;
}

export default function ProductCard({ product, isWishlisted = false }: ProductCardProps) {
    const { auth, settings } = usePage().props as any;
    const showStockQty = settings?.show_stock_quantity === '1' || settings?.show_stock_quantity === true;
    const minQty = effectiveMinQty(product, settings);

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
        } catch (error) {
            // Error already handled by cartService
        } finally {
            setIsLoading(false);
        }
    };

    const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        const url = `${window.location.origin}/product/${product.id}`;
        const shareData = { title: product.pname, url };
        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(url);
                handleApiResponse({ type: 'success', message: 'Link copied to clipboard!' });
            }
        } catch (err) {
            // User cancelled or error — silently ignore
        }
    };

    const handleWishlistToggle = async (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.stopPropagation();
        if (isTogglingWishlist) return;

        // REQ-03: Require login before adding to wishlist
        if (!auth?.user) {
            setShowLoginModal(true);
            return;
        }

        setIsTogglingWishlist(true);
        try {
            const response = await axios.post('/customer/wishlist/toggle', {
                product_id: product.id,
            });
            handleApiResponse(response.data);
            setIsInWishlist(response.data.wishlisted);
        } catch (error) {
            handleApiError(error);
        } finally {
            setIsTogglingWishlist(false);
        }
    };

    return (
        <div className="group bg-card rounded-xl border border-card-border/60 shadow-sm hover:shadow-lg hover:border-card-border transition overflow-hidden flex flex-col">
            <LoginPromptModal open={showLoginModal} onClose={() => setShowLoginModal(false)} />
            <Link href={`/product/${product.id}`} className="block flex-1 flex flex-col">
                <div className="relative aspect-square bg-muted overflow-hidden">
                    <button
                        type="button"
                        onClick={handleWishlistToggle}
                        aria-label={isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                        className={`absolute top-2 left-2 z-10 rounded-full p-2 shadow-sm transition ${isInWishlist
                            ? 'bg-card text-destructive'
                            : 'bg-card text-muted-foreground hover:text-destructive'
                            } ${isTogglingWishlist ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                        <Heart className={`h-4 w-4 ${isInWishlist ? 'fill-current' : ''}`} />
                    </button>
                    <button
                        type="button"
                        onClick={handleShare}
                        aria-label="Share product"
                        className="absolute top-2 right-2 z-10 rounded-full p-2 bg-card text-muted-foreground hover:text-primary shadow-sm transition"
                    >
                        <Share2 className="h-4 w-4" />
                    </button>
                    <img
                        src={product.pimg}
                        alt={product.pname}
                        className="w-full h-full object-cover group-hover:scale-105 transition"
                    />
                    {hasDiscount && (
                        <div className="absolute bottom-2 right-2 bg-red-500 text-white px-2 py-1 rounded-md text-xs font-bold">
                            {product.discount}% OFF
                        </div>
                    )}
                    {isOutOfStock && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                            <span className="bg-card text-foreground px-4 py-2 rounded-lg font-semibold">
                                Out of Stock
                            </span>
                        </div>
                    )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                    <h3 className="font-semibold text-sm mb-2 line-clamp-2 min-h-5 text-foreground">
                        {product.pname}
                    </h3>
                    {product.pgms && (
                        <p className="text-xs text-muted-foreground mb-2">
                            {product.pgms}{product.unit ? ` ${product.unit}` : ''}
                        </p>
                    )}
                    <div className="mt-auto">
                        {isWeightBased ? (
                            <div className="space-y-0.5">
                                <div className="flex items-baseline gap-1">
                                    <span className="text-lg font-bold text-price-text">
                                        ₹{pricePerUnit.toFixed(2)}
                                    </span>
                                    <span className="text-xs text-muted-foreground">/ {weightUnit}</span>
                                </div>
                            </div>
                        ) : (
                            <div className="flex items-center space-x-2">
                                <span className="text-lg font-bold text-price-text">
                                    ₹{parseFloat(product.sprice).toFixed(2)}
                                </span>
                                {hasDiscount && (
                                    <span className="text-sm text-muted-foreground line-through">
                                        ₹{parseFloat(product.pprice).toFixed(2)}
                                    </span>
                                )}
                            </div>
                        )}
                        {Number(product.tax_percentage) > 0 && (
                            <p className="text-xs text-muted-foreground mt-1">
                                Incl. {Number(product.tax_percentage)}% GST
                            </p>
                        )}
                        {/* REQ-05: Stock display */}
                        {showStockQty && !isWeightBased ? (
                            <p className={`text-xs mt-1 font-medium ${isOutOfStock ? 'text-destructive' : stockQty <= 5 ? 'text-yellow-600' : 'text-green-600'}`}>
                                {isOutOfStock ? 'Out of Stock' : `${stockQty} left`}
                            </p>
                        ) : (
                            !isOutOfStock && (
                                <p className="text-xs mt-1 font-medium text-green-600">In Stock</p>
                            )
                        )}
                    </div>
                </div>
            </Link>
            {isOutOfStock ? (
                <div className="px-4 pb-4" />
            ) : (
                <div className="px-4 pb-4">
                    {isWeightBased ? (
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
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
                                        onChange={e => setWeightInput(e.target.value)}
                                        onClick={e => e.preventDefault()}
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
                                <span className="text-xs text-muted-foreground font-medium">{weightUnit}</span>
                                <span className="text-xs text-price-text font-semibold ml-auto">
                                    ₹{(pricePerUnit * (parseFloat(weightInput) || 0)).toFixed(2)}
                                </span>
                            </div>
                            {quantity === 0 ? (
                                <button
                                    onClick={handleAddToCart}
                                    disabled={isLoading || !parseFloat(weightInput)}
                                    className="w-full bg-primary text-primary-foreground py-2 rounded-lg text-sm font-semibold hover:bg-primary/90 transition disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isLoading ? 'Adding...' : 'Add to Cart'}
                                </button>
                            ) : (
                                <button
                                    onClick={() => router.visit('/cart')}
                                    className="w-full bg-green-600 text-white py-2 rounded-lg text-sm font-semibold hover:bg-green-700 transition"
                                >
                                    Buy Now
                                </button>
                            )}
                        </div>
                    ) : (
                        quantity === 0 ? (
                            <button
                                onClick={handleAddToCart}
                                disabled={isLoading}
                                className="w-full bg-primary text-primary-foreground py-2 rounded-lg text-sm font-semibold hover:bg-primary/90 transition disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isLoading ? 'Adding...' : 'Add to Cart'}
                            </button>
                        ) : (
                            <button
                                onClick={() => router.visit('/cart')}
                                className="w-full bg-green-600 text-white py-2 rounded-lg text-sm font-semibold hover:bg-green-700 transition"
                            >
                                Buy Now
                            </button>
                        )
                    )}
                </div>
            )}
        </div>
    );
}
