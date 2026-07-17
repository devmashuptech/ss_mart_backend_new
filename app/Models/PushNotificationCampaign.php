<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PushNotificationCampaign extends Model
{
    protected $fillable = [
        'store_id',
        'name',
        'title',
        'body',
        'image_url',
        'target',
        'status',
        'total_count',
        'sent_count',
        'failed_count',
    ];

    protected $casts = [
        'total_count'  => 'integer',
        'sent_count'   => 'integer',
        'failed_count' => 'integer',
    ];
}
