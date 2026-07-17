<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('whatsapp_template_mappings', function (Blueprint $table) {
            // Add nullable user_id — null = super-admin (env-based) mapping
            $table->unsignedBigInteger('user_id')->nullable()->after('id');
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();

            // Drop the old single-column unique index and replace with composite
            $table->dropUnique('whatsapp_template_mappings_trigger_key_unique');
            $table->unique(['user_id', 'trigger_key'], 'wtm_user_trigger_unique');
        });
    }

    public function down(): void
    {
        Schema::table('whatsapp_template_mappings', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->dropUnique('wtm_user_trigger_unique');
            $table->dropColumn('user_id');
            $table->unique('trigger_key');
        });
    }
};
