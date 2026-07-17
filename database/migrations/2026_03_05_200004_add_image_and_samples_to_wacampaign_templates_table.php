<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wacampaign_templates', function (Blueprint $table) {
            // Header image URL (optional) – used as the media header of the WhatsApp template
            $table->string('header_image_url', 2048)->nullable()->after('body_text');
            // Sample values for each {{n}} placeholder, stored as JSON {"1":"John","2":"ORDER123"}
            // Required by MSG91 when submitting templates for approval
            $table->json('variable_samples')->nullable()->after('header_image_url');
        });
    }

    public function down(): void
    {
        Schema::table('wacampaign_templates', function (Blueprint $table) {
            $table->dropColumn(['header_image_url', 'variable_samples']);
        });
    }
};
