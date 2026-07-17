<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RiderWeeklyIncentiveSettlement extends Model
{
    public const STATUS_CALCULATED = 'calculated';

    public const STATUS_ATTACHED = 'attached';

    public const STATUS_PAID = 'paid';

    protected $fillable = [
        'store_id',
        'rider_id',
        'week_start',
        'week_end',
        'deliveries_count',
        'ratings_count',
        'average_rating',
        'tier_deliveries',
        'base_bonus',
        'rating_extra_bonus',
        'total_bonus',
        'rating_met',
        'settings_snapshot',
        'status',
        'pay_settlement_id',
        'calculated_at',
        'marked_paid_at',
        'marked_paid_by',
        'admin_note',
    ];

    protected function casts(): array
    {
        return [
            'week_start' => 'date',
            'week_end' => 'date',
            'average_rating' => 'decimal:1',
            'base_bonus' => 'decimal:2',
            'rating_extra_bonus' => 'decimal:2',
            'total_bonus' => 'decimal:2',
            'rating_met' => 'boolean',
            'settings_snapshot' => 'array',
            'calculated_at' => 'datetime',
            'marked_paid_at' => 'datetime',
        ];
    }

    public function rider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rider_id');
    }

    public function paySettlement(): BelongsTo
    {
        return $this->belongsTo(RiderPaySettlement::class, 'pay_settlement_id');
    }
}
