<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WacampaignTemplate extends Model
{
    protected $table = 'wacampaign_templates';

    protected $fillable = [
        'user_id',
        'name',
        'template_name',
        'language',
        'namespace',
        'category',
        'body_text',
        'header_image_url',
        'variable_samples',
        'variable_count',
        'approval_status',
        'status_synced_at',
        'rejection_reason',
    ];

    protected $casts = [
        'variable_count'   => 'integer',
        'variable_samples' => 'array',
        'status_synced_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
