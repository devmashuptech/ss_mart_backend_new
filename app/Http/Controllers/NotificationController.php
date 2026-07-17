<?php

namespace App\Http\Controllers;

use App\Services\FirebaseService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class NotificationController extends Controller
{
    protected FirebaseService $firebase;

    public function __construct(FirebaseService $firebase)
    {
        $this->firebase = $firebase;
    }

    /**
     * Register FCM token (works for both logged-in and guest users)
     */
    public function registerToken(Request $request)
    {
        $validated = $request->validate([
            'token' => 'required|string',
            'device_type' => 'nullable|string|max:50',
            'device_name' => 'nullable|string|max:100',
            'browser' => 'nullable|string|max:50',
        ]);

        // Try to authenticate using Sanctum if token is provided
        // This allows the route to work for both guests and authenticated users
        $userId = null;
        if ($request->bearerToken()) {
            $user = Auth::guard('sanctum')->user();
            $userId = $user?->id;
        }

        $result = $this->firebase->registerToken(
            $validated['token'],
            $userId, // Can be null for guests
            [
                'device_type' => $validated['device_type'] ?? 'web',
                'device_name' => $validated['device_name'] ?? null,
                'browser' => $validated['browser'] ?? null,
                'ip_address' => $request->ip(),
            ]
        );

        if ($result) {
            return response()->json([
                'success' => true,
                'message' => 'Token registered successfully',
                'user_type' => $userId ? 'authenticated' : 'guest',
                'user_id' => $userId, // Return user_id for debugging
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Failed to register token',
        ], 500);
    }

    /**
     * Unregister FCM token
     */
    public function unregisterToken(Request $request)
    {
        $validated = $request->validate([
            'token' => 'required|string',
        ]);

        $result = $this->firebase->unregisterToken($validated['token']);

        if ($result) {
            return response()->json([
                'success' => true,
                'message' => 'Token unregistered successfully',
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Failed to unregister token',
        ], 500);
    }

    /**
     * Send test notification
     */
    public function sendTest(Request $request)
    {
        if (! Auth::user() || ! Auth::user()->is_admin) {
            return response()->json([
                'success' => false,
                'message' => 'Unauthorized',
            ], 403);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:100',
            'body' => 'required|string|max:255',
            'user_id' => 'nullable|integer|exists:users,id',
        ]);

        if (isset($validated['user_id'])) {
            $result = $this->firebase->sendToUser(
                $validated['user_id'],
                $validated['title'],
                $validated['body']
            );
        } else {
            $result = $this->firebase->sendToUser(
                Auth::id(),
                $validated['title'],
                $validated['body']
            );
        }

        return response()->json([
            'success' => true,
            'message' => 'Notification sent',
            'result' => $result,
        ]);
    }

    /**
     * Get user's registered devices
     */
    public function getUserDevices()
    {
        $devices = DB::table('fcm_tokens')
            ->where('user_id', Auth::id())
            ->orderBy('last_used_at', 'desc')
            ->get(['id', 'device_type', 'device_name', 'browser', 'is_active', 'last_used_at', 'created_at']);

        return response()->json([
            'success' => true,
            'devices' => $devices,
        ]);
    }

    /**
     * Remove a device
     */
    public function removeDevice(Request $request, $id)
    {
        $device = DB::table('fcm_tokens')
            ->where('id', $id)
            ->where('user_id', Auth::id())
            ->first();

        if (! $device) {
            return response()->json([
                'success' => false,
                'message' => 'Device not found',
            ], 404);
        }

        DB::table('fcm_tokens')->where('id', $id)->delete();

        return response()->json([
            'success' => true,
            'message' => 'Device removed successfully',
        ]);
    }

    /**
     * Register/Update FCM token for authenticated users only
     * This route requires Sanctum authentication
     */
    public function registerAuthenticatedToken(Request $request)
    {
        $validated = $request->validate([
            'token' => 'required|string',
            'device_type' => 'nullable|string|max:50',
            'device_name' => 'nullable|string|max:100',
            'browser' => 'nullable|string|max:50',
        ]);

        $userId = Auth::id();

        if (!$userId) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated',
            ], 401);
        }

        $result = $this->firebase->registerToken(
            $validated['token'],
            $userId,
            [
                'device_type' => $validated['device_type'] ?? 'mobile',
                'device_name' => $validated['device_name'] ?? null,
                'browser' => $validated['browser'] ?? null,
                'ip_address' => $request->ip(),
            ]
        );

        if ($result) {
            return response()->json([
                'success' => true,
                'message' => 'Token registered successfully',
                'user_id' => $userId,
            ]);
        }

        return response()->json([
            'success' => false,
            'message' => 'Failed to register token',
        ], 500);
    }
}
