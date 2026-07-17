/**
 * Google Analytics 4 e-commerce event helpers.
 * All functions are no-ops when GA is not initialised (no __gaId set).
 */

declare const window: Window & { gtag?: (...args: unknown[]) => void };

function gtag(...args: unknown[]): void {
    if (typeof window !== 'undefined' && typeof window.gtag === 'function') {
        window.gtag(...args);
    }
}

export interface GaProduct {
    item_id: string | number;
    item_name: string;
    price: number;
    quantity?: number;
    item_category?: string;
}

/** Product detail page viewed */
export function gaViewItem(product: GaProduct): void {
    gtag('event', 'view_item', {
        currency: 'INR',
        value: product.price,
        items: [{ ...product, quantity: product.quantity ?? 1 }],
    });
}

/** Item added to cart */
export function gaAddToCart(product: GaProduct): void {
    gtag('event', 'add_to_cart', {
        currency: 'INR',
        value: product.price * (product.quantity ?? 1),
        items: [{ ...product, quantity: product.quantity ?? 1 }],
    });
}

/** User clicked "Proceed to Checkout" */
export function gaBeginCheckout(items: GaProduct[], value: number): void {
    gtag('event', 'begin_checkout', {
        currency: 'INR',
        value,
        items,
    });
}

/** Order placed successfully */
export function gaPurchase(
    transactionId: string,
    value: number,
    items: GaProduct[],
    shipping = 0,
): void {
    gtag('event', 'purchase', {
        currency: 'INR',
        transaction_id: transactionId,
        value,
        shipping,
        items,
    });
}
