<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product_features', function (Blueprint $table) {
            $table->string('section')->nullable()->after('product_id');
        });
    }

    public function down(): void
    {
        Schema::table('product_features', function (Blueprint $table) {
            $table->dropColumn('section');
        });
    }
};
