<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('delivery_profiles', function (Blueprint $table) {
            if (! Schema::hasColumn('delivery_profiles', 'profile_photo_url')) {
                $table->string('profile_photo_url')->nullable()->after('vehicle_image_url');
            }
            if (! Schema::hasColumn('delivery_profiles', 'id_card_number')) {
                $table->string('id_card_number', 32)->nullable()->after('profile_photo_url');
            }
            if (! Schema::hasColumn('delivery_profiles', 'id_card_qr_token')) {
                $table->string('id_card_qr_token', 64)->nullable()->unique()->after('id_card_number');
            }
            if (! Schema::hasColumn('delivery_profiles', 'id_card_expires_at')) {
                $table->timestamp('id_card_expires_at')->nullable()->after('id_card_qr_token');
            }
        });
    }

    public function down(): void
    {
        Schema::table('delivery_profiles', function (Blueprint $table) {
            $columns = ['profile_photo_url', 'id_card_number', 'id_card_qr_token', 'id_card_expires_at'];
            foreach ($columns as $column) {
                if (Schema::hasColumn('delivery_profiles', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
