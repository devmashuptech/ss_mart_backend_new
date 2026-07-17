<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class CustomerSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::table('users')->updateOrInsert(
            ['email' => 'customer@example.com'],
            [
                'store_id' => 1,
                'name' => 'Test Customer',
                'country_code' => '+91',
                'phone' => '1234567890',
                'password' => Hash::make('password'),
                'role' => 'customer',
                'is_active' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]
        );
    }
}
