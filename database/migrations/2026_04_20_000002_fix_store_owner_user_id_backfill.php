<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Correct the owner_user_id backfill so that admin@retaildaddy.com (is_super_admin=true)
     * is never used as a store owner. Replace it with the first real store admin.
     */
    public function up(): void
    {
        // Find the super admin user
        $superAdmin = DB::table('users')
            ->where('is_super_admin', true)
            ->value('id');

        if (! $superAdmin) {
            return; // Nothing to fix
        }

        // For any store whose owner is the super admin, re-assign to the first non-super admin
        $stores = DB::table('stores')
            ->where('owner_user_id', $superAdmin)
            ->pluck('id');

        foreach ($stores as $storeId) {
            $realAdmin = DB::table('users')
                ->where('store_id', $storeId)
                ->where('role', 'admin')
                ->where('is_super_admin', false)
                ->orderBy('id')
                ->value('id');

            if ($realAdmin) {
                DB::table('stores')
                    ->where('id', $storeId)
                    ->update(['owner_user_id' => $realAdmin]);
            } else {
                // No real store admin exists yet (install wizard not completed)
                // Leave as null so it gets set when createAdmin() runs
                DB::table('stores')
                    ->where('id', $storeId)
                    ->update(['owner_user_id' => null]);
            }
        }
    }

    public function down(): void
    {
        // Not reversible in a meaningful way
    }
};
