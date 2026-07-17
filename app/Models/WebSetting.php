<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WebSetting extends Model
{
    protected $fillable = [
        'store_id',
        'key',
        'title',
        'content',
        'slug',
        'is_active',
        'sort_order',
        'show_in_header',
        'show_in_footer',
    ];

    protected $casts = [
        'is_active'      => 'boolean',
        'show_in_header' => 'boolean',
        'show_in_footer' => 'boolean',
        'sort_order'     => 'integer',
    ];

    /**
     * Get web setting by key
     */
    public static function getByKey(string $key): ?self
    {
        return self::where('key', $key)->where('is_active', true)->first();
    }

    /**
     * Get web setting by slug
     */
    public static function getBySlug(string $slug): ?self
    {
        return self::where('slug', $slug)->where('is_active', true)->first();
    }
}
