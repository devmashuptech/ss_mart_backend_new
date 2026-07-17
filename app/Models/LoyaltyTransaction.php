<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LoyaltyTransaction extends Model
{
    protected $fillable = [
        'user_id', 'type', 'points', 'balance_after',
        'reference_type', 'reference_id', 'event', 'notes',
        'expires_at', 'expired_at', 'created_by',
    ];

    protected $casts = [
        'points'       => 'float',
        'balance_after'=> 'float',
        'expires_at'   => 'datetime',
        'expired_at'   => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
