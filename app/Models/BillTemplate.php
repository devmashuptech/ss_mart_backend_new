<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BillTemplate extends Model
{
    protected $fillable = ['store_id', 'name', 'page', 'elements', 'default_for'];

    protected $casts = [
        'page'     => 'array',
        'elements' => 'array',
    ];
}
