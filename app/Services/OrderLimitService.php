<?php

namespace App\Services;

use App\Models\Setting;

/**
 * Resolves store-wide and product-level order limits.
 *
 * Settings keys:
 *  - max_order_amount      (0 = no max)
 *  - min_qty_per_product   (default 1)
 *  - max_qty_per_product   (0 = no max)
 *
 * Product columns (nullable → fall back to settings):
 *  - min_order_qty
 *  - max_order_qty
 */
class OrderLimitService
{
    public static function minOrderAmount(): float
    {
        return floatval(Setting::get('min_order_amount', 0));
    }

    public static function maxOrderAmount(): float
    {
        return floatval(Setting::get('max_order_amount', 0));
    }

    public static function defaultMinQty(): int
    {
        $v = intval(Setting::get('min_qty_per_product', 1));

        return max(1, $v);
    }

    /**
     * Store-wide max qty per product. null = unlimited.
     */
    public static function defaultMaxQty(): ?int
    {
        $v = intval(Setting::get('max_qty_per_product', 0));

        return $v > 0 ? $v : null;
    }

    /**
     * Effective min qty for a product row (object/array with min_order_qty).
     */
    public static function effectiveMinQty(object|array|null $product): int
    {
        $raw = self::productValue($product, 'min_order_qty');
        if ($raw !== null && $raw !== '' && intval($raw) > 0) {
            return intval($raw);
        }

        return self::defaultMinQty();
    }

    /**
     * Effective max qty for a product. null = unlimited (still capped by stock elsewhere).
     */
    public static function effectiveMaxQty(object|array|null $product): ?int
    {
        $raw = self::productValue($product, 'max_order_qty');
        if ($raw !== null && $raw !== '' && intval($raw) > 0) {
            return intval($raw);
        }

        return self::defaultMaxQty();
    }

    /**
     * Validate line quantity against effective min/max.
     * Returns error message or null if OK.
     */
    public static function validateLineQty(float $quantity, object|array|null $product, ?string $productName = null): ?string
    {
        $name = $productName
            ?? (string) (self::productValue($product, 'pname') ?? 'this product');
        $min = self::effectiveMinQty($product);
        $max = self::effectiveMaxQty($product);

        if ($quantity < $min) {
            return "Minimum quantity for {$name} is {$min} per order.";
        }

        if ($max !== null && $quantity > $max) {
            return "Maximum quantity for {$name} is {$max} per order.";
        }

        return null;
    }

    /**
     * Validate cart/order subtotal against min/max order amount.
     * Returns ['ok' => bool, 'message' => ?string, 'is_below_min' => bool, 'is_above_max' => bool, ...].
     */
    public static function validateOrderTotal(float $cartTotal): array
    {
        $min = self::minOrderAmount();
        $max = self::maxOrderAmount();

        $isBelowMin = $min > 0 && $cartTotal < $min;
        $isAboveMax = $max > 0 && $cartTotal > $max;

        $message = null;
        if ($isBelowMin) {
            $message = 'Minimum order amount is ₹'.number_format($min, 2).'. Please add more items to your cart.';
        } elseif ($isAboveMax) {
            $message = 'Maximum order amount is ₹'.number_format($max, 2).'. Please reduce your cart total.';
        }

        return [
            'ok' => ! $isBelowMin && ! $isAboveMax,
            'message' => $message,
            'min_order_amount' => $min,
            'max_order_amount' => $max,
            'is_below_min_order' => $isBelowMin,
            'is_above_max_order' => $isAboveMax,
            'min_order_gap' => $isBelowMin ? round($min - $cartTotal, 2) : 0.0,
            'max_order_gap' => $isAboveMax ? round($cartTotal - $max, 2) : 0.0,
        ];
    }

    private static function productValue(object|array|null $product, string $key): mixed
    {
        if ($product === null) {
            return null;
        }
        if (is_array($product)) {
            return $product[$key] ?? null;
        }

        return $product->{$key} ?? null;
    }
}
