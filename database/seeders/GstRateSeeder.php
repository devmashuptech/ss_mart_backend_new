<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class GstRateSeeder extends Seeder
{
    public function run(): void
    {
        $slabs = [
            ['name' => 'GST 0%',      'rate' => 0],
            ['name' => 'GST 0.25%',  'rate' => 0.25],
            ['name' => 'GST 3%',      'rate' => 3],
            ['name' => 'GST 5%',      'rate' => 5],
            ['name' => 'GST 12%',     'rate' => 12],
            ['name' => 'GST 18%',     'rate' => 18],
            ['name' => 'GST 28%',     'rate' => 28],
            ['name' => 'GST 40%',     'rate' => 40],
        ];

        foreach ($slabs as $slab) {
            // Skip if a row with this rate already exists
            if (DB::table('gst_rates')->where('rate', $slab['rate'])->exists()) {
                continue;
            }

            $cgst = round($slab['rate'] / 2, 4);
            $sgst = $cgst;
            $igst = $slab['rate'];

            DB::table('gst_rates')->insert([
                'name' => $slab['name'],
                'rate' => $slab['rate'],
                'cgst' => $cgst,
                'sgst' => $sgst,
                'igst' => $igst,
                'is_active' => true,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
