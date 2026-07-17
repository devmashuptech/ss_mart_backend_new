<?php

namespace App\Models;

use App\Services\StoreService;
use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $table = 'settings';

    public $timestamps = false;

    protected $fillable = [
        'store_id',
        'key',
        'value',
    ];

    /**
     * Get a setting value by key, scoped to the current store.
     */
    public static function get(string $key, $default = null)
    {
        $setting = self::where('store_id', StoreService::currentId())
            ->where('key', $key)
            ->first();

        return $setting ? $setting->value : $default;
    }

    /**
     * Set a setting value by key, scoped to the current store.
     */
    public static function set(string $key, $value): void
    {
        self::updateOrCreate(
            ['store_id' => StoreService::currentId(), 'key' => $key],
            ['value' => $value]
        );
    }

    /**
     * Get all settings as key-value pairs, scoped to the current store.
     */
    public static function allSettings(): array
    {
        return self::where('store_id', StoreService::currentId())
            ->pluck('value', 'key')
            ->toArray();
    }
}
