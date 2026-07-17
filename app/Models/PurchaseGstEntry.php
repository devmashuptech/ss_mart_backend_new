<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PurchaseGstEntry extends Model
{
    protected $table = 'purchase_gst_entries';

    protected $fillable = [
        'purchase_id',
        'purchase_item_id',
        'supply_type',
        'taxable_amount',
        'cgst_rate',
        'cgst_amount',
        'sgst_rate',
        'sgst_amount',
        'igst_rate',
        'igst_amount',
        'total_tax',
    ];

    protected $casts = [
        'taxable_amount' => 'float',
        'cgst_rate'      => 'float',
        'cgst_amount'    => 'float',
        'sgst_rate'      => 'float',
        'sgst_amount'    => 'float',
        'igst_rate'      => 'float',
        'igst_amount'    => 'float',
        'total_tax'      => 'float',
    ];

    public function purchase(): BelongsTo
    {
        return $this->belongsTo(Purchase::class, 'purchase_id');
    }

    public function purchaseItem(): BelongsTo
    {
        return $this->belongsTo(PurchaseItem::class, 'purchase_item_id');
    }
}
