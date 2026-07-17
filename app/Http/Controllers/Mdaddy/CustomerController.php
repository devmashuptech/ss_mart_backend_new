<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\CustomerLedger;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CustomerController extends BaseController
{
    /**
     * GET /mdaddy/v1/customers
     *
     * List customers with outstanding dues.
     *
     * Query params:
     *   search         - name / phone / email
     *   with_dues_only - boolean (default true); set to false for all customers
     *   per_page       - integer (default 20)
     */
    public function index(Request $request): JsonResponse
    {
        // Latest customer_ledger balance per user
        $latestLedger = DB::table('customer_ledger')
            ->select(['user_id', 'balance as ledger_balance'])
            ->whereIn('id', function ($q) {
                $q->selectRaw('MAX(id)')->from('customer_ledger')
                    ->groupBy('user_id');
            });

        $query = DB::table('users')
            ->leftJoinSub($latestLedger, 'ledger', 'users.id', '=', 'ledger.user_id')
            ->leftJoin(
                DB::raw("(SELECT user_id, COALESCE(SUM(balance_due), 0) as order_due FROM online_orders WHERE source = 'pos' AND store_id = {$this->storeId()} AND user_id IS NOT NULL GROUP BY user_id) as ord"),
                'users.id', '=', 'ord.user_id'
            )
            ->whereNull('users.deleted_at')
            ->where('users.role', 'customer')
            ->where('users.store_id', $this->storeId())
            ->selectRaw('users.id, users.name, users.phone, users.email, COALESCE(ledger.ledger_balance, ord.order_due, 0) as current_due');

        if ($request->boolean('with_dues_only', true)) {
            $query->where(function ($q) {
                $q->where('ledger.ledger_balance', '>', 0)
                    ->orWhere('ord.order_due', '>', 0);
            });
        }

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('users.name', 'like', "%{$search}%")
                    ->orWhere('users.phone', 'like', "%{$search}%")
                    ->orWhere('users.email', 'like', "%{$search}%");
            });
        }

        $paginator = $query
            ->orderByRaw('COALESCE(ledger.ledger_balance, ord.order_due, 0) DESC')
            ->paginate((int) $request->input('per_page', 20));

        // Aggregate total outstanding across all matching customers
        $totalOutstanding = (float) DB::table('users')
            ->leftJoinSub(
                DB::table('customer_ledger')
                    ->select(['user_id', 'balance as ledger_balance'])
                    ->whereIn('id', fn ($q) => $q->selectRaw('MAX(id)')->from('customer_ledger')
                        ->groupBy('user_id')),
                'ledger2', 'users.id', '=', 'ledger2.user_id'
            )
            ->leftJoin(
                DB::raw("(SELECT user_id, COALESCE(SUM(balance_due), 0) as order_due FROM online_orders WHERE source = 'pos' AND store_id = {$this->storeId()} AND user_id IS NOT NULL GROUP BY user_id) as ord2"),
                'users.id', '=', 'ord2.user_id'
            )
            ->whereNull('users.deleted_at')
            ->where('users.role', 'customer')
            ->where('users.store_id', $this->storeId())
            ->where(function ($q) {
                $q->where('ledger2.ledger_balance', '>', 0)
                    ->orWhere('ord2.order_due', '>', 0);
            })
            ->selectRaw('COALESCE(SUM(COALESCE(ledger2.ledger_balance, ord2.order_due, 0)), 0) as grand_total')
            ->value('grand_total');

        return response()->json([
            'success' => true,
            'total_outstanding' => round($totalOutstanding, 2),
            'data' => collect($paginator->items())->map(fn ($row) => [
                'id' => $row->id,
                'name' => $row->name,
                'phone' => $row->phone,
                'email' => $row->email,
                'current_due' => round((float) $row->current_due, 2),
            ]),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * POST /mdaddy/v1/customers
     *
     * Create a new customer (role = customer).
     *
     * Body:
     *   name          required  string max:255
     *   phone         nullable  string max:20
     *   country_code  nullable  string max:10
     *   email         nullable  email max:255
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name' => 'required|string|max:255',
                'phone' => 'nullable|string|max:20',
                'country_code' => 'nullable|string|max:10',
                'email' => 'nullable|email|max:255',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $validated['role'] = 'customer';
        $validated['store_id'] = $this->storeId();

        $user = User::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Customer created.',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'phone' => $user->phone,
                'country_code' => $user->country_code,
                'email' => $user->email,
                'role' => $user->role,
                'created_at' => $user->created_at,
            ],
        ], 201);
    }

    /**
     * GET /mdaddy/v1/customers/{id}
     *
     * Customer profile with current due balance and POS order summary.
     */
    public function show(int $id): JsonResponse
    {
        $user = DB::table('users')
            ->where('id', $id)
            ->where('role', 'customer')
            ->where('store_id', $this->storeId())
            ->whereNull('deleted_at')
            ->select('id', 'name', 'phone', 'country_code', 'email', 'created_at')
            ->first();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Customer not found'], 404);
        }

        $currentDue = max(0, (float) (CustomerLedger::where('user_id', $id)
            ->latest('id')->value('balance') ?? 0));

        $orderSummary = DB::table('online_orders')
            ->where('user_id', $id)
            ->selectRaw('COUNT(*) as total_orders, COALESCE(SUM(total_amount), 0) as total_billed, COALESCE(SUM(balance_due), 0) as total_unpaid')
            ->first();

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'phone' => $user->phone,
                'country_code' => $user->country_code,
                'email' => $user->email,
                'member_since' => $user->created_at,
                'current_due' => round($currentDue, 2),
                'order_summary' => [
                    'total_orders' => (int) ($orderSummary->total_orders ?? 0),
                    'total_billed' => round((float) ($orderSummary->total_billed ?? 0), 2),
                    'total_unpaid' => round((float) ($orderSummary->total_unpaid ?? 0), 2),
                ],
            ],
        ]);
    }

    /**
     * PUT /mdaddy/v1/customers/{id}
     *
     * Update a customer's profile.
     *
     * Body:
     *   name          nullable  string max:255
     *   phone         nullable  string max:20
     *   country_code  nullable  string max:10
     *   email         nullable  email max:255
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $user = User::where('id', $id)
            ->where('role', 'customer')
            ->where('store_id', $this->storeId())
            ->whereNull('deleted_at')
            ->first();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Customer not found'], 404);
        }

        try {
            $validated = $request->validate([
                'name' => 'sometimes|string|max:255',
                'phone' => 'nullable|string|max:20',
                'country_code' => 'nullable|string|max:10',
                'email' => 'nullable|email|max:255',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $user->fill($validated)->save();

        return response()->json([
            'success' => true,
            'message' => 'Customer updated.',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'phone' => $user->phone,
                'country_code' => $user->country_code,
                'email' => $user->email,
                'role' => $user->role,
                'updated_at' => $user->updated_at,
            ],
        ]);
    }
}
