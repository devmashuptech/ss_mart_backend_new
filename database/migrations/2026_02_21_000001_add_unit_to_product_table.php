<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            // Stores the unit label for pgms (e.g. "g", "kg", "L", "pcs")
            // pgms now holds only the numeric value (e.g. "500")
            $table->string('unit', 20)->nullable()->default('g')->after('pgms');
        });
    }

    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->dropColumn('unit');
        });
    }
};
