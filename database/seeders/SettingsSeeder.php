<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class SettingsSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $settings = [
            [
                'key' => 'app_name',
                'value' => 'RetailDaddy',
            ],
            [
                'key' => 'app_logo',
                'value' => 'https://dokcxi4egyjqg.cloudfront.net/logos/lLhgFZDLUku2v3AqoBeEnFNIoaAN7SXfDLlJ2OuU.png',
            ],
            [
                'key' => 'app_email',
                'value' => 'support@retaildaddy.com',
            ],
            [
                'key' => 'app_phone',
                'value' => '1234567890',
            ],
            [
                'key' => 'app_address',
                'value' => 'Your City, State',
            ],
            [
                'key' => 'currency_symbol',
                'value' => '₹',
            ],
            [
                'key' => 'tax_percentage',
                'value' => '5',
            ],
            [
                'key' => 'min_order_amount',
                'value' => '100',
            ],
            [
                'key' => 'max_order_amount',
                'value' => '0',
            ],
            [
                'key' => 'min_qty_per_product',
                'value' => '1',
            ],
            [
                'key' => 'max_qty_per_product',
                'value' => '0',
            ],
            [
                'key' => 'delivery_charge',
                'value' => '50',
            ],
            [
                'key' => 'free_delivery_above',
                'value' => '500',
            ],
            [
                'key' => 'whatsapp_number',
                'value' => '6282589058',
            ],
            [
                'key' => 'order_prefix',
                'value' => 'ORD',
            ],
            [
                'key' => 'enable_cod',
                'value' => '1',
            ],
            [
                'key' => 'enable_online_payment',
                'value' => '0',
            ],
            [
                'key' => 'enable_wallet',
                'value' => '0',
            ],
            [
                'key' => 'enable_delivery_tips',
                'value' => '1',
            ],
            [
                'key' => 'delivery_tip_presets',
                'value' => '20,50,100',
            ],
            [
                'key' => 'delivery_tip_min',
                'value' => '10',
            ],
            [
                'key' => 'delivery_tip_max',
                'value' => '500',
            ],
            [
                'key' => 'razorpay_key',
                'value' => 'rzp_test_RKZR7KYImhfBY4',
            ],
            [
                'key' => 'razorpay_secret',
                'value' => 'bwaQrY0LIyWobEXS2AvN9Mbh',
            ],
        ];

        foreach ($settings as $setting) {
            DB::table('settings')->updateOrInsert(
                ['store_id' => 1, 'key' => $setting['key']],
                ['store_id' => 1, 'value' => $setting['value']]
            );
        }
    }
}
