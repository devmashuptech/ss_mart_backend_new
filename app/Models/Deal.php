<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Deal extends Model
{
    protected $table = 'deals';

    protected $fillable = [
        'store_id',
        'title',
        'description',
        'image',
        'badge_label',
        'bg_color',
        'type',
        'value',
        'buy_qty',
        'get_qty',
        'scope',
        'priority',
        'is_active',
        'starts_at',
        'ends_at',
    ];

    protected $casts = [
        'value'     => 'float',
        'buy_qty'   => 'integer',
        'get_qty'   => 'integer',
        'priority'  => 'integer',
        'is_active' => 'boolean',
        'starts_at' => 'datetime',
        'ends_at'   => 'datetime',
    ];

    // ─── Relationships ───────────────────────────────────────────────────────

    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class, 'deal_products', 'deal_id', 'product_id');
    }

    public function categories(): BelongsToMany
    {
        return $this->belongsToMany(Category::class, 'deal_categories', 'deal_id', 'category_id');
    }
}
