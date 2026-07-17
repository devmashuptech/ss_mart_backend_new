<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/**
 * Seeds a second test store (store ID 2) so you can verify the
 * super-admin store-switching feature end-to-end.
 *
 * Run with:
 *   php artisan db:seed --class=TestStore2Seeder
 *
 * It is safe to run multiple times — it skips creation if a store
 * with slug "test-store-2" already exists.
 */
class TestStore2Seeder extends Seeder
{
    public function run(): void
    {
        // ── Guard: skip if already seeded ─────────────────────────────
        $existing = DB::table('stores')->where('slug', 'test-store-2')->first();
        if ($existing) {
            $this->command->warn('TestStore2Seeder: store "test-store-2" already exists — skipping.');
            return;
        }

        // ── 1. Create store ───────────────────────────────────────────
        $storeId = DB::table('stores')->insertGetId([
            'name'               => 'Test Store 2',
            'slug'               => 'test-store-2',
            'tagline'            => 'Your second test store',
            'phone'              => '+91 9000000002',
            'email'              => 'store2@example.com',
            'address'            => '42 Demo Street',
            'city'               => 'Mumbai',
            'state'              => 'Maharashtra',
            'pincode'            => '400001',
            'currency'           => 'INR',
            'timezone'           => 'Asia/Kolkata',
            'language'           => 'en',
            'razorpay_key_id'    => null,
            'razorpay_key_secret' => null,
            'gstin'              => null,
            'state_code'         => '27',
            'supply_type'        => 'B2C',
            'instagram_url'      => null,
            'facebook_url'       => null,
            'youtube_url'        => null,
            'whatsapp_number'    => '9000000002',
            'min_order_amount'   => 100,
            'cod_limit'          => 2000,
            'delivery_radius_km' => 10,
            'is_active'          => 1,
            'created_at'         => now(),
            'updated_at'         => now(),
        ]);

        // ── 2. Create store admin user ────────────────────────────────
        DB::table('users')->insert([
            'store_id'       => $storeId,
            'name'           => 'Store 2 Admin',
            'email'          => 'admin@store2.test',
            'phone'          => '9000000002',
            'password'       => Hash::make('password'),
            'role'           => 'admin',
            'is_active'      => 1,
            'is_super_admin' => 0,
            'created_at'     => now(),
            'updated_at'     => now(),
        ]);

        // ── 3. Seed default settings ──────────────────────────────────
        $settings = [
            ['key' => 'app_name',              'value' => 'Test Store 2'],
            ['key' => 'app_email',             'value' => 'store2@example.com'],
            ['key' => 'app_phone',             'value' => '+91 9000000002'],
            ['key' => 'app_address',           'value' => '42 Demo Street, Mumbai'],
            ['key' => 'currency_symbol',       'value' => '₹'],
            ['key' => 'tax_percentage',        'value' => '5'],
            ['key' => 'min_order_amount',      'value' => '100'],
            ['key' => 'delivery_charge',       'value' => '50'],
            ['key' => 'free_delivery_above',   'value' => '500'],
            ['key' => 'whatsapp_number',       'value' => '9000000002'],
            ['key' => 'order_prefix',          'value' => 'S2'],
            ['key' => 'enable_cod',            'value' => '1'],
            ['key' => 'enable_online_payment', 'value' => '0'],
            ['key' => 'razorpay_key',          'value' => ''],
            ['key' => 'razorpay_secret',       'value' => ''],
        ];

        foreach ($settings as $s) {
            DB::table('settings')->insert([
                'store_id' => $storeId,
                'key'      => $s['key'],
                'value'    => $s['value'],
            ]);
        }

        // ── 4. Seed categories ────────────────────────────────────────
        $catFruits = DB::table('category')->insertGetId([
            'store_id' => $storeId,
            'catname'  => 'Fruits',
            'catimg'   => '',
        ]);

        $catDairy = DB::table('category')->insertGetId([
            'store_id' => $storeId,
            'catname'  => 'Dairy',
            'catimg'   => '',
        ]);

        $catSnacks = DB::table('category')->insertGetId([
            'store_id' => $storeId,
            'catname'  => 'Snacks',
            'catimg'   => '',
        ]);

        // ── 5. Seed sample products ───────────────────────────────────
        $products = [
            // Fruits
            [
                'store_id' => $storeId,
                'pname'    => 'Fresh Mango (Store 2)',
                'sname'    => 'mango-store2',
                'cid'      => $catFruits,
                'pprice'   => 120,
                'sprice'   => 99,
                'status'   => 1,
                'stock'    => 50,
                'unit'     => 'kg',
                'discount' => 18,
            ],
            [
                'store_id' => $storeId,
                'pname'    => 'Banana Bunch (Store 2)',
                'sname'    => 'banana-store2',
                'cid'      => $catFruits,
                'pprice'   => 60,
                'sprice'   => 50,
                'status'   => 1,
                'stock'    => 100,
                'unit'     => 'dozen',
                'discount' => 17,
            ],
            // Dairy
            [
                'store_id' => $storeId,
                'pname'    => 'Full Cream Milk (Store 2)',
                'sname'    => 'milk-store2',
                'cid'      => $catDairy,
                'pprice'   => 60,
                'sprice'   => 58,
                'status'   => 1,
                'stock'    => 200,
                'unit'     => 'litre',
                'discount' => 3,
            ],
            [
                'store_id' => $storeId,
                'pname'    => 'Paneer 200g (Store 2)',
                'sname'    => 'paneer-store2',
                'cid'      => $catDairy,
                'pprice'   => 90,
                'sprice'   => 85,
                'status'   => 1,
                'stock'    => 30,
                'unit'     => 'pcs',
                'discount' => 6,
            ],
            // Snacks
            [
                'store_id' => $storeId,
                'pname'    => 'Potato Chips (Store 2)',
                'sname'    => 'chips-store2',
                'cid'      => $catSnacks,
                'pprice'   => 30,
                'sprice'   => 28,
                'status'   => 1,
                'stock'    => 150,
                'unit'     => 'pcs',
                'discount' => 7,
            ],
            [
                'store_id' => $storeId,
                'pname'    => 'Roasted Peanuts (Store 2)',
                'sname'    => 'peanuts-store2',
                'cid'      => $catSnacks,
                'pprice'   => 80,
                'sprice'   => 75,
                'status'   => 1,
                'stock'    => 80,
                'unit'     => '250g',
                'discount' => 6,
            ],
        ];

        foreach ($products as $p) {
            DB::table('product')->insert(array_merge([
                'sid'          => null,
                'brand_id'     => null,
                'psdesc'       => null,
                'pgms'         => 0,
                'shipping_weight_grams' => 0,
                'pimg'         => '',
                'prel'         => null,
                'date'         => now()->toDateString(),
                'is_weight_based' => 0,
                'weight_unit'  => null,
                'price_per_unit' => null,
                'tax_percentage' => 5,
                'hsn_code'     => null,
                'featured'     => 0,
                'popular'      => 0,
                'view_count'   => 0,
                'sales_count'  => 0,
                'popularity_score' => 0,
                'last_popularity_update' => now(),
                'Barcode'      => null,
                'sku'          => null,
                'created_at'   => now(),
                'updated_at'   => now(),
            ], $p));
        }

        $this->command->info("TestStore2Seeder: store ID {$storeId} created with 3 categories and 6 products.");
        $this->command->line('  Admin login: admin@store2.test / password');
    }
}
