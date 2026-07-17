<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WhatsappCampaign extends Model
{
    protected $fillable = [
        'store_id',
        'user_id',
        'name',
        'template_name',
        'language',
        'namespace',
        'variable_values',
        'status',
        'total_count',
        'sent_count',
        'failed_count',
    ];

    protected $casts = [
        'variable_values' => 'array',
        'total_count'     => 'integer',
        'sent_count'      => 'integer',
        'failed_count'    => 'integer',
    ];

    public function contacts(): HasMany
    {
        return $this->hasMany(WhatsappCampaignContact::class, 'campaign_id');
    }
}
