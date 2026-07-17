<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Party;
use App\Models\Purchase;
use App\Services\PurchaseService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class PurchaseController extends Controller
{
    public function __construct(private PurchaseService $service) {}

    public function index(Request $request)
    {
        $storeId = $this->storeId();

        $query = Purchase::with('party')->where('store_id', $storeId)->latest();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('invoice_number', 'like', "%$search%")
                    ->orWhereHas('party', fn ($pq) => $pq->where('name', 'like', "%$search%"));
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

        $purchases = $query->paginate(25)->withQueryString();

        return Inertia::render('Admin/Purchases/Index', [
            'purchases' => $purchases,
            'filters' => $request->only('search', 'status', 'from', 'to'),
        ]);
    }

    public function create()
    {
        $storeId = $this->storeId();
        return Inertia::render('Admin/Purchases/Create', [
            'parties'    => Party::where('store_id', $storeId)->where('is_active', true)->orderBy('name')->get(['id', 'name', 'type']),
            'categories' => DB::table('category')->where('store_id', $storeId)->orderBy('catname')->get(['id', 'catname as name']),
            'warehouses' => DB::table('warehouses')->where('store_id', $storeId)->orderByDesc('is_default')->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function show(Purchase $purchase)
    {
        abort_if($purchase->store_id !== $this->storeId(), 403);
        $purchase->load('party', 'items', 'payments');

        return Inertia::render('Admin/Purchases/Show', [
            'purchase' => $purchase,
        ]);
    }

    public function createReturn(Purchase $purchase)
    {
        abort_if($purchase->store_id !== $this->storeId(), 403);
        $purchase->load('party', 'items');

        // Compute already-returned qty per purchase_item_id (all statuses)
        $returnedQtys = DB::table('purchase_return_items')
            ->whereIn('purchase_item_id', $purchase->items->pluck('id'))
            ->selectRaw('purchase_item_id, SUM(quantity) as returned_qty')
            ->groupBy('purchase_item_id')
            ->pluck('returned_qty', 'purchase_item_id');

        $items = $purchase->items->map(function ($item) use ($returnedQtys) {
            $returned = (float) ($returnedQtys[$item->id] ?? 0);
            $returnable = max(0, (float) $item->quantity - $returned);

            return array_merge($item->toArray(), [
                'returned_qty' => $returned,
                'returnable_qty' => $returnable,
            ]);
        });

        return Inertia::render('Admin/Purchases/CreateReturn', [
            'purchase' => array_merge($purchase->toArray(), ['items' => $items]),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'party_id'              => 'required|exists:parties,id',
            'warehouse_id'          => 'nullable|integer|exists:warehouses,id',
            'purchase_date'         => 'required|date',
            'supplier_invoice_no'   => 'nullable|string',
            'supplier_invoice_date' => 'nullable|date',
            'discount_amount'       => 'nullable|numeric|min:0',
            'amount_paid'           => 'nullable|numeric|min:0',
            'payment_method'        => 'nullable|string',
            'notes'                 => 'nullable|string',
            'items'                 => 'required|array|min:1',
            'items.*.product_id'    => 'nullable|integer',
            'items.*.variant_id'    => 'nullable|integer',
            'items.*.product_name'  => 'required|string',
            'items.*.sku'           => 'nullable|string',
            'items.*.quantity'      => 'required|numeric|min:0.001',
            'items.*.unit'          => 'nullable|string',
            'items.*.purchase_price'  => 'required|numeric|min:0',
            'items.*.selling_price'   => 'nullable|numeric|min:0',
            'items.*.discount_percent' => 'nullable|numeric|min:0|max:100',
            'items.*.tax_percent'      => 'nullable|numeric|min:0',
        ]);

        $data['store_id'] = $this->storeId();

        $purchase = $this->service->createPurchase($data, $data['items']);

        return redirect()->route('admin.purchases.index')
            ->with('success', "Purchase #{$purchase->invoice_number} created.");
    }

    public function recordPayment(Request $request, Purchase $purchase)
    {
        abort_if($purchase->store_id !== $this->storeId(), 403);
        $data = $request->validate([
            'amount' => 'required|numeric|min:0.01',
            'payment_date' => 'required|date',
            'payment_method' => 'required|string',
            'reference' => 'nullable|string',
            'notes' => 'nullable|string',
        ]);

        $this->service->recordPayment($purchase, $data);

        return back()->with('success', 'Payment recorded.');
    }

    public function returns(Request $request)
    {
        $storeId = $this->storeId();
        $query = \App\Models\PurchaseReturn::with('party', 'purchase', 'items')
            ->whereHas('purchase', fn ($q) => $q->where('store_id', $storeId))
            ->latest();

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $returns = $query->paginate(25)->withQueryString();

        return Inertia::render('Admin/Purchases/Returns', [
            'returns' => $returns,
            'filters' => $request->only('status'),
        ]);
    }

    public function storeReturn(Request $request, Purchase $purchase)
    {
        abort_if($purchase->store_id !== $this->storeId(), 403);
        $data = $request->validate([
            'return_date' => 'required|date',
            'reason' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.purchase_item_id' => 'nullable|integer',
            'items.*.product_id' => 'nullable|integer',
            'items.*.variant_id' => 'nullable|integer',
            'items.*.product_name' => 'required|string',
            'items.*.quantity' => 'required|numeric|min:0.001',
            'items.*.purchase_price' => 'required|numeric|min:0',
            'items.*.total' => 'required|numeric|min:0',
        ]);

        $return = $this->service->createReturn($purchase, $data, $data['items']);

        if ($request->expectsJson()) {
            return response()->json(['type' => 'success', 'message' => "Return #{$return->return_number} created."]);
        }

        return redirect()->route('admin.purchases.show', $purchase)
            ->with('success', "Return #{$return->return_number} created.");
    }

    public function approveReturn(\App\Models\PurchaseReturn $purchaseReturn)
    {
        $purchase = Purchase::find($purchaseReturn->purchase_id);
        abort_if(! $purchase || $purchase->store_id !== $this->storeId(), 403);
        $this->service->approveReturn($purchaseReturn);

        return back()->with('success', 'Return approved and stock updated.');
    }
}
