<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\CustomerLedger;
use App\Models\CustomerCreditNote;
use App\Services\LedgerService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class CustomerDuesController extends Controller
{
    public function __construct(private LedgerService $ledger) {}

    public function index(Request $request)
    {
        // Get customers who have ledger entries
        $query = User::where('store_id', $this->storeId())->whereHas('customerLedger')
            ->when($request->input('search'), function ($q, $s) {
                $q->where(function ($sq) use ($s) {
                    $sq->where('name', 'like', "%$s%")
                       ->orWhere('phone', 'like', "%$s%")
                       ->orWhere('email', 'like', "%$s%");
                });
            });

        $customers = $query->with([
            'customerLedger' => fn($q) => $q->latest('id')->limit(1),
        ])->paginate(25)->withQueryString();

        return Inertia::render('Admin/CustomerDues/Index', [
            'customers' => $customers,
            'filters'   => $request->only('search'),
        ]);
    }

    public function statement(Request $request, User $customer)
    {
        abort_if($customer->store_id !== $this->storeId(), 403);
        $entries = $this->ledger->getCustomerStatement(
            $customer->id,
            $request->input('from'),
            $request->input('to')
        );

        $creditNotes = CustomerCreditNote::where('user_id', $customer->id)
            ->where('status', 'active')
            ->get();

        return Inertia::render('Admin/CustomerDues/Statement', [
            'customer'    => $customer->only('id', 'name', 'email', 'phone'),
            'entries'     => $entries,
            'balance'     => $this->ledger->getCustomerBalance($customer->id),
            'credit_notes'=> $creditNotes,
            'filters'     => $request->only('from', 'to'),
        ]);
    }

    public function recordPayment(Request $request, User $customer)
    {
        abort_if($customer->store_id !== $this->storeId(), 403);
        $data = $request->validate([
            'amount'         => 'required|numeric|min:0.01',
            'payment_method' => 'required|string',
            'reference'      => 'nullable|string',
            'description'    => 'nullable|string',
        ]);

        $this->ledger->recordCustomerEntry(
            $customer->id,
            'payment_received',
            0,
            $data['amount'],
            null, null,
            $data['description'] ?? 'Payment received',
            $data['payment_method']
        );

        return back()->with('success', 'Payment recorded.');
    }

    public function recordSaleCredit(Request $request, User $customer)
    {
        abort_if($customer->store_id !== $this->storeId(), 403);
        $data = $request->validate([
            'amount'      => 'required|numeric|min:0.01',
            'description' => 'nullable|string',
            'order_id'    => 'nullable|integer',
        ]);

        $this->ledger->recordCustomerEntry(
            $customer->id,
            'sale',
            $data['amount'],
            0,
            'online_orders',
            $data['order_id'] ?? null,
            $data['description'] ?? 'Credit sale',
        );

        return back()->with('success', 'Credit sale recorded.');
    }

    public function issueCreditNote(Request $request, User $customer)
    {
        abort_if($customer->store_id !== $this->storeId(), 403);
        $data = $request->validate([
            'amount'     => 'required|numeric|min:0.01',
            'reason'     => 'required|string|max:255',
            'expires_at' => 'nullable|date|after:today',
        ]);

        $note = $this->ledger->issueCustomerCreditNote(
            $customer->id,
            $data['amount'],
            $data['reason']
        );

        if (!empty($data['expires_at'])) {
            $note->update(['expires_at' => $data['expires_at']]);
        }

        return back()->with('success', 'Credit note issued: ' . $note->credit_note_number);
    }
}
