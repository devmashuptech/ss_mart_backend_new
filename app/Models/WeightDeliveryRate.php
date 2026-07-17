<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WeightDeliveryRate extends Model
{
    protected $table = 'weight_delivery_rates';

    protected $fillable = [
        'store_id',
        'state_name',
        'rate_per_kg',
        'is_default',
        'status',
    ];

    protected $casts = [
        'rate_per_kg'  => 'float',
        'is_default'   => 'integer',
        'status'       => 'integer',
    ];
}
