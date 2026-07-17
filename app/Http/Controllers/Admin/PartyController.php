<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Party;
use Illuminate\Http\Request;
use Inertia\Inertia;

class PartyController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $this->storeId();
        $query = Party::where('store_id', $storeId);

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%$search%")
                    ->orWhere('phone', 'like', "%$search%")
                    ->orWhere('company_name', 'like', "%$search%");
            });
        }

        if ($type = $request->input('type')) {
            $query->where('type', $type);
        }

        $parties = $query->withTrashed($request->boolean('show_deleted'))
            ->orderBy('name')
            ->paginate(25)
            ->withQueryString();

        return Inertia::render('Admin/Parties/Index', [
            'parties' => $parties,
            'filters' => $request->only('search', 'type', 'show_deleted'),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|in:wholesaler,retailer,dealer,distributor,manufacturer,supplier',
            'company_name' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:20',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:100',
            'state' => 'nullable|string|max:100',
            'pincode' => 'nullable|string|max:10',
            'gstin' => 'nullable|string|max:15',
            'pan' => 'nullable|string|max:10',
            'credit_limit' => 'nullable|numeric|min:0',
            'opening_balance' => 'nullable|numeric',
            'notes' => 'nullable|string',
        ]);

        $party = Party::create(array_merge($data, ['store_id' => $this->storeId()]));

        // Record opening balance in ledger if provided
        if (! empty($data['opening_balance']) && $data['opening_balance'] != 0) {
            app(\App\Services\LedgerService::class)->recordPartyEntry(
                $party->id,
                'adjustment',
                $data['opening_balance'] > 0 ? abs($data['opening_balance']) : 0,
                $data['opening_balance'] < 0 ? abs($data['opening_balance']) : 0,
                null, null,
                'Opening Balance'
            );
        }

        return back()->with('success', 'Party created.');
    }

    public function storeQuick(\Illuminate\Http\Request $request): \Illuminate\Http\JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|in:wholesaler,retailer,dealer,distributor,manufacturer',
            'phone' => 'nullable|string|max:20',
            'email' => 'nullable|email|max:255',
            'gstin' => 'nullable|string|max:15',
        ]);

        $party = \App\Models\Party::create(array_merge($data, ['store_id' => $this->storeId()]));

        return response()->json([
            'id' => $party->id,
            'name' => $party->name,
            'type' => $party->type,
        ], 201);
    }

    public function update(Request $request, Party $party)
    {
        abort_if($party->store_id !== $this->storeId(), 403);
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|in:wholesaler,retailer,dealer,distributor,manufacturer',
            'company_name' => 'nullable|string|max:255',
            'phone' => 'nullable|string|max:20',
            'email' => 'nullable|email|max:255',
            'address' => 'nullable|string',
            'city' => 'nullable|string|max:100',
            'state' => 'nullable|string|max:100',
            'pincode' => 'nullable|string|max:10',
            'gstin' => 'nullable|string|max:15',
            'pan' => 'nullable|string|max:10',
            'credit_limit' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string',
        ]);

        $party->update($data);

        return back()->with('success', 'Party updated.');
    }

    public function destroy(Party $party)
    {
        abort_if($party->store_id !== $this->storeId(), 403);
        $party->delete();

        return back()->with('success', 'Party deleted.');
    }

    public function restore(int $id)
    {
        $party = Party::withTrashed()->findOrFail($id);
        abort_if($party->store_id !== $this->storeId(), 403);
        $party->restore();

        return back()->with('success', 'Party restored.');
    }

    public function ledger(Request $request, Party $party)
    {
        abort_if($party->store_id !== $this->storeId(), 403);
        $ledger = app(\App\Services\LedgerService::class)->getPartyStatement(
            $party->id,
            $request->input('from'),
            $request->input('to')
        );

        return Inertia::render('Admin/Parties/Ledger', [
            'party' => $party,
            'entries' => $ledger,
            'balance' => app(\App\Services\LedgerService::class)->getPartyBalance($party->id),
            'filters' => $request->only('from', 'to'),
        ]);
    }
}
