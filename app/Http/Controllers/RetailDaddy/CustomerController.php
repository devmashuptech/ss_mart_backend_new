<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Services\LedgerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerController extends Controller
{
    /**
     * GET /customers
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = DB::table('users')
                ->where('users.role', 'customer')
                ->leftJoin(
                    DB::raw('(SELECT user_id, COUNT(id) as order_count, SUM(total_amount) as total_spent FROM online_orders GROUP BY user_id) as oa'),
                    'users.id',
                    '=',
                    'oa.user_id'
                )
                ->select(
                    'users.id',
                    'users.name',
                    'users.email',
                    'users.phone',
                    'users.country_code',
                    DB::raw('NULL as profile_image'),
                    'users.is_active',
                    'users.created_at',
                    DB::raw('COALESCE(oa.order_count, 0) as order_count'),
                    DB::raw('COALESCE(oa.total_spent, 0) as total_spent'),
                    // Wallet balance: negative running balance = credit owed to customer
                    DB::raw('GREATEST(0, -COALESCE((SELECT balance FROM customer_ledger WHERE user_id = users.id ORDER BY id DESC LIMIT 1), 0)) as wallet_balance'),
                );

            if ($request->filled('search')) {
                $s = $request->search;
                $query->where(function ($q) use ($s) {
                    $q->where('users.name', 'like', "%{$s}%")
                        ->orWhere('users.phone', 'like', "%{$s}%")
                        ->orWhere('users.email', 'like', "%{$s}%");
                });
            }

            if ($request->filled('is_active')) {
                $query->where('users.is_active', $request->is_active ? 1 : 0);
            }

            $sortMap = ['name' => 'users.name', 'created_at' => 'users.created_at', 'total_spent' => 'total_spent', 'order_count' => 'order_count'];
            $sortBy  = $sortMap[$request->get('sort', '')] ?? 'users.id';
            $query->orderBy($sortBy, $request->get('order', 'desc') === 'asc' ? 'asc' : 'desc');

            $perPage   = min((int) $request->get('per_page', 15), 100);
            $customers = $query->paginate($perPage);

            $stats = [
                'total'  => DB::table('users')->where('role', 'customer')->count(),
                'active' => DB::table('users')->where('role', 'customer')->where('is_active', 1)->count(),
            ];

            return response()->json(['success' => true, 'data' => ['customers' => $customers, 'stats' => $stats]]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load customers.'], 500);
        }
    }

    /**
     * GET /customers/{id}
     */
    public function show(int $id): JsonResponse
    {
        try {
            $customer = DB::table('users')
                ->where('id', $id)
                ->where('role', 'customer')
                ->first();

            if (! $customer) {
                return response()->json(['success' => false, 'message' => 'Customer not found.'], 404);
            }

            $orders = DB::table('online_orders')
                ->where('user_id', $id)
                ->select('id', 'order_no', 'total_amount', 'status', 'payment_method', 'created_at')
                ->orderByDesc('created_at')
                ->limit(10)
                ->get();

            $orderStats = DB::table('online_orders')
                ->where('user_id', $id)
                ->selectRaw('COUNT(*) as total_orders, SUM(total_amount) as total_spent')
                ->first();

            $addresses = DB::table('addresses')
                ->where('user_id', $id)
                ->get(['id', 'full_address', 'city', 'state', 'pincode', 'address_type', 'is_default']);

            $walletBalance = app(LedgerService::class)->getCustomerBalance($id);

            return response()->json([
                'success' => true,
                'data'    => [
                    'id'            => $customer->id,
                    'name'          => $customer->name,
                    'email'         => $customer->email,
                    'phone'         => $customer->phone,
                    'country_code'  => $customer->country_code,
                    'profile_image' => null,
                    'is_active'     => (bool) $customer->is_active,
                    'created_at'    => $customer->created_at,
                    'order_count'   => (int) ($orderStats->total_orders ?? 0),
                    'total_spent'   => (float) ($orderStats->total_spent ?? 0),
                    'wallet_balance'=> $walletBalance,
                    'recent_orders' => $orders,
                    'addresses'     => $addresses,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load customer.'], 500);
        }
    }

    /**
     * GET /customers/{id}/orders
     * Paginated full order list for a customer.
     */
    public function orders(Request $request, int $id): JsonResponse
    {
        try {
            $customer = DB::table('users')->where('id', $id)->where('role', 'customer')->first();
            if (! $customer) {
                return response()->json(['success' => false, 'message' => 'Customer not found.'], 404);
            }

            $perPage = min((int) $request->get('per_page', 15), 100);

            $orders = DB::table('online_orders')
                ->where('user_id', $id)
                ->select('id', 'order_no', 'total_amount', 'status', 'payment_method', 'source', 'created_at')
                ->orderByDesc('created_at')
                ->paginate($perPage);

            return response()->json(['success' => true, 'data' => $orders]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load customer orders.'], 500);
        }
    }

    /**
     * GET /customers/{id}/wallet
     * Paginated wallet ledger for a customer.
     */
    public function wallet(Request $request, int $id): JsonResponse
    {
        try {
            $customer = DB::table('users')->where('id', $id)->where('role', 'customer')->first();
            if (! $customer) {
                return response()->json(['success' => false, 'message' => 'Customer not found.'], 404);
            }

            $perPage     = min((int) $request->get('per_page', 20), 100);
            $balance     = app(LedgerService::class)->getCustomerBalance($id);

            $ledger = \App\Models\CustomerLedger::where('user_id', $id)
                ->orderByDesc('id')
                ->paginate($perPage);

            return response()->json([
                'success' => true,
                'data'    => [
                    'balance'     => $balance,
                    'transactions'=> $ledger,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load wallet.'], 500);
        }
    }

    /**
     * GET /customers/{id}/returns
     * All return requests for a customer, newest first.
     */
    public function returns(Request $request, int $id): JsonResponse
    {
        try {
            $customer = DB::table('users')->where('id', $id)->where('role', 'customer')->first();
            if (! $customer) {
                return response()->json(['success' => false, 'message' => 'Customer not found.'], 404);
            }

            $returns = DB::table('order_returns')
                ->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')
                ->where('order_returns.user_id', $id)
                ->select(
                    'order_returns.id',
                    'order_returns.status',
                    'order_returns.refund_method',
                    'order_returns.overall_note',
                    'order_returns.admin_note',
                    'order_returns.refund_issued_at',
                    'order_returns.created_at',
                    'online_orders.order_no',
                    'online_orders.id as order_id'
                )
                ->orderByDesc('order_returns.created_at')
                ->get()
                ->map(function ($r) {
                    $items = DB::table('order_return_items')
                        ->where('order_return_id', $r->id)
                        ->get(['id', 'product_name', 'quantity_returned', 'unit_price', 'return_reason']);

                    return array_merge((array) $r, [
                        'items'        => $items,
                        'refund_total' => (float) $items->sum(fn ($i) => $i->unit_price * $i->quantity_returned),
                    ]);
                });

            return response()->json(['success' => true, 'data' => $returns]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load returns.'], 500);
        }
    }
}
