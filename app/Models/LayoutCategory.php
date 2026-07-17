<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Str;

class LayoutCategory extends Model
{
    protected $fillable = ['name', 'slug', 'description'];

    public function layouts(): BelongsToMany
    {
        return $this->belongsToMany(Layout::class, 'layout_layout_category');
    }

    protected static function boot(): void
    {
        parent::boot();

        static::creating(function (self $model) {
            if (empty($model->slug)) {
                $model->slug = Str::slug($model->name);
            }
        });
    }
}
