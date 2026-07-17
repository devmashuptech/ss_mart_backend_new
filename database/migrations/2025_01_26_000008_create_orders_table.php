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
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->text('oid');
            $table->integer('uid');
            $table->text('pname');
            $table->text('pid');
            $table->text('ptype');
            $table->text('pprice');
            $table->text('ddate');
            $table->text('timesloat');
            $table->date('order_date');
            $table->text('status');
            $table->text('qty');
            $table->float('total');
            $table->integer('rate')->default(0);
            $table->text('p_method')->nullable();
            $table->integer('rid')->default(0);
            $table->integer('a_status')->default(0);
            $table->longText('photo')->nullable();
            $table->longText('s_photo')->nullable();
            $table->string('r_status', 200)->default('Not Assigned');
            $table->text('pickup')->nullable();
            $table->integer('tax')->default(0);
            $table->integer('address_id')->default(0);
            $table->text('tid')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
