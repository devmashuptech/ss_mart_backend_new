<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class BrandSeeder extends Seeder
{
    public function run(): void
    {
        $brands = [
            [
                'name' => 'Samsung',
                'slug' => 'samsung',
                'description' => 'Global leader in electronics, appliances and mobile devices.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'Apple',
                'slug' => 'apple',
                'description' => 'Premium consumer electronics, software and services.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'Nike',
                'slug' => 'nike',
                'description' => 'Sportswear, footwear and accessories for athletes.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'Adidas',
                'slug' => 'adidas',
                'description' => 'Sports clothing, footwear and accessories.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'Sony',
                'slug' => 'sony',
                'description' => 'Electronics, gaming consoles, audio and entertainment.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'LG',
                'slug' => 'lg',
                'description' => 'Home appliances, TVs and consumer electronics.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'Amul',
                'slug' => 'amul',
                'description' => 'India\'s largest dairy brand — milk, butter, cheese and more.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'Nestlé',
                'slug' => 'nestle',
                'description' => 'Food and beverage products including dairy, snacks and nutrition.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'Puma',
                'slug' => 'puma',
                'description' => 'Sports and lifestyle brand for footwear and apparel.',
                'logo' => null,
                'status' => 1,
            ],
            [
                'name' => 'Philips',
                'slug' => 'philips',
                'description' => 'Healthcare, personal care and home appliances.',
                'logo' => null,
                'status' => 1,
            ],
        ];

        foreach ($brands as $brand) {
            DB::table('brands')->updateOrInsert(
                ['slug' => $brand['slug']],
                array_merge($brand, [
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }

        $this->command->info('✅ Brands seeded: '.count($brands).' brands.');
    }
}
