<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class SuperAdminSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Check if super admin already exists
        $existingAdmin = DB::table('users')
            ->where('email', 'admin@retaildaddy.com')
            ->first();

        if ($existingAdmin) {
            // Update existing admin to ensure it's a super admin
            DB::table('users')
                ->where('email', 'admin@retaildaddy.com')
                ->update([
                    'is_super_admin' => true,
                    'is_active' => 1,
                    'country_code' => '+91',
                    'updated_at' => now(),
                ]);

            return;
        }

        // Create new super admin
        DB::table('users')->insert([
            'store_id' => 1,
            'name' => 'Super Admin',
            'country_code' => '+91',
            'phone' => '6282589058',
            'email' => 'admin@retaildaddy.com',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'is_active' => 1,
            'created_at' => now(),
            'updated_at' => now(),
            'is_super_admin' => true,
        ]);
    }
}
