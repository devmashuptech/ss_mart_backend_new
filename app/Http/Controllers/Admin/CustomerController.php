<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\LoyaltyService;
use App\Services\LedgerService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $this->storeId();

        // Debug: Write to file
        file_put_contents(storage_path('logs/customer-debug.txt'), "Controller called at " . now() . "\n", FILE_APPEND);
        
        $query = DB::table('users')
            ->leftJoin('online_orders', function($join) use ($storeId) {
                $join->on('users.id', '=', 'online_orders.user_id')
                     ->where('online_orders.store_id', $storeId);
            })
            ->select(
                'users.id',
                'users.name',
                'users.email',
                'users.phone',
                'users.country_code',
                'users.phone_verified_at',
                'users.email_verified_at',
                'users.role',
                'users.is_active',
                'users.created_at',
                'users.updated_at',
                'users.deleted_at',
                DB::raw('COUNT(DISTINCT online_orders.id) as order_count'),
                DB::raw('COALESCE(SUM(online_orders.total_amount), 0) as total_spent')
            )
            ->where('users.store_id', $storeId)
            ->where('users.role', 'customer')
            ->whereNull('users.deleted_at')
            ->groupBy(
                'users.id',
                'users.name',
                'users.email',
                'users.phone',
                'users.country_code',
                'users.phone_verified_at',
                'users.email_verified_at',
                'users.role',
                'users.is_active',
                'users.created_at',
                'users.updated_at',
                'users.deleted_at'
            );
        
        // Count before any filters
        $rawCount = DB::table('users')
            ->where('store_id', $storeId)
            ->where('role', 'customer')
            ->whereNull('deleted_at')
            ->count();
        file_put_contents(storage_path('logs/customer-debug.txt'), "Raw customer count: $rawCount\n", FILE_APPEND);

        // Search
        if ($request->search) {
            $search = $request->search;
            $query->where(function($q) use ($search) {
                $q->where('users.name', 'like', '%'.$search.'%')
                  ->orWhere('users.email', 'like', '%'.$search.'%')
                  ->orWhere('users.phone', 'like', '%'.$search.'%');
            });
        }

        // Filter by status
        if ($request->status) {
            if ($request->status === 'verified') {
                $query->whereNotNull('users.phone_verified_at');
            } elseif ($request->status === 'unverified') {
                $query->whereNull('users.phone_verified_at');
            }
        }

        // Sorting
        $sortBy = $request->sort_by ?? 'created_at';
        $sortOrder = $request->sort_order ?? 'desc';
        
        // Map sortBy to correct table prefix
        $sortColumn = in_array($sortBy, ['order_count', 'total_spent']) 
            ? $sortBy 
            : 'users.' . $sortBy;
        
        $query->orderBy($sortColumn, $sortOrder);

        // Pagination
        $perPage = $request->per_page ?? 10;
        $customers = $query->paginate($perPage)->appends($request->all());

        // Stats
        $totalCustomers = DB::table('users')->where('store_id', $storeId)->where('role', 'customer')->whereNull('deleted_at')->count();
        $verifiedCustomers = DB::table('users')->where('store_id', $storeId)->where('role', 'customer')->whereNull('deleted_at')->whereNotNull('phone_verified_at')->count();
        $unverifiedCustomers = DB::table('users')->where('store_id', $storeId)->where('role', 'customer')->whereNull('deleted_at')->whereNull('phone_verified_at')->count();

        // Convert customers to array
        $customersData = collect($customers->items())->toArray();

        return Inertia::render('Admin/Customers/Index', [
            'customers' => [
                'data' => $customersData,
                'current_page' => $customers->currentPage(),
                'last_page' => $customers->lastPage(),
                'per_page' => $customers->perPage(),
                'total' => $customers->total(),
                'from' => $customers->firstItem(),
                'to' => $customers->lastItem(),
            ],
            'stats' => [
                'total' => $totalCustomers,
                'verified' => $verifiedCustomers,
                'unverified' => $unverifiedCustomers,
            ],
        ]);
    }

    public function show($id)
    {
        $storeId = $this->storeId();
        $customer = DB::table('users')->where('store_id', $storeId)->where('id', $id)->whereNull('deleted_at')->first();

        if (!$customer) {
            abort(404, 'Customer not found');
        }

        // All orders (paginated for display, pass all for now)
        $orders = DB::table('online_orders')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            // scoped: only this store's orders
            ->select(
                'online_orders.id',
                'online_orders.order_no',
                'online_orders.total_amount',
                'online_orders.delivery_charge',
                'online_orders.payment_method',
                'online_orders.payment_status',
                'online_orders.razorpay_payment_id',
                'online_orders.status',
                'online_orders.created_at',
                'online_orders.cancel_reason',
                DB::raw("CONCAT(COALESCE(addresses.city,''), CASE WHEN addresses.state IS NOT NULL THEN CONCAT(', ', addresses.state) ELSE '' END) as delivery_location"),
                DB::raw('(SELECT COUNT(*) FROM online_order_items WHERE online_order_id = online_orders.id) as items_count')
            )
            ->where('online_orders.store_id', $storeId)
            ->where('online_orders.user_id', $id)
            ->orderBy('online_orders.created_at', 'desc')
            ->get();

        // Order items grouped by order
        $orderIds = $orders->pluck('id')->toArray();
        $orderItems = count($orderIds) ? DB::table('online_order_items')
            ->leftJoin('product', 'online_order_items.product_id', '=', 'product.id')
            ->select(
                'online_order_items.online_order_id',
                'online_order_items.quantity',
                'online_order_items.price',
                DB::raw("COALESCE(product.pname, CONCAT('Product #', online_order_items.product_id)) as product_name")
            )
            ->whereIn('online_order_id', $orderIds)
            ->get()
            ->groupBy('online_order_id') : collect([]);

        // Addresses
        $addresses = DB::table('addresses')->where('user_id', $id)->get();

        // Returns
        $returns = DB::table('order_returns')
            ->leftJoin('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')
            ->select(
                'order_returns.id',
                'order_returns.status as return_status',
                'order_returns.overall_note',
                'order_returns.admin_note',
                'order_returns.created_at',
                'order_returns.refund_issued_at',
                'online_orders.order_no',
                'online_orders.total_amount'
            )
            ->where('online_orders.store_id', $storeId)
            ->where('order_returns.user_id', $id)
            ->orderBy('order_returns.created_at', 'desc')
            ->get();

        // Stats
        $orderStats = DB::table('online_orders')
            ->where('store_id', $storeId)
            ->select(
                DB::raw('COUNT(*) as total_orders'),
                DB::raw('COALESCE(SUM(total_amount), 0) as total_spent'),
                DB::raw('COALESCE(AVG(total_amount), 0) as average_order_value'),
                DB::raw('SUM(CASE WHEN status = \'COMPLETED\' THEN 1 ELSE 0 END) as completed_orders'),
                DB::raw('SUM(CASE WHEN status = \'CANCELLED\' THEN 1 ELSE 0 END) as cancelled_orders')
            )
            ->where('user_id', $id)
            ->first(); // store_id already scoped above

        return Inertia::render('Admin/Customers/Show', [
            'customer'            => $customer,
            'orders'              => $orders,
            'orderItems'          => $orderItems,
            'addresses'           => $addresses,
            'returns'             => $returns,
            'stats'               => [
                'total_orders'        => (int)  $orderStats->total_orders,
                'total_spent'         => (float) $orderStats->total_spent,
                'average_order_value' => (float) $orderStats->average_order_value,
                'completed_orders'    => (int)  $orderStats->completed_orders,
                'cancelled_orders'    => (int)  $orderStats->cancelled_orders,
            ],
            'loyalty_account'     => DB::table('loyalty_accounts')->where('user_id', $id)->first(),
            'loyalty_transactions'=> DB::table('loyalty_transactions')
                ->where('user_id', $id)
                ->orderByDesc('created_at')
                ->limit(50)
                ->get(),
            'loyalty_rupee_value' => (float) (DB::table('loyalty_rules')->where('store_id', $storeId)->where('type', 'redeem')->value('rupee_value') ?? 0.25),
            'advance_balance'     => app(LedgerService::class)->getCustomerBalance((int) $id),
            'wallet_transactions' => DB::table('customer_ledger')
                ->where('user_id', $id)
                ->orderByDesc('transaction_date')
                ->orderByDesc('id')
                ->limit(30)
                ->get(),
        ]);
    }

    public function topUpWallet(Request $request, $id)
    {
        $validated = $request->validate([
            'amount'         => 'required|numeric|min:0.01',
            'payment_method' => 'required|in:cash,upi,bank_transfer,card,other',
            'notes'          => 'nullable|string|max:255',
        ]);

        $customer = DB::table('users')->where('store_id', $this->storeId())->where('id', $id)->where('role', 'customer')->first();
        if (! $customer) {
            return response()->json(['type' => 'error', 'message' => 'Customer not found.'], 404);
        }

        try {
            $ledger = app(LedgerService::class);
            $ledger->recordCustomerEntry(
                userId:        (int) $id,
                type:          'advance',
                debit:         0,
                credit:        (float) $validated['amount'],
                refType:       null,
                refId:         null,
                description:   $validated['notes'] ?? 'Admin wallet top-up',
                paymentMethod: $validated['payment_method'],
            );

            return response()->json([
                'type'    => 'success',
                'message' => '₹' . number_format($validated['amount'], 2) . ' added to wallet successfully.',
            ]);
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function adjustLoyalty(Request $request, $id)
    {
        $validated = $request->validate([
            'type'   => 'required|in:add,deduct',
            'points' => 'required|numeric|min:0.01',
            'notes'  => 'nullable|string|max:255',
        ]);

        $customer = DB::table('users')->where('store_id', $this->storeId())->where('id', $id)->where('role', 'customer')->first();
        if (! $customer) {
            return response()->json(['type' => 'error', 'message' => 'Customer not found.'], 404);
        }

        try {
            $loyalty = app(LoyaltyService::class);
            $points  = (float) $validated['points'];
            $notes   = $validated['notes'] ?? null;

            if ($validated['type'] === 'add') {
                $loyalty->earn(
                    userId: (int) $id,
                    points: $points,
                    referenceType: 'event',
                    referenceId: null,
                    event: 'admin_adjustment',
                    notes: $notes ?? "Admin added {$points} points",
                );
                $message = number_format($points) . ' points added successfully.';
            } else {
                $account = $loyalty->account((int) $id);
                if ($account->balance < $points) {
                    return response()->json([
                        'type'    => 'error',
                        'message' => "Cannot deduct {$points} pts — current balance is {$account->balance}.",
                    ], 422);
                }
                $loyalty->redeem(userId: (int) $id, points: $points, orderId: null);
                // Override the auto-generated note with admin note
                if ($notes) {
                    DB::table('loyalty_transactions')
                        ->where('user_id', $id)
                        ->where('type', 'redeemed')
                        ->orderByDesc('id')
                        ->limit(1)
                        ->update(['notes' => $notes, 'event' => 'admin_adjustment']);
                }
                $message = number_format($points) . ' points deducted successfully.';
            }

            return response()->json(['type' => 'success', 'message' => $message]);
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'message' => $e->getMessage()], 500);
        }
    }

    public function destroy($id)
    {
        try {
            // Soft delete customer
            DB::table('users')
                ->where('store_id', $this->storeId())
                ->where('id', $id)
                ->where('role', 'customer')
                ->update(['deleted_at' => now()]);

            return response()->json([
                'type' => 'success',
                'message' => 'Customer deleted successfully',
                'data' => null
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to delete customer',
                'data' => null
            ], 500);
        }
    }

    /**
     * Activate a customer
     */
    public function activate($id)
    {
        try {
            DB::table('users')
                ->where('store_id', $this->storeId())
                ->where('id', $id)
                ->where('role', 'customer')
                ->update(['is_active' => 1]);

            return response()->json([
                'type' => 'success',
                'message' => 'Customer activated successfully',
                'data' => null
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to activate customer',
                'data' => null
            ], 500);
        }
    }

    /**
     * Deactivate a customer
     */
    public function deactivate($id)
    {
        try {
            DB::table('users')
                ->where('store_id', $this->storeId())
                ->where('id', $id)
                ->where('role', 'customer')
                ->update(['is_active' => 0]);

            return response()->json([
                'type' => 'success',
                'message' => 'Customer deactivated successfully',
                'data' => null
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to deactivate customer',
                'data' => null
            ], 500);
        }
    }
}
