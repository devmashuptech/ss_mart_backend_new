<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class BannerSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $banners = [
            [
                'store_id' => 1,
                'image' => 'https://dokcxi4egyjqg.cloudfront.net/gallery/1776663785_69e5bce9368d4.jpeg',
                'title' => 'Pet Supplies',
                'link' => '/products?filter=pet-supplies',
                'status' => 1,
                'created_at' => now(),
            ],
            [
                'store_id' => 1,
                'image' => 'https://dokcxi4egyjqg.cloudfront.net/gallery/1776663775_69e5bcdf4d5b2.jpeg',
                'title' => 'Fashion',
                'link' => '/products?filter=fashion',
                'status' => 1,
                'created_at' => now(),
            ],
            [
                'store_id' => 1,
                'image' => 'https://dokcxi4egyjqg.cloudfront.net/gallery/1776663763_69e5bcd3b8d2b.jpeg',
                'title' => 'Groceries',
                'link' => '/products?filter=groceries',
                'status' => 1,
                'created_at' => now(),
            ],
            [
                'store_id' => 1,
                'image' => 'https://dokcxi4egyjqg.cloudfront.net/gallery/1776663750_69e5bcc6c5068.jpeg',
                'title' => 'Electronics',
                'link' => '/products?filter=electronics',
                'status' => 1,
                'created_at' => now(),
            ],
        ];

        // Only seed if no banners exist for this store yet
        if (DB::table('banners')->where('store_id', 1)->doesntExist()) {
            DB::table('banners')->insert($banners);
        }
    }
}
