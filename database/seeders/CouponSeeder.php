<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CouponSeeder extends Seeder
{
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        DB::table('coupons')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1');

        $adminId = DB::table('users')->where('role', 'admin')->value('id');

        DB::table('coupons')->insert([
            // 1. Flat discount
            [
                'code'            => 'FLAT50',
                'name'            => 'Flat ₹50 Off',
                'description'     => 'Get ₹50 off on any order',
                'type'            => 'flat',
                'value'           => 50.00,
                'max_discount'    => null,
                'min_order_value' => 200.00,
                'buy_quantity'    => null,
                'get_quantity'    => null,
                'get_product_id'  => null,
                'first_order_only'=> false,
                'usage_limit'     => 100,
                'per_user_limit'  => 1,
                'used_count'      => 0,
                'starts_at'       => now(),
                'expires_at'      => now()->addDays(30),
                'is_active'       => true,
                'created_by'      => $adminId,
                'created_at'      => now(),
                'updated_at'      => now(),
            ],
            // 2. Percentage discount with cap
            [
                'code'            => 'SAVE20',
                'name'            => '20% Off (Max ₹200)',
                'description'     => '20% discount on orders above ₹500',
                'type'            => 'percent',
                'value'           => 20.00,
                'max_discount'    => 200.00,
                'min_order_value' => 500.00,
                'buy_quantity'    => null,
                'get_quantity'    => null,
                'get_product_id'  => null,
                'first_order_only'=> false,
                'usage_limit'     => 200,
                'per_user_limit'  => 2,
                'used_count'      => 0,
                'starts_at'       => now(),
                'expires_at'      => now()->addDays(60),
                'is_active'       => true,
                'created_by'      => $adminId,
                'created_at'      => now(),
                'updated_at'      => now(),
            ],
            // 3. Free shipping
            [
                'code'            => 'FREESHIP',
                'name'            => 'Free Shipping',
                'description'     => 'Free delivery on any order',
                'type'            => 'free_shipping',
                'value'           => 0.00,
                'max_discount'    => null,
                'min_order_value' => 300.00,
                'buy_quantity'    => null,
                'get_quantity'    => null,
                'get_product_id'  => null,
                'first_order_only'=> false,
                'usage_limit'     => null,
                'per_user_limit'  => null,
                'used_count'      => 0,
                'starts_at'       => now(),
                'expires_at'      => now()->addDays(90),
                'is_active'       => true,
                'created_by'      => $adminId,
                'created_at'      => now(),
                'updated_at'      => now(),
            ],
            // 4. First order coupon
            [
                'code'            => 'WELCOME100',
                'name'            => 'Welcome Offer — ₹100 Off',
                'description'     => 'Exclusive ₹100 off for first-time customers',
                'type'            => 'flat',
                'value'           => 100.00,
                'max_discount'    => null,
                'min_order_value' => 400.00,
                'buy_quantity'    => null,
                'get_quantity'    => null,
                'get_product_id'  => null,
                'first_order_only'=> true,
                'usage_limit'     => null,
                'per_user_limit'  => 1,
                'used_count'      => 0,
                'starts_at'       => now(),
                'expires_at'      => now()->addYear(),
                'is_active'       => true,
                'created_by'      => $adminId,
                'created_at'      => now(),
                'updated_at'      => now(),
            ],
            // 5. High-value order discount
            [
                'code'            => 'BIG10',
                'name'            => '10% Off on Orders ₹1000+',
                'description'     => 'Extra 10% off for large orders',
                'type'            => 'percent',
                'value'           => 10.00,
                'max_discount'    => 500.00,
                'min_order_value' => 1000.00,
                'buy_quantity'    => null,
                'get_quantity'    => null,
                'get_product_id'  => null,
                'first_order_only'=> false,
                'usage_limit'     => null,
                'per_user_limit'  => null,
                'used_count'      => 0,
                'starts_at'       => now(),
                'expires_at'      => now()->addMonths(3),
                'is_active'       => true,
                'created_by'      => $adminId,
                'created_at'      => now(),
                'updated_at'      => now(),
            ],
            // 6. Expired coupon (for testing expiry validation)
            [
                'code'            => 'EXPIRED',
                'name'            => 'Expired Coupon (Test)',
                'description'     => 'This coupon is intentionally expired for testing',
                'type'            => 'flat',
                'value'           => 50.00,
                'max_discount'    => null,
                'min_order_value' => null,
                'buy_quantity'    => null,
                'get_quantity'    => null,
                'get_product_id'  => null,
                'first_order_only'=> false,
                'usage_limit'     => 10,
                'per_user_limit'  => 1,
                'used_count'      => 0,
                'starts_at'       => now()->subDays(30),
                'expires_at'      => now()->subDays(1),
                'is_active'       => true,
                'created_by'      => $adminId,
                'created_at'      => now()->subDays(30),
                'updated_at'      => now()->subDays(30),
            ],
            // 7. Inactive coupon (for testing is_active validation)
            [
                'code'            => 'INACTIVE',
                'name'            => 'Inactive Coupon (Test)',
                'description'     => 'This coupon is disabled for testing',
                'type'            => 'flat',
                'value'           => 75.00,
                'max_discount'    => null,
                'min_order_value' => null,
                'buy_quantity'    => null,
                'get_quantity'    => null,
                'get_product_id'  => null,
                'first_order_only'=> false,
                'usage_limit'     => null,
                'per_user_limit'  => null,
                'used_count'      => 0,
                'starts_at'       => now(),
                'expires_at'      => now()->addYear(),
                'is_active'       => false,
                'created_by'      => $adminId,
                'created_at'      => now(),
                'updated_at'      => now(),
            ],
        ]);

        $this->command->info('CouponSeeder: 7 coupons seeded (flat, percent, free_shipping, first_order, high_value, expired, inactive).');
    }
}
