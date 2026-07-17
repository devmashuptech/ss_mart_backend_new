<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderAssignment extends Model
{
    public const COD_HANDOVER_PENDING = 'pending';

    public const COD_HANDOVER_RIDER_SUBMITTED = 'rider_submitted';

    public const COD_HANDOVER_RECEIVED = 'received';

    public const COD_HANDOVER_PARTIAL = 'partial';

    public const COD_COLLECTION_CASH = 'cash';

    public const COD_COLLECTION_UPI = 'upi';

    protected $fillable = [
        'store_id',
        'order_id',
        'rider_id',
        'assigned_by',
        'status',
        'offered_at',
        'expires_at',
        'responded_at',
        'reject_reason',
        'picked_up_at',
        'delivered_at',
        'rider_nearby_notified_at',
        'rider_earning',
        'cod_collected_amount',
        'cod_collection_method',
        'cod_handover_status',
        'cod_rider_submitted_at',
        'cod_received_at',
        'cod_received_amount',
        'cod_received_by',
        'rider_tip_amount',
        'rider_tip_paid_at',
        'rider_rating',
        'rider_rating_comment',
        'rider_rated_at',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'offered_at' => 'datetime',
            'expires_at' => 'datetime',
            'responded_at' => 'datetime',
            'picked_up_at' => 'datetime',
            'delivered_at' => 'datetime',
            'rider_nearby_notified_at' => 'datetime',
            'rider_earning' => 'decimal:2',
            'cod_collected_amount' => 'decimal:2',
            'cod_rider_submitted_at' => 'datetime',
            'cod_received_at' => 'datetime',
            'cod_received_amount' => 'decimal:2',
            'rider_tip_amount' => 'decimal:2',
            'rider_tip_paid_at' => 'datetime',
            'rider_rated_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(OnlineOrder::class, 'order_id');
    }

    public function rider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rider_id');
    }

    public function isOfferActive(): bool
    {
        return $this->status === 'offered'
            && $this->expires_at
            && $this->expires_at->isFuture();
    }
}
