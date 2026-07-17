<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class CustomerLedgerSeeder extends Seeder
{
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        DB::table('customer_credit_notes')->truncate();
        DB::table('customer_ledger')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1');

        $userId = DB::table('users')->where('email', 'customer@example.com')->value('id');
        $adminId = DB::table('users')->where('role', 'admin')->value('id');

        if (! $userId) {
            $this->command->warn('CustomerLedgerSeeder: No test customer found — skipping.');
            return;
        }

        // ── Ledger entries (simulates advance payments + wallet top-ups) ──
        $entries = [
            [
                'user_id'          => $userId,
                'type'             => 'advance',
                'reference_type'   => null,
                'reference_id'     => null,
                'transaction_date' => now()->subDays(45)->toDateString(),
                'debit'            => 0.00,
                'credit'           => 500.00,  // customer paid ₹500 in advance
                'balance'          => 500.00,  // they have ₹500 credit (we owe them)
                'description'      => 'Advance payment received — cash',
                'payment_method'   => 'cash',
                'recorded_by'      => $adminId,
                'created_at'       => now()->subDays(45),
                'updated_at'       => now()->subDays(45),
            ],
            [
                'user_id'          => $userId,
                'type'             => 'advance_used',
                'reference_type'   => 'online_order',
                'reference_id'     => 1,
                'transaction_date' => now()->subDays(30)->toDateString(),
                'debit'            => 150.00,  // ₹150 applied to order
                'credit'           => 0.00,
                'balance'          => 350.00,
                'description'      => 'Advance balance applied to order #ORD-001',
                'payment_method'   => 'advance',
                'recorded_by'      => null,
                'created_at'       => now()->subDays(30),
                'updated_at'       => now()->subDays(30),
            ],
            [
                'user_id'          => $userId,
                'type'             => 'credit_note',
                'reference_type'   => 'order_return',
                'reference_id'     => 1,
                'transaction_date' => now()->subDays(20)->toDateString(),
                'debit'            => 0.00,
                'credit'           => 200.00,  // refund credit from a return
                'balance'          => 550.00,
                'description'      => 'Refund credit for returned order #ORD-RET-001',
                'payment_method'   => null,
                'recorded_by'      => $adminId,
                'created_at'       => now()->subDays(20),
                'updated_at'       => now()->subDays(20),
            ],
            [
                'user_id'          => $userId,
                'type'             => 'advance_used',
                'reference_type'   => 'online_order',
                'reference_id'     => 2,
                'transaction_date' => now()->subDays(10)->toDateString(),
                'debit'            => 100.00,
                'credit'           => 0.00,
                'balance'          => 450.00,
                'description'      => 'Advance balance applied to order #ORD-002',
                'payment_method'   => 'advance',
                'recorded_by'      => null,
                'created_at'       => now()->subDays(10),
                'updated_at'       => now()->subDays(10),
            ],
        ];

        DB::table('customer_ledger')->insert($entries);

        // ── Credit Notes ───────────────────────────────────────────────
        DB::table('customer_credit_notes')->insert([
            [
                'credit_note_number' => 'CN-2026-001',
                'user_id'            => $userId,
                'reference_type'     => 'order_return',
                'reference_id'       => 1,
                'amount'             => 200.00,
                'amount_used'        => 0.00,
                'reason'             => 'Refund for returned items — order #ORD-RET-001',
                'status'             => 'active',
                'expires_at'         => now()->addDays(180)->toDateString(),
                'created_at'         => now()->subDays(20),
                'updated_at'         => now()->subDays(20),
            ],
        ]);

        $this->command->info('CustomerLedgerSeeder: 4 ledger entries and 1 credit note seeded for test customer. Final balance: ₹450.');
    }
}
