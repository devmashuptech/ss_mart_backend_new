<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DeliveryProfile extends Model
{
    protected $fillable = [
        'user_id',
        'store_id',
        'registration_source',
        'is_online',
        'last_online_at',
        'last_offline_at',
        'online_seconds_today',
        'online_seconds_date',
        'license_image_url',
        'vehicle_image_url',
        'profile_photo_url',
        'id_card_number',
        'id_card_qr_token',
        'id_card_expires_at',
        'documents_status',
        'documents_submitted_at',
        'documents_verified_at',
        'verified_by',
        'rejection_note',
        'reject_blocked_until',
        'average_rating',
        'ratings_count',
        'fcm_token',
        'last_latitude',
        'last_longitude',
        'last_location_at',
    ];

    protected function casts(): array
    {
        return [
            'is_online' => 'boolean',
            'last_online_at' => 'datetime',
            'last_offline_at' => 'datetime',
            'online_seconds_date' => 'date',
            'documents_submitted_at' => 'datetime',
            'documents_verified_at' => 'datetime',
            'id_card_expires_at' => 'datetime',
            'reject_blocked_until' => 'datetime',
            'average_rating' => 'decimal:2',
            'ratings_count' => 'integer',
            'last_latitude' => 'float',
            'last_longitude' => 'float',
            'last_location_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function hasBothDocuments(): bool
    {
        return ! empty($this->license_image_url) && ! empty($this->vehicle_image_url);
    }
}
