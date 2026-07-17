<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Store extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'owner_user_id',
        'logo',
        'tagline',
        'phone',
        'email',
        'address',
        'city',
        'state',
        'pincode',
        'currency',
        'timezone',
        'language',
        'razorpay_key_id',
        'razorpay_key_secret',
        'gstin',
        'state_code',
        'supply_type',
        'instagram_url',
        'facebook_url',
        'youtube_url',
        'whatsapp_number',
        'min_order_amount',
        'cod_limit',
        'delivery_radius_km',
        'is_active',
    ];

    protected $casts = [
        'razorpay_key_secret' => 'encrypted',
        'is_active'           => 'boolean',
        'min_order_amount'    => 'decimal:2',
        'cod_limit'           => 'decimal:2',
        'delivery_radius_km'  => 'decimal:2',
    ];

    protected $hidden = [
        'razorpay_key_secret',
    ];

    // ── Relations ──────────────────────────────────────────────────────────

    public function owner(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_user_id');
    }

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(OnlineOrder::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function categories(): HasMany
    {
        return $this->hasMany(Category::class);
    }

    public function deals(): HasMany
    {
        return $this->hasMany(Deal::class);
    }

    public function coupons(): HasMany
    {
        return $this->hasMany(Coupon::class);
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }
}
