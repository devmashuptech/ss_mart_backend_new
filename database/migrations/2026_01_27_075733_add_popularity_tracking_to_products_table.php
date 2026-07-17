<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->integer('view_count')->default(0)->after('popular');
            $table->integer('sales_count')->default(0)->after('view_count');
            $table->decimal('popularity_score', 8, 2)->default(0)->after('sales_count');
            $table->timestamp('last_popularity_update')->nullable()->after('popularity_score');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->dropColumn(['view_count', 'sales_count', 'popularity_score', 'last_popularity_update']);
        });
    }
};
