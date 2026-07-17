<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subcategory extends Model
{
    protected $table = 'subcategory';

    public $timestamps = false;

    protected $fillable = [
        'store_id',
        'cat_id',
        'name',
        'img',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'cat_id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'sid');
    }
}
