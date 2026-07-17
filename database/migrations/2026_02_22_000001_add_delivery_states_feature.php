<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Create delivery_states table
        Schema::create('delivery_states', function (Blueprint $table) {
            $table->id();
            $table->string('state_name', 100)->unique();
            $table->decimal('delivery_charge', 10, 2)->default(0);
            $table->tinyInteger('status')->default(1);
            $table->timestamps();
        });

        // Add state column to addresses table
        Schema::table('addresses', function (Blueprint $table) {
            $table->string('state', 100)->nullable()->after('city');
        });

        // Insert default delivery_mode setting (pincode = existing behavior)
        DB::table('settings')->insertOrIgnore([
            'key'   => 'delivery_mode',
            'value' => 'pincode',
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('delivery_states');

        Schema::table('addresses', function (Blueprint $table) {
            $table->dropColumn('state');
        });

        DB::table('settings')->where('key', 'delivery_mode')->delete();
    }
};
