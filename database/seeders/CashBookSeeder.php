<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CashBookSeeder extends Seeder
{
    public function run(): void
    {
        // Skip if already seeded
        if (DB::table('cash_book')->count() > 0) {
            $this->command->info('CashBookSeeder: already has data, skipping.');
            return;
        }

        $adminId = DB::table('users')->where('role', 'admin')->value('id') ?? 1;
        $now = now();

        $entries = [
            // ── March 1 ──────────────────────────────────────────────────────
            ['entry_date' => '2026-03-01', 'account' => 'cash',  'type' => 'inflow',  'category' => 'sale',             'amount' => 3200.00, 'description' => 'Walk-in customer sales', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-01', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' => 1450.50, 'description' => 'Online order #1001 payment', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-01', 'account' => 'cash',  'type' => 'outflow', 'category' => 'expense',          'amount' =>  850.00, 'description' => 'Shop rent advance', 'payment_method' => 'cash'],

            // ── March 3 ──────────────────────────────────────────────────────
            ['entry_date' => '2026-03-03', 'account' => 'bank',  'type' => 'inflow',  'category' => 'sale',             'amount' => 12500.00, 'description' => 'Bulk order payment - Mashuptech', 'payment_method' => 'bank_transfer'],
            ['entry_date' => '2026-03-03', 'account' => 'cash',  'type' => 'inflow',  'category' => 'sale',             'amount' =>  2800.00, 'description' => 'Counter sales', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-03', 'account' => 'bank',  'type' => 'outflow', 'category' => 'purchase_payment', 'amount' =>  6500.00, 'description' => 'Supplier payment - inventory restock', 'payment_method' => 'bank_transfer'],

            // ── March 5 ──────────────────────────────────────────────────────
            ['entry_date' => '2026-03-05', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' => 980.00, 'description' => 'Online order #1028 payment', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-05', 'account' => 'cash',  'type' => 'outflow', 'category' => 'expense',          'amount' => 350.00, 'description' => 'Staff refreshments & misc', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-05', 'account' => 'upi',   'type' => 'outflow', 'category' => 'expense',          'amount' => 499.00, 'description' => 'Monthly software subscription', 'payment_method' => 'upi'],

            // ── March 7 ──────────────────────────────────────────────────────
            ['entry_date' => '2026-03-07', 'account' => 'cash',  'type' => 'inflow',  'category' => 'advance',          'amount' => 5000.00, 'description' => 'Advance from customer - wedding order', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-07', 'account' => 'bank',  'type' => 'inflow',  'category' => 'sale',             'amount' => 8750.00, 'description' => 'Govt. tender payment received', 'payment_method' => 'neft'],

            // ── March 10 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-10', 'account' => 'cash',  'type' => 'inflow',  'category' => 'sale',             'amount' => 4100.00, 'description' => 'Counter sales', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-10', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' => 3250.00, 'description' => 'App orders - morning batch', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-10', 'account' => 'cash',  'type' => 'outflow', 'category' => 'expense',          'amount' =>  900.00, 'description' => 'Electricity bill', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-10', 'account' => 'bank',  'type' => 'outflow', 'category' => 'purchase_payment', 'amount' => 4200.00, 'description' => 'Purchase payment - vegetables supplier', 'payment_method' => 'bank_transfer'],

            // ── March 12 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-12', 'account' => 'bank',  'type' => 'inflow',  'category' => 'sale',             'amount' =>  6800.00, 'description' => 'Corporate order payment', 'payment_method' => 'rtgs'],
            ['entry_date' => '2026-03-12', 'account' => 'upi',   'type' => 'outflow', 'category' => 'expense',          'amount' =>  1200.00, 'description' => 'Packaging materials purchase', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-12', 'account' => 'cash',  'type' => 'inflow',  'category' => 'refund',           'amount' =>   250.00, 'description' => 'Excess payment refund from supplier', 'payment_method' => 'cash'],

            // ── March 15 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-15', 'account' => 'bank',  'type' => 'outflow', 'category' => 'expense',          'amount' => 15000.00, 'description' => 'Staff salaries - March first half', 'payment_method' => 'bank_transfer'],
            ['entry_date' => '2026-03-15', 'account' => 'cash',  'type' => 'inflow',  'category' => 'sale',             'amount' =>  3600.00, 'description' => 'Walk-in sales', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-15', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' =>  2100.00, 'description' => 'App orders', 'payment_method' => 'upi'],

            // ── March 18 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-18', 'account' => 'cash',  'type' => 'inflow',  'category' => 'sale',             'amount' => 5500.00, 'description' => 'Counter sales - weekend batch', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-18', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' => 4300.00, 'description' => 'Online orders', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-18', 'account' => 'cash',  'type' => 'outflow', 'category' => 'expense',          'amount' =>  650.00, 'description' => 'Shop cleaning & maintenance', 'payment_method' => 'cash'],

            // ── March 20 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-20', 'account' => 'bank',  'type' => 'inflow',  'category' => 'advance',          'amount' => 10000.00, 'description' => 'Dealer advance for bulk order', 'payment_method' => 'bank_transfer'],
            ['entry_date' => '2026-03-20', 'account' => 'bank',  'type' => 'outflow', 'category' => 'purchase_payment', 'amount' =>  7800.00, 'description' => 'Wholesale purchase payment', 'payment_method' => 'bank_transfer'],
            ['entry_date' => '2026-03-20', 'account' => 'upi',   'type' => 'outflow', 'category' => 'other',            'amount' =>   300.00, 'description' => 'Delivery charges reimbursement', 'payment_method' => 'upi'],

            // ── March 22 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-22', 'account' => 'cash',  'type' => 'inflow',  'category' => 'sale',             'amount' => 2900.00, 'description' => 'Counter sales', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-22', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' => 1850.00, 'description' => 'App orders - afternoon', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-22', 'account' => 'cash',  'type' => 'outflow', 'category' => 'expense',          'amount' =>  480.00, 'description' => 'Transport & logistics', 'payment_method' => 'cash'],

            // ── March 25 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-25', 'account' => 'bank',  'type' => 'inflow',  'category' => 'sale',             'amount' =>  9200.00, 'description' => 'Monthly standing order - Bluechip Pvt Ltd', 'payment_method' => 'neft'],
            ['entry_date' => '2026-03-25', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' =>  3400.00, 'description' => 'Online orders', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-25', 'account' => 'bank',  'type' => 'outflow', 'category' => 'expense',          'amount' =>  2500.00, 'description' => 'GST payment March quarter', 'payment_method' => 'bank_transfer'],
            ['entry_date' => '2026-03-25', 'account' => 'cash',  'type' => 'outflow', 'category' => 'expense',          'amount' =>   750.00, 'description' => 'Office supplies & stationery', 'payment_method' => 'cash'],

            // ── March 28 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-28', 'account' => 'cash',  'type' => 'inflow',  'category' => 'sale',             'amount' => 4800.00, 'description' => 'Weekend counter sales', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-28', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' => 5100.00, 'description' => 'App orders - weekend surge', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-28', 'account' => 'bank',  'type' => 'outflow', 'category' => 'purchase_payment', 'amount' => 9500.00, 'description' => 'Month-end supplier settlement', 'payment_method' => 'bank_transfer'],
            ['entry_date' => '2026-03-28', 'account' => 'cash',  'type' => 'outflow', 'category' => 'refund',           'amount' =>  320.00, 'description' => 'Customer refund - returned items', 'payment_method' => 'cash'],

            // ── March 30 ─────────────────────────────────────────────────────
            ['entry_date' => '2026-03-30', 'account' => 'cash',  'type' => 'inflow',  'category' => 'sale',             'amount' => 3750.00, 'description' => 'Today counter sales', 'payment_method' => 'cash'],
            ['entry_date' => '2026-03-30', 'account' => 'upi',   'type' => 'inflow',  'category' => 'sale',             'amount' => 2200.00, 'description' => 'Today app orders', 'payment_method' => 'upi'],
            ['entry_date' => '2026-03-30', 'account' => 'bank',  'type' => 'inflow',  'category' => 'sale',             'amount' => 7600.00, 'description' => 'Today bank transfers received', 'payment_method' => 'bank_transfer'],
        ];

        $rows = array_map(fn($e) => array_merge($e, [
            'reference_type' => null,
            'reference_id'   => null,
            'recorded_by'    => $adminId,
            'created_at'     => $now,
            'updated_at'     => $now,
        ]), $entries);

        DB::table('cash_book')->insert($rows);

        $this->command->info('CashBookSeeder: inserted ' . count($rows) . ' entries.');
    }
}
