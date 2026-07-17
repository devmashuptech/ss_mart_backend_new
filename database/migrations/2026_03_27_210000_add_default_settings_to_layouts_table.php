<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('layouts', function (Blueprint $table) {
            $table->json('default_settings')->nullable()->after('settings');
        });
    }

    public function down(): void
    {
        Schema::table('layouts', function (Blueprint $table) {
            $table->dropColumn('default_settings');
        });
    }
};
