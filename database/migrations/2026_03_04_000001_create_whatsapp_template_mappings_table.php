<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('whatsapp_template_mappings', function (Blueprint $table) {
            $table->id();
            // One row per trigger key (order_placed, delivered, etc.)
            $table->string('trigger_key', 60)->unique();
            // The MSG91 template name to send for this trigger
            $table->string('template_name', 100);
            // Language code e.g. "en", "hi"
            $table->string('language', 20)->default('en');
            // JSON: [{"position":1,"variable_key":"customer_name"}, ...]
            $table->json('variable_mappings')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('whatsapp_template_mappings');
    }
};
