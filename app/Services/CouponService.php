<?php

namespace App\Services;

use App\Models\Coupon;
use App\Models\CouponUsage;
use Illuminate\Support\Facades\DB;

class CouponService
{
    /**
     * Validate and apply a coupon code to an order total.
     *
     * Returns an array: ['valid' => bool, 'discount' => float, 'message' => string, 'coupon' => Coupon|null]
     */
    public function apply(string $code, float $orderTotal, int $userId, bool $isFirstOrder = false): array
    {
        $coupon = Coupon::whereRaw('UPPER(code) = ?', [strtoupper(trim($code))])
            ->where('is_active', true)
            ->first();

        if (! $coupon) {
            return ['valid' => false, 'discount' => 0, 'message' => 'Invalid or expired coupon code.', 'coupon' => null];
        }

        // Date checks
        if ($coupon->starts_at && now()->lt($coupon->starts_at)) {
            return ['valid' => false, 'discount' => 0, 'message' => 'This coupon is not yet active.', 'coupon' => null];
        }
        if ($coupon->expires_at && now()->gt($coupon->expires_at)) {
            return ['valid' => false, 'discount' => 0, 'message' => 'This coupon has expired.', 'coupon' => null];
        }

        // Usage limit
        if ($coupon->usage_limit && $coupon->used_count >= $coupon->usage_limit) {
            return ['valid' => false, 'discount' => 0, 'message' => 'This coupon has reached its usage limit.', 'coupon' => null];
        }

        // Per-user limit
        if ($coupon->per_user_limit) {
            $userUses = CouponUsage::where('coupon_id', $coupon->id)->where('user_id', $userId)->count();
            if ($userUses >= $coupon->per_user_limit) {
                return ['valid' => false, 'discount' => 0, 'message' => 'You have already used this coupon.', 'coupon' => null];
            }
        }

        // First order only
        if ($coupon->first_order_only && ! $isFirstOrder) {
            return ['valid' => false, 'discount' => 0, 'message' => 'This coupon is only valid on your first order.', 'coupon' => null];
        }

        // Min order value
        if ($coupon->min_order_value && $orderTotal < $coupon->min_order_value) {
            return ['valid' => false, 'discount' => 0, 'message' => "Minimum order value of ₹{$coupon->min_order_value} required.", 'coupon' => null];
        }

        $discount = $this->calculateDiscount($coupon, $orderTotal);

        return ['valid' => true, 'discount' => $discount, 'message' => "Coupon applied! Saving ₹{$discount}.", 'coupon' => $coupon];
    }

    /**
     * Record usage after order is placed.
     */
    public function recordUsage(int $couponId, int $userId, int $orderId, float $discount): void
    {
        CouponUsage::create([
            'coupon_id'        => $couponId,
            'user_id'          => $userId,
            'order_id'         => $orderId,
            'discount_applied' => $discount,
        ]);

        Coupon::where('id', $couponId)->increment('used_count');
    }

    private function calculateDiscount(Coupon $coupon, float $orderTotal): float
    {
        $discount = match ($coupon->type) {
            'flat'          => min($coupon->value, $orderTotal),
            'percent'       => min(
                                    round($orderTotal * $coupon->value / 100, 2),
                                    $coupon->max_discount ?? PHP_FLOAT_MAX
                               ),
            'free_shipping' => 0, // handled separately at checkout
            'buy_x_get_y'   => 0, // product-level — handled at item calculation
            default         => 0,
        };

        return max(0, $discount);
    }
}
