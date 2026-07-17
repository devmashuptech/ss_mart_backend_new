<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SubscriptionTransaction extends Model
{
    // Table has only created_at; no updated_at column
    const UPDATED_AT = null;

    protected $fillable = [
        'subscription_id',
        'transaction_type',
        'amount',
        'payment_id',
        'razorpay_order_id',
        'payment_status',
        'payment_method',
        'notes',
    ];

    protected $casts = [
        'amount'     => 'decimal:2',
    ];

    public function subscription()
    {
        return $this->belongsTo(Subscription::class);
    }
}
