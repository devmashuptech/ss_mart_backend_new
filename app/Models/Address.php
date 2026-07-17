<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Address extends Model
{
    // Table has created_at + updated_at (added in migration 2026_01_26_205115)
    protected $fillable = [
        'user_id',
        'full_address',
        'city',
        'state',
        'pincode',
        'landmark',
        'latitude',
        'longitude',
        'is_default',
        'address_type',
    ];

    protected $casts = [
        'is_default' => 'boolean',
        'latitude' => 'float',
        'longitude' => 'float',
    ];

    protected $attributes = [
        'is_default' => 0,
        'address_type' => 'home',
    ];

    /**
     * Get the user that owns the address
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Scope to get default address
     */
    public function scopeDefault($query)
    {
        return $query->where('is_default', 1);
    }

    /**
     * Set this address as default and unset others
     */
    public function setAsDefault(): void
    {
        // Unset all other default addresses for this user
        self::where('user_id', $this->user_id)
            ->where('id', '!=', $this->id)
            ->update(['is_default' => 0]);

        $this->update(['is_default' => 1]);
    }
}
