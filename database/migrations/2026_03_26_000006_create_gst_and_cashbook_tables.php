<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // GST tax rate presets (e.g. 5%, 12%, 18%, 28%)
        Schema::create('gst_rates', function (Blueprint $table) {
            $table->id();
            $table->string('name');                          // e.g. "GST 18%"
            $table->decimal('rate', 5, 2);                  // total rate e.g. 18.00
            $table->decimal('cgst', 5, 2)->default(0);      // Central GST (half of rate for intrastate)
            $table->decimal('sgst', 5, 2)->default(0);      // State GST
            $table->decimal('igst', 5, 2)->default(0);      // Integrated GST (for interstate)
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // GST applied on purchase invoices (B2B)
        Schema::create('purchase_gst_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('purchase_id')->constrained('purchases')->onDelete('cascade');
            $table->foreignId('purchase_item_id')->constrained('purchase_items')->onDelete('cascade');
            $table->string('supply_type')->default('intrastate'); // intrastate|interstate
            $table->decimal('taxable_amount', 12, 2);
            $table->decimal('cgst_rate', 5, 2)->default(0);
            $table->decimal('cgst_amount', 10, 2)->default(0);
            $table->decimal('sgst_rate', 5, 2)->default(0);
            $table->decimal('sgst_amount', 10, 2)->default(0);
            $table->decimal('igst_rate', 5, 2)->default(0);
            $table->decimal('igst_amount', 10, 2)->default(0);
            $table->decimal('total_tax', 10, 2)->default(0);
            $table->timestamps();
        });

        // Cash book entries (cash/bank inflow & outflow)
        Schema::create('cash_book', function (Blueprint $table) {
            $table->id();
            $table->date('entry_date');
            $table->string('account')->default('cash'); // cash|bank|upi
            $table->string('type'); // inflow|outflow
            $table->string('category'); // sale|purchase_payment|expense|advance|refund|other
            $table->string('reference_type')->nullable();
            $table->unsignedBigInteger('reference_id')->nullable();
            $table->decimal('amount', 12, 2);
            $table->string('description')->nullable();
            $table->string('payment_method')->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['entry_date', 'account']);
        });

        // Add GST columns to online_orders for sales-side GST
        Schema::table('online_orders', function (Blueprint $table) {
            $table->decimal('cgst_amount', 10, 2)->default(0)->after('total_amount');
            $table->decimal('sgst_amount', 10, 2)->default(0)->after('cgst_amount');
            $table->decimal('igst_amount', 10, 2)->default(0)->after('sgst_amount');
            $table->string('supply_type')->default('intrastate')->after('igst_amount');
            $table->string('customer_gstin')->nullable()->after('supply_type');
        });
    }

    public function down(): void
    {
        Schema::table('online_orders', function (Blueprint $table) {
            $table->dropColumn(['cgst_amount', 'sgst_amount', 'igst_amount', 'supply_type', 'customer_gstin']);
        });
        Schema::dropIfExists('cash_book');
        Schema::dropIfExists('purchase_gst_entries');
        Schema::dropIfExists('gst_rates');
    }
};
