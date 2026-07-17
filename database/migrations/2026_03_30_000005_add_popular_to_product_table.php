<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            if (! Schema::hasColumn('product', 'popular')) {
                $table->unsignedInteger('popular')->nullable()->after('featured');
            }
        });
    }

    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            if (Schema::hasColumn('product', 'popular')) {
                $table->dropColumn('popular');
            }
        });
    }
};
