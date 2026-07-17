<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->text('sname')->nullable()->change();
            $table->integer('sid')->nullable()->change();
            $table->text('psdesc')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('product', function (Blueprint $table) {
            $table->text('sname')->nullable(false)->change();
            $table->integer('sid')->nullable(false)->change();
            $table->text('psdesc')->nullable(false)->change();
        });
    }
};
