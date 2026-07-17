<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TimeSlot extends Model
{
    protected $table = 'time_slots';

    public $timestamps = false;

    protected $fillable = [
        'store_id',
        'min_time',
        'max_time',
        'status',
    ];

    protected $casts = [
        'status' => 'integer',
    ];

    public function orders(): HasMany
    {
        return $this->hasMany(OnlineOrder::class, 'time_slot_id');
    }
}
