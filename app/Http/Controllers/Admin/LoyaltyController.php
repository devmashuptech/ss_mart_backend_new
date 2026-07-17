<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\LoyaltyAccount;
use App\Models\LoyaltyTransaction;
use App\Services\LoyaltyService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class LoyaltyController extends Controller
{
    public function __construct(private LoyaltyService $loyaltyService) {}

    public function index(Request $request)
    {
        $storeId = $this->storeId();

        // Rules
        $rules = DB::table('loyalty_rules')->where('store_id', $storeId)->orderBy('type')->get();

        // Accounts list
        $accounts = DB::table('loyalty_accounts')
            ->join('users', 'loyalty_accounts.user_id', '=', 'users.id')
            ->select(
                'loyalty_accounts.*',
                'users.name as user_name',
                'users.phone as user_phone',
                'users.email as user_email'
            )
            ->where('users.store_id', $storeId)
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->search;
                $q->where(function ($q2) use ($s) {
                    $q2->where('users.name', 'like', "%{$s}%")
                       ->orWhere('users.phone', 'like', "%{$s}%")
                       ->orWhere('users.email', 'like', "%{$s}%");
                });
            })
            ->orderByDesc('loyalty_accounts.balance')
            ->paginate(20);

        $stats = [
            'total_accounts'    => LoyaltyAccount::whereHas('user', fn($q) => $q->where('store_id', $storeId))->count(),
            'total_points'      => (float) LoyaltyAccount::whereHas('user', fn($q) => $q->where('store_id', $storeId))->sum('balance'),
            'total_earned_all'  => (float) LoyaltyAccount::whereHas('user', fn($q) => $q->where('store_id', $storeId))->sum('total_earned'),
            'total_redeemed_all'=> (float) LoyaltyAccount::whereHas('user', fn($q) => $q->where('store_id', $storeId))->sum('total_redeemed'),
        ];

        return Inertia::render('Admin/Loyalty/Index', [
            'accounts' => $accounts,
            'rules'    => $rules,
            'stats'    => $stats,
            'filters'  => $request->only(['search']),
        ]);
    }

    public function transactions(Request $request, int $userId)
    {
        $user = DB::table('users')->where('store_id', $this->storeId())->where('id', $userId)->select('id', 'name', 'phone', 'email')->first();
        if (! $user) {
            return response()->json(['message' => 'User not found.'], 404);
        }

        $account = $this->loyaltyService->account($userId);

        $txns = LoyaltyTransaction::where('user_id', $userId)
            ->orderByDesc('created_at')
            ->paginate(30);

        return response()->json([
            'user'        => $user,
            'account'     => $account,
            'transactions'=> $txns,
        ]);
    }

    public function saveRules(Request $request)
    {
        $validated = $request->validate([
            'rules'                     => 'required|array',
            'rules.*.id'                => 'nullable|integer',
            'rules.*.name'              => 'required|string|max:100',
            'rules.*.type'              => 'required|in:purchase_earn,event_earn,redeem',
            'rules.*.event'             => 'nullable|string|max:50',
            'rules.*.points_value'      => 'required|numeric|min:0',
            'rules.*.rupee_value'       => 'required|numeric|min:0',
            'rules.*.expiry_days'       => 'nullable|integer|min:1',
            'rules.*.is_active'         => 'required|boolean',
        ]);

        foreach ($validated['rules'] as $rule) {
            if (isset($rule['id'])) {
                DB::table('loyalty_rules')->where('store_id', $this->storeId())->where('id', $rule['id'])->update([
                    'name'         => $rule['name'],
                    'type'         => $rule['type'],
                    'event'        => $rule['event'] ?? null,
                    'points_value' => $rule['points_value'],
                    'rupee_value'  => $rule['rupee_value'],
                    'expiry_days'  => $rule['expiry_days'] ?? null,
                    'is_active'    => $rule['is_active'],
                    'updated_at'   => now(),
                ]);
            } else {
                DB::table('loyalty_rules')->insert([
                    'store_id'     => $this->storeId(),
                    'name'         => $rule['name'],
                    'type'         => $rule['type'],
                    'event'        => $rule['event'] ?? null,
                    'points_value' => $rule['points_value'],
                    'rupee_value'  => $rule['rupee_value'],
                    'expiry_days'  => $rule['expiry_days'] ?? null,
                    'is_active'    => $rule['is_active'],
                    'created_at'   => now(),
                    'updated_at'   => now(),
                ]);
            }
        }

        return response()->json(['type' => 'success', 'message' => 'Loyalty rules saved.']);
    }

    public function manualAdjust(Request $request)
    {
        $validated = $request->validate([
            'user_id' => 'required|integer|exists:users,id',
            'points'  => 'required|numeric',
            'notes'   => 'nullable|string|max:500',
        ]);

        $points = (float) $validated['points'];
        $userId = $validated['user_id'];

        $account = $this->loyaltyService->account($userId);

        if ($points < 0 && $account->balance < abs($points)) {
            return response()->json(['message' => 'Cannot deduct more than current balance.'], 422);
        }

        $account->increment('balance', $points);
        $account->refresh();

        LoyaltyTransaction::create([
            'user_id'       => $userId,
            'type'          => 'adjusted',
            'points'        => $points,
            'balance_after' => $account->balance,
            'notes'         => $validated['notes'] ?? 'Manual admin adjustment',
            'created_by'    => auth()->id(),
        ]);

        return response()->json([
            'type'        => 'success',
            'message'     => "Points adjusted. New balance: {$account->balance}",
            'new_balance' => $account->balance,
        ]);
    }
}
