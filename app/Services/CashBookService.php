<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class CashBookService
{
    public function record(array $data): int
    {
        return DB::table('cash_book')->insertGetId([
            'store_id'        => $data['store_id'],
            'entry_date'      => $data['entry_date'],
            'account'         => $data['account'],         // cash | bank | upi
            'type'            => $data['type'],             // inflow | outflow
            'category'        => $data['category'],
            'reference_type'  => $data['reference_type'] ?? null,
            'reference_id'    => $data['reference_id'] ?? null,
            'amount'          => $data['amount'],
            'description'     => $data['description'] ?? null,
            'payment_method'  => $data['payment_method'] ?? null,
            'recorded_by'     => $data['recorded_by'] ?? null,
            'created_at'      => now(),
            'updated_at'      => now(),
        ]);
    }

    public function getSummary(string $from, string $to, int $storeId): array
    {
        $rows = DB::table('cash_book')
            ->where('store_id', $storeId)
            ->whereBetween('entry_date', [$from, $to])
            ->select(
                'account',
                'type',
                DB::raw('SUM(amount) as total'),
            )
            ->groupBy('account', 'type')
            ->get();

        $summary = [];
        foreach ($rows as $row) {
            if (!isset($summary[$row->account])) {
                $summary[$row->account] = ['inflow' => 0, 'outflow' => 0];
            }
            $summary[$row->account][$row->type] = $row->total;
        }

        return $summary;
    }

    public function getEntries(string $from, string $to, int $storeId, ?string $account = null, ?string $type = null)
    {
        $q = DB::table('cash_book')
            ->where('store_id', $storeId)
            ->whereBetween('entry_date', [$from, $to])
            ->orderByDesc('entry_date')
            ->orderByDesc('id');

        if ($account) $q->where('account', $account);
        if ($type)    $q->where('type', $type);

        return $q->paginate(50);
    }
}
