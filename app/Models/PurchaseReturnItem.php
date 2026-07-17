<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PurchaseReturnItem extends Model
{
    protected $fillable = [
        'purchase_return_id', 'purchase_item_id', 'product_id', 'variant_id',
        'product_name', 'quantity', 'purchase_price', 'total',
    ];

    protected $casts = [
        'quantity'       => 'decimal:3',
        'purchase_price' => 'decimal:2',
        'total'          => 'decimal:2',
    ];

    public function purchaseReturn(): BelongsTo
    {
        return $this->belongsTo(PurchaseReturn::class);
    }
}
