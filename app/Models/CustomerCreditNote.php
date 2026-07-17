<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomerCreditNote extends Model
{
    protected $fillable = [
        'credit_note_number', 'user_id', 'reference_type', 'reference_id',
        'amount', 'amount_used', 'reason', 'status', 'expires_at',
    ];

    protected $casts = [
        'amount'      => 'decimal:2',
        'amount_used' => 'decimal:2',
        'expires_at'  => 'date',
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function getAmountRemainingAttribute(): float
    {
        return (float) ($this->amount - $this->amount_used);
    }
}
