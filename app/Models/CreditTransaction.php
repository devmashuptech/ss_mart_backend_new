<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CreditTransaction extends Model
{
    protected $fillable = [
        'subscription_id',
        'type',
        'amount',
        'balance_after',
        'service_type',
        'description',
        'razorpay_payment_id',
        'metadata',
    ];

    protected $casts = [
        'amount'        => 'integer',
        'balance_after' => 'integer',
        'metadata'      => 'array',
    ];

    public function subscription()
    {
        return $this->belongsTo(Subscription::class);
    }

    // Scopes for common queries
    public function scopeEarned($query)
    {
        return $query->where('type', 'earned');
    }

    public function scopeSpent($query)
    {
        return $query->where('type', 'spent');
    }

    public function scopeTopup($query)
    {
        return $query->where('type', 'topup');
    }

    public function scopeByService($query, $serviceType)
    {
        return $query->where('service_type', $serviceType);
    }
}

