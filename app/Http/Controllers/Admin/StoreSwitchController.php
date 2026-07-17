<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StoreSwitchController extends Controller
{
    public function switch(Request $request)
    {
        $user = auth()->user();
        if (!$user || !$user->is_super_admin) {
            abort(403, 'Super Admin access required.');
        }

        $validated = $request->validate([
            'store_id' => 'required|integer|exists:stores,id',
        ]);

        $store = DB::table('stores')->where('id', $validated['store_id'])->first(['id', 'name']);

        $request->session()->put('super_admin_store_id', (int) $validated['store_id']);

        // Persist to DB so API clients (Flutter app) with no session also see the right store.
        DB::table('users')->where('id', $user->id)->update(['store_id' => (int) $validated['store_id']]);

        return back()->with('success', 'Now managing: ' . $store->name);
    }

    public function clear(Request $request)
    {
        $user = auth()->user();
        if (!$user || !$user->is_super_admin) {
            abort(403, 'Super Admin access required.');
        }

        $request->session()->forget('super_admin_store_id');

        // Reset DB store_id back to the platform default.
        DB::table('users')->where('id', $user->id)->update(['store_id' => (int) config('store.active_store_id', 1)]);

        return back()->with('success', 'Returned to default store.');
    }
}
