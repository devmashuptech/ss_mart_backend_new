<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            // Nullable so existing stores without a known owner don't break
            $table->unsignedBigInteger('owner_user_id')->nullable()->after('id');
            $table->index('owner_user_id');
        });

        // Backfill: assign the first non-super-admin user as owner of store 1.
        // Excludes admin@retaildaddy.com (is_super_admin=true) — that account owns the platform,
        // not the store. The real store owner is the admin created via the install wizard.
        $adminId = DB::table('users')
            ->where('role', 'admin')
            ->where('is_super_admin', false)
            ->orderBy('id')
            ->value('id');

        if ($adminId) {
            DB::table('stores')->where('id', 1)->update(['owner_user_id' => $adminId]);
        }
    }

    public function down(): void
    {
        Schema::table('stores', function (Blueprint $table) {
            $table->dropIndex(['owner_user_id']);
            $table->dropColumn('owner_user_id');
        });
    }
};
