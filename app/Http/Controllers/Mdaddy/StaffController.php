<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\DeliveryProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;

class StaffController extends BaseController
{
    private function storeIdForStaff(): int
    {
        return $this->mdaddyStoreId();
    }

    private function ensureDeliveryProfile(int $userId): void
    {
        DeliveryProfile::query()->firstOrCreate(
            ['user_id' => $userId],
            [
                'store_id' => $this->storeIdForStaff(),
                'registration_source' => 'admin',
                'documents_status' => 'missing',
            ],
        );
    }

    /**
     * GET /mdaddy/v1/staff
     * List all staff (role: staff, deliver_boy) for the current store.
     */
    public function index(): JsonResponse
    {
        $this->authorizeMdaddyOwner();

        $users = DB::table('users')
            ->select('id', 'name', 'email', 'phone', 'country_code', 'role', 'is_active', 'employee_id', 'created_at')
            ->where('store_id', $this->storeIdForStaff())
            ->whereIn('role', ['staff', 'deliver_boy'])
            ->where('is_super_admin', 0)
            ->whereNull('deleted_at')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $users,
        ]);
    }

    /**
     * POST /mdaddy/v1/staff
     * Create a new staff member.
     */
    public function store(Request $request): JsonResponse
    {
        $this->authorizeMdaddyOwner();

        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:255', 'unique:users,email'],
            'country_code' => ['nullable', 'string', 'max:10'],
            'role' => ['required', 'in:staff,deliver_boy'],
            'password' => ['required', Password::min(8)],
        ]);

        try {
            $storeId = $this->storeIdForStaff();

            $id = DB::table('users')->insertGetId([
                'name' => $request->name,
                'phone' => $request->phone,
                'email' => $request->email ?? null,
                'country_code' => $request->country_code ?? '+91',
                'role' => $request->role,
                'store_id' => $storeId,
                'password' => Hash::make($request->password),
                'is_active' => 1,
                'is_super_admin' => 0,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            if ($request->role === 'deliver_boy') {
                $this->ensureDeliveryProfile($id);
            }

            return response()->json([
                'success' => true,
                'message' => 'Staff member created successfully.',
                'data' => ['id' => $id],
            ], 201);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->errorInfo[1] === 1062) {
                return response()->json([
                    'success' => false,
                    'message' => 'This phone number is already registered.',
                ], 422);
            }

            return response()->json([
                'success' => false,
                'message' => 'Failed to create staff member.',
            ], 500);
        }
    }

    /**
     * PUT /mdaddy/v1/staff/{id}
     * Update an existing staff member.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $this->authorizeMdaddyOwner();

        $user = DB::table('users')
            ->where('store_id', $this->storeIdForStaff())
            ->whereIn('role', ['staff', 'deliver_boy'])
            ->where('is_super_admin', 0)
            ->whereNull('deleted_at')
            ->where('id', $id)
            ->first();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Staff member not found.'], 404);
        }

        $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:20'],
            'email' => ['nullable', 'email', 'max:255', "unique:users,email,{$id}"],
            'country_code' => ['nullable', 'string', 'max:10'],
            'role' => ['required', 'in:staff,deliver_boy'],
            'password' => ['nullable', Password::min(8)],
        ]);

        try {
            $data = [
                'name' => $request->name,
                'phone' => $request->phone,
                'email' => $request->email ?? null,
                'country_code' => $request->country_code ?? '+91',
                'role' => $request->role,
                'updated_at' => now(),
            ];

            if ($request->filled('password')) {
                $data['password'] = Hash::make($request->password);
            }

            DB::table('users')
                ->where('store_id', $this->storeIdForStaff())
                ->where('id', $id)
                ->update($data);

            if ($request->role === 'deliver_boy') {
                $this->ensureDeliveryProfile($id);
            }

            return response()->json([
                'success' => true,
                'message' => 'Staff member updated successfully.',
            ]);
        } catch (\Illuminate\Database\QueryException $e) {
            if ($e->errorInfo[1] === 1062) {
                return response()->json([
                    'success' => false,
                    'message' => 'This phone number is already registered.',
                ], 422);
            }

            return response()->json([
                'success' => false,
                'message' => 'Failed to update staff member.',
            ], 500);
        }
    }

    /**
     * DELETE /mdaddy/v1/staff/{id}
     * Soft-delete a staff member.
     */
    public function destroy(int $id): JsonResponse
    {
        $this->authorizeMdaddyOwner();

        $affected = DB::table('users')
            ->where('store_id', $this->storeIdForStaff())
            ->whereIn('role', ['staff', 'deliver_boy'])
            ->where('is_super_admin', 0)
            ->whereNull('deleted_at')
            ->where('id', $id)
            ->update(['deleted_at' => now()]);

        if (! $affected) {
            return response()->json(['success' => false, 'message' => 'Staff member not found.'], 404);
        }

        return response()->json(['success' => true, 'message' => 'Staff member removed successfully.']);
    }

    /**
     * POST /mdaddy/v1/staff/{id}/toggle-active
     * Toggle active/inactive status.
     */
    public function toggleActive(int $id): JsonResponse
    {
        $this->authorizeMdaddyOwner();

        $user = DB::table('users')
            ->where('store_id', $this->storeIdForStaff())
            ->whereIn('role', ['staff', 'deliver_boy'])
            ->where('is_super_admin', 0)
            ->whereNull('deleted_at')
            ->where('id', $id)
            ->first();

        if (! $user) {
            return response()->json(['success' => false, 'message' => 'Staff member not found.'], 404);
        }

        $newStatus = $user->is_active ? 0 : 1;

        DB::table('users')
            ->where('store_id', $this->storeIdForStaff())
            ->where('id', $id)
            ->update(['is_active' => $newStatus, 'updated_at' => now()]);

        return response()->json([
            'success' => true,
            'message' => $newStatus ? 'Staff member activated.' : 'Staff member deactivated.',
            'is_active' => (bool) $newStatus,
        ]);
    }
}
