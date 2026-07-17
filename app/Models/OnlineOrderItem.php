<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OnlineOrderItem extends Model
{
    protected $table = 'online_order_items';

    public $timestamps = false;

    protected $fillable = [
        'online_order_id',
        'product_id',
        'variant_id',
        'quantity',
        'price',
        'tax_rate',
        'tax_amount',
        'deal_id',
        'original_price',
    ];

    protected $casts = [
        'quantity'       => 'float',
        'price'          => 'float',
        'tax_rate'       => 'float',
        'tax_amount'     => 'float',
        'original_price' => 'float',
    ];

    // ─── Relationships ───────────────────────────────────────────────────────

    public function order(): BelongsTo
    {
        return $this->belongsTo(OnlineOrder::class, 'online_order_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'variant_id');
    }

    public function deal(): BelongsTo
    {
        return $this->belongsTo(Deal::class, 'deal_id');
    }
}
