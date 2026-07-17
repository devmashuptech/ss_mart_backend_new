<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Category extends Model
{
    protected $table = 'category';

    public $timestamps = false;

    protected $fillable = [
        'store_id',
        'catname',
        'catimg',
    ];

    public function subcategories(): HasMany
    {
        return $this->hasMany(Subcategory::class, 'cat_id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'cid');
    }

    public function deals(): BelongsToMany
    {
        return $this->belongsToMany(Deal::class, 'deal_categories', 'category_id', 'deal_id');
    }
}
