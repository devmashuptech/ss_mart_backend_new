<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    protected $table = 'product';

    protected $fillable = [
        'store_id',
        'pname',
        'sname',
        'cid',
        'sid',
        'psdesc',
        'pgms',
        'unit',
        'pprice',
        'sprice',
        'status',
        'stock',
        'min_order_qty',
        'max_order_qty',
        'pimg',
        'prel',
        'date',
        'discount',
        'featured',
        'popular',
        'Barcode',
        'sku',
        'tax_percentage',
        'hsn_code',
        'brand_id',
        'is_weight_based',
        'weight_unit',
        'price_per_unit',
        'view_count',
        'sales_count',
        'popularity_score',
        'last_popularity_update',
    ];

    protected $casts = [
        'status' => 'integer',
        'discount' => 'integer',
        'featured' => 'integer',
        'popular' => 'integer',
        'is_weight_based' => 'integer',
        'tax_percentage' => 'float',
        'price_per_unit' => 'float',
        'min_order_qty' => 'integer',
        'max_order_qty' => 'integer',
        'date' => 'datetime',
        'view_count' => 'integer',
        'sales_count' => 'integer',
        'popularity_score' => 'float',
        'last_popularity_update' => 'datetime',
    ];

    // ─── Relationships ───────────────────────────────────────────────────────

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'cid');
    }

    public function subcategory(): BelongsTo
    {
        return $this->belongsTo(Subcategory::class, 'sid');
    }

    public function brand(): BelongsTo
    {
        return $this->belongsTo(Brand::class, 'brand_id');
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class, 'product_id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class, 'product_id')->orderBy('sort_order');
    }

    public function features(): HasMany
    {
        return $this->hasMany(ProductFeature::class, 'product_id')->orderBy('sort_order');
    }

    public function views(): HasMany
    {
        return $this->hasMany(ProductView::class, 'product_id');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(ProductReview::class, 'product_id');
    }

    public function orderItems(): HasMany
    {
        return $this->hasMany(OnlineOrderItem::class, 'product_id');
    }

    public function wishlistItems(): HasMany
    {
        return $this->hasMany(Wishlist::class, 'product_id');
    }

    public function deals(): BelongsToMany
    {
        return $this->belongsToMany(Deal::class, 'deal_products', 'product_id', 'deal_id');
    }

    public function rdMappings(): HasMany
    {
        return $this->hasMany(RdProductMap::class, 'ed_product_id');
    }
}
