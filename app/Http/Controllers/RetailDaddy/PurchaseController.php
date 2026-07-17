<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Models\Party;
use App\Models\Purchase;
use App\Services\PurchaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PurchaseController extends Controller
{
    public function __construct(private PurchaseService $purchaseService) {}

    /**
     * GET /purchases
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = Purchase::with('party')
                ->latest();

            if ($request->filled('search')) {
                $s = $request->search;
                $query->where(function ($q) use ($s) {
                    $q->where('invoice_number', 'like', "%{$s}%")
                        ->orWhere('supplier_invoice_no', 'like', "%{$s}%")
                        ->orWhereHas('party', fn ($p) => $p->where('name', 'like', "%{$s}%"));
                });
            }

            if ($request->filled('status')) {
                $query->where('status', $request->status);
            }

            if ($request->filled('payment_status')) {
                $query->where('payment_status', $request->payment_status);
            }

            if ($request->filled('from')) {
                $query->where('purchase_date', '>=', $request->from);
            }

            if ($request->filled('to')) {
                $query->where('purchase_date', '<=', $request->to);
            }

            $perPage   = min((int) $request->get('per_page', 15), 100);
            $purchases = $query->paginate($perPage);

            return response()->json(['success' => true, 'data' => $purchases]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load purchases.'], 500);
        }
    }

    /**
     * POST /purchases
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'party_id'             => 'nullable|integer|exists:parties,id',
                'purchase_date'        => 'required|date',
                'supplier_invoice_no'  => 'nullable|string|max:100',
                'supplier_invoice_date'=> 'nullable|date',
                'payment_method'       => 'required|in:cash,bank,upi,credit',
                'amount_paid'          => 'nullable|numeric|min:0',
                'discount_amount'      => 'nullable|numeric|min:0',
                'notes'                => 'nullable|string',
                'items'                => 'required|array|min:1',
                'items.*.product_name' => 'required|string|max:200',
                'items.*.product_id'   => 'nullable|integer|exists:product,id',
                'items.*.quantity'     => 'required|numeric|min:0.001',
                'items.*.unit'         => 'nullable|string|max:20',
                'items.*.purchase_price'  => 'required|numeric|min:0',
                'items.*.selling_price'   => 'nullable|numeric|min:0',
                'items.*.tax_percent'     => 'nullable|numeric|min:0|max:100',
                'items.*.discount_percent'=> 'nullable|numeric|min:0|max:100',
            ]);

            $items = collect($validated['items'])->map(fn ($i) => array_merge([
                'tax_percent'      => 0,
                'discount_percent' => 0,
                'variant_id'       => null,
                'sku'              => null,
            ], $i))->toArray();

            $purchase = $this->purchaseService->createPurchase([
                'party_id'             => $validated['party_id'] ?? null,
                'purchase_date'        => $validated['purchase_date'],
                'supplier_invoice_no'  => $validated['supplier_invoice_no'] ?? null,
                'supplier_invoice_date'=> $validated['supplier_invoice_date'] ?? null,
                'payment_method'       => $validated['payment_method'],
                'amount_paid'          => $validated['amount_paid'] ?? 0,
                'discount_amount'      => $validated['discount_amount'] ?? 0,
                'notes'                => $validated['notes'] ?? null,
                'status'               => 'received',
                'payment_status'       => 'paid',
            ], $items);

            return response()->json([
                'success' => true,
                'message' => 'Purchase recorded successfully.',
                'data'    => $purchase->load('items'),
            ], 201);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to save purchase.'], 500);
        }
    }
}
