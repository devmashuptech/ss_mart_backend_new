<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Coupon extends Model
{
    protected $fillable = [
        'store_id',
        'code', 'name', 'description', 'type', 'value', 'max_discount',
        'min_order_value', 'buy_quantity', 'get_quantity', 'get_product_id',
        'first_order_only', 'usage_limit', 'per_user_limit', 'used_count',
        'starts_at', 'expires_at', 'is_active', 'created_by',
    ];

    protected $casts = [
        'value' => 'float',
        'max_discount' => 'float',
        'min_order_value' => 'float',
        'first_order_only' => 'boolean',
        'is_active' => 'boolean',
        'starts_at' => 'datetime',
        'expires_at' => 'datetime',
        'buy_quantity' => 'integer',
        'get_quantity' => 'integer',
        'usage_limit' => 'integer',
        'per_user_limit' => 'integer',
        'used_count' => 'integer',
    ];

    public function usages(): HasMany
    {
        return $this->hasMany(CouponUsage::class);
    }

    public function usageByUser(int $userId): int
    {
        return $this->usages()->where('user_id', $userId)->count();
    }
}
