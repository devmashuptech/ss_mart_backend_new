<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("ALTER TABLE credit_transactions MODIFY COLUMN service_type ENUM(
            'otp',
            'whatsapp',
            'ai_image',
            'ai_bill_scan',
            'subscription',
            'topup'
        ) NULL");
    }

    public function down(): void
    {
        DB::statement("ALTER TABLE credit_transactions MODIFY COLUMN service_type ENUM(
            'otp',
            'whatsapp',
            'ai_image',
            'subscription',
            'topup'
        ) NULL");
    }
};
