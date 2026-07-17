<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Legacy flat POS orders table (pre-normalisation era).
 * New code should use OnlineOrder instead.
 */
class Order extends Model
{
    protected $table = 'orders';

    public $timestamps = false;

    protected $fillable = [
        'store_id',
        'oid',
        'uid',
        'pname',
        'pid',
        'ptype',
        'pprice',
        'ddate',
        'timesloat',
        'order_date',
        'status',
        'qty',
        'total',
        'rate',
        'p_method',
        'rid',
        'a_status',
        'photo',
        's_photo',
        'r_status',
        'pickup',
        'tax',
        'address_id',
        'tid',
    ];
}
