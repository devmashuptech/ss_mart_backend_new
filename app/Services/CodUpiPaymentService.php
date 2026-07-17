<?php

namespace App\Services;

use App\Models\OrderAssignment;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CodUpiPaymentService
{
    public function storeUpiId(int $storeId): ?string
    {
        $upiId = trim((string) (Setting::query()
            ->where('store_id', $storeId)
            ->where('key', 'upi_id')
            ->value('value') ?? ''));

        return $upiId !== '' ? $upiId : null;
    }

    public function isConfigured(int $storeId): bool
    {
        return $this->storeUpiId($storeId) !== null;
    }

    /**
     * @return array{
     *     amount: float,
     *     upi_id: string,
     *     store_name: string,
     *     order_no: string,
     *     upi_uri: string
     * }
     */
    public function payloadForAssignment(OrderAssignment $assignment): array
    {
        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if (! $order || ($order->payment_method ?? '') !== 'COD') {
            throw ValidationException::withMessages([
                'order' => 'UPI collection is only available for COD orders.',
            ]);
        }

        $storeId = (int) $assignment->store_id;
        $upiId = $this->storeUpiId($storeId);
        if ($upiId === null) {
            throw ValidationException::withMessages([
                'upi_id' => 'Store UPI ID is not configured. Ask admin to add it in Settings.',
            ]);
        }

        $store = DB::table('stores')->where('id', $storeId)->first();
        $storeName = trim((string) ($store->name ?? Setting::query()
            ->where('store_id', $storeId)
            ->where('key', 'app_name')
            ->value('value') ?? 'Store'));

        $amount = app(DeliveryAssignmentService::class)->resolveCodCashDue($order);
        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'amount' => 'No COD amount is due on this order.',
            ]);
        }

        return [
            'amount' => round($amount, 2),
            'upi_id' => $upiId,
            'store_name' => $storeName,
            'order_no' => (string) ($order->order_no ?? $assignment->order_id),
            'upi_uri' => $this->buildUpiUri($upiId, $storeName, $amount, (string) ($order->order_no ?? $assignment->order_id)),
        ];
    }

    public function buildUpiUri(string $upiId, string $payeeName, float $amount, string $note): string
    {
        $params = http_build_query([
            'pa' => $upiId,
            'pn' => $payeeName,
            'am' => number_format($amount, 2, '.', ''),
            'cu' => 'INR',
            'tn' => 'COD '.$note,
        ], '', '&', PHP_QUERY_RFC3986);

        return 'upi://pay?'.$params;
    }
}
