<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class RiderAttendanceSession extends Model
{
    public const STATUS_WORKING = 'working';

    public const STATUS_ON_BREAK = 'on_break';

    public const STATUS_CLOSED = 'closed';

    protected $fillable = [
        'rider_id',
        'store_id',
        'attendance_date',
        'check_in_at',
        'check_out_at',
        'status',
        'work_seconds',
        'break_seconds',
        'check_in_latitude',
        'check_in_longitude',
        'check_out_latitude',
        'check_out_longitude',
    ];

    protected function casts(): array
    {
        return [
            'attendance_date' => 'date',
            'check_in_at' => 'datetime',
            'check_out_at' => 'datetime',
            'work_seconds' => 'integer',
            'break_seconds' => 'integer',
            'check_in_latitude' => 'float',
            'check_in_longitude' => 'float',
            'check_out_latitude' => 'float',
            'check_out_longitude' => 'float',
        ];
    }

    public function rider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rider_id');
    }

    public function breaks(): HasMany
    {
        return $this->hasMany(RiderAttendanceBreak::class, 'session_id');
    }

    public function openBreak(): HasOne
    {
        return $this->hasOne(RiderAttendanceBreak::class, 'session_id')->whereNull('ended_at');
    }

    public function isOpen(): bool
    {
        return $this->status !== self::STATUS_CLOSED && $this->check_out_at === null;
    }
}
