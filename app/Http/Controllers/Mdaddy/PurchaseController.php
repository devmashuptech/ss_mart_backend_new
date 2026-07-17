<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\Purchase;
use App\Models\PurchaseReturn;
use App\Services\PurchaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class PurchaseController extends BaseController
{
    public function __construct(private PurchaseService $service) {}

    // ─── Purchases ────────────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/purchases
     *
     * Paginated purchase list.
     * Filters: ?search= (invoice / party name), ?status= (paid|partial|unpaid),
     *          ?from= YYYY-MM-DD, ?to= YYYY-MM-DD
     */
    public function index(Request $request): JsonResponse
    {
        $query = Purchase::with('party')
            ->latest();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('invoice_number', 'like', "%{$search}%")
                    ->orWhereHas('party', fn ($pq) => $pq->where('name', 'like', "%{$search}%"));
            });
        }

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

        $items = collect($paginator->items())->map(fn (Purchase $p) => $this->formatPurchase($p, false));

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
     * GET /mdaddy/v1/purchases/{id}
     *
     * Full purchase detail including items, payment history, and any returns.
     */
    public function show(int $id): JsonResponse
    {
        $purchase = Purchase::with('party', 'items', 'payments', 'returns')
            ->find($id);

        if (! $purchase) {
            return response()->json(['success' => false, 'message' => 'Purchase not found'], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $this->formatPurchase($purchase, true),
        ]);
    }

    /**
     * POST /mdaddy/v1/purchases
     *
     * Create a purchase order. The service:
     * — auto-assigns invoice_number
     * — calculates subtotal, tax, total
     * — updates product/variant stock via InventoryService (type: purchase_in)
     * — writes party ledger entry
     * — sets payment_status based on amount_paid vs total
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $data = $request->validate([
                'party_id' => 'required|exists:parties,id',
                'purchase_date' => 'required|date',
                'supplier_invoice_no' => 'nullable|string|max:100',
                'supplier_invoice_date' => 'nullable|date',
                'discount_amount' => 'nullable|numeric|min:0',
                'amount_paid' => 'nullable|numeric|min:0',
                'payment_method' => 'nullable|string|max:50',
                'notes' => 'nullable|string',
                'items' => 'required|array|min:1',
                'items.*.product_id' => 'nullable|integer|exists:product,id',
                'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
                'items.*.product_name' => 'required|string',
                'items.*.sku' => 'nullable|string|max:255',
                'items.*.quantity' => 'required|numeric|min:0.001',
                'items.*.unit' => 'nullable|string|max:20',
                'items.*.purchase_price' => 'required|numeric|min:0',
                'items.*.selling_price' => 'nullable|numeric|min:0',
                'items.*.discount_percent' => 'required|numeric|min:0|max:100',
                'items.*.tax_percent' => 'required|numeric|min:0',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $data['store_id'] = $this->storeId();
        $purchase = $this->service->createPurchase($data, $data['items']);

        return response()->json([
            'success' => true,
            'message' => "Purchase #{$purchase->invoice_number} created",
            'data' => [
                'id' => $purchase->id,
                'invoice_number' => $purchase->invoice_number,
                'total_amount' => (float) $purchase->total_amount,
                'payment_status' => $purchase->payment_status,
            ],
        ], 201);
    }

    /**
     * POST /mdaddy/v1/purchases/{id}/payment
     *
     * Record a payment (full or partial) against an existing purchase.
     * Updates amount_paid, balance_due, and payment_status automatically.
     */
    public function recordPayment(Request $request, int $id): JsonResponse
    {
        $purchase = Purchase::find($id);

        if (! $purchase) {
            return response()->json(['success' => false, 'message' => 'Purchase not found'], 404);
        }

        try {
            $data = $request->validate([
                'amount' => 'required|numeric|min:0.01',
                'payment_date' => 'required|date',
                'payment_method' => 'required|string|max:50',
                'reference' => 'nullable|string|max:100',
                'notes' => 'nullable|string',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $payment = $this->service->recordPayment($purchase, $data);
        $purchase->refresh();

        return response()->json([
            'success' => true,
            'message' => 'Payment recorded',
            'data' => [
                'payment_id' => $payment->id,
                'amount_paid' => (float) $purchase->amount_paid,
                'balance_due' => (float) $purchase->balance_due,
                'payment_status' => $purchase->payment_status,
            ],
        ]);
    }

    /**
     * PUT /mdaddy/v1/purchases/{id}
     *
     * Update editable header fields of a purchase.
     * Items are NOT replaced here (they affect stock/ledger; use the returns flow instead).
     * Recalculates balance_due and payment_status when discount_amount changes.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $purchase = Purchase::find($id);

        if (! $purchase) {
            return response()->json(['success' => false, 'message' => 'Purchase not found'], 404);
        }

        try {
            $data = $request->validate([
                'purchase_date' => 'sometimes|date',
                'supplier_invoice_no' => 'sometimes|nullable|string|max:100',
                'supplier_invoice_date' => 'sometimes|nullable|date',
                'discount_amount' => 'sometimes|numeric|min:0',
                'payment_method' => 'sometimes|nullable|string|max:50',
                'notes' => 'sometimes|nullable|string',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        // If discount_amount changed, recalculate total, balance_due, and payment_status
        if (array_key_exists('discount_amount', $data)) {
            $newDiscount = (float) $data['discount_amount'];
            $newTotal = (float) $purchase->subtotal + (float) $purchase->tax_amount - $newDiscount;
            $newBalance = $newTotal - (float) $purchase->amount_paid;
            $paid = (float) $purchase->amount_paid;

            $data['total_amount'] = $newTotal;
            $data['balance_due'] = $newBalance;
            $data['payment_status'] = match (true) {
                $paid <= 0 => 'unpaid',
                $paid >= $newTotal => 'paid',
                default => 'partial',
            };
        }

        $purchase->update($data);
        $purchase->refresh();

        return response()->json([
            'success' => true,
            'message' => 'Purchase updated',
            'data' => $this->formatPurchase($purchase->load('party', 'items', 'payments', 'returns'), true),
        ]);
    }

    // ─── Purchase Returns ─────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/purchases/returns
     *
     * Paginated list of all purchase returns.
     * Filters: ?status= (approved|pending), ?from=, ?to=
     */
    public function returns(Request $request): JsonResponse
    {
        $query = PurchaseReturn::with('party', 'purchase')
            ->latest();

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($from = $request->input('from')) {
            $query->whereDate('return_date', '>=', $from);
        }

        if ($to = $request->input('to')) {
            $query->whereDate('return_date', '<=', $to);
        }

        $paginator = $query->paginate(20);

        $items = collect($paginator->items())->map(fn (PurchaseReturn $r) => [
            'id' => $r->id,
            'return_number' => $r->return_number,
            'credit_note_number' => $r->credit_note_number,
            'purchase_id' => $r->purchase_id,
            'invoice_number' => $r->purchase?->invoice_number,
            'party_id' => $r->party_id,
            'party_name' => $r->party?->name,
            'return_date' => $r->return_date,
            'total_amount' => (float) $r->total_amount,
            'reason' => $r->reason,
            'status' => $r->status,
            'created_at' => $r->created_at,
        ]);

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
     * POST /mdaddy/v1/purchases/{id}/returns
     *
     * Create a purchase return for a specific purchase.
     * Stock is automatically deducted (purchase_return_out) via InventoryService.
     * A credit note is issued and the party ledger is updated.
     */
    public function storeReturn(Request $request, int $id): JsonResponse
    {
        $purchase = Purchase::with('items')
            ->find($id);

        if (! $purchase) {
            return response()->json(['success' => false, 'message' => 'Purchase not found'], 404);
        }

        try {
            $data = $request->validate([
                'return_date' => 'required|date',
                'reason' => 'nullable|string',
                'items' => 'required|array|min:1',
                'items.*.purchase_item_id' => 'nullable|integer',
                'items.*.product_id' => 'nullable|integer|exists:product,id',
                'items.*.variant_id' => 'nullable|integer|exists:product_variants,id',
                'items.*.product_name' => 'required|string',
                'items.*.quantity' => 'required|numeric|min:0.001',
                'items.*.purchase_price' => 'required|numeric|min:0',
                'items.*.total' => 'required|numeric|min:0',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $return = $this->service->createReturn($purchase, $data, $data['items']);

        return response()->json([
            'success' => true,
            'message' => "Return #{$return->return_number} created and stock updated",
            'data' => [
                'id' => $return->id,
                'return_number' => $return->return_number,
                'credit_note_number' => $return->credit_note_number,
                'total_amount' => (float) $return->total_amount,
                'status' => $return->status,
            ],
        ], 201);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private function formatPurchase(Purchase $purchase, bool $withDetails): array
    {
        $data = [
            'id' => $purchase->id,
            'invoice_number' => $purchase->invoice_number,
            'party_id' => $purchase->party_id,
            'party_name' => $purchase->party?->name,
            'purchase_date' => $purchase->purchase_date,
            'supplier_invoice_no' => $purchase->supplier_invoice_no,
            'supplier_invoice_date' => $purchase->supplier_invoice_date,
            'subtotal' => (float) $purchase->subtotal,
            'discount_amount' => (float) $purchase->discount_amount,
            'tax_amount' => (float) $purchase->tax_amount,
            'total_amount' => (float) $purchase->total_amount,
            'amount_paid' => (float) $purchase->amount_paid,
            'balance_due' => (float) $purchase->balance_due,
            'payment_status' => $purchase->payment_status,
            'payment_method' => $purchase->payment_method,
            'notes' => $purchase->notes,
            'created_at' => $purchase->created_at,
            'updated_at' => $purchase->updated_at,
        ];

        if ($withDetails) {
            $data['items'] = $purchase->items->map(fn ($item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'variant_id' => $item->variant_id,
                'product_name' => $item->product_name,
                'sku' => $item->sku,
                'quantity' => (float) $item->quantity,
                'unit' => $item->unit,
                'purchase_price' => (float) $item->purchase_price,
                'selling_price' => $item->selling_price ? (float) $item->selling_price : null,
                'discount_percent' => (float) $item->discount_percent,
                'tax_percent' => (float) $item->tax_percent,
                'tax_amount' => (float) $item->tax_amount,
                'total' => (float) $item->total,
            ]);

            $data['payments'] = $purchase->payments->map(fn ($payment) => [
                'id' => $payment->id,
                'amount' => (float) $payment->amount,
                'payment_date' => $payment->payment_date,
                'payment_method' => $payment->payment_method,
                'reference' => $payment->reference,
                'notes' => $payment->notes,
                'created_at' => $payment->created_at,
            ]);

            $data['returns'] = $purchase->returns->map(fn ($r) => [
                'id' => $r->id,
                'return_number' => $r->return_number,
                'credit_note_number' => $r->credit_note_number,
                'return_date' => $r->return_date,
                'total_amount' => (float) $r->total_amount,
                'reason' => $r->reason,
                'status' => $r->status,
            ]);
        }

        return $data;
    }
}
