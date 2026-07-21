/** Resolve effective min qty for a product (product override → store setting → 1). */
export function effectiveMinQty(
    product?: { min_order_qty?: number | string | null } | null,
    settings?: { min_qty_per_product?: number | string | null } | null,
): number {
    const raw = product?.min_order_qty;
    if (raw !== null && raw !== undefined && raw !== '' && Number(raw) > 0) {
        return Math.max(1, Math.floor(Number(raw)));
    }
    const fallback = Number(settings?.min_qty_per_product ?? 1);
    return Math.max(1, Math.floor(fallback) || 1);
}

/** Resolve effective max qty (null = unlimited). */
export function effectiveMaxQty(
    product?: { max_order_qty?: number | string | null } | null,
    settings?: { max_qty_per_product?: number | string | null } | null,
): number | null {
    const raw = product?.max_order_qty;
    if (raw !== null && raw !== undefined && raw !== '' && Number(raw) > 0) {
        return Math.floor(Number(raw));
    }
    const fallback = Number(settings?.max_qty_per_product ?? 0);
    return fallback > 0 ? Math.floor(fallback) : null;
}

/** Cap for UI (+ button): stock and optional max order qty. */
export function maxAllowedQty(
    stock: number,
    product?: { max_order_qty?: number | string | null } | null,
    settings?: { max_qty_per_product?: number | string | null } | null,
): number {
    const maxOrder = effectiveMaxQty(product, settings);
    if (maxOrder != null) {
        return Math.min(Math.max(0, stock), maxOrder);
    }
    return Math.max(0, stock);
}

export function maxQtyReachedMessage(
    maxOrder: number | null,
    productName?: string,
): string {
    if (maxOrder != null && maxOrder > 0) {
        return productName
            ? `Maximum quantity for ${productName} is ${maxOrder} per order.`
            : `Maximum quantity is ${maxOrder} per order.`;
    }
    return 'Maximum stock reached.';
}
