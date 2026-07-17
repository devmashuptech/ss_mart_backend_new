<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RdProductMap extends Model
{
    protected $table = 'rd_product_map';

    protected $fillable = [
        'rd_row_id',
        'rd_variant_id',
        'ed_product_id',
        'ed_variant_id',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class, 'ed_product_id');
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'ed_variant_id');
    }
}
