<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class SuperAdminUserController extends Controller
{
    private function requireSuperAdmin(): void
    {
        $user = auth()->user();
        if (!$user || !$user->is_super_admin) {
            abort(403, 'Super Admin access required.');
        }
    }

    public function index()
    {
        $this->requireSuperAdmin();

        $users = DB::table('users')
            ->where('is_super_admin', 1)
            ->orderByDesc('id')
            ->get(['id', 'name', 'email', 'phone', 'is_active', 'created_at']);

        return Inertia::render('Admin/SuperAdminUsers/Index', [
            'users' => $users,
            'currentUserId' => auth()->id(),
        ]);
    }

    public function create()
    {
        $this->requireSuperAdmin();

        return Inertia::render('Admin/SuperAdminUsers/Create');
    }

    public function store(Request $request)
    {
        $this->requireSuperAdmin();

        $validated = $request->validate([
            'name'                  => 'required|string|max:255',
            'email'                 => 'required|email|max:255|unique:users,email',
            'phone'                 => 'required|string|max:20',
            'password'              => 'required|string|min:8|confirmed',
        ]);

        DB::table('users')->insert([
            'store_id'       => 1, // super admins belong to the root store
            'name'           => $validated['name'],
            'email'          => $validated['email'],
            'phone'          => $validated['phone'],
            'password'       => Hash::make($validated['password']),
            'role'           => 'admin',
            'is_super_admin' => 1,
            'is_active'      => 1,
            'created_at'     => now(),
            'updated_at'     => now(),
        ]);

        return redirect()->route('admin.super-admin-users.index')
            ->with('success', 'Super admin user "' . $validated['name'] . '" created successfully.');
    }

    public function toggleActive(int $id)
    {
        $this->requireSuperAdmin();

        // Prevent deactivating yourself
        if ($id === auth()->id()) {
            return back()->with('error', 'You cannot deactivate your own account.');
        }

        $user = DB::table('users')
            ->where('id', $id)
            ->where('is_super_admin', 1)
            ->first();

        if (!$user) {
            abort(404);
        }

        DB::table('users')->where('id', $id)->update([
            'is_active'  => $user->is_active ? 0 : 1,
            'updated_at' => now(),
        ]);

        $status = $user->is_active ? 'deactivated' : 'activated';

        return back()->with('success', "User {$status} successfully.");
    }

    public function destroy(int $id)
    {
        $this->requireSuperAdmin();

        // Prevent deleting yourself
        if ($id === auth()->id()) {
            return back()->with('error', 'You cannot delete your own account.');
        }

        $user = DB::table('users')
            ->where('id', $id)
            ->where('is_super_admin', 1)
            ->first();

        if (!$user) {
            abort(404);
        }

        DB::table('users')->where('id', $id)->delete();

        return back()->with('success', 'Super admin user deleted.');
    }

    public function edit(int $id)
    {
        $this->requireSuperAdmin();

        $user = DB::table('users')
            ->where('id', $id)
            ->where('is_super_admin', 1)
            ->first(['id', 'name', 'email', 'phone']);

        if (!$user) {
            abort(404);
        }

        return Inertia::render('Admin/SuperAdminUsers/Edit', [
            'user' => $user,
        ]);
    }

    public function update(Request $request, int $id)
    {
        $this->requireSuperAdmin();

        $user = DB::table('users')
            ->where('id', $id)
            ->where('is_super_admin', 1)
            ->first();

        if (!$user) {
            abort(404);
        }

        $validated = $request->validate([
            'name'     => 'required|string|max:255',
            'email'    => 'required|email|max:255|unique:users,email,' . $id,
            'phone'    => 'required|string|max:20',
            'password' => 'nullable|string|min:8|confirmed',
        ]);

        $data = [
            'name'       => $validated['name'],
            'email'      => $validated['email'],
            'phone'      => $validated['phone'],
            'updated_at' => now(),
        ];

        if (!empty($validated['password'])) {
            $data['password'] = Hash::make($validated['password']);
        }

        DB::table('users')->where('id', $id)->update($data);

        return redirect()->route('admin.super-admin-users.index')
            ->with('success', 'Super admin "' . $validated['name'] . '" updated successfully.');
    }
}
