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
        Schema::create('product', function (Blueprint $table) {
            $table->id();
            $table->text('pname');
            $table->text('sname');
            $table->integer('cid');
            $table->integer('sid');
            $table->text('psdesc');
            $table->text('pgms');
            $table->text('pprice');
            $table->text('sprice');
            $table->integer('status');
            $table->text('stock');
            $table->text('pimg');
            $table->text('prel')->nullable();
            $table->dateTime('date');
            $table->integer('discount')->default(0);
            $table->integer('popular')->default(0);
            $table->string('Barcode', 255);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('product');
    }
};
