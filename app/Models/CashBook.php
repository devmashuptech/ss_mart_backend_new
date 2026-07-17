<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CashBook extends Model
{
    protected $table = 'cash_book';

    protected $fillable = [
        'store_id',
        'entry_date', 'account', 'type', 'category',
        'reference_type', 'reference_id', 'amount',
        'description', 'payment_method', 'recorded_by',
    ];

    protected $casts = [
        'entry_date' => 'date',
        'amount'     => 'decimal:2',
    ];
}
