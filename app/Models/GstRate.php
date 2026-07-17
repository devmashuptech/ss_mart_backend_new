<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GstRate extends Model
{
    protected $table = 'gst_rates';

    protected $fillable = ['name', 'rate', 'cgst', 'sgst', 'igst', 'is_active'];

    protected $casts = [
        'rate'      => 'decimal:2',
        'cgst'      => 'decimal:2',
        'sgst'      => 'decimal:2',
        'igst'      => 'decimal:2',
        'is_active' => 'boolean',
    ];
}
