<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StockMovement extends Model
{
    protected $fillable = [
        'product_id',
        'variant_id',
        'type',
        'quantity',
        'before_stock',
        'after_stock',
        'reference_type',
        'reference_id',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'quantity'     => 'decimal:2',
        'before_stock' => 'decimal:2',
        'after_stock'  => 'decimal:2',
    ];

    /** Movement types that add to stock */
    public static array $addTypes = ['opening', 'purchase_in', 'sale_return_in', 'adjustment_add'];

    /** Movement types that remove from stock */
    public static array $removeTypes = ['sale_out', 'purchase_return_out', 'adjustment_remove'];

    /** Human-readable labels */
    public static array $typeLabels = [
        'opening'              => 'Opening Stock',
        'purchase_in'          => 'Purchase In',
        'sale_out'             => 'Sale Out',
        'sale_return_in'       => 'Sale Return',
        'purchase_return_out'  => 'Purchase Return',
        'adjustment_add'       => 'Adjustment (+)',
        'adjustment_remove'    => 'Adjustment (-)',
    ];
}
