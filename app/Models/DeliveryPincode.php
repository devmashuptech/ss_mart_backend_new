<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DeliveryPincode extends Model
{
    protected $table = 'delivery_pincodes';

    protected $fillable = [
        'store_id',
        'pincode',
        'area_name',
        'delivery_charge',
        'status',
    ];

    protected $casts = [
        'delivery_charge' => 'float',
        'status'          => 'integer',
    ];
}
