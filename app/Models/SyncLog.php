<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SyncLog extends Model
{
    protected $table = 'sync_logs';

    // Only created_at — no updated_at column
    const UPDATED_AT = null;

    protected $fillable = [
        'sync_type',
        'file_name',
        'status',
    ];
}
