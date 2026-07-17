<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('online_order_items', function (Blueprint $table) {
            $table->unsignedBigInteger('deal_id')->nullable()->after('tax_amount')->comment('Active deal applied at purchase time');
            $table->decimal('original_price', 10, 2)->nullable()->after('deal_id')->comment('sprice before deal discount');
        });
    }

    public function down(): void
    {
        Schema::table('online_order_items', function (Blueprint $table) {
            $table->dropColumn(['deal_id', 'original_price']);
        });
    }
};
