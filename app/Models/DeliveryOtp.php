<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DeliveryOtp extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'order_id',
        'assignment_id',
        'otp_hash',
        'expires_at',
        'verified_at',
        'attempts',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'verified_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(OnlineOrder::class, 'order_id');
    }

    public function assignment(): BelongsTo
    {
        return $this->belongsTo(OrderAssignment::class, 'assignment_id');
    }

    public function isValid(): bool
    {
        return is_null($this->verified_at) && $this->expires_at->isFuture();
    }
}
