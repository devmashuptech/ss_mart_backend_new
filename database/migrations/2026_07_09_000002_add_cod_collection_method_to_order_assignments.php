<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (! Schema::hasColumn('order_assignments', 'cod_collection_method')) {
                $table->string('cod_collection_method', 16)->nullable()->after('cod_collected_amount');
            }
        });
    }

    public function down(): void
    {
        Schema::table('order_assignments', function (Blueprint $table) {
            if (Schema::hasColumn('order_assignments', 'cod_collection_method')) {
                $table->dropColumn('cod_collection_method');
            }
        });
    }
};
