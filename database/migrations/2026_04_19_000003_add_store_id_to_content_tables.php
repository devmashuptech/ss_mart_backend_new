<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Adds store_id to content & delivery tables:
 * banners, time_slots, delivery_pincodes, delivery_states
 */
return new class extends Migration
{
    private array $tables = [
        'banners',
        'time_slots',
        'delivery_pincodes',
        'delivery_states',
    ];

    public function up(): void
    {
        foreach ($this->tables as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->unsignedBigInteger('store_id')->nullable()->after('id');
            });

            DB::table($table)->update(['store_id' => 1]);

            Schema::table($table, function (Blueprint $t) use ($table) {
                $t->unsignedBigInteger('store_id')->nullable(false)->change();
                $t->foreign('store_id')->references('id')->on('stores')->restrictOnDelete();
            });
        }
    }

    public function down(): void
    {
        foreach (array_reverse($this->tables) as $table) {
            Schema::table($table, function (Blueprint $t) {
                $t->dropForeign(['store_id']);
                $t->dropColumn('store_id');
            });
        }
    }
};
