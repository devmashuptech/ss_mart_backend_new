<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\OrderAssignment;
use App\Models\Setting;
use App\Services\DeliveryService;
use App\Services\DeliveryTipService;
use App\Services\SubscriptionModuleService;

class AppInfoController extends Controller
{
    /**
     * Public keys that are safe to expose via the API.
     * Sensitive keys like razorpay_secret, smtp passwords are intentionally excluded.
     */
    private const PUBLIC_KEYS = [
        'site_title',
        'app_name',
        'app_email',
        'app_phone',
        'app_address',
        'currency_symbol',
        'tax_percentage',
        'min_order_amount',
        'max_order_amount',
        'min_qty_per_product',
        'max_qty_per_product',
        'delivery_charge',
        'free_delivery_above',
        'whatsapp_number',
        'order_prefix',
        'enable_cod',
        'enable_online_payment',
        'enable_wallet',
        'razorpay_key',
        'upi_id',
        'gst_number',
        'gst_registered_name',
        'app_logo',
        'favicon',
        'timeslot_required',
        'custom_delivery_charge_mode',
    ];

    /** Boolean-typed keys that should be cast to bool. */
    private const BOOL_KEYS = [
        'enable_cod',
        'enable_online_payment',
        'enable_wallet',
        'timeslot_required',
        'custom_delivery_charge_mode',
    ];

    /** Numeric-typed keys that should be cast to float. */
    private const NUMERIC_KEYS = [
        'tax_percentage',
        'min_order_amount',
        'max_order_amount',
        'min_qty_per_product',
        'max_qty_per_product',
        'delivery_charge',
        'free_delivery_above',
    ];

    public function __invoke()
    {
        $raw = Setting::whereIn('key', self::PUBLIC_KEYS)
            ->pluck('value', 'key');

        $info = [];
        foreach (self::PUBLIC_KEYS as $key) {
            $value = $raw[$key] ?? null;

            if (in_array($key, self::BOOL_KEYS, true)) {
                $value = (bool) $value;
            } elseif (in_array($key, self::NUMERIC_KEYS, true)) {
                $value = $value !== null ? (float) $value : null;
            }

            $info[$key] = $value;
        }

        // Resolve logo / favicon to full URLs if they are relative paths
        foreach (['app_logo', 'favicon'] as $imgKey) {
            if (! empty($info[$imgKey]) && ! str_starts_with($info[$imgKey], 'http')) {
                $info[$imgKey] = url($info[$imgKey]);
            }
        }

        $info['delivery_partner_module_enabled'] = SubscriptionModuleService::isDeliveryPartnerEnabled();
        $info['custom_delivery_charge_mode'] = DeliveryService::isRiderDeliveryActive();
        $info['delivery_tip_settings'] = app(DeliveryTipService::class)->settingsForFrontend();

        return response()->json([
            'success' => true,
            'data'    => $info,
        ]);
    }
}
