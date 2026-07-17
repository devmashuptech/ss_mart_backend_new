<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\Party;
use App\Models\Purchase;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PartyController extends BaseController
{
    /**
     * GET /mdaddy/v1/parties
     *
     * Paginated party list. Filters: type (supplier|customer|both), search, is_active.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Party::withSum('purchases as due_amount', 'balance_due')
            ->orderBy('name');

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('company_name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('gstin', 'like', "%{$search}%");
            });
        }

        if ($type = $request->input('type')) {
            $query->where('type', $type);
        }

        if ($request->has('is_active')) {
            $query->where('is_active', (bool) $request->input('is_active'));
        }

        $paginator = $query->paginate(20);

        $items = collect($paginator->items())->map(fn (Party $p) => $this->formatParty($p, false));

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * GET /mdaddy/v1/parties/{id}
     *
     * Full party detail including current balance.
     */
    public function show(int $id): JsonResponse
    {
        $party = Party::withSum('purchases as due_amount', 'balance_due')
            ->find($id);
        if (! $party) {
            return response()->json(['success' => false, 'message' => 'Party not found'], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $this->formatParty($party, true),
        ]);
    }

    /**
     * POST /mdaddy/v1/parties
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name' => 'required|string|max:255',
                'type' => 'required|in:supplier,wholesaler,retailer,distributor,manufacturer,customer,both',
                'company_name' => 'nullable|string|max:255',
                'phone' => 'nullable|string|max:20',
                'email' => 'nullable|email|max:255',
                'address' => 'nullable|string',
                'city' => 'nullable|string|max:100',
                'state' => 'nullable|string|max:100',
                'pincode' => 'nullable|string|max:10',
                'gstin' => 'nullable|string|max:20',
                'pan' => 'nullable|string|max:20',
                'credit_limit' => 'nullable|numeric|min:0',
                'opening_balance' => 'nullable|numeric',
                'notes' => 'nullable|string',
                'is_active' => 'boolean',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $validated['is_active'] = $request->boolean('is_active', true);

        $party = Party::create($validated);

        return response()->json([
            'success' => true,
            'message' => 'Party created',
            'data' => $this->formatParty($party, false),
        ], 201);
    }

    /**
     * PUT /mdaddy/v1/parties/{id}
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $party = Party::find($id);
        if (! $party) {
            return response()->json(['success' => false, 'message' => 'Party not found'], 404);
        }

        try {
            $validated = $request->validate([
                'name' => 'sometimes|string|max:255',
                'type' => 'sometimes|in:supplier,customer,wholesaler,retailer,dealer,distributor,manufacturer,both',
                'company_name' => 'nullable|string|max:255',
                'phone' => 'nullable|string|max:20',
                'email' => 'nullable|email|max:255',
                'address' => 'nullable|string',
                'city' => 'nullable|string|max:100',
                'state' => 'nullable|string|max:100',
                'pincode' => 'nullable|string|max:10',
                'gstin' => 'nullable|string|max:20',
                'pan' => 'nullable|string|max:20',
                'credit_limit' => 'nullable|numeric|min:0',
                'opening_balance' => 'nullable|numeric',
                'notes' => 'nullable|string',
                'is_active' => 'boolean',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $party->fill($validated)->save();

        return response()->json([
            'success' => true,
            'message' => 'Party updated',
            'data' => $this->formatParty($party, false),
        ]);
    }

    /**
     * DELETE /mdaddy/v1/parties/{id}
     *
     * Soft-deletes the party.
     */
    public function destroy(int $id): JsonResponse
    {
        $party = Party::find($id);
        if (! $party) {
            return response()->json(['success' => false, 'message' => 'Party not found'], 404);
        }

        $party->delete();

        return response()->json(['success' => true, 'message' => 'Party deleted']);
    }

    /**
     * GET /mdaddy/v1/parties/suppliers
     *
     * Unpaginated list of active suppliers (type supplier or both).
     * Use this to populate the supplier dropdown on the purchase creation form.
     */
    public function suppliers(): JsonResponse
    {
        $parties = Party::withSum('purchases as due_amount', 'balance_due')
            ->where('is_active', true)
            ->whereIn('type', ['supplier', 'wholesaler', 'retailer', 'dealer', 'distributor', 'manufacturer', 'both'])
            ->orderBy('name')
            ->get()
            ->map(fn (Party $p) => [
                'id' => $p->id,
                'name' => $p->name,
                'company_name' => $p->company_name,
                'phone' => $p->phone,
                'gstin' => $p->gstin,
                'type' => $p->type,
                'due_amount' => (float) ($p->due_amount ?? 0),
            ]);

        return response()->json([
            'success' => true,
            'data' => $parties,
            'meta' => ['total' => $parties->count()],
        ]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/parties/{id}/purchases
     *
     * Paginated list of all purchases for a specific party.
     * Filters: ?status= (paid|partial|unpaid), ?from=, ?to=
     */
    public function purchases(Request $request, int $id): JsonResponse
    {
        $party = Party::find($id);
        if (! $party) {
            return response()->json(['success' => false, 'message' => 'Party not found'], 404);
        }

        $query = Purchase::with('party')
            ->where('party_id', $id)
            ->latest();

        if ($status = $request->input('status')) {
            $query->where('payment_status', $status);
        }

        if ($from = $request->input('from')) {
            $query->whereDate('purchase_date', '>=', $from);
        }

        if ($to = $request->input('to')) {
            $query->whereDate('purchase_date', '<=', $to);
        }

        $paginator = $query->paginate(20);

        $items = collect($paginator->items())->map(fn (Purchase $p) => [
            'id' => $p->id,
            'invoice_number' => $p->invoice_number,
            'purchase_date' => $p->purchase_date,
            'supplier_invoice_no' => $p->supplier_invoice_no,
            'subtotal' => (float) $p->subtotal,
            'discount_amount' => (float) $p->discount_amount,
            'tax_amount' => (float) $p->tax_amount,
            'total_amount' => (float) $p->total_amount,
            'amount_paid' => (float) $p->amount_paid,
            'balance_due' => (float) $p->balance_due,
            'payment_status' => $p->payment_status,
            'payment_method' => $p->payment_method,
            'notes' => $p->notes,
            'created_at' => $p->created_at,
        ]);

        return response()->json([
            'success' => true,
            'party' => [
                'id' => $party->id,
                'name' => $party->name,
                'type' => $party->type,
            ],
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/parties/dues
     *
     * Paginated list of parties with their current outstanding balance.
     * Balance is derived from the latest party_ledger row (positive = we owe them).
     *
     * Query params:
     *   with_dues_only - boolean (default true); set to false for all parties
     *   type           - filter by party type (supplier|customer|both|etc.)
     *   search         - name / phone / company name
     *   per_page       - integer (default 20)
     */
    public function dues(Request $request): JsonResponse
    {
        // Latest balance per party from the ledger
        $latestLedger = DB::table('party_ledger')
            ->select(['party_id', 'balance as ledger_balance'])
            ->whereIn('id', function ($q) {
                $q->selectRaw('MAX(id)')
                    ->from('party_ledger')
                    ->groupBy('party_id');
            });

        $query = DB::table('parties')
            ->leftJoinSub($latestLedger, 'ledger', 'parties.id', '=', 'ledger.party_id')
            ->where('parties.is_active', true)
            ->selectRaw('parties.id, parties.name, parties.company_name, parties.phone, parties.email, parties.type, COALESCE(ledger.ledger_balance, 0) as current_due');

        if ($request->boolean('with_dues_only', true)) {
            $query->where('ledger.ledger_balance', '>', 0);
        }

        if ($type = $request->input('type')) {
            $query->where('parties.type', $type);
        }

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('parties.name', 'like', "%{$search}%")
                    ->orWhere('parties.company_name', 'like', "%{$search}%")
                    ->orWhere('parties.phone', 'like', "%{$search}%");
            });
        }

        $paginator = $query
            ->orderByRaw('COALESCE(ledger.ledger_balance, 0) DESC')
            ->paginate((int) $request->input('per_page', 20));

        // Aggregate total outstanding
        $totalOutstanding = (float) DB::table('parties')
            ->leftJoinSub(
                DB::table('party_ledger')
                    ->select(['party_id', 'balance as ledger_balance'])
                    ->whereIn('id', fn ($q) => $q->selectRaw('MAX(id)')
                        ->from('party_ledger')
                        ->groupBy('party_id')),
                'ledger2', 'parties.id', '=', 'ledger2.party_id'
            )
            ->where('parties.is_active', true)
            ->where('ledger2.ledger_balance', '>', 0)
            ->selectRaw('COALESCE(SUM(ledger2.ledger_balance), 0) as grand_total')
            ->value('grand_total');

        return response()->json([
            'success' => true,
            'total_outstanding' => round($totalOutstanding, 2),
            'data' => collect($paginator->items())->map(fn ($row) => [
                'id' => $row->id,
                'name' => $row->name,
                'company_name' => $row->company_name,
                'phone' => $row->phone,
                'email' => $row->email,
                'type' => $row->type,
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

    private function formatParty(Party $p, bool $withBalance): array
    {
        $data = [
            'id' => $p->id,
            'name' => $p->name,
            'type' => $p->type,
            'company_name' => $p->company_name,
            'phone' => $p->phone,
            'email' => $p->email,
            'address' => $p->address,
            'city' => $p->city,
            'state' => $p->state,
            'pincode' => $p->pincode,
            'gstin' => $p->gstin,
            'pan' => $p->pan,
            'credit_limit' => (float) $p->credit_limit,
            'opening_balance' => (float) $p->opening_balance,
            'notes' => $p->notes,
            'is_active' => (bool) $p->is_active,
            'due_amount' => (float) ($p->due_amount ?? $p->purchases()->sum('balance_due')),
            'created_at' => $p->created_at,
            'updated_at' => $p->updated_at,
        ];

        if ($withBalance) {
            $data['current_balance'] = $p->currentBalance();
        }

        return $data;
    }
}
