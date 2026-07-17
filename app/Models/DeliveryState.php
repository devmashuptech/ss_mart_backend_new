<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DeliveryState extends Model
{
    protected $table = 'delivery_states';

    protected $fillable = [
        'store_id',
        'state_name',
        'delivery_charge',
        'status',
    ];

    protected $casts = [
        'delivery_charge' => 'float',
        'status'          => 'integer',
    ];
}
