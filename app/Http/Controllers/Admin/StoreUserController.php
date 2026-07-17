<?php

namespace App\Http\Controllers\Admin;

use App\Models\DeliveryProfile;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

class StoreUserController extends Controller
{
    /**
     * Display the store users list (roles: admin, deliver_boy).
     */
    public function index(Request $request)
    {
        $storeId = $this->storeId();

        $query = DB::table('users')
            ->select(
                'id',
                'name',
                'email',
                'phone',
                'country_code',
                'role',
                'is_active',
                'phone_verified_at',
                'email_verified_at',
                'created_at',
                'updated_at'
            )
            ->where('store_id', $storeId)
            ->whereIn('role', ['admin', 'deliver_boy'])
            ->where('is_super_admin', 0)
            ->whereNull('deleted_at');

        // Search
        if ($request->search) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', '%' . $search . '%')
                  ->orWhere('email', 'like', '%' . $search . '%')
                  ->orWhere('phone', 'like', '%' . $search . '%');
            });
        }

        // Role filter
        if ($request->role && in_array($request->role, ['admin', 'deliver_boy'])) {
            $query->where('role', $request->role);
        }

        // Status filter
        if ($request->status) {
            if ($request->status === 'active') {
                $query->where('is_active', 1);
            } elseif ($request->status === 'inactive') {
                $query->where('is_active', 0);
            }
        }

        // Sorting
        $sortBy    = in_array($request->sort_by, ['id', 'name', 'email', 'role', 'created_at']) ? $request->sort_by : 'created_at';
        $sortOrder = $request->sort_order === 'asc' ? 'asc' : 'desc';
        $query->orderBy($sortBy, $sortOrder);

        // Pagination
        $perPage = (int) ($request->per_page ?? 10);
        $users   = $query->paginate($perPage)->appends($request->all());

        // Stats
        $total      = DB::table('users')->where('store_id', $storeId)->whereIn('role', ['admin', 'deliver_boy'])->where('is_super_admin', 0)->whereNull('deleted_at')->count();
        $admins     = DB::table('users')->where('store_id', $storeId)->where('role', 'admin')->where('is_super_admin', 0)->whereNull('deleted_at')->count();
        $deliverBoys = DB::table('users')->where('store_id', $storeId)->where('role', 'deliver_boy')->where('is_super_admin', 0)->whereNull('deleted_at')->count();

        return Inertia::render('Admin/StoreUsers/Index', [
            'users' => [
                'data'         => collect($users->items())->toArray(),
                'current_page' => $users->currentPage(),
                'last_page'    => $users->lastPage(),
                'per_page'     => $users->perPage(),
                'total'        => $users->total(),
                'from'         => $users->firstItem(),
                'to'           => $users->lastItem(),
            ],
            'stats' => [
                'total'       => $total,
                'admins'      => $admins,
                'deliver_boys' => $deliverBoys,
            ],
        ]);
    }

    /**
     * Create a new store user.
     */
    public function store(Request $request)
    {
        $request->validate([
            'name'     => ['required', 'string', 'max:255'],
            'email'    => ['nullable', 'email', 'max:255', 'unique:users,email'],
            'phone'    => ['required', 'string', 'max:20'],
            'country_code' => ['required', 'string', 'max:10'],
            'role'     => ['required', 'in:admin,deliver_boy'],
            'password' => ['required', Password::min(8)],
        ]);

        try {
            $id = DB::table('users')->insertGetId([
                'name'         => $request->name,
                'email'        => $request->email,
                'phone'        => $request->phone,
                'country_code' => $request->country_code,
                'role'         => $request->role,
                'store_id'     => $this->storeId(),
                'password'     => Hash::make($request->password),
                'is_active'    => 1,
                'created_at'   => now(),
                'updated_at'   => now(),
            ]);

            if ($request->role === 'deliver_boy') {
                DeliveryProfile::create([
                    'user_id' => $id,
                    'store_id' => $this->storeId(),
                    'registration_source' => 'admin',
                    'documents_status' => 'missing',
                ]);
            }

            return response()->json([
                'type'    => 'success',
                'message' => 'User created successfully',
                'data'    => ['id' => $id],
            ]);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->errorInfo[1] === 1062) {
                return response()->json([
                    'type'    => 'error',
                    'message' => 'This phone number is already registered to another user.',
                    'data'    => null,
                ], 422);
            }
            return response()->json([
                'type'    => 'error',
                'message' => 'Failed to create user.',
                'data'    => null,
            ], 500);
        }
    }

    /**
     * Update an existing store user.
     */
    public function update(Request $request, $id)
    {
        $user = DB::table('users')
            ->where('store_id', $this->storeId())
            ->whereIn('role', ['admin', 'deliver_boy'])
            ->where('is_super_admin', 0)
            ->whereNull('deleted_at')
            ->where('id', $id)
            ->first();

        if (! $user) {
            return response()->json(['type' => 'error', 'message' => 'User not found', 'data' => null], 404);
        }

        $request->validate([
            'name'     => ['required', 'string', 'max:255'],
            'email'    => ['nullable', 'email', 'max:255', "unique:users,email,{$id}"],
            'phone'    => ['required', 'string', 'max:20'],
            'country_code' => ['required', 'string', 'max:10'],
            'role'     => ['required', 'in:admin,deliver_boy'],
            'password' => ['nullable', Password::min(8)],
        ]);

        try {
            $data = [
                'name'         => $request->name,
                'email'        => $request->email,
                'phone'        => $request->phone,
                'country_code' => $request->country_code,
                'role'         => $request->role,
                'updated_at'   => now(),
            ];

            if ($request->filled('password')) {
                $data['password'] = Hash::make($request->password);
            }

            DB::table('users')->where('store_id', $this->storeId())->where('id', $id)->update($data);

            return response()->json([
                'type'    => 'success',
                'message' => 'User updated successfully',
                'data'    => null,
            ]);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->errorInfo[1] === 1062) {
                return response()->json([
                    'type'    => 'error',
                    'message' => 'This phone number is already registered to another user.',
                    'data'    => null,
                ], 422);
            }
            return response()->json([
                'type'    => 'error',
                'message' => 'Failed to update user.',
                'data'    => null,
            ], 500);
        }
    }

    /**
     * Soft-delete a store user.
     */
    public function destroy($id)
    {
        try {
            DB::table('users')
                ->where('store_id', $this->storeId())
                ->where('id', $id)
                ->whereIn('role', ['admin', 'deliver_boy'])
                ->where('is_super_admin', 0)
                ->update(['deleted_at' => now()]);

            return response()->json([
                'type'    => 'success',
                'message' => 'User deleted successfully',
                'data'    => null,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type'    => 'error',
                'message' => 'Failed to delete user',
                'data'    => null,
            ], 500);
        }
    }

    /**
     * Activate a store user.
     */
    public function activate($id)
    {
        try {
            DB::table('users')
                ->where('store_id', $this->storeId())
                ->where('id', $id)
                ->whereIn('role', ['admin', 'deliver_boy'])
                ->where('is_super_admin', 0)
                ->update(['is_active' => 1]);

            return response()->json([
                'type'    => 'success',
                'message' => 'User activated successfully',
                'data'    => null,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type'    => 'error',
                'message' => 'Failed to activate user',
                'data'    => null,
            ], 500);
        }
    }

    /**
     * Deactivate a store user.
     */
    public function deactivate($id)
    {
        try {
            DB::table('users')
                ->where('store_id', $this->storeId())
                ->where('id', $id)
                ->whereIn('role', ['admin', 'deliver_boy'])
                ->where('is_super_admin', 0)
                ->update(['is_active' => 0]);

            return response()->json([
                'type'    => 'success',
                'message' => 'User deactivated successfully',
                'data'    => null,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type'    => 'error',
                'message' => 'Failed to deactivate user',
                'data'    => null,
            ], 500);
        }
    }
}
