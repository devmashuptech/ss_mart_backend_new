<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wacampaign_templates', function (Blueprint $table) {
            // Stores the MSG91/Meta approval state: APPROVED, PENDING, REJECTED, PAUSED, etc.
            $table->string('approval_status', 30)->nullable()->default(null)->after('variable_count');
            $table->timestamp('status_synced_at')->nullable()->default(null)->after('approval_status');
            $table->text('rejection_reason')->nullable()->default(null)->after('status_synced_at');
        });
    }

    public function down(): void
    {
        Schema::table('wacampaign_templates', function (Blueprint $table) {
            $table->dropColumn(['approval_status', 'status_synced_at', 'rejection_reason']);
        });
    }
};
