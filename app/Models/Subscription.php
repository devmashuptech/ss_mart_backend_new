<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Carbon\Carbon;

class Subscription extends Model
{
    protected $fillable = [
        'store_id',
        'plan_id',
        'start_date',
        'end_date',
        'status',
        'payment_method',
        'payment_id',
        'razorpay_order_id',
        'amount_paid',
        'credits',
        'auto_renew',
        'cancelled_at',
    ];

    protected $casts = [
        'start_date' => 'date',
        'end_date' => 'date',
        'amount_paid' => 'decimal:2',
        'credits' => 'integer',
        'auto_renew' => 'boolean',
        'cancelled_at' => 'datetime',
    ];

    public function plan()
    {
        return $this->belongsTo(SubscriptionPlan::class, 'plan_id');
    }

    public function creditTransactions()
    {
        return $this->hasMany(CreditTransaction::class);
    }

    public function transactions()
    {
        return $this->hasMany(SubscriptionTransaction::class);
    }

    // Check if this is a lifetime subscription
    public function isLifetime(): bool
    {
        return $this->plan && $this->plan->isLifetime();
    }

    // Check if subscription is active
    public function isActive(): bool
    {
        // Lifetime subscriptions are always active if status is 'active'
        if ($this->isLifetime()) {
            return $this->status === 'active';
        }
        
        return $this->status === 'active' && $this->end_date->isFuture();
    }

    // Check if in trial period
    public function isTrial(): bool
    {
        return $this->status === 'trial' && $this->end_date->isFuture();
    }

    // Check if expired
    public function isExpired(): bool
    {
        // Lifetime subscriptions never expire
        if ($this->isLifetime()) {
            return false;
        }
        
        return $this->status === 'expired' || $this->end_date->isPast();
    }

    // Get days remaining
    public function daysRemaining(): int
    {
        // Lifetime subscriptions never expire
        if ($this->isLifetime()) {
            return PHP_INT_MAX; // Infinite days
        }
        
        return max(0, now()->diffInDays($this->end_date, false));
    }

    // Check if in grace period (1 day after expiry)
    public function isInGracePeriod(): bool
    {
        // Lifetime subscriptions don't have grace periods
        if ($this->isLifetime()) {
            return false;
        }
        
        if ($this->end_date->isFuture()) {
            return false;
        }
        
        $daysSinceExpiry = now()->diffInDays($this->end_date, false);
        return abs($daysSinceExpiry) <= 1;
    }
}
