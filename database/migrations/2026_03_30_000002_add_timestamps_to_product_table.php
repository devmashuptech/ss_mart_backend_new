<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            if (! Schema::hasColumn('product', 'created_at')) {
                $table->timestamp('created_at')->useCurrent()->after('Barcode');
            }
            if (! Schema::hasColumn('product', 'updated_at')) {
                $table->timestamp('updated_at')->useCurrent()->useCurrentOnUpdate()->after('created_at');
            }
        });

        // Back-fill existing rows using the existing `date` column where available
        DB::statement('UPDATE `product` SET created_at = `date`, updated_at = `date` WHERE created_at IS NULL');
    }

    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $cols = [];
            if (Schema::hasColumn('product', 'updated_at')) {
                $cols[] = 'updated_at';
            }
            if (Schema::hasColumn('product', 'created_at')) {
                $cols[] = 'created_at';
            }
            if ($cols) {
                $table->dropColumn($cols);
            }
        });
    }
};
