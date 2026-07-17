<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DeliveryIssueReport extends Model
{
    public const RESOLUTION_PENDING = 'pending';

    public const RESOLUTION_CANCELLED = 'cancelled';

    public const RESOLUTION_REASSIGNED = 'reassigned';

    public const RESOLUTION_RETURNED = 'returned_to_store';

    protected $fillable = [
        'store_id',
        'order_id',
        'assignment_id',
        'rider_id',
        'reason_code',
        'notes',
        'assignment_status_at_report',
        'latitude',
        'longitude',
        'resolution',
        'admin_note',
        'resolved_by',
        'resolved_at',
    ];

    protected function casts(): array
    {
        return [
            'latitude' => 'decimal:7',
            'longitude' => 'decimal:7',
            'resolved_at' => 'datetime',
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

    public function rider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rider_id');
    }

    public function isPending(): bool
    {
        return $this->resolution === self::RESOLUTION_PENDING;
    }
}
