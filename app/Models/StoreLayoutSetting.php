<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StoreLayoutSetting extends Model
{
    protected $table = 'store_layout_settings';

    protected $fillable = [
        'store_id',
        'layout_id',
        'custom_css',
        'settings',
        'is_active',
    ];

    protected $casts = [
        'settings'  => 'array',
        'is_active' => 'boolean',
    ];

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function layout(): BelongsTo
    {
        return $this->belongsTo(Layout::class);
    }
}
