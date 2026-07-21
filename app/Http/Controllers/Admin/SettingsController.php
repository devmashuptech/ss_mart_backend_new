<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\FirebaseService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class SettingsController extends Controller
{
    /**
     * Abort with 403 unless the current user is a super-admin or the store owner
     * (role = 'admin'). Staff and other roles cannot view or modify store settings.
     */
    private function authorizeSettingsAccess(): void
    {
        $user = Auth::user();
        if (! $user || (! $user->is_super_admin && $user->role !== 'admin')) {
            abort(403, 'Only the store owner or a super-admin can access settings.');
        }
    }

    public function index()
    {
        $this->authorizeSettingsAccess();

        $settingsArray = Setting::allSettings();

        // Merge identity fields from stores table — these were removed from settings
        // to make stores the single source of truth for name/phone/email/address etc.
        $store = DB::table('stores')->where('id', $this->storeId())->first();
        if ($store) {
            $settingsArray['app_name']    = $store->name    ?? '';
            $settingsArray['app_phone']   = $store->phone   ?? '';
            $settingsArray['app_email']   = $store->email   ?? '';
            $settingsArray['app_address'] = $store->address ?? '';
            $settingsArray['app_city']    = $store->city    ?? '';
            $settingsArray['app_state']   = $store->state   ?? '';
            $settingsArray['app_pincode'] = $store->pincode ?? '';
            $settingsArray['store_latitude'] = $store->latitude !== null ? (string) $store->latitude : '';
            $settingsArray['store_longitude'] = $store->longitude !== null ? (string) $store->longitude : '';
            // Prefer stores.whatsapp_number when the settings key is missing
            if (empty($settingsArray['whatsapp_number'])) {
                $settingsArray['whatsapp_number'] = $store->whatsapp_number ?? '';
            }
            // Prefer stores.gstin when the settings key is missing
            if (empty($settingsArray['gst_number'])) {
                $settingsArray['gst_number'] = $store->gstin ?? '';
            }
            // Prefer stores.min_order_amount when the settings key is missing
            if (empty($settingsArray['min_order_amount'])) {
                $settingsArray['min_order_amount'] = $store->min_order_amount ?? '';
            }
        }

        // Never send secret credentials to the frontend.
        // Replace actual values with a boolean flag so the UI can show
        // "already configured" without leaking the secrets in the page HTML.
        $secretKeys = ['razorpay_secret', 'cashfree_secret_key', 'ccavenue_working_key'];
        foreach ($secretKeys as $k) {
            if (isset($settingsArray[$k])) {
                $settingsArray[$k.'_set'] = $settingsArray[$k] !== '' ? 'true' : 'false';
                unset($settingsArray[$k]);
            }
        }

        return Inertia::render('Admin/Settings/Index', [
            'settings' => $settingsArray,
            'googleMapsApiKey' => config('maps.google_api_key'),
        ]);
    }

    public function update(Request $request)
    {
        $this->authorizeSettingsAccess();

        $request->merge([
            'store_latitude' => $request->input('store_latitude') === '' ? null : $request->input('store_latitude'),
            'store_longitude' => $request->input('store_longitude') === '' ? null : $request->input('store_longitude'),
        ]);

        $validatedData = $request->validate([
            'site_title' => 'required|string|max:255',
            'app_name' => 'required|string|max:255',
            'app_email' => 'required|email|max:255',
            'app_phone' => 'required|string|max:20',
            'app_address' => 'required|string|max:500',
            'currency_symbol' => 'required|string|max:5',
            'tax_percentage' => 'nullable|numeric|min:0|max:100',
            'min_order_amount' => 'required|numeric|min:0',
            'max_order_amount' => 'nullable|numeric|min:0',
            'min_qty_per_product' => 'nullable|integer|min:1',
            'max_qty_per_product' => 'nullable|integer|min:0',
            'delivery_charge' => 'nullable|numeric|min:0',
            'free_delivery_above' => 'required|numeric|min:0',
            'whatsapp_number' => 'required|string|max:20',
            'order_prefix' => 'required|string|max:10',
            'enable_cod' => 'required|boolean',
            'enable_online_payment' => 'required|boolean',
            'enable_wallet' => 'required|boolean',
            'razorpay_key' => 'nullable|string|max:255',
            'razorpay_secret' => 'nullable|string|max:255',
            'enable_cashfree' => 'required|boolean',
            'cashfree_app_id' => 'nullable|string|max:255',
            'cashfree_secret_key' => 'nullable|string|max:255',
            'cashfree_mode' => 'nullable|in:sandbox,production',
            'enable_ccavenue' => 'required|boolean',
            'ccavenue_merchant_id' => 'nullable|string|max:255',
            'ccavenue_access_code' => 'nullable|string|max:255',
            'ccavenue_working_key' => 'nullable|string|max:255',
            'ccavenue_mode' => 'nullable|in:test,production',
            'upi_id' => 'nullable|string|max:255',
            'app_city' => 'nullable|string|max:100',
            'app_state' => 'nullable|string|max:100',
            'app_pincode' => 'nullable|string|max:10',
            'store_latitude' => 'nullable|numeric|between:-90,90',
            'store_longitude' => 'nullable|numeric|between:-180,180',
            'gst_number' => 'nullable|string|max:20',
            'gst_registered_name' => 'nullable|string|max:255',
            'app_logo' => 'nullable|image|mimes:jpeg,png,jpg,gif,svg|max:2048',
            'favicon' => 'nullable|image|mimes:ico,png,svg|max:1024',
            'ios_app_link' => 'nullable|url|max:500',
            'android_app_link' => 'nullable|url|max:500',
            'google_analytics_id' => 'nullable|string|max:50',
            'custom_font_file' => [
                'nullable', 'file', 'max:5120',
                function ($attribute, $value, $fail) {
                    if ($value === null) {
                        return;
                    }
                    $ext = strtolower($value->getClientOriginalExtension());
                    if (! in_array($ext, ['ttf', 'woff', 'woff2'])) {
                        $fail('The font file must be a .ttf, .woff, or .woff2 file.');
                    }
                },
            ],
        ]);

        // Handle logo upload if provided
        if ($request->hasFile('app_logo')) {
            $logoFile = $request->file('app_logo');
            $logoPath = $logoFile->store('logos', 's3');
            Storage::disk('s3')->setVisibility($logoPath, 'public');
            $logoPath = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($logoPath, '/');

            // Delete old logo from S3 if it exists
            $oldLogo = Setting::get('app_logo');
            if ($oldLogo && str_contains($oldLogo, env('CLOUDFRONT_URL'))) {
                $oldPath = str_replace(rtrim(env('CLOUDFRONT_URL'), '/').'/', '', $oldLogo);
                if (Storage::disk('s3')->exists($oldPath)) {
                    Storage::disk('s3')->delete($oldPath);
                }
            }

            Setting::set('app_logo', $logoPath);
        }

        // Handle favicon upload if provided
        if ($request->hasFile('favicon')) {
            $faviconFile = $request->file('favicon');
            $faviconPath = $faviconFile->store('favicons', 's3');
            Storage::disk('s3')->setVisibility($faviconPath, 'public');
            $faviconPath = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($faviconPath, '/');

            // Delete old favicon from S3 if it exists
            $oldFavicon = Setting::get('favicon');
            if ($oldFavicon && str_contains($oldFavicon, env('CLOUDFRONT_URL'))) {
                $oldPath = str_replace(rtrim(env('CLOUDFRONT_URL'), '/').'/', '', $oldFavicon);
                if (Storage::disk('s3')->exists($oldPath)) {
                    Storage::disk('s3')->delete($oldPath);
                }
            }

            Setting::set('favicon', $faviconPath);
        }

        // Handle custom font upload (REQ-08)
        if ($request->hasFile('custom_font_file')) {
            $fontFile = $request->file('custom_font_file');
            $ext = strtolower($fontFile->getClientOriginalExtension());
            $mimeMap = ['ttf' => 'font/ttf', 'woff' => 'font/woff', 'woff2' => 'font/woff2'];
            $mime = $mimeMap[$ext] ?? 'application/octet-stream';
            $fontPath = $fontFile->storeAs('fonts', \Illuminate\Support\Str::uuid().'.'.$ext, 's3');
            if (! $fontPath) {
                return response()->json(['type' => 'error', 'message' => 'Font upload failed. Check S3 configuration.'], 422);
            }
            Storage::disk('s3')->setVisibility($fontPath, 'public');
            $fontUrl = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($fontPath, '/');

            // Delete old font from S3 if it exists
            $oldFont = Setting::get('custom_font_url');
            if ($oldFont && str_contains($oldFont, env('CLOUDFRONT_URL', ''))) {
                $oldPath = str_replace(rtrim(env('CLOUDFRONT_URL'), '/').'/', '', $oldFont);
                if (! empty($oldPath) && str_contains($oldPath, 'fonts/') && Storage::disk('s3')->exists($oldPath)) {
                    Storage::disk('s3')->delete($oldPath);
                }
            }

            Setting::set('custom_font_url', $fontUrl);
            $this->ensureS3FontCors();
        }

        // Update all other settings
        // Update all other settings
        $secretKeys = ['razorpay_secret', 'cashfree_secret_key', 'ccavenue_working_key'];
        $allKeys = array_merge(
            array_keys($validatedData),
            ['ios_app_link', 'android_app_link', 'gst_number', 'gst_registered_name', 'upi_id', 'app_city', 'app_state', 'app_pincode', 'store_latitude', 'store_longitude', 'google_analytics_id']
        );
        $booleanKeys = ['enable_cod', 'enable_online_payment', 'enable_wallet', 'enable_cashfree', 'enable_ccavenue'];
        foreach ($allKeys as $key) {
            if ($key !== 'app_logo' && $key !== 'favicon' && $key !== 'custom_font_file') {
                if (in_array($key, $booleanKeys)) {
                    $value = $validatedData[$key] ?? ($request->input($key) ?? '0');
                } else {
                    $value = $validatedData[$key] ?? $request->input($key, '');
                }
                // Never overwrite a secret with an empty string — the frontend
                // doesn't receive the actual value, so a blank submission means
                // "leave it unchanged".
                if (in_array($key, $secretKeys) && ($value === null || $value === '')) {
                    continue;
                }
                Setting::set($key, $value === null ? '' : $value);
            }
        }

        // Sync relevant fields to the stores table so it stays in sync
        $storeSync = [
            'name'               => $validatedData['app_name'],
            'phone'              => $validatedData['app_phone'],
            'email'              => $validatedData['app_email'],
            'address'            => $validatedData['app_address'],
            'whatsapp_number'    => $validatedData['whatsapp_number'],
            'city'               => $validatedData['app_city'] ?? null,
            'state'              => $validatedData['app_state'] ?? null,
            'pincode'            => $validatedData['app_pincode'] ?? null,
            'latitude'           => array_key_exists('store_latitude', $validatedData) && $validatedData['store_latitude'] !== null
                ? (float) $validatedData['store_latitude']
                : null,
            'longitude'          => array_key_exists('store_longitude', $validatedData) && $validatedData['store_longitude'] !== null
                ? (float) $validatedData['store_longitude']
                : null,
            'razorpay_key_id'    => $validatedData['razorpay_key'] ?? null,
            'gstin'              => $validatedData['gst_number'] ?? null,
            'min_order_amount'   => isset($validatedData['min_order_amount']) ? (float) $validatedData['min_order_amount'] : null,
            'updated_at'         => now(),
        ];
        // Only overwrite razorpay_key_secret if a non-empty value was submitted
        if (! empty($validatedData['razorpay_secret'])) {
            $storeSync['razorpay_key_secret'] = $validatedData['razorpay_secret'];
        }
        // Include logo if it was just uploaded
        if (isset($logoPath)) {
            $storeSync['logo'] = $logoPath;
        }
        DB::table('stores')->where('id', $this->storeId())->update($storeSync);

        return response()->json([
            'type' => 'success',
            'message' => 'Settings updated successfully',
            'data' => Setting::allSettings(),
        ]);
    }

    /**
     * Update only display-related settings (stock qty, font size, custom font toggle).
     * Used by the Theme page â€” does NOT require site_title / app_name etc.
     */
    public function updateDisplaySettings(Request $request)
    {
        $this->authorizeSettingsAccess();

        $validated = $request->validate([
            'show_stock_quantity' => 'nullable|boolean',
            'font_size' => 'nullable|in:14,16,18,20',
            'use_custom_font' => 'nullable|boolean',
            'theme_font_family' => 'nullable|string|max:100',
            'fab_size' => 'nullable|in:small,medium,large',
            'custom_font_file' => [
                'nullable', 'file', 'max:5120',
                function ($attribute, $value, $fail) {
                    if ($value === null) {
                        return;
                    }
                    $ext = strtolower($value->getClientOriginalExtension());
                    if (! in_array($ext, ['ttf', 'woff', 'woff2', 'otf'])) {
                        $fail('The font file must be a .ttf, .woff, .woff2, or .otf file.');
                    }
                },
            ],
        ]);

        foreach (['show_stock_quantity', 'font_size', 'use_custom_font', 'theme_font_family', 'fab_size'] as $key) {
            $value = $validated[$key] ?? ($request->input($key) ?? '0');
            Setting::set($key, $value === null ? '' : $value);
        }

        // Handle custom font upload if provided
        if ($request->hasFile('custom_font_file')) {
            $fontFile = $request->file('custom_font_file');
            $ext = strtolower($fontFile->getClientOriginalExtension());
            $fontPath = $fontFile->storeAs('fonts', \Illuminate\Support\Str::uuid().'.'.$ext, 's3');
            if (! $fontPath) {
                return response()->json(['type' => 'error', 'message' => 'Font upload failed. Check S3 configuration.'], 422);
            }
            Storage::disk('s3')->setVisibility($fontPath, 'public');
            $fontUrl = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($fontPath, '/');

            $oldFont = Setting::get('custom_font_url');
            if ($oldFont && str_contains($oldFont, env('CLOUDFRONT_URL', ''))) {
                $oldPath = str_replace(rtrim(env('CLOUDFRONT_URL'), '/').'/', '', $oldFont);
                if (! empty($oldPath) && str_contains($oldPath, 'fonts/') && Storage::disk('s3')->exists($oldPath)) {
                    Storage::disk('s3')->delete($oldPath);
                }
            }

            Setting::set('custom_font_url', $fontUrl);
            $this->ensureS3FontCors();
        }

        return response()->json([
            'type' => 'success',
            'message' => 'Font settings updated successfully',
        ]);
    }

    /**
     * Update app version settings (web, android, ios).
     */
    public function updateAppVersion(Request $request)
    {
        $this->authorizeSettingsAccess();

        $validated = $request->validate([
            'web_version'          => 'required|string|max:20',
            'android_version'      => 'required|string|max:20',
            'ios_version'          => 'required|string|max:20',
            'android_force_update' => 'required|boolean',
            'ios_force_update'     => 'required|boolean',
        ]);

        foreach ($validated as $key => $value) {
            Setting::set($key, $value === true ? '1' : ($value === false ? '0' : $value));
        }

        return response()->json([
            'type'    => 'success',
            'message' => 'App version settings updated successfully',
        ]);
    }

    /**
     * Send an app-update push notification to users (all / android / ios / web).
     */
    public function notifyAppUpdate(Request $request, FirebaseService $firebase)
    {
        $this->authorizeSettingsAccess();

        $validated = $request->validate([
            'target'  => 'required|in:all,android,ios,web',
            'title'   => 'required|string|max:100',
            'message' => 'required|string|max:500',
        ]);

        $target  = $validated['target'];
        $title   = $validated['title'];
        $body    = $validated['message'];
        $data    = ['type' => 'app_update', 'target' => $target];

        if ($target === 'all') {
            $sent = $firebase->sendToAll($title, $body, $data);
        } else {
            $tokens = DB::table('fcm_tokens')
                ->where('device_type', $target)
                ->where('is_active', 1)
                ->pluck('token')
                ->toArray();

            if (empty($tokens)) {
                return response()->json([
                    'type'    => 'info',
                    'message' => 'No active '.$target.' devices found.',
                ]);
            }

            $sent = true;
            foreach (array_chunk($tokens, 500) as $chunk) {
                $firebase->sendToMultipleDevices($chunk, $title, $body, $data);
            }
        }

        return response()->json([
            'type'    => 'success',
            'message' => 'Update notification sent to '.($target === 'all' ? 'all devices' : $target.' devices').'.',
        ]);
    }

    /**
     * Set S3 bucket CORS so browsers can load fonts cross-origin (CloudFront).
     * Idempotent — safe to call on every font upload.
     */
    private function ensureS3FontCors(): void
    {
        try {
            $s3 = new \Aws\S3\S3Client([
                'version' => 'latest',
                'region' => config('filesystems.disks.s3.region'),
                'credentials' => [
                    'key' => config('filesystems.disks.s3.key'),
                    'secret' => config('filesystems.disks.s3.secret'),
                ],
            ]);

            $s3->putBucketCors([
                'Bucket' => config('filesystems.disks.s3.bucket'),
                'CORSConfiguration' => [
                    'CORSRules' => [
                        [
                            'AllowedHeaders' => ['*'],
                            'AllowedMethods' => ['GET', 'HEAD'],
                            'AllowedOrigins' => ['*'],
                            'ExposeHeaders' => ['Content-Length', 'Content-Type'],
                            'MaxAgeSeconds' => 86400,
                        ],
                    ],
                ],
            ]);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::warning('Could not set S3 CORS policy: '.$e->getMessage());
        }
    }
}
