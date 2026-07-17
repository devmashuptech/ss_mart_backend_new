<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ProductAttributeSeeder extends Seeder
{
    public function run(): void
    {
        $attributes = [
            [
                'name' => 'Size',
                'type' => 'select',
                'values' => ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'],
            ],
            [
                'name' => 'Color',
                'type' => 'color',
                'values' => [
                    ['value' => 'Black',  'color_code' => '#000000'],
                    ['value' => 'White',  'color_code' => '#FFFFFF'],
                    ['value' => 'Red',    'color_code' => '#EF4444'],
                    ['value' => 'Blue',   'color_code' => '#3B82F6'],
                    ['value' => 'Green',  'color_code' => '#22C55E'],
                    ['value' => 'Yellow', 'color_code' => '#EAB308'],
                    ['value' => 'Pink',   'color_code' => '#EC4899'],
                    ['value' => 'Gray',   'color_code' => '#6B7280'],
                    ['value' => 'Navy',   'color_code' => '#1E3A5F'],
                    ['value' => 'Orange', 'color_code' => '#F97316'],
                ],
            ],
            [
                'name' => 'Material',
                'type' => 'select',
                'values' => ['Cotton', 'Polyester', 'Wool', 'Silk', 'Linen', 'Denim', 'Leather', 'Nylon'],
            ],
            [
                'name' => 'Weight',
                'type' => 'select',
                'values' => ['100g', '250g', '500g', '1kg', '2kg', '5kg'],
            ],
            [
                'name' => 'Storage',
                'type' => 'select',
                'values' => ['64GB', '128GB', '256GB', '512GB', '1TB'],
            ],
            [
                'name' => 'RAM',
                'type' => 'select',
                'values' => ['2GB', '4GB', '6GB', '8GB', '12GB', '16GB'],
            ],
        ];

        foreach ($attributes as $attrData) {
            // Upsert attribute
            $existing = DB::table('product_attributes')->where('name', $attrData['name'])->first();

            if ($existing) {
                $attrId = $existing->id;
                DB::table('product_attributes')->where('id', $attrId)->update([
                    'type'       => $attrData['type'],
                    'updated_at' => now(),
                ]);
            } else {
                $attrId = DB::table('product_attributes')->insertGetId([
                    'name'       => $attrData['name'],
                    'type'       => $attrData['type'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            // Upsert values
            foreach ($attrData['values'] as $val) {
                $value      = is_array($val) ? $val['value']      : $val;
                $colorCode  = is_array($val) ? $val['color_code'] : null;

                $existingVal = DB::table('product_attribute_values')
                    ->where('attribute_id', $attrId)
                    ->where('value', $value)
                    ->first();

                if (! $existingVal) {
                    DB::table('product_attribute_values')->insert([
                        'attribute_id' => $attrId,
                        'value'        => $value,
                        'color_code'   => $colorCode,
                    ]);
                }
            }
        }

        $this->command->info('✅ Product attributes seeded: ' . count($attributes) . ' attributes.');
    }
}
