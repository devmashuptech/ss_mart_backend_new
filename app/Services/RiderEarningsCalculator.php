<?php

namespace App\Services;

use App\Models\OrderAssignment;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class RiderEarningsCalculator
{
    public function __construct(
        protected DeliveryTipService $tips,
    ) {}

    /**
     * @return array{
     *     delivery_earnings: float,
     *     tips: float,
     *     cod_collected: float,
     *     order_count: int
     * }
     */
    public function summarize(int $riderId, int $storeId, Carbon $from, Carbon $to): array
    {
        $assignments = $this->deliveredAssignmentsQuery($riderId, $storeId, $from, $to)->get();

        $deliveryEarnings = 0.0;
        $tips = 0.0;
        $cod = 0.0;

        foreach ($assignments as $assignment) {
            $deliveryEarnings += $this->resolveDeliveryEarning($assignment);
            $tips += $this->resolveTip($assignment);
            $cod += $this->resolveCodCollected($assignment);
        }

        return [
            'delivery_earnings' => round($deliveryEarnings, 2),
            'tips' => round($tips, 2),
            'cod_collected' => round($cod, 2),
            'order_count' => $assignments->count(),
        ];
    }

    /**
     * @return Collection<int, OrderAssignment>
     */
    public function codAssignmentsForDate(int $riderId, int $storeId, Carbon $date): Collection
    {
        $from = $date->copy()->startOfDay();
        $to = $date->copy()->endOfDay();

        return $this->deliveredAssignmentsQuery($riderId, $storeId, $from, $to)
            ->get()
            ->filter(fn (OrderAssignment $assignment) => $this->resolveCodCollected($assignment) > 0)
            ->values();
    }

    private function deliveredAssignmentsQuery(int $riderId, int $storeId, Carbon $from, Carbon $to): Builder
    {
        return OrderAssignment::query()
            ->where('rider_id', $riderId)
            ->where('store_id', $storeId)
            ->where('status', 'delivered')
            ->whereRaw(
                'COALESCE(delivered_at, updated_at) >= ?',
                [$from]
            )
            ->whereRaw(
                'COALESCE(delivered_at, updated_at) <= ?',
                [$to]
            );
    }

    private function resolveDeliveryEarning(OrderAssignment $assignment): float
    {
        if ($assignment->rider_earning !== null) {
            return (float) $assignment->rider_earning;
        }

        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if (! $order) {
            return 0.0;
        }

        $earning = DeliveryService::resolveRiderEarning(
            (float) ($order->delivery_charge ?? 0),
            (bool) ($order->is_delivery_charge_pending ?? false),
            (int) $assignment->store_id,
        );

        return (float) ($earning['rider_earning'] ?? 0);
    }

    private function resolveTip(OrderAssignment $assignment): float
    {
        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if (! $order) {
            return 0.0;
        }

        return $this->tips->riderTipAmount($order, $assignment);
    }

    public function resolveCodCollected(OrderAssignment $assignment): float
    {
        if ($assignment->cod_collection_method === OrderAssignment::COD_COLLECTION_UPI) {
            return 0.0;
        }

        if ($assignment->cod_collected_amount !== null) {
            return (float) $assignment->cod_collected_amount;
        }

        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if (! $order || ($order->payment_method ?? '') !== 'COD') {
            return 0.0;
        }

        return (float) ($order->total_amount ?? 0);
    }
}
