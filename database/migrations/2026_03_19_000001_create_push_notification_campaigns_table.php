<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('push_notification_campaigns', function (Blueprint $table) {
            $table->id();
            $table->string('name', 200);
            $table->string('title', 255);
            $table->text('body');
            $table->string('image_url')->nullable();
            $table->string('target', 20)->default('all'); // all, android, ios, web
            $table->string('status', 20)->default('queued'); // queued, running, completed, failed
            $table->unsignedInteger('total_count')->default(0);
            $table->unsignedInteger('sent_count')->default(0);
            $table->unsignedInteger('failed_count')->default(0);
            $table->timestamps();

            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_notification_campaigns');
    }
};
