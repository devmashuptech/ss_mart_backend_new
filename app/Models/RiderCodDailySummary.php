<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RiderCodDailySummary extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_RIDER_SUBMITTED = 'rider_submitted';

    public const STATUS_PARTIAL = 'partial';

    public const STATUS_RECEIVED = 'received';

    public const STATUS_DISPUTED = 'disputed';

    protected $fillable = [
        'store_id',
        'rider_id',
        'summary_date',
        'order_count',
        'cod_due',
        'cod_received',
        'status',
        'rider_submitted_at',
        'rider_submitted_amount',
        'rider_note',
        'received_at',
        'received_by',
        'admin_note',
    ];

    protected function casts(): array
    {
        return [
            'summary_date' => 'date',
            'cod_due' => 'decimal:2',
            'cod_received' => 'decimal:2',
            'rider_submitted_at' => 'datetime',
            'rider_submitted_amount' => 'decimal:2',
            'received_at' => 'datetime',
        ];
    }

    public function rider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rider_id');
    }
}
