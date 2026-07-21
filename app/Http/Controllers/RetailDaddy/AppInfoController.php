<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;

class AppInfoController extends Controller
{
    /**
     * Keys that are safe to expose to the RetailDaddy admin app.
     * Sensitive credentials (razorpay_secret, SMTP passwords, etc.) are excluded.
     */
    private const PUBLIC_KEYS = [
        'app_name',
        'site_title',
        'app_logo',
        'favicon',
        'app_email',
        'app_phone',
        'app_address',
        'whatsapp_number',
        'currency_symbol',
        'tax_percentage',
        'min_order_amount',
        'max_order_amount',
        'min_qty_per_product',
        'max_qty_per_product',
        'delivery_charge',
        'free_delivery_above',
        'order_prefix',
        'enable_cod',
        'enable_online_payment',
        'enable_wallet',
        'razorpay_key',
        'upi_id',
        'gst_number',
        'gst_registered_name',
        'timeslot_required',
        // App version / force-update for the RetailDaddy Flutter app
        'rd_android_version',
        'rd_ios_version',
        'rd_android_force_update',
        'rd_ios_force_update',
    ];

    private const BOOL_KEYS = [
        'enable_cod',
        'enable_online_payment',
        'enable_wallet',
        'timeslot_required',
        'rd_android_force_update',
        'rd_ios_force_update',
    ];

    private const NUMERIC_KEYS = [
        'tax_percentage',
        'min_order_amount',
        'max_order_amount',
        'min_qty_per_product',
        'max_qty_per_product',
        'delivery_charge',
        'free_delivery_above',
    ];

    /**
     * GET /retaildaddy/v1/app/settings
     *
     * Returns store configuration needed by the RetailDaddy Flutter app.
     */
    public function __invoke(): JsonResponse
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

        return response()->json([
            'success' => true,
            'data'    => $info,
        ]);
    }
}
