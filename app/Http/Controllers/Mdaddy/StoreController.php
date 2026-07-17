<?php

namespace App\Http\Controllers\Mdaddy;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class StoreController extends Controller
{
    /** Config-only setting keys managed in the key-value settings table */
    private array $settingKeys = [
        'currency_symbol', 'tax_percentage',
        'min_order_amount', 'delivery_charge', 'free_delivery_above',
        'order_prefix', 'upi_id', 'app_logo',
        'gst_number', 'gst_registered_name',
        'enable_cod', 'enable_online_payment',
        // Payment gateways
        'enable_razorpay', 'razorpay_key', 'razorpay_secret',
        'enable_cashfree', 'cashfree_app_id', 'cashfree_secret_key', 'cashfree_mode',
        'enable_ccavenue', 'ccavenue_merchant_id', 'ccavenue_access_code',
        'ccavenue_working_key', 'ccavenue_mode',
    ];

    /** Keys whose values are write-only (never echoed back) */
    private array $secretKeys = [
        'razorpay_secret', 'cashfree_secret_key', 'ccavenue_working_key',
    ];

    /**
     * GET /mdaddy/v1/store/settings
     *
     * Identity fields come from the `stores` table (single source of truth).
     * Config fields come from the `settings` key-value table.
     */
    public function settings(): JsonResponse
    {
        $store = \Illuminate\Support\Facades\DB::table('stores')
            ->where('id', $this->storeId())
            ->first();

        $settings = Setting::where('store_id', $this->storeId())
            ->whereIn('key', $this->settingKeys)
            ->pluck('value', 'key');

        return response()->json([
            'success' => true,
            'data' => $this->formatSettings($store, $settings),
        ]);
    }

    /**
     * PUT /mdaddy/v1/store/settings
     *
     * Identity fields → written to `stores` table.
     * Config fields   → written to `settings` key-value table.
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            // Identity (stores table)
            'name'                => 'sometimes|string|max:191',
            'phone'               => 'sometimes|nullable|string|max:20',
            'email'               => 'sometimes|nullable|email|max:191',
            'address'             => 'sometimes|nullable|string|max:500',
            'city'                => 'sometimes|nullable|string|max:100',
            'state'               => 'sometimes|nullable|string|max:100',
            'pincode'             => 'sometimes|nullable|string|max:10',
            'whatsapp_number'     => 'sometimes|nullable|string|max:20',
            'gstin'               => 'sometimes|nullable|string|max:20',
            // Config (settings table)
            'order_prefix'        => 'sometimes|nullable|string|max:10',
            'currency'            => 'sometimes|string|max:10',
            'tax_percentage'      => 'sometimes|nullable|numeric|min:0|max:100',
            'min_order_amount'    => 'sometimes|nullable|numeric|min:0',
            'delivery_charge'     => 'sometimes|nullable|numeric|min:0',
            'free_delivery_above' => 'sometimes|nullable|numeric|min:0',
            'gst_registered_name' => 'sometimes|nullable|string|max:191',
            'upi_id'              => 'sometimes|nullable|string|max:100',
            'enable_cod'              => 'sometimes|boolean',
            'enable_online_payment'   => 'sometimes|boolean',
            // Payment gateways
            'enable_razorpay'         => 'sometimes|boolean',
            'razorpay_key'            => 'sometimes|nullable|string|max:100',
            'razorpay_secret'         => 'sometimes|nullable|string|max:100',
            'enable_cashfree'         => 'sometimes|boolean',
            'cashfree_app_id'         => 'sometimes|nullable|string|max:100',
            'cashfree_secret'         => 'sometimes|nullable|string|max:100',
            'cashfree_mode'           => 'sometimes|nullable|in:sandbox,production',
            'enable_ccavenue'         => 'sometimes|boolean',
            'ccavenue_merchant_id'    => 'sometimes|nullable|string|max:100',
            'ccavenue_access_code'    => 'sometimes|nullable|string|max:100',
            'ccavenue_working_key'    => 'sometimes|nullable|string|max:255',
            'ccavenue_mode'           => 'sometimes|nullable|in:test,production',
            'logo'                    => 'sometimes|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);

        // ── Write identity fields → stores table ──────────────────────────
        $storeFields = ['name', 'phone', 'email', 'address', 'city', 'state',
                        'pincode', 'whatsapp_number'];
        $storeUpdate = [];
        foreach ($storeFields as $field) {
            if (array_key_exists($field, $validated)) {
                $storeUpdate[$field] = $validated[$field] ?? '';
            }
        }
        if (array_key_exists('gstin', $validated)) {
            $storeUpdate['gstin'] = $validated['gstin'] ?? '';
        }
        if (array_key_exists('min_order_amount', $validated)) {
            $storeUpdate['min_order_amount'] = isset($validated['min_order_amount'])
                ? (float) $validated['min_order_amount'] : null;
        }

        if (! empty($storeUpdate)) {
            $storeUpdate['updated_at'] = now();
            \Illuminate\Support\Facades\DB::table('stores')
                ->where('id', $this->storeId())
                ->update($storeUpdate);
        }

        // ── Write config fields → settings table ──────────────────────────
        $settingsMap = [
            'order_prefix'        => 'order_prefix',
            'currency'            => 'currency_symbol',
            'tax_percentage'      => 'tax_percentage',
            'delivery_charge'     => 'delivery_charge',
            'free_delivery_above' => 'free_delivery_above',
            'gst_registered_name' => 'gst_registered_name',
            'upi_id'              => 'upi_id',
            'enable_cod'           => 'enable_cod',
            'enable_online_payment' => 'enable_online_payment',
            'enable_razorpay'      => 'enable_razorpay',
            'razorpay_key'         => 'razorpay_key',
            'enable_cashfree'      => 'enable_cashfree',
            'cashfree_app_id'      => 'cashfree_app_id',
            'cashfree_mode'        => 'cashfree_mode',
            'enable_ccavenue'      => 'enable_ccavenue',
            'ccavenue_merchant_id' => 'ccavenue_merchant_id',
            'ccavenue_access_code' => 'ccavenue_access_code',
            'ccavenue_mode'        => 'ccavenue_mode',
        ];

        foreach ($settingsMap as $inputKey => $settingKey) {
            if (array_key_exists($inputKey, $validated)) {
                $val = $validated[$inputKey];
                if (is_bool($val)) {
                    $val = $val ? '1' : '0';
                }
                Setting::set($settingKey, $val ?? '');
            }
        }

        // Dual-write: identity + shared fields to settings so the admin panel stays in sync
        $settingsDualWrite = [
            'name'            => 'app_name',
            'phone'           => 'app_phone',
            'email'           => 'app_email',
            'address'         => 'app_address',
            'city'            => 'app_city',
            'state'           => 'app_state',
            'pincode'         => 'app_pincode',
            'whatsapp_number' => 'whatsapp_number',
            'gstin'           => 'gst_number',
            'min_order_amount' => 'min_order_amount',
        ];
        foreach ($settingsDualWrite as $inputKey => $settingKey) {
            if (array_key_exists($inputKey, $validated)) {
                Setting::set($settingKey, $validated[$inputKey] ?? '');
            }
        }

        // Secrets — only write if non-empty
        $secretMap = [
            'razorpay_secret'     => 'razorpay_secret',
            'cashfree_secret'     => 'cashfree_secret_key',
            'ccavenue_working_key' => 'ccavenue_working_key',
        ];
        foreach ($secretMap as $inputKey => $settingKey) {
            if (! empty($validated[$inputKey])) {
                Setting::set($settingKey, $validated[$inputKey]);
            }
        }

        // ── Logo upload ───────────────────────────────────────────────────
        if ($request->hasFile('logo')) {
            $existingLogo = Setting::get('app_logo', '');
            if ($existingLogo) {
                $cloudfrontBase = rtrim(env('CLOUDFRONT_URL', ''), '/');
                if ($cloudfrontBase && str_starts_with($existingLogo, $cloudfrontBase)) {
                    $s3Path = ltrim(substr($existingLogo, strlen($cloudfrontBase)), '/');
                    Storage::disk('s3')->delete($s3Path);
                }
            }

            $path = $request->file('logo')->store('stores/logos', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $logoUrl = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($path, '/');
            Setting::set('app_logo', $logoUrl);
        }

        // ── Return fresh data ─────────────────────────────────────────────
        $store = \Illuminate\Support\Facades\DB::table('stores')
            ->where('id', $this->storeId())
            ->first();

        $settings = Setting::where('store_id', $this->storeId())
            ->whereIn('key', $this->settingKeys)
            ->pluck('value', 'key');

        return response()->json([
            'success' => true,
            'message' => 'Store settings updated.',
            'data' => $this->formatSettings($store, $settings),
        ]);
    }

    /**
     * PATCH /mdaddy/v1/store/upi-id
     *
     * Update only the UPI ID.
     */
    public function updateUpiId(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'upi_id' => 'required|string|max:100',
        ]);

        Setting::set('upi_id', $validated['upi_id']);

        return response()->json([
            'success' => true,
            'message' => 'UPI ID updated successfully.',
            'data' => [
                'upi_id' => $validated['upi_id'],
            ],
        ]);
    }

    /**
     * GET /mdaddy/v1/razorpay/keys
     * Get Razorpay key only (secret is write-only).
     */
    public function getRazorpayKeys(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => [
                'razorpay_key' => Setting::get('razorpay_key', ''),
                'razorpay_secret_set' => Setting::get('razorpay_secret', '') !== '',
            ],
        ]);
    }

    /**
     * PUT /mdaddy/v1/razorpay/keys
     * Update Razorpay keys in settings.
     */
    public function updateRazorpayKeys(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'razorpay_key' => 'sometimes|nullable|string|max:100',
            'razorpay_secret' => 'sometimes|nullable|string|max:100',
        ]);

        if (array_key_exists('razorpay_key', $validated)) {
            Setting::set('razorpay_key', $validated['razorpay_key'] ?? '');
        }
        if (array_key_exists('razorpay_secret', $validated)) {
            Setting::set('razorpay_secret', $validated['razorpay_secret'] ?? '');
        }

        return response()->json([
            'success' => true,
            'message' => 'Razorpay keys updated successfully.',
            'data' => [
                'razorpay_key' => Setting::get('razorpay_key', ''),
                'razorpay_secret_set' => Setting::get('razorpay_secret', '') !== '',
            ],
        ]);
    }

    // ── Private helpers ───────────────────────────────────────────────────────

    private function formatSettings(object $store, \Illuminate\Support\Collection $settings): array
    {
        return [
            // Identity — from stores table (single source of truth)
            'name'                => $store->name ?? '',
            'phone'               => $store->phone ?? '',
            'email'               => $store->email ?? '',
            'address'             => $store->address ?? '',
            'city'                => $store->city ?? '',
            'state'               => $store->state ?? '',
            'pincode'             => $store->pincode ?? '',
            'whatsapp_number'     => $store->whatsapp_number ?? '',
            'logo'                => $settings->get('app_logo', $store->logo ?? ''),
            'gstin'               => $store->gstin ?? '',
            // Config — from settings table
            'order_prefix'        => $settings->get('order_prefix', ''),
            'currency'            => $settings->get('currency_symbol', ''),
            'tax_percentage'      => $settings->get('tax_percentage', ''),
            'min_order_amount'    => $settings->get('min_order_amount', (string) ($store->min_order_amount ?? '')),
            'delivery_charge'     => $settings->get('delivery_charge', ''),
            'free_delivery_above' => $settings->get('free_delivery_above', ''),
            'gst_registered_name' => $settings->get('gst_registered_name', ''),
            'upi_id'              => $settings->get('upi_id', ''),
            'enable_cod'               => (bool) (int) $settings->get('enable_cod', '1'),
            'enable_online_payment'    => (bool) (int) $settings->get('enable_online_payment', '0'),
            // Razorpay
            'enable_razorpay'          => (bool) (int) $settings->get('enable_razorpay', '0'),
            'razorpay_key'             => $settings->get('razorpay_key', ''),
            'razorpay_secret_set'      => $settings->get('razorpay_secret', '') !== '',
            // Cashfree
            'enable_cashfree'          => (bool) (int) $settings->get('enable_cashfree', '0'),
            'cashfree_app_id'          => $settings->get('cashfree_app_id', ''),
            'cashfree_secret_set'      => $settings->get('cashfree_secret_key', '') !== '',
            'cashfree_mode'            => $settings->get('cashfree_mode', 'sandbox'),
            // CCAvenue
            'enable_ccavenue'          => (bool) (int) $settings->get('enable_ccavenue', '0'),
            'ccavenue_merchant_id'     => $settings->get('ccavenue_merchant_id', ''),
            'ccavenue_access_code'     => $settings->get('ccavenue_access_code', ''),
            'ccavenue_working_key_set' => $settings->get('ccavenue_working_key', '') !== '',
            'ccavenue_mode'            => $settings->get('ccavenue_mode', 'test'),
        ];
    }
}
