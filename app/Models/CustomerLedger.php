<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerLedger extends Model
{
    protected $table = 'customer_ledger';

    protected $fillable = [
        'user_id', 'type', 'reference_type', 'reference_id',
        'transaction_date', 'debit', 'credit', 'balance',
        'description', 'payment_method', 'recorded_by',
    ];

    protected $casts = [
        'transaction_date' => 'date',
        'debit'            => 'decimal:2',
        'credit'           => 'decimal:2',
        'balance'          => 'decimal:2',
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
