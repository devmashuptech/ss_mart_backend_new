<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wacampaign_templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 200);           // friendly display name
            $table->string('template_name', 100);  // MSG91 template identifier (snake_case)
            $table->string('language', 20)->default('en');
            $table->string('namespace', 500)->nullable();
            $table->enum('category', ['MARKETING', 'UTILITY', 'AUTHENTICATION'])->default('MARKETING');
            $table->text('body_text');              // body with {{1}} {{2}} placeholders
            $table->unsignedTinyInteger('variable_count')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wacampaign_templates');
    }
};
