<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Party extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'store_id',
        'name', 'type', 'company_name', 'phone', 'email',
        'address', 'city', 'state', 'pincode',
        'gstin', 'pan', 'credit_limit', 'opening_balance',
        'notes', 'is_active',
    ];

    protected $casts = [
        'credit_limit'     => 'decimal:2',
        'opening_balance'  => 'decimal:2',
        'is_active'        => 'boolean',
    ];

    public function purchases(): HasMany
    {
        return $this->hasMany(Purchase::class);
    }

    public function ledger(): HasMany
    {
        return $this->hasMany(PartyLedger::class);
    }

    public function currentBalance(): float
    {
        return (float) $this->ledger()->sum(\Illuminate\Support\Facades\DB::raw('credit - debit'));
    }
}
