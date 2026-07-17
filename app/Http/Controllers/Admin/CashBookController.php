<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\CashBookService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class CashBookController extends Controller
{
    public function __construct(private CashBookService $service) {}

    public function index(Request $request)
    {
        $from    = $request->input('from', now()->startOfMonth()->toDateString());
        $to      = $request->input('to', now()->toDateString());
        $account = $request->input('account');
        $type    = $request->input('type');

        $storeId = $this->storeId();
        $entries = $this->service->getEntries($from, $to, $storeId, $account, $type);
        $summary = $this->service->getSummary($from, $to, $storeId);

        return Inertia::render('Admin/CashBook/Index', [
            'entries' => $entries,
            'summary' => $summary,
            'filters' => compact('from', 'to', 'account', 'type'),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'entry_date'     => 'required|date',
            'account'        => 'required|in:cash,bank,upi',
            'type'           => 'required|in:inflow,outflow',
            'category'       => 'required|string|max:100',
            'amount'         => 'required|numeric|min:0.01',
            'description'    => 'nullable|string|max:500',
            'payment_method' => 'nullable|string|max:50',
        ]);

        $validated['recorded_by'] = auth()->id();
        $validated['store_id']    = $this->storeId();

        $this->service->record($validated);

        return back()->with('success', 'Entry recorded.');
    }

    public function destroy(int $id)
    {
        \Illuminate\Support\Facades\DB::table('cash_book')->where('store_id', $this->storeId())->where('id', $id)->delete();
        return back()->with('success', 'Entry deleted.');
    }
}
