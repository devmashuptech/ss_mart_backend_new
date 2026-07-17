<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\CustomerLedger;
use App\Services\CashBookService;
use App\Services\LedgerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CustomerDueController extends BaseController
{
    public function __construct(
        private LedgerService $ledger,
        private CashBookService $cashBook,
    ) {}

    /**
     * GET /mdaddy/v1/customers/{id}/ledger
     *
     * Paginated ledger statement for a customer.
     *
     * Query params:
     *   from     - date (YYYY-MM-DD)
     *   to       - date (YYYY-MM-DD)
     *   type     - ledger entry type filter
     *   per_page - integer (default 20)
     */
    public function ledger(Request $request, int $id): JsonResponse
    {
        $exists = DB::table('users')->where('id', $id)->whereNull('deleted_at')->exists();
        if (! $exists) {
            return response()->json(['success' => false, 'message' => 'Customer not found'], 404);
        }

        $query = CustomerLedger::where('user_id', $id)
            ->orderByDesc('transaction_date')
            ->orderByDesc('id');

        if ($from = $request->input('from')) {
            $query->whereDate('transaction_date', '>=', $from);
        }
        if ($to = $request->input('to')) {
            $query->whereDate('transaction_date', '<=', $to);
        }
        if ($type = $request->input('type')) {
            $query->where('type', $type);
        }

        $paginator = $query->paginate((int) $request->input('per_page', 20));

        $currentDue = max(0, (float) (CustomerLedger::where('user_id', $id)
            ->latest('id')->value('balance') ?? 0));

        return response()->json([
            'success' => true,
            'current_due' => round($currentDue, 2),
            'data' => collect($paginator->items())->map(fn (CustomerLedger $e) => [
                'id' => $e->id,
                'type' => $e->type,
                'transaction_date' => $e->transaction_date,
                'debit' => (float) $e->debit,
                'credit' => (float) $e->credit,
                'balance' => (float) $e->balance,
                'description' => $e->description,
                'payment_method' => $e->payment_method,
                'reference_type' => $e->reference_type,
                'reference_id' => $e->reference_id,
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
     * POST /mdaddy/v1/customers/{id}/payment
     *
     * Record a due payment received from a customer.
     *
     * Body:
     *   amount          required  numeric > 0
     *   payment_method  required  in:cash,upi,card,other
     *   note            nullable  string (max 500)
     *   payment_date    nullable  date (YYYY-MM-DD, defaults to today)
     */
    public function recordPayment(Request $request, int $id): JsonResponse
    {
        $user = DB::table('users')
            ->where('id', $id)
            ->whereNull('deleted_at')
            ->select('id', 'name', 'phone')
            ->first();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Customer not found'], 404);
        }

        try {
            $validated = $request->validate([
                'amount' => 'required|numeric|min:0.01',
                'payment_method' => 'required|in:cash,upi,card,other',
                'note' => 'nullable|string|max:500',
                'payment_date' => 'nullable|date',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $currentDue = max(0, (float) (CustomerLedger::where('user_id', $id)
            ->latest('id')->value('balance') ?? 0));

        if ($currentDue <= 0) {
            return response()->json(['success' => false, 'message' => 'This customer has no outstanding dues.'], 422);
        }

        $amount = (float) $validated['amount'];
        if ($amount > $currentDue + 0.009) { // small tolerance for floating point
            return response()->json([
                'success' => false,
                'message' => "Amount ₹{$amount} exceeds the customer's current due of ₹{$currentDue}.",
            ], 422);
        }

        $paymentDate = $validated['payment_date'] ?? now()->toDateString();
        $description = $validated['note'] ?? ('Due payment received from '.$user->name);

        DB::beginTransaction();
        try {
            $entry = $this->ledger->recordCustomerEntry(
                userId: $id,
                type: 'payment',
                debit: 0,
                credit: $amount,
                refType: 'due_payment',
                refId: null,
                description: $description,
                paymentMethod: $validated['payment_method'],
            );

            // Override transaction_date if a custom date was provided
            if (isset($validated['payment_date'])) {
                $entry->update(['transaction_date' => $paymentDate]);
            }

            // Record cash inflow in cash book
            $account = match ($validated['payment_method']) {
                'upi' => 'upi',
                'card' => 'bank',
                default => 'cash',
            };

            $this->cashBook->record([
                'store_id'       => $this->storeId(),
                'entry_date'     => $paymentDate,
                'account'        => $account,
                'type'           => 'inflow',
                'category'       => 'customer_due',
                'reference_type' => 'customer_ledger',
                'reference_id'   => $entry->id,
                'amount'         => $amount,
                'description'    => 'Due received: '.$user->name.($user->phone ? " ({$user->phone})" : ''),
                'payment_method' => $validated['payment_method'],
                'recorded_by'    => auth()->id(),
            ]);

            DB::commit();

            $remainingDue = max(0, round($currentDue - $amount, 2));

            return response()->json([
                'success' => true,
                'message' => 'Payment recorded successfully.',
                'data' => [
                    'customer_id' => $user->id,
                    'customer_name' => $user->name,
                    'payment_amount' => round($amount, 2),
                    'previous_due' => round($currentDue, 2),
                    'remaining_due' => $remainingDue,
                    'payment_method' => $validated['payment_method'],
                    'payment_date' => $paymentDate,
                ],
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Failed to record payment: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * GET /mdaddy/v1/customers/{id}/orders
     *
     * Paginated list of POS orders for a customer showing their payment status.
     *
     * Query params:
     *   status   - paid | partial | unpaid
     *   per_page - integer (default 20)
     */
    public function orders(Request $request, int $id): JsonResponse
    {
        $exists = DB::table('users')->where('id', $id)->whereNull('deleted_at')->exists();
        if (! $exists) {
            return response()->json(['success' => false, 'message' => 'Customer not found'], 404);
        }

        $query = DB::table('online_orders')
            ->where('user_id', $id)
            ->orderByDesc('created_at');

        if ($status = $request->input('status')) {
            $query->where('payment_status', $status);
        }

        if ($source = $request->input('source')) {
            $query->where('source', $source);
        }

        $paginator = $query->select(
            'id', 'order_no', 'total_amount', 'amount_paid',
            'balance_due', 'payment_method', 'payment_status',
            'discount_amount', 'status', 'source', 'created_at',
        )->paginate((int) $request->input('per_page', 20));

        return response()->json([
            'success' => true,
            'data' => collect($paginator->items())->map(fn ($o) => [
                'id' => $o->id,
                'order_no' => $o->order_no,
                'total_amount' => (float) $o->total_amount,
                'amount_paid' => (float) ($o->amount_paid ?? $o->total_amount),
                'balance_due' => (float) ($o->balance_due ?? 0),
                'payment_method' => $o->payment_method,
                'payment_status' => $o->payment_status,
                'discount_amount' => (float) ($o->discount_amount ?? 0),
                'status' => $o->status,
                'source' => $o->source,
                'created_at' => $o->created_at,
            ]),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }
}
