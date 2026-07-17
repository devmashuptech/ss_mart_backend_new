<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductVariantImage extends Model
{
    protected $fillable = ['variant_id', 'url', 'sort_order'];

    protected $casts = [
        'sort_order' => 'integer',
    ];
}
