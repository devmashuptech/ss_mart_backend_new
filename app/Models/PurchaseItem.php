<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PurchaseItem extends Model
{
    protected $fillable = [
        'purchase_id', 'product_id', 'variant_id', 'product_name', 'sku', 'hsn_code',
        'quantity', 'unit', 'purchase_price', 'selling_price', 'mrp',
        'discount_percent', 'tax_percent', 'tax_amount', 'total',
    ];

    protected $casts = [
        'quantity'         => 'decimal:3',
        'purchase_price'   => 'decimal:2',
        'selling_price'    => 'decimal:2',
        'mrp'              => 'decimal:2',
        'discount_percent' => 'decimal:2',
        'tax_percent'      => 'decimal:2',
        'tax_amount'       => 'decimal:2',
        'total'            => 'decimal:2',
    ];

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class);
    }
}
