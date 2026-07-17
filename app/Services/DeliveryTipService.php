<?php

namespace App\Services;

use App\Models\OrderAssignment;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;

class DeliveryTipService
{
    public function isEnabled(?int $storeId = null): bool
    {
        if (! SubscriptionModuleService::isDeliveryPartnerEnabled()) {
            return false;
        }

        return filter_var(Setting::get('enable_delivery_tips', '1'), FILTER_VALIDATE_BOOL);
    }

    public function presets(): array
    {
        $raw = (string) Setting::get('delivery_tip_presets', '20,50,100');

        return collect(explode(',', $raw))
            ->map(fn ($value) => (int) trim($value))
            ->filter(fn ($value) => $value > 0)
            ->values()
            ->all();
    }

    public function minAmount(): float
    {
        return max(0, (float) Setting::get('delivery_tip_min', 10));
    }

    public function maxAmount(): float
    {
        return max($this->minAmount(), (float) Setting::get('delivery_tip_max', 500));
    }

    /**
     * @return array{
     *     enabled: bool,
     *     presets: array<int, int>,
     *     min: float,
     *     max: float
     * }
     */
    public function settingsForFrontend(): array
    {
        return [
            'enabled' => $this->isEnabled(),
            'presets' => $this->presets(),
            'min' => $this->minAmount(),
            'max' => $this->maxAmount(),
        ];
    }

    public function resolveAmount(mixed $input, string $fulfillmentType): float
    {
        if (! $this->isEnabled() || $fulfillmentType !== 'rider') {
            return 0.0;
        }

        $amount = round((float) $input, 2);
        if ($amount <= 0) {
            return 0.0;
        }

        return round(max($this->minAmount(), min($this->maxAmount(), $amount)), 2);
    }

    /**
     * @return array{final_amount: float, delivery_tip_amount: float, delivery_tip_status: string}
     */
    public function applyToCheckoutTotal(float $finalAmount, mixed $tipInput, string $fulfillmentType): array
    {
        $tipAmount = $this->resolveAmount($tipInput, $fulfillmentType);

        return [
            'final_amount' => round($finalAmount + $tipAmount, 2),
            'delivery_tip_amount' => $tipAmount,
            'delivery_tip_status' => $tipAmount > 0 ? 'paid' : 'none',
        ];
    }

    /**
     * @return array{delivery_tip_amount: float, delivery_tip_status: string}
     */
    public function orderFields(float $tipAmount): array
    {
        return [
            'delivery_tip_amount' => $tipAmount,
            'delivery_tip_status' => $tipAmount > 0 ? 'paid' : 'none',
        ];
    }

    public function recordCheckoutTip(
        int $orderId,
        int $userId,
        float $amount,
        string $paymentMethod,
        ?int $storeId = null,
    ): void {
        if ($amount <= 0) {
            return;
        }

        $storeId ??= StoreService::currentId();

        DB::table('order_delivery_tips')->insert([
            'store_id' => $storeId,
            'online_order_id' => $orderId,
            'user_id' => $userId,
            'rider_id' => null,
            'amount' => $amount,
            'source' => 'checkout',
            'payment_method' => $paymentMethod,
            'status' => 'paid',
            'gateway_ref' => null,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function syncTipToAssignment(object $order, OrderAssignment $assignment): void
    {
        $tipAmount = (float) ($order->delivery_tip_amount ?? 0);
        if ($tipAmount <= 0 || ($order->delivery_tip_status ?? 'none') !== 'paid') {
            return;
        }

        $assignment->update([
            'rider_tip_amount' => $tipAmount,
            'rider_tip_paid_at' => now(),
        ]);

        DB::table('order_delivery_tips')
            ->where('online_order_id', $order->id)
            ->where('source', 'checkout')
            ->whereNull('rider_id')
            ->update([
                'rider_id' => $assignment->rider_id,
                'updated_at' => now(),
            ]);
    }

    public function riderTipAmount(object $order, ?OrderAssignment $assignment = null): float
    {
        if ($assignment && $assignment->rider_tip_paid_at !== null) {
            return (float) ($assignment->rider_tip_amount ?? 0);
        }

        if (($order->delivery_tip_status ?? 'none') === 'paid') {
            return (float) ($order->delivery_tip_amount ?? 0);
        }

        return 0.0;
    }
}
