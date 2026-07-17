<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('web_settings', function (Blueprint $table) {
            $table->dropUnique('web_settings_key_unique');
            $table->dropUnique('web_settings_slug_unique');
            $table->unique(['store_id', 'key'],  'web_settings_store_key_unique');
            $table->unique(['store_id', 'slug'], 'web_settings_store_slug_unique');
        });
    }

    public function down(): void
    {
        Schema::table('web_settings', function (Blueprint $table) {
            $table->dropUnique('web_settings_store_key_unique');
            $table->dropUnique('web_settings_store_slug_unique');
            $table->unique('key',  'web_settings_key_unique');
            $table->unique('slug', 'web_settings_slug_unique');
        });
    }
};
