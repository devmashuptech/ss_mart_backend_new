<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Purchase extends Model
{
    protected $fillable = [
        'store_id',
        'invoice_number', 'party_id', 'purchase_date',
        'supplier_invoice_no', 'supplier_invoice_date',
        'subtotal', 'discount_amount', 'tax_amount', 'total_amount',
        'amount_paid', 'balance_due', 'payment_status',
        'payment_method', 'notes', 'status', 'created_by',
    ];

    protected $casts = [
        'purchase_date'         => 'date',
        'supplier_invoice_date' => 'date',
        'subtotal'              => 'decimal:2',
        'discount_amount'       => 'decimal:2',
        'tax_amount'            => 'decimal:2',
        'total_amount'          => 'decimal:2',
        'amount_paid'           => 'decimal:2',
        'balance_due'           => 'decimal:2',
    ];

    public function party(): BelongsTo
    {
        return $this->belongsTo(Party::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseItem::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(PurchasePayment::class);
    }

    public function returns(): HasMany
    {
        return $this->hasMany(PurchaseReturn::class);
    }
}
