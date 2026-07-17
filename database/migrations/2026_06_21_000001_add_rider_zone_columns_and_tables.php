<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('delivery_pincodes') && ! Schema::hasColumn('delivery_pincodes', 'is_rider_zone')) {
            Schema::table('delivery_pincodes', function (Blueprint $table) {
                $table->boolean('is_rider_zone')->default(false)->after('status');
            });
        }

        if (Schema::hasTable('delivery_states') && ! Schema::hasColumn('delivery_states', 'rider_coverage')) {
            Schema::table('delivery_states', function (Blueprint $table) {
                $table->string('rider_coverage', 20)->default('none')->after('status');
            });
        }

        if (Schema::hasTable('weight_delivery_rates') && ! Schema::hasColumn('weight_delivery_rates', 'is_rider_zone')) {
            Schema::table('weight_delivery_rates', function (Blueprint $table) {
                $table->boolean('is_rider_zone')->default(false)->after('status');
            });
        }

        if (! Schema::hasTable('rider_zone_pincodes')) {
            Schema::create('rider_zone_pincodes', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('store_id');
                $table->string('pincode', 10);
                $table->string('state_name', 100)->nullable();
                $table->string('area_name', 100)->nullable();
                $table->boolean('status')->default(true);
                $table->timestamps();

                $table->unique(['store_id', 'pincode']);
                $table->index(['store_id', 'state_name']);
            });
        }

        // Weight-mode rider zone method (state | pincode | radius)
        $this->seedSetting('rider_zone_method', 'radius');

        // Migrate legacy rider zone flags
        $stores = DB::table('settings')->where('key', 'custom_rider_zone_type')->pluck('value', 'store_id');
        foreach ($stores as $storeId => $zoneType) {
            if ($zoneType === 'pincode') {
                DB::table('delivery_pincodes')
                    ->where('store_id', $storeId)
                    ->where('status', 1)
                    ->update(['is_rider_zone' => 1]);
            } elseif ($zoneType === 'state') {
                DB::table('delivery_states')
                    ->where('store_id', $storeId)
                    ->where('status', 1)
                    ->update(['rider_coverage' => 'full']);
            } elseif ($zoneType === 'radius') {
                DB::table('settings')->updateOrInsert(
                    ['store_id' => $storeId, 'key' => 'rider_zone_method'],
                    ['value' => 'radius']
                );
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('rider_zone_pincodes');

        if (Schema::hasColumn('delivery_pincodes', 'is_rider_zone')) {
            Schema::table('delivery_pincodes', function (Blueprint $table) {
                $table->dropColumn('is_rider_zone');
            });
        }

        if (Schema::hasColumn('delivery_states', 'rider_coverage')) {
            Schema::table('delivery_states', function (Blueprint $table) {
                $table->dropColumn('rider_coverage');
            });
        }

        if (Schema::hasColumn('weight_delivery_rates', 'is_rider_zone')) {
            Schema::table('weight_delivery_rates', function (Blueprint $table) {
                $table->dropColumn('is_rider_zone');
            });
        }

        DB::table('settings')->where('key', 'rider_zone_method')->delete();
    }

    private function seedSetting(string $key, string $value): void
    {
        $storeIds = DB::table('stores')->pluck('id');
        foreach ($storeIds as $storeId) {
            $exists = DB::table('settings')
                ->where('store_id', $storeId)
                ->where('key', $key)
                ->exists();
            if (! $exists) {
                DB::table('settings')->insert([
                    'store_id' => $storeId,
                    'key' => $key,
                    'value' => $value,
                ]);
            }
        }
    }
};
