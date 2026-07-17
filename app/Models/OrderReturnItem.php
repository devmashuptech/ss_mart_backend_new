<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderReturnItem extends Model
{
    protected $table = 'order_return_items';

    protected $fillable = [
        'order_return_id',
        'order_item_id',
        'product_id',
        'variant_id',
        'product_name',
        'quantity_returned',
        'unit_price',
        'return_reason',
        'return_note',
    ];

    protected $casts = [
        'variant_id'        => 'integer',
        'quantity_returned' => 'integer',
        'unit_price'        => 'float',
    ];

    public function orderReturn(): BelongsTo
    {
        return $this->belongsTo(OrderReturn::class, 'order_return_id');
    }
}
