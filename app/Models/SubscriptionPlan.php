<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SubscriptionPlan extends Model
{
    protected $fillable = [
        'name',
        'duration_months',
        'price',
        'initial_credits',
        'discount_percentage',
        'description',
        'is_active',
        'sort_order',
        'modules',
    ];

    protected $casts = [
        'price'               => 'decimal:2',
        'initial_credits'     => 'integer',
        'discount_percentage' => 'decimal:2',
        'is_active'           => 'boolean',
        'modules'             => 'array',
        'duration_months'     => 'integer',
        'sort_order'          => 'integer',
    ];

    public function subscriptions()
    {
        return $this->hasMany(Subscription::class, 'plan_id');
    }

    /**
     * Check if this is a lifetime plan
     */
    public function isLifetime(): bool
    {
        return $this->duration_months === null;
    }

    /**
     * Get the display name for the plan duration
     */
    public function getDurationDisplay(): string
    {
        if ($this->isLifetime()) {
            return 'Lifetime';
        }

        if ($this->duration_months === 1) {
            return '1 Month';
        }

        if ($this->duration_months === 12) {
            return '1 Year';
        }

        return $this->duration_months . ' Months';
    }
}
