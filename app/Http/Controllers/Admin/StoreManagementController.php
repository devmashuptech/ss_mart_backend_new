<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Database\Seeders\BillTemplateSeeder;
use Database\Seeders\WebSettingSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Inertia;

class StoreManagementController extends Controller
{
    private function requireSuperAdmin(): void
    {
        $user = Auth::user();
        if (!$user || !$user->is_super_admin) {
            abort(403, 'Super Admin access required.');
        }
    }

    public function index()
    {
        $this->requireSuperAdmin();

        $stores = DB::table('stores')
            ->orderByDesc('id')
            ->paginate(20);

        return Inertia::render('Admin/Stores/Index', [
            'stores' => $stores,
        ]);
    }

    public function create()
    {
        $this->requireSuperAdmin();

        $plans = DB::table('subscription_plans')
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->get(['id', 'name', 'price', 'duration_months']);

        return Inertia::render('Admin/Stores/Create', [
            'plans' => $plans,
        ]);
    }

    public function store(Request $request)
    {
        $this->requireSuperAdmin();

        $validated = $request->validate([
            // Store fields
            'name'              => 'required|string|max:255',
            'slug'              => 'required|string|max:255|unique:stores,slug|regex:/^[a-z0-9\-]+$/',
            'tagline'           => 'nullable|string|max:255',
            'phone'             => 'required|string|max:20',
            'email'             => 'required|email|max:255',
            'address'           => 'nullable|string|max:500',
            'city'              => 'nullable|string|max:100',
            'state'             => 'nullable|string|max:100',
            'pincode'           => 'nullable|string|max:10',
            'currency'          => 'nullable|string|max:10',
            'timezone'          => 'nullable|string|max:100',
            'language'          => 'nullable|string|max:10',
            'razorpay_key_id'   => 'nullable|string|max:255',
            'razorpay_key_secret' => 'nullable|string|max:255',
            'gstin'             => 'nullable|string|max:20',
            'state_code'        => 'nullable|string|max:10',
            'supply_type'       => 'nullable|string|max:50',
            'instagram_url'     => 'nullable|url|max:255',
            'facebook_url'      => 'nullable|url|max:255',
            'youtube_url'       => 'nullable|url|max:255',
            'whatsapp_number'   => 'nullable|string|max:20',
            'min_order_amount'  => 'nullable|numeric|min:0',
            'cod_limit'         => 'nullable|numeric|min:0',
            'delivery_radius_km' => 'nullable|numeric|min:0',
            // Admin user
            'admin_name'        => 'required|string|max:255',
            'admin_email'       => 'required|email|max:255|unique:users,email',
            'admin_phone'       => 'required|string|max:20',
            'admin_password'    => 'required|string|min:8|confirmed',
            // Optional subscription
            'plan_id'           => 'nullable|exists:subscription_plans,id',
        ]);

        DB::transaction(function () use ($validated) {
            // 1. Create store
            $storeId = DB::table('stores')->insertGetId([
                'name'               => $validated['name'],
                'slug'               => $validated['slug'],
                'tagline'            => $validated['tagline'] ?? null,
                'phone'              => $validated['phone'],
                'email'              => $validated['email'],
                'address'            => $validated['address'] ?? null,
                'city'               => $validated['city'] ?? null,
                'state'              => $validated['state'] ?? null,
                'pincode'            => $validated['pincode'] ?? null,
                'currency'           => $validated['currency'] ?? 'INR',
                'timezone'           => $validated['timezone'] ?? 'Asia/Kolkata',
                'language'           => $validated['language'] ?? 'en',
                'razorpay_key_id'    => $validated['razorpay_key_id'] ?? null,
                'razorpay_key_secret' => $validated['razorpay_key_secret'] ?? null,
                'gstin'              => $validated['gstin'] ?? null,
                'state_code'         => $validated['state_code'] ?? null,
                'supply_type'        => $validated['supply_type'] ?? null,
                'instagram_url'      => $validated['instagram_url'] ?? null,
                'facebook_url'       => $validated['facebook_url'] ?? null,
                'youtube_url'        => $validated['youtube_url'] ?? null,
                'whatsapp_number'    => $validated['whatsapp_number'] ?? null,
                'min_order_amount'   => $validated['min_order_amount'] ?? 0,
                'cod_limit'          => $validated['cod_limit'] ?? 0,
                'delivery_radius_km' => $validated['delivery_radius_km'] ?? 0,
                'is_active'          => 1,
                'created_at'         => now(),
                'updated_at'         => now(),
            ]);

            // 2. Create admin user for the new store
            DB::table('users')->insert([
                'store_id'   => $storeId,
                'name'       => $validated['admin_name'],
                'email'      => $validated['admin_email'],
                'phone'      => $validated['admin_phone'],
                'password'   => Hash::make($validated['admin_password']),
                'role'       => 'admin',
                'is_active'  => 1,
                'is_super_admin' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // 3. Seed default settings for the new store
            $defaults = [
                ['key' => 'app_name',              'value' => $validated['name']],
                ['key' => 'app_email',             'value' => $validated['email']],
                ['key' => 'app_phone',             'value' => $validated['phone']],
                ['key' => 'app_address',           'value' => $validated['address'] ?? ''],
                ['key' => 'currency_symbol',       'value' => '₹'],
                ['key' => 'tax_percentage',        'value' => '5'],
                ['key' => 'min_order_amount',      'value' => (string) ($validated['min_order_amount'] ?? 100)],
                ['key' => 'max_order_amount',      'value' => '0'],
                ['key' => 'min_qty_per_product',   'value' => '1'],
                ['key' => 'max_qty_per_product',   'value' => '0'],
                ['key' => 'delivery_charge',       'value' => '50'],
                ['key' => 'free_delivery_above',   'value' => '500'],
                ['key' => 'whatsapp_number',       'value' => $validated['whatsapp_number'] ?? ''],
                ['key' => 'order_prefix',          'value' => 'ORD'],
                ['key' => 'enable_cod',            'value' => '1'],
                ['key' => 'enable_online_payment', 'value' => '0'],
                ['key' => 'razorpay_key',          'value' => $validated['razorpay_key_id'] ?? ''],
                ['key' => 'razorpay_secret',       'value' => $validated['razorpay_key_secret'] ?? ''],
            ];

            foreach ($defaults as $setting) {
                DB::table('settings')->insert([
                    'store_id' => $storeId,
                    'key'      => $setting['key'],
                    'value'    => $setting['value'],
                ]);
            }

            // 4. Activate subscription if plan selected
            if (!empty($validated['plan_id'])) {
                $plan = DB::table('subscription_plans')->where('id', $validated['plan_id'])->first();
                if ($plan) {
                    $endDate = $plan->duration_months
                        ? now()->addMonths((int) $plan->duration_months)
                        : null;

                    DB::table('subscriptions')->insert([
                        'store_id'       => $storeId,
                        'plan_id'        => $plan->id,
                        'start_date'     => now(),
                        'end_date'       => $endDate,
                        'status'         => 'active',
                        'payment_method' => 'manual',
                        'amount_paid'    => $plan->price,
                        'credits'        => $plan->initial_credits ?? 0,
                        'auto_renew'     => 0,
                        'created_at'     => now(),
                        'updated_at'     => now(),
                    ]);
                }
            }

            // 5. Seed default web settings (About Us, Privacy Policy, etc.) for the new store
            DB::table('web_settings')->insert(WebSettingSeeder::defaultSettings($storeId));

            // 6. Seed default bill templates (80mm, 58mm, A4) for the new store
            DB::table('bill_templates')->insert(BillTemplateSeeder::defaultTemplates($storeId));
        });

        return redirect()->route('admin.stores.index')
            ->with('success', 'Store "' . $validated['name'] . '" created successfully.');
    }

    public function edit(int $id)
    {
        $this->requireSuperAdmin();

        $store = DB::table('stores')->where('id', $id)->first();

        if (!$store) {
            abort(404);
        }

        return Inertia::render('Admin/Stores/Edit', [
            'store' => $store,
        ]);
    }

    public function update(Request $request, int $id)
    {
        $this->requireSuperAdmin();

        $store = DB::table('stores')->where('id', $id)->first();
        if (!$store) {
            abort(404);
        }

        $validated = $request->validate([
            'name'      => 'required|string|max:255',
            'slug'      => 'required|string|max:255|regex:/^[a-z0-9\-]+$/|unique:stores,slug,' . $id,
            'is_active' => 'required|boolean',
        ]);

        DB::table('stores')->where('id', $id)->update([
            'name'       => $validated['name'],
            'slug'       => $validated['slug'],
            'is_active'  => $validated['is_active'] ? 1 : 0,
            'updated_at' => now(),
        ]);

        return redirect()->route('admin.stores.index')
            ->with('success', 'Store updated successfully.');
    }

    public function toggleActive(int $id)
    {
        $this->requireSuperAdmin();

        $store = DB::table('stores')->where('id', $id)->first();
        if (!$store) {
            abort(404);
        }

        DB::table('stores')->where('id', $id)->update([
            'is_active'  => $store->is_active ? 0 : 1,
            'updated_at' => now(),
        ]);

        $status = $store->is_active ? 'deactivated' : 'activated';

        return back()->with('success', "Store {$status} successfully.");
    }
}
