<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class RiderPaySettlement extends Model
{
    public const STATUS_CLOSED = 'closed';

    public const STATUS_PAID_PENDING_RIDER = 'paid_pending_rider';

    public const STATUS_ACKNOWLEDGED = 'acknowledged';

    public const STATUS_DISPUTED = 'disputed';

    public const STATUS_VOID = 'void';

    public const PAY_CYCLE_DAILY = 'daily';

    public const PAY_CYCLE_WEEKLY = 'weekly';

    public const PAY_CYCLE_MONTHLY = 'monthly';

    public const PAY_CYCLE_WEEKLY_BONUS = 'weekly_bonus';

    protected $fillable = [
        'store_id',
        'rider_id',
        'pay_cycle',
        'period_start',
        'period_end',
        'order_count',
        'delivery_earnings',
        'tips',
        'incentive_bonus',
        'total_amount',
        'status',
        'closed_at',
        'marked_paid_at',
        'marked_paid_by',
        'payment_reference',
        'payment_method',
        'admin_note',
        'rider_acknowledged_at',
        'rider_dispute_note',
    ];

    protected function casts(): array
    {
        return [
            'period_start' => 'date',
            'period_end' => 'date',
            'delivery_earnings' => 'decimal:2',
            'tips' => 'decimal:2',
            'incentive_bonus' => 'decimal:2',
            'total_amount' => 'decimal:2',
            'closed_at' => 'datetime',
            'marked_paid_at' => 'datetime',
            'rider_acknowledged_at' => 'datetime',
        ];
    }

    public function rider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rider_id');
    }

    public function incentiveSettlements(): HasMany
    {
        return $this->hasMany(RiderWeeklyIncentiveSettlement::class, 'pay_settlement_id');
    }
}
