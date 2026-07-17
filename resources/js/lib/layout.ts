import { usePage } from '@inertiajs/react';

/**
 * Returns layout-related settings derived from the shared `settings` prop.
 * containerClass – use instead of `container mx-auto px-4` in all storefront components.
 * categoriesScroll – true when categories should be in a single scrollable row.
 */
export function useLayoutSettings() {
    const { layoutSettings } = usePage().props as unknown as { layoutSettings: Record<string, string> };
    return {
        containerClass: layoutSettings?.full_width === '1' ? 'w-full px-4' : 'container mx-auto px-4',
        categoriesScroll: layoutSettings?.categories_scroll === '1',
        categoriesPageLayout: (layoutSettings?.categories_page_layout as 'grid' | 'list') || 'grid',
        productsPerRowSm: layoutSettings?.products_per_row_sm || '2',
        productsPerRowMd: layoutSettings?.products_per_row_md || '3',
        productsPerRowLg: layoutSettings?.products_per_row_lg || '4',
        featuredProductsLayout: layoutSettings?.featured_products_layout || 'horizontal',
        featuredProductsCount: parseInt(layoutSettings?.featured_products_count || '8', 10),
    };
}
