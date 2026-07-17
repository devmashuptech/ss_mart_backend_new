<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('layout_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('layout_layout_category', function (Blueprint $table) {
            $table->unsignedBigInteger('layout_id');
            $table->unsignedBigInteger('layout_category_id');
            $table->primary(['layout_id', 'layout_category_id']);
            $table->foreign('layout_id')->references('id')->on('layouts')->onDelete('cascade');
            $table->foreign('layout_category_id')->references('id')->on('layout_categories')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('layout_layout_category');
        Schema::dropIfExists('layout_categories');
    }
};
