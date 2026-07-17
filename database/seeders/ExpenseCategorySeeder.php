<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class ExpenseCategorySeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $categories = [
            ['name' => 'Rent',           'description' => 'Office, shop or warehouse rent payments'],
            ['name' => 'Utilities',      'description' => 'Electricity, water, internet and phone bills'],
            ['name' => 'Salaries',       'description' => 'Staff wages and payroll'],
            ['name' => 'Marketing',      'description' => 'Advertising, promotions and social media'],
            ['name' => 'Logistics',      'description' => 'Shipping, delivery and courier charges'],
            ['name' => 'Maintenance',    'description' => 'Equipment repairs and general upkeep'],
            ['name' => 'Office Supplies','description' => 'Stationery, printing and office consumables'],
            ['name' => 'Travel',         'description' => 'Fuel, transport and travel expenses'],
            ['name' => 'Taxes & Fees',   'description' => 'GST, government fees and professional charges'],
            ['name' => 'Insurance',      'description' => 'Business, stock and vehicle insurance'],
            ['name' => 'Software',       'description' => 'Subscriptions, licenses and SaaS tools'],
            ['name' => 'Purchases',      'description' => 'Stock or raw material buying costs'],
            ['name' => 'Packaging',      'description' => 'Boxes, bags and packing materials'],
            ['name' => 'Miscellaneous',  'description' => 'One-off or uncategorized expenses'],
        ];

        foreach ($categories as $cat) {
            \App\Models\ExpenseCategory::firstOrCreate(
                ['store_id' => 1, 'name' => $cat['name']],
                ['store_id' => 1, 'description' => $cat['description'], 'is_active' => true]
            );
        }
    }
}
