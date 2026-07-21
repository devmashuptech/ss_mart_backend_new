import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import BannerCarousel from '../components/BannerCarousel';
import { Trash2, ShoppingBag, Plus, Minus, ShoppingCart, ArrowRight, PackageX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cartService, CartItem } from '@/lib/cart';
import { useState, useEffect } from 'react';
import { handleApiResponse } from '@/lib/toast';
import { useCart } from '@/contexts/CartContext';
import { gaBeginCheckout } from '@/lib/ga';
import { effectiveMaxQty, maxAllowedQty, maxQtyReachedMessage } from '@/lib/orderLimits';
import { toast } from 'sonner';

interface Banner {
    id: number;
    image: string;
    title: string | null;
    link: string | null;
}

interface CartProps {
    cartCount: number;
    banners: Banner[];
    custom_delivery_charge_mode?: boolean;
}

export default function Cart({ cartCount, banners, custom_delivery_charge_mode = false }: CartProps) {
    const { updateCartCount } = useCart();
    const { settings } = usePage().props as any;
    const [cartData, setCartData] = useState<{
        cart: CartItem[];
        totalAmount: number;
        itemCount: number;
        deliveryCharge: number;
        min_order_amount: number;
        max_order_amount: number;
        free_delivery_above: number;
    }>({
        cart: [],
        totalAmount: 0,
        itemCount: 0,
        deliveryCharge: 0,
        min_order_amount: 0,
        max_order_amount: 0,
        free_delivery_above: 0,
    });
    const [loading, setLoading] = useState(true);
    const [updatingItems, setUpdatingItems] = useState<Set<string>>(new Set());
    const [weightInputs, setWeightInputs] = useState<Record<string, string>>({});

    useEffect(() => {
        loadCart();
    }, []);

    const loadCart = async () => {
        setLoading(true);
        try {
            const data = await cartService.getCart();
            setCartData(data);
        } catch (error) {
            console.error('Failed to load cart:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateQuantity = async (cartKey: string, productId: number, variantId: number | null, newQuantity: number) => {
        setUpdatingItems(prev => new Set(prev).add(cartKey));
        try {
            const { cartCount, cartData } = await cartService.updateCart(productId, newQuantity, variantId);
            updateCartCount(cartCount);
            if (cartData) {
                setCartData(cartData);
            }
        } catch (error) {
            // Error handled by cartService
        } finally {
            setUpdatingItems(prev => {
                const next = new Set(prev);
                next.delete(cartKey);
                return next;
            });
        }
    };

    const handleRemoveItem = async (cartKey: string, productId: number, variantId: number | null) => {
        setUpdatingItems(prev => new Set(prev).add(cartKey));
        try {
            const { cartCount, cartData } = await cartService.removeFromCart(productId, variantId);
            updateCartCount(cartCount);
            if (cartData) {
                setCartData(cartData);
            }
        } catch (error) {
            // Error handled by cartService
        } finally {
            setUpdatingItems(prev => {
                const next = new Set(prev);
                next.delete(cartKey);
                return next;
            });
        }
    };

    const handleClearCart = async () => {
        if (confirm('Are you sure you want to clear your cart?')) {
            try {
                const { cartCount, cartData } = await cartService.clearCart();
                updateCartCount(cartCount);
                if (cartData) {
                    setCartData(cartData);
                }
            } catch (error) {
                // Error handled by cartService
            }
        }
    };

    const handleCheckout = () => {
        // GA4 — begin_checkout
        gaBeginCheckout(
            cartData.cart.map((item) => ({
                item_id: item.product.id,
                item_name: item.product.pname,
                price: item.variant
                    ? (item.variant.sale_price ?? item.variant.price)
                    : (parseFloat(item.product.sprice) || 0),
                quantity: item.quantity,
            })),
            cartData.totalAmount,
        );
        router.visit('/checkout');
    };

    if (loading) {
        return (
            <>
                <Head title="Shopping Cart" />
                <div className="min-h-screen flex flex-col bg-background">
                    <Header cartCount={cartCount} />
                    <main className="flex-grow container mx-auto px-4 py-8">
                        <div className="flex items-center justify-center h-64">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
                        </div>
                    </main>
                    <Footer />
                </div>
            </>
        );
    }

    const isEmpty = !cartData.cart || cartData.cart.length === 0;
    const isBelowMinOrder = cartData.min_order_amount > 0 && cartData.totalAmount < cartData.min_order_amount;
    const isAboveMaxOrder = (cartData.max_order_amount ?? 0) > 0 && cartData.totalAmount > cartData.max_order_amount;
    const freeDeliveryGap = !custom_delivery_charge_mode && cartData.free_delivery_above > 0 && cartData.deliveryCharge > 0
        ? Math.max(0, cartData.free_delivery_above - cartData.totalAmount)
        : 0;

    return (
        <>
            <Head title="Shopping Cart" />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                {/* Banner */}
                {banners && banners.length > 0 && (
                    <BannerCarousel banners={banners} />
                )}

                <main className="flex-grow">
                    <div className="bg-card border-b shadow-sm">
                        <div className="container mx-auto px-4 py-6">
                            <h1 className="text-3xl font-bold text-foreground flex items-center">
                                <ShoppingCart className="mr-3 h-8 w-8 text-primary" />
                                Shopping Cart
                                <span className="ml-3 text-lg font-normal text-muted-foreground">
                                    ({cartData.itemCount} {cartData.itemCount === 1 ? 'item' : 'items'})
                                </span>
                            </h1>
                        </div>
                    </div>

                    {isEmpty ? (
                        <div className="container mx-auto px-4 py-16">
                            <div className="max-w-md mx-auto bg-card rounded-lg shadow-sm p-12 text-center">
                                <div className="mb-6">
                                    <PackageX className="h-24 w-24 text-muted mx-auto" />
                                </div>
                                <h2 className="text-2xl font-bold text-foreground mb-3">Your cart is empty</h2>
                                <p className="text-muted-foreground mb-8">
                                    Looks like you haven't added any items to your cart yet.
                                </p>
                                <Link href="/">
                                    <Button className="bg-primary hover:bg-primary/90 text-white">
                                        <ShoppingBag className="mr-2 h-5 w-5" />
                                        Continue Shopping
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div className="container mx-auto px-4 py-8">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                {/* Cart Items */}
                                <div className="lg:col-span-2 space-y-4">
                                    {/* Clear Cart Button */}
                                    <div className="flex justify-end">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={handleClearCart}
                                            className="text-red-600 hover:text-red-700 hover:border-red-600"
                                        >
                                            <Trash2 className="mr-2 h-4 w-4" />
                                            Clear Cart
                                        </Button>
                                    </div>

                                    {/* Cart Items List */}
                                    <div className="space-y-4">
                                        {cartData.cart.map((item) => {
                                            const cartKey = item.cart_key ?? String(item.product.id);
                                            const isUpdating = updatingItems.has(cartKey);
                                            const maxStock = item.variant?.stock ?? parseInt(item.product.stock);
                                            const maxOrder = item.max_order_qty ?? effectiveMaxQty(item.product, settings);
                                            const maxAllowed = maxAllowedQty(maxStock, { max_order_qty: maxOrder }, settings);
                                            const atMaxQty = item.quantity >= maxAllowed;

                                            return (
                                                <div
                                                    key={cartKey}
                                                    className={`bg-card rounded-lg shadow-sm p-4 transition ${isUpdating ? 'opacity-50' : ''
                                                        }`}
                                                >
                                                    <div className="flex gap-4">
                                                        <Link
                                                            href={`/product/${item.product.id}`}
                                                            className="flex-shrink-0"
                                                        >
                                                            <img
                                                                src={item.product.pimg}
                                                                alt={item.product.pname}
                                                                className="w-24 h-24 object-cover rounded-lg"
                                                            />
                                                        </Link>

                                                        <div className="flex-grow">
                                                            <Link
                                                                href={`/product/${item.product.id}`}
                                                                className="font-semibold text-foreground hover:text-primary line-clamp-2"
                                                            >
                                                                {item.product.pname}
                                                            </Link>
                                                            {item.variant?.label ? (
                                                                <p className="text-sm text-price-text font-medium mt-0.5">
                                                                    {item.variant.label}
                                                                </p>
                                                            ) : (
                                                                <p className="text-sm text-muted-foreground mt-1">
                                                                    {item.product.pgms}{item.product.unit ? ` ${item.product.unit}` : ''}
                                                                </p>
                                                            )}
                                                            {item.product.is_weight_based ? (
                                                                <p className="text-lg font-bold text-price-text mt-2">
                                                                    ₹{parseFloat(item.product.price_per_unit as string).toFixed(2)} / {item.product.weight_unit || 'kg'}
                                                                </p>
                                                            ) : item.variant ? (
                                                                <div className="flex items-center gap-2 mt-2">
                                                                    <p className="text-lg font-bold text-price-text">
                                                                        ₹{(item.variant.sale_price ?? item.variant.price).toFixed(2)}
                                                                    </p>
                                                                    {item.variant.sale_price !== null && item.variant.sale_price < item.variant.price && (
                                                                        <p className="text-sm text-muted-foreground line-through">
                                                                            ₹{item.variant.price.toFixed(2)}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ) : item.deal_price !== null && item.deal_price < parseFloat(item.product.sprice) ? (
                                                                <div className="flex items-center gap-2 mt-2">
                                                                    <p className="text-lg font-bold text-price-text">
                                                                        ₹{item.deal_price.toFixed(2)}
                                                                    </p>
                                                                    <p className="text-sm text-muted-foreground line-through">
                                                                        ₹{item.original_price.toFixed(2)}
                                                                    </p>
                                                                </div>
                                                            ) : (
                                                                <p className="text-lg font-bold text-price-text mt-2">
                                                                    ₹{parseFloat(item.product.sprice).toFixed(2)}
                                                                </p>
                                                            )}
                                                            {item.free_qty > 0 && (
                                                                <span className="inline-block mt-1 text-xs bg-green-100 text-green-700 font-semibold px-2 py-0.5 rounded">
                                                                    +{item.free_qty} item{item.free_qty > 1 ? 's' : ''} FREE!
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div className="flex flex-col items-end justify-between">
                                                            <button
                                                                onClick={() => handleRemoveItem(cartKey, item.product.id, item.variant_id ?? null)}
                                                                disabled={isUpdating}
                                                                className="text-red-600 hover:text-red-700 disabled:opacity-50"
                                                            >
                                                                <Trash2 className="w-5 h-5" />
                                                            </button>

                                                            {item.product.is_weight_based ? (
                                                                <div className="flex items-center gap-1">
                                                                    <input
                                                                        type="number"
                                                                        min="0.1"
                                                                        step="0.1"
                                                                        value={weightInputs[cartKey] ?? String(item.quantity)}
                                                                        onChange={e => setWeightInputs(prev => ({ ...prev, [cartKey]: e.target.value }))}
                                                                        onBlur={e => {
                                                                            const val = parseFloat(e.target.value) || 0.1;
                                                                            handleUpdateQuantity(cartKey, item.product.id, item.variant_id ?? null, val);
                                                                        }}
                                                                        disabled={isUpdating}
                                                                        className="w-16 border border-border rounded px-1 py-0.5 text-center font-semibold text-sm disabled:opacity-50"
                                                                    />
                                                                    <span className="text-sm text-muted-foreground">{item.product.weight_unit || 'kg'}</span>
                                                                </div>
                                                            ) : (
                                                                <div className="flex items-center gap-2">
                                                                    <button
                                                                        onClick={() =>
                                                                            handleUpdateQuantity(
                                                                                cartKey,
                                                                                item.product.id,
                                                                                item.variant_id ?? null,
                                                                                item.quantity - 1
                                                                            )
                                                                        }
                                                                        disabled={isUpdating}
                                                                        className="p-1 border border-border rounded hover:bg-muted disabled:opacity-50"
                                                                    >
                                                                        <Minus className="w-4 h-4" />
                                                                    </button>
                                                                    <span className="font-semibold w-8 text-center">
                                                                        {item.quantity}
                                                                    </span>
                                                                    <button
                                                                        onClick={() => {
                                                                            if (atMaxQty) {
                                                                                toast.warning(
                                                                                    maxQtyReachedMessage(
                                                                                        maxOrder != null && item.quantity >= maxOrder ? maxOrder : null,
                                                                                        item.product.pname,
                                                                                    ),
                                                                                );
                                                                                return;
                                                                            }
                                                                            handleUpdateQuantity(
                                                                                cartKey,
                                                                                item.product.id,
                                                                                item.variant_id ?? null,
                                                                                item.quantity + 1
                                                                            );
                                                                        }}
                                                                        disabled={isUpdating}
                                                                        className={`p-1 border border-border rounded hover:bg-muted disabled:opacity-50 ${atMaxQty ? 'opacity-50' : ''}`}
                                                                    >
                                                                        <Plus className="w-4 h-4" />
                                                                    </button>
                                                                </div>
                                                            )}
                                                            {(maxOrder != null || item.min_order_qty) && (
                                                                <p className="text-xs text-muted-foreground mt-1">
                                                                    {item.min_order_qty ? `Min ${item.min_order_qty}` : null}
                                                                    {item.min_order_qty && maxOrder != null ? ' · ' : null}
                                                                    {maxOrder != null ? `Max ${maxOrder}` : null}
                                                                </p>
                                                            )}
                                                            {atMaxQty && maxOrder != null && item.quantity >= maxOrder && (
                                                                <p className="text-xs text-amber-600 font-medium mt-1">
                                                                    Maximum quantity reached
                                                                </p>
                                                            )}

                                                            <p className="font-semibold text-foreground">
                                                                ₹{item.itemTotal.toFixed(2)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Continue Shopping */}
                                    <div className="pt-4">
                                        <Link href="/">
                                            <Button variant="outline" className="w-full py-6 text-lg font-semibold">
                                                <ShoppingBag className="mr-2 h-6 w-6" />
                                                Continue Shopping
                                            </Button>
                                        </Link>
                                    </div>
                                </div>

                                {/* Order Summary */}
                                <div className="lg:col-span-1">
                                    <div className="bg-card rounded-lg shadow-sm p-6 sticky top-4">
                                        <h2 className="text-xl font-bold text-foreground mb-4">Order Summary</h2>

                                        <div className="space-y-3 mb-6">
                                            <div className="flex justify-between text-muted-foreground">
                                                <span>Subtotal ({cartData.itemCount} items)</span>
                                                <span className="font-semibold text-price-text">₹{cartData.totalAmount.toFixed(2)}</span>
                                            </div>
                                            {(() => {
                                                const gst = cartData.cart.reduce((sum, item) => {
                                                    const rate = Number(item.product.tax_percentage ?? 0);
                                                    return rate > 0 ? sum + item.itemTotal * rate / (100 + rate) : sum;
                                                }, 0);
                                                return gst > 0 ? (
                                                    <div className="flex justify-between text-xs text-muted-foreground">
                                                        <span>GST (incl. in price)</span>
                                                        <span>₹{gst.toFixed(2)}</span>
                                                    </div>
                                                ) : null;
                                            })()}
                                            <div className="flex justify-between text-muted-foreground">
                                                <span>Delivery Fee</span>
                                                <span className="font-semibold text-price-text">
                                                    {custom_delivery_charge_mode
                                                        ? <span className="text-amber-600 text-sm">Extra — collected separately</span>
                                                        : (cartData.deliveryCharge > 0 ? `₹${cartData.deliveryCharge.toFixed(2)}` : 'FREE')
                                                    }
                                                </span>
                                            </div>
                                            {freeDeliveryGap > 0 && (
                                                <div className="text-xs text-primary bg-primary/10 rounded-md px-3 py-2">
                                                    Add ₹{freeDeliveryGap.toFixed(2)} more for <strong>FREE delivery</strong>!
                                                </div>
                                            )}
                                            <div className="border-t pt-3">
                                                <div className="flex justify-between text-lg font-bold text-foreground">
                                                    <span>Total</span>
                                                    <span className="text-price-text">₹{(cartData.totalAmount + (custom_delivery_charge_mode ? 0 : cartData.deliveryCharge)).toFixed(2)}</span>
                                                </div>
                                            </div>
                                            {isBelowMinOrder && (
                                                <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                                                    Minimum order amount is ₹{cartData.min_order_amount.toFixed(2)}. Add ₹{(cartData.min_order_amount - cartData.totalAmount).toFixed(2)} more to checkout.
                                                </div>
                                            )}
                                            {isAboveMaxOrder && (
                                                <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                                                    Maximum order amount is ₹{cartData.max_order_amount.toFixed(2)}. Reduce cart by ₹{(cartData.totalAmount - cartData.max_order_amount).toFixed(2)}.
                                                </div>
                                            )}
                                        </div>

                                        <Button
                                            onClick={handleCheckout}
                                            disabled={isBelowMinOrder || isAboveMaxOrder}
                                            className="w-full bg-primary hover:bg-primary/90 text-white py-6 text-lg disabled:bg-muted disabled:cursor-not-allowed"
                                        >
                                            {isBelowMinOrder ? 'Min. Order Not Met' : isAboveMaxOrder ? 'Max. Order Exceeded' : 'Proceed to Checkout'}
                                            {!isBelowMinOrder && !isAboveMaxOrder && <ArrowRight className="ml-2 h-5 w-5" />}
                                        </Button>

                                        {/* Additional Info */}
                                        <div className="mt-6 pt-6 border-t">
                                            <div className="space-y-3 text-sm text-muted-foreground">
                                                <div className="flex items-start">
                                                    <svg className="h-5 w-5 text-primary mr-2 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                    <span>Secure payment options</span>
                                                </div>
                                                <div className="flex items-start">
                                                    <svg className="h-5 w-5 text-primary mr-2 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                    <span>Quality products guaranteed</span>
                                                </div>
                                                <div className="flex items-start">
                                                    <svg className="h-5 w-5 text-primary mr-2 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                    <span>24/7 customer support</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </main>

                <Footer />
            </div>
        </>
    );
}
