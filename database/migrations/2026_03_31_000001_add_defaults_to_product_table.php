<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->text('pimg')->default('https://dokcxi4egyjqg.cloudfront.net/web-uploads/1776879315_69e906d35da16.webp')->change();
            $table->dateTime('date')->default(now())->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->text('pimg')->change();
            $table->dateTime('date')->change();
        });
    }
};
