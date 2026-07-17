<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Customer ledger: tracks all financial transactions per customer
        Schema::create('customer_ledger', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->string('type'); // sale|sale_return|payment_received|advance|credit_note|adjustment
            $table->string('reference_type')->nullable(); // online_orders|order_returns|etc
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->date('transaction_date');
            $table->decimal('debit', 12, 2)->default(0);   // amount customer owes
            $table->decimal('credit', 12, 2)->default(0);  // amount we owe customer / paid
            $table->decimal('balance', 12, 2)->default(0); // running balance (positive = customer owes us)
            $table->string('description')->nullable();
            $table->string('payment_method')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['user_id', 'transaction_date']);
        });

        // Customer credit notes (issued after returns or adjustments)
        Schema::create('customer_credit_notes', function (Blueprint $table) {
            $table->id();
            $table->string('credit_note_number')->unique();
            $table->foreignId('user_id')->constrained('users')->onDelete('cascade');
            $table->string('reference_type')->nullable();
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->decimal('amount', 12, 2);
            $table->decimal('amount_used', 12, 2)->default(0);
            $table->string('reason')->nullable();
            $table->string('status')->default('active'); // active|used|expired
            $table->date('expires_at')->nullable();
            $table->timestamps();
        });

        // Supplier (party) ledger
        Schema::create('party_ledger', function (Blueprint $table) {
            $table->id();
            $table->foreignId('party_id')->constrained('parties')->onDelete('cascade');
            $table->string('type'); // purchase|purchase_return|payment_made|advance|credit_note|adjustment
            $table->string('reference_type')->nullable();
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->date('transaction_date');
            $table->decimal('debit', 12, 2)->default(0);   // we paid or credit_note from supplier
            $table->decimal('credit', 12, 2)->default(0);  // we owe (purchase)
            $table->decimal('balance', 12, 2)->default(0); // positive = we owe supplier
            $table->string('description')->nullable();
            $table->string('payment_method')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['party_id', 'transaction_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('party_ledger');
        Schema::dropIfExists('customer_credit_notes');
        Schema::dropIfExists('customer_ledger');
    }
};
