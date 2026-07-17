<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WhatsappCampaignContact extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'campaign_id',
        'phone',
        'status',
        'error',
        'sent_at',
    ];

    protected $casts = [
        'sent_at' => 'datetime',
    ];
}
