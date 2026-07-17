<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WhatsappTemplateMapping extends Model
{
    protected $fillable = [
        'user_id',
        'trigger_key',
        'template_name',
        'language',
        'variable_mappings',
    ];

    protected $casts = [
        'variable_mappings' => 'array',
    ];
}
