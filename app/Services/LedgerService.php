<?php

namespace App\Services;

use App\Models\CustomerLedger;
use App\Models\CustomerCreditNote;
use App\Models\PartyLedger;
use Illuminate\Support\Facades\DB;

class LedgerService
{
    /**
     * Record an entry in the customer ledger with running balance.
     */
    public function recordCustomerEntry(
        int $userId,
        string $type,
        float $debit,
        float $credit,
        ?string $refType = null,
        ?int $refId = null,
        ?string $description = null,
        ?string $paymentMethod = null
    ): CustomerLedger {
        $lastBalance = (float) CustomerLedger::where('user_id', $userId)
            ->latest('id')->value('balance') ?? 0;

        $newBalance = $lastBalance + $debit - $credit;

        return CustomerLedger::create([
            'user_id'          => $userId,
            'type'             => $type,
            'reference_type'   => $refType,
            'reference_id'     => $refId,
            'transaction_date' => now()->toDateString(),
            'debit'            => $debit,
            'credit'           => $credit,
            'balance'          => $newBalance,
            'description'      => $description,
            'payment_method'   => $paymentMethod,
            'recorded_by'      => auth()->id(),
        ]);
    }

    /**
     * Record an entry in the party/supplier ledger with running balance.
     */
    public function recordPartyEntry(
        int $partyId,
        string $type,
        float $credit,   // what we owe supplier increases
        float $debit,    // what we pay decreases
        ?string $refType = null,
        ?int $refId = null,
        ?string $description = null,
        ?string $paymentMethod = null
    ): PartyLedger {
        $lastBalance = (float) PartyLedger::where('party_id', $partyId)
            ->latest('id')->value('balance') ?? 0;

        $newBalance = $lastBalance + $credit - $debit;

        return PartyLedger::create([
            'party_id'         => $partyId,
            'type'             => $type,
            'reference_type'   => $refType,
            'reference_id'     => $refId,
            'transaction_date' => now()->toDateString(),
            'debit'            => $debit,
            'credit'           => $credit,
            'balance'          => $newBalance,
            'description'      => $description,
            'payment_method'   => $paymentMethod,
            'recorded_by'      => auth()->id(),
        ]);
    }

    /**
     * Issue a customer credit note (e.g. after order return).
     */
    public function issueCustomerCreditNote(
        int $userId,
        float $amount,
        string $reason,
        ?string $refType = null,
        ?int $refId = null
    ): CustomerCreditNote {
        $last = CustomerCreditNote::latest('id')->value('id') ?? 0;
        $number = 'CCN-' . str_pad($last + 1, 5, '0', STR_PAD_LEFT);

        $note = CustomerCreditNote::create([
            'credit_note_number' => $number,
            'user_id'            => $userId,
            'reference_type'     => $refType,
            'reference_id'       => $refId,
            'amount'             => $amount,
            'amount_used'        => 0,
            'reason'             => $reason,
            'status'             => 'active',
        ]);

        // Also record in customer ledger as credit (we owe them)
        $this->recordCustomerEntry(
            $userId,
            'credit_note',
            0,
            $amount,
            'customer_credit_notes',
            $note->id,
            'Credit Note: ' . $number
        );

        return $note;
    }

    /**
     * Get customer's spendable wallet balance.
     * The running balance goes negative when we owe the customer (they have advance credit).
     * We return the absolute value so callers always get a positive amount-available.
     */
    public function getCustomerBalance(int $userId): float
    {
        $balance = (float) (CustomerLedger::where('user_id', $userId)->latest('id')->value('balance') ?? 0);
        // Negative balance = we owe customer = they have spendable credit
        return $balance < 0 ? -$balance : 0;
    }

    /**
     * Get party balance (positive = we owe supplier).
     */
    public function getPartyBalance(int $partyId): float
    {
        return (float) PartyLedger::where('party_id', $partyId)->latest('id')->value('balance') ?? 0;
    }

    /**
     * Get full ledger statement for a customer.
     */
    public function getCustomerStatement(int $userId, ?string $from = null, ?string $to = null): array
    {
        $q = CustomerLedger::where('user_id', $userId)->orderBy('transaction_date')->orderBy('id');
        if ($from) $q->whereDate('transaction_date', '>=', $from);
        if ($to)   $q->whereDate('transaction_date', '<=', $to);
        return $q->get()->toArray();
    }

    /**
     * Get full ledger statement for a supplier/party.
     */
    public function getPartyStatement(int $partyId, ?string $from = null, ?string $to = null): array
    {
        $q = PartyLedger::where('party_id', $partyId)->orderBy('transaction_date')->orderBy('id');
        if ($from) $q->whereDate('transaction_date', '>=', $from);
        if ($to)   $q->whereDate('transaction_date', '<=', $to);
        return $q->get()->toArray();
    }
}
