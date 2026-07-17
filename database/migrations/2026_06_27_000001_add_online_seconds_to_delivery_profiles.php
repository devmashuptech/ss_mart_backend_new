<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('delivery_profiles', function (Blueprint $table) {
            $table->unsignedInteger('online_seconds_today')->default(0)->after('last_offline_at');
            $table->date('online_seconds_date')->nullable()->after('online_seconds_today');
        });
    }

    public function down(): void
    {
        Schema::table('delivery_profiles', function (Blueprint $table) {
            $table->dropColumn(['online_seconds_today', 'online_seconds_date']);
        });
    }
};
