<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ReferralCode;
use App\Models\ReferralTransaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class ReferralController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $this->storeId();

        $query = DB::table('referral_codes')
            ->join('users', 'referral_codes.user_id', '=', 'users.id')
            ->select(
                'referral_codes.*',
                'users.name as user_name',
                'users.phone as user_phone',
                'users.email as user_email',
            )
            ->where('users.store_id', $storeId)
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->search;
                $q->where(function ($q2) use ($s) {
                    $q2->where('referral_codes.code', 'like', "%{$s}%")
                       ->orWhere('users.name', 'like', "%{$s}%")
                       ->orWhere('users.phone', 'like', "%{$s}%");
                });
            })
            ->orderByDesc('referral_codes.total_referrals');

        $codes = $query->paginate(20);

        $stats = [
            'total_codes'        => DB::table('referral_codes')
                ->join('users', 'referral_codes.user_id', '=', 'users.id')
                ->where('users.store_id', $storeId)
                ->count(),
            'total_referrals'    => DB::table('referral_transactions')
                ->join('users', 'referral_transactions.referrer_id', '=', 'users.id')
                ->where('users.store_id', $storeId)
                ->count(),
            'total_awarded'      => DB::table('referral_transactions')
                ->join('users', 'referral_transactions.referrer_id', '=', 'users.id')
                ->where('users.store_id', $storeId)
                ->where('referral_transactions.status', 'awarded')
                ->count(),
            'total_reward_value' => (float) DB::table('referral_transactions')
                ->join('users', 'referral_transactions.referrer_id', '=', 'users.id')
                ->where('users.store_id', $storeId)
                ->where('referral_transactions.status', 'awarded')
                ->sum('referral_transactions.reward_value'),
        ];

        // Settings
        $settings = DB::table('settings')
            ->where('store_id', $storeId)
            ->whereIn('key', ['referral_reward_type', 'referral_reward_value'])
            ->pluck('value', 'key');

        return Inertia::render('Admin/Referral/Index', [
            'codes'    => $codes,
            'stats'    => $stats,
            'settings' => $settings,
            'filters'  => $request->only(['search']),
        ]);
    }

    public function transactions(int $userId)
    {
        $transactions = DB::table('referral_transactions')
            ->join('users as referrer', 'referral_transactions.referrer_id', '=', 'referrer.id')
            ->join('users as referred', 'referral_transactions.referred_id', '=', 'referred.id')
            ->where('referral_transactions.referrer_id', $userId)
            ->select(
                'referral_transactions.*',
                'referred.name as referred_name',
                'referred.phone as referred_phone',
            )
            ->orderByDesc('referral_transactions.created_at')
            ->paginate(20);

        return response()->json(['transactions' => $transactions]);
    }

    public function saveSettings(Request $request)
    {
        $validated = $request->validate([
            'referral_reward_type'  => 'required|in:loyalty_points,coupon,credit',
            'referral_reward_value' => 'required|numeric|min:0',
        ]);

        foreach ($validated as $key => $value) {
            DB::table('settings')->updateOrInsert(['store_id' => $this->storeId(), 'key' => $key], ['value' => $value]);
        }

        return response()->json(['type' => 'success', 'message' => 'Referral settings saved.']);
    }
}
