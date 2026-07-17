<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Services\LedgerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerDuesController extends Controller
{
    public function __construct(private LedgerService $ledgerService) {}

    /**
     * GET /customer-dues
     * List customers who have outstanding dues (positive running balance = they owe us).
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = DB::table('users')
                ->join(
                    DB::raw('(SELECT user_id, MAX(id) as latest_id FROM customer_ledger GROUP BY user_id) as cl_max'),
                    'users.id', '=', 'cl_max.user_id'
                )
                ->join('customer_ledger as cl', 'cl.id', '=', 'cl_max.latest_id')
                ->where('cl.balance', '>', 0)
                ->whereNull('users.deleted_at')
                ->select(
                    'users.id',
                    'users.name',
                    'users.phone',
                    'users.email',
                    'cl.balance as outstanding_dues',
                );

            if ($request->filled('search')) {
                $s = $request->search;
                $query->where(function ($q) use ($s) {
                    $q->where('users.name', 'like', "%{$s}%")
                        ->orWhere('users.phone', 'like', "%{$s}%");
                });
            }

            $query->orderByDesc('cl.balance');
            $perPage   = min((int) $request->get('per_page', 15), 100);
            $customers = $query->paginate($perPage);

            $totalDues = (float) DB::table('customer_ledger as cl')
                ->join(
                    DB::raw('(SELECT user_id, MAX(id) as latest_id FROM customer_ledger GROUP BY user_id) as cl_max'),
                    'cl.id', '=', 'cl_max.latest_id'
                )
                ->where('cl.balance', '>', 0)
                ->sum('cl.balance');

            return response()->json(['success' => true, 'data' => ['customers' => $customers, 'total_outstanding' => $totalDues]]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load customer dues.'], 500);
        }
    }

    /**
     * GET /customer-dues/{id}
     */
    public function statement(Request $request, int $id): JsonResponse
    {
        try {
            $customer = DB::table('users')->where('id', $id)->whereNull('deleted_at')->first();
            if (! $customer) {
                return response()->json(['success' => false, 'message' => 'Customer not found.'], 404);
            }

            $from = $request->get('from');
            $to   = $request->get('to');

            $statement      = $this->ledgerService->getCustomerStatement($id, $from, $to);
            $currentBalance = $this->ledgerService->getCustomerBalance($id);

            return response()->json([
                'success' => true,
                'data' => [
                    'customer' => [
                        'id'    => $customer->id,
                        'name'  => $customer->name,
                        'phone' => $customer->phone,
                        'email' => $customer->email,
                    ],
                    'current_balance' => $currentBalance,
                    'statement'       => $statement,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load statement.'], 500);
        }
    }

    /**
     * POST /customer-dues/{id}/payment
     */
    public function recordPayment(Request $request, int $id): JsonResponse
    {
        try {
            $validated = $request->validate([
                'amount'         => 'required|numeric|min:0.01',
                'payment_method' => 'required|in:cash,upi,bank,card,other',
                'notes'          => 'nullable|string|max:500',
            ]);

            $customer = DB::table('users')->where('id', $id)->whereNull('deleted_at')->first();
            if (! $customer) {
                return response()->json(['success' => false, 'message' => 'Customer not found.'], 404);
            }

            $this->ledgerService->recordCustomerEntry(
                userId:        $id,
                type:          'payment_received',
                debit:         0,
                credit:        (float) $validated['amount'],
                refType:       null,
                refId:         null,
                description:   $validated['notes'] ?? 'Payment received',
                paymentMethod: $validated['payment_method'],
            );

            $newBalance = $this->ledgerService->getCustomerBalance($id);

            return response()->json([
                'success' => true,
                'message' => 'Payment recorded successfully.',
                'data' => [
                    'amount_received' => (float) $validated['amount'],
                    'new_balance'     => $newBalance,
                ],
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to record payment.'], 500);
        }
    }
}
