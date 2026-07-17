<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LoyaltyRule extends Model
{
    protected $table = 'loyalty_rules';

    protected $fillable = [
        'store_id',
        'name',
        'type',
        'event',
        'points_value',
        'rupee_value',
        'expiry_days',
        'is_active',
    ];

    protected $casts = [
        'points_value' => 'float',
        'rupee_value'  => 'float',
        'expiry_days'  => 'integer',
        'is_active'    => 'boolean',
    ];
}
