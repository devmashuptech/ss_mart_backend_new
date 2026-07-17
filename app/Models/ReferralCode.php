<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class ReferralCode extends Model
{
    protected $fillable = ['user_id', 'code', 'total_referrals', 'total_reward'];

    protected $casts = [
        'total_referrals' => 'integer',
        'total_reward'    => 'float',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(ReferralTransaction::class, 'referrer_id', 'user_id');
    }

    public static function generateForUser(int $userId): self
    {
        $user = User::findOrFail($userId);
        $base = strtoupper(substr(preg_replace('/[^A-Z0-9]/', '', strtoupper($user->name)), 0, 4));
        $base = $base ?: 'REF';
        do {
            $code = $base . strtoupper(Str::random(4));
        } while (static::where('code', $code)->exists());

        return static::create(['user_id' => $userId, 'code' => $code]);
    }
}
