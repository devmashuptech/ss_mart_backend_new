<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class DealService
{
    /**
     * Get a map of product_id => deal for a batch of products (efficient for listings).
     * Returns [product_id => augmented deal object or null].
     *
     * @param  \stdClass[]  $products  Each must have ->id, ->cid, ->sprice
     */
    public static function getDealMapForProducts(array $products): array
    {
        if (empty($products)) {
            return [];
        }

        $now = now();
        $storeId = \App\Services\StoreService::currentId();

        // Load all currently active deals ordered by priority desc
        $deals = DB::table('deals')
            ->where('store_id', $storeId)
            ->where('is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>', $now);
            })
            ->orderByDesc('priority')
            ->get();

        if ($deals->isEmpty()) {
            return [];
        }

        $dealIds = $deals->pluck('id')->all();

        // Load all deal_products and deal_categories for those deals
        $dealProductMap = DB::table('deal_products')
            ->whereIn('deal_id', $dealIds)
            ->get()
            ->groupBy('deal_id');

        $dealCategoryMap = DB::table('deal_categories')
            ->whereIn('deal_id', $dealIds)
            ->get()
            ->groupBy('deal_id');

        // Index deals by id for quick lookup
        $indexedDeals = $deals->keyBy('id');

        $result = [];

        foreach ($products as $product) {
            $best = null;

            foreach ($deals as $deal) {
                $matches = false;

                if ($deal->scope === 'product' || $deal->scope === 'bundle') {
                    $productIds = ($dealProductMap[$deal->id] ?? collect())->pluck('product_id')->all();
                    $matches = in_array($product->id, $productIds);
                } elseif ($deal->scope === 'category') {
                    $categoryIds = ($dealCategoryMap[$deal->id] ?? collect())->pluck('category_id')->all();
                    $matches = in_array($product->cid ?? 0, $categoryIds);
                }

                if ($matches) {
                    $best = $deal;
                    break; // already sorted by priority desc, first match wins
                }
            }

            $result[$product->id] = $best
                ? self::augmentDeal($best, floatval($product->sprice))
                : null;
        }

        return $result;
    }

    /**
     * Get the winning active deal for a single product.
     * Checks: product-scoped deals, category-scoped deals.
     * When multiple match, the one with highest priority wins.
     *
     * Returns a deal object augmented with computed deal_price, or null.
     */
    public static function getDealForProduct(object $product): ?object
    {
        $now = now();
        $storeId = \App\Services\StoreService::currentId();

        // 1. Deals directly attached to this product
        $productDeals = DB::table('deals')
            ->join('deal_products', 'deals.id', '=', 'deal_products.deal_id')
            ->where('deal_products.product_id', $product->id)
            ->where('deals.store_id', $storeId)
            ->where('deals.is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('deals.starts_at')->orWhere('deals.starts_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('deals.ends_at')->orWhere('deals.ends_at', '>', $now);
            })
            ->select('deals.*')
            ->get();

        // 2. Deals attached to the product's category
        $categoryDeals = DB::table('deals')
            ->join('deal_categories', 'deals.id', '=', 'deal_categories.deal_id')
            ->where('deal_categories.category_id', $product->cid ?? 0)
            ->where('deals.store_id', $storeId)
            ->where('deals.is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('deals.starts_at')->orWhere('deals.starts_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('deals.ends_at')->orWhere('deals.ends_at', '>', $now);
            })
            ->select('deals.*')
            ->get();

        $all = $productDeals->merge($categoryDeals)->sortByDesc('priority');
        $deal = $all->first();

        if (! $deal) {
            return null;
        }

        return self::augmentDeal($deal, floatval($product->sprice));
    }

    /**
     * Augment a deal with the computed deal_price for a given base price.
     */
    public static function augmentDeal(object $deal, float $basePrice): object
    {
        $dealPrice = match ($deal->type) {
            'percentage' => round($basePrice - ($basePrice * $deal->value / 100), 2),
            'fixed' => round(max(0, $basePrice - $deal->value), 2),
            'flat_price' => round(floatval($deal->value), 2),
            'buy_x_get_y' => $basePrice, // price unchanged; display logic handled client-side
            default => $basePrice,
        };

        $result = clone $deal;
        $result->deal_price = $dealPrice;
        $result->original_price = $basePrice;
        $result->image_url = $deal->image;
        // Always expose buy/get qty so callers can compute free units
        $result->buy_qty = intval($deal->buy_qty ?? 1);
        $result->get_qty = intval($deal->get_qty ?? 1);

        return $result;
    }

    /**
     * Get all currently active deals with their attached products/categories.
     */
    public static function getActiveDeals(): \Illuminate\Support\Collection
    {
        $now = now();
        $storeId = \App\Services\StoreService::currentId();

        $deals = DB::table('deals')
            ->where('store_id', $storeId)
            ->where('is_active', true)
            ->where(function ($q) use ($now) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>', $now);
            })
            ->orderByDesc('priority')
            ->get();

        return $deals->map(function ($deal) use ($storeId) {
            $deal->image_url = $deal->image;

            // Attach product IDs
            $deal->product_ids = DB::table('deal_products')
                ->where('deal_id', $deal->id)
                ->pluck('product_id');

            // Attach category IDs
            $deal->category_ids = DB::table('deal_categories')
                ->where('deal_id', $deal->id)
                ->pluck('category_id');

            // Attach product previews (up to 10)
            $deal->products = DB::table('product')
                ->join('deal_products', 'product.id', '=', 'deal_products.product_id')
                ->where('deal_products.deal_id', $deal->id)
                ->where('product.store_id', $storeId)
                ->where('product.status', 1)
                ->select('product.id', 'product.pname', 'product.sname', 'product.pimg', 'product.sprice', 'product.pgms')
                ->limit(10)
                ->get()
                ->map(fn ($p) => array_merge((array) $p, [
                    'deal' => self::augmentDeal($deal, floatval($p->sprice)),
                ]));

            return $deal;
        });
    }

    /**
     * Compute deal_price directly from deal type + value.
     * Used when the base price is already known separately.
     */
    public static function computeDealPrice(string $type, float $value, float $basePrice): float
    {
        return match ($type) {
            'percentage' => round($basePrice - ($basePrice * $value / 100), 2),
            'fixed' => round(max(0, $basePrice - $value), 2),
            'flat_price' => round($value, 2),
            'buy_x_get_y' => $basePrice,
            default => $basePrice,
        };
    }
}
