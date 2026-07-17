<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            // HSN (Harmonised System of Nomenclature) code for GST compliance.
            // Nullable — not all products may have one set.
            $table->string('hsn_code', 20)->nullable()->after('tax_percentage');
        });
    }

    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->dropColumn('hsn_code');
        });
    }
};
