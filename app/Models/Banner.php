<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Banner extends Model
{
    protected $table = 'banners';

    // Only created_at — no updated_at column
    const UPDATED_AT = null;

    protected $fillable = [
        'store_id',
        'image',
        'title',
        'link',
        'status',
    ];

    protected $casts = [
        'status' => 'integer',
    ];
}
