<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Adds store_id to the settings key-value table so each store
 * has its own isolated configuration.
 *
 * Before: unique(key)
 * After:  unique(store_id, key)
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->unsignedBigInteger('store_id')->nullable()->after('id');
        });

        // Backfill all existing rows to store 1
        DB::table('settings')->update(['store_id' => 1]);

        Schema::table('settings', function (Blueprint $table) {
            // Make non-nullable now that all rows have a value
            $table->unsignedBigInteger('store_id')->nullable(false)->change();

            // Replace the old per-key unique constraint with a per-store-per-key one
            $table->dropUnique(['key']);
            $table->unique(['store_id', 'key'], 'settings_store_id_key_unique');

            // FK — restrict delete so you can't accidentally drop a store with settings
            $table->foreign('store_id')->references('id')->on('stores')->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropForeign(['store_id']);
            $table->dropUnique('settings_store_id_key_unique');
            $table->dropColumn('store_id');
        });

        // Restore the original unique index on key
        Schema::table('settings', function (Blueprint $table) {
            $table->unique('key');
        });
    }
};
