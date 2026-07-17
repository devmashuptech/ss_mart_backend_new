<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /**
     * POST /retaildaddy/v1/auth/login
     *
     * Admin / staff login using email + password.
     * Returns a Sanctum bearer token on success.
     */
    public function login(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'email'    => 'required|email',
                'password' => 'required|string',
            ]);

            /** @var User|null $user */
            $user = User::where('email', $request->email)
                ->whereNotIn('role', ['customer'])
                ->whereNull('deleted_at')
                ->first();

            if (! $user || ! Hash::check($request->password, $user->password)) {
                throw ValidationException::withMessages([
                    'email' => ['The credentials you entered are incorrect.'],
                ]);
            }

            if (! $user->is_active) {
                return response()->json([
                    'success' => false,
                    'message' => 'Your account has been deactivated. Please contact the administrator.',
                ], 403);
            }

            // Revoke previous RetailDaddy tokens for this device to prevent stale sessions
            $user->tokens()->where('name', 'retaildaddy-device')->delete();

            $token = $user->createToken('retaildaddy-device')->plainTextToken;

            return response()->json([
                'success'    => true,
                'message'    => 'Login successful.',
                'token'      => $token,
                'token_type' => 'Bearer',
                'user'       => $this->formatUser($user),
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * POST /retaildaddy/v1/auth/forgot-password
     *
     * Step 1 of password reset: sends a 6-digit OTP to the admin's email.
     * Body: { email: string }
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'email' => 'required|email',
            ]);

            $user = User::where('email', $request->email)
                ->whereNotIn('role', ['customer'])
                ->whereNull('deleted_at')
                ->first();

            // Always return success to prevent email enumeration
            if (! $user) {
                return response()->json([
                    'success' => true,
                    'message' => 'If that email is registered, an OTP has been sent.',
                ]);
            }

            // Generate a 6-digit OTP
            $otp = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);

            // Store hashed OTP in password_reset_tokens (expires in 15 minutes)
            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                ['token' => Hash::make($otp), 'created_at' => now()]
            );

            // Send OTP via email
            try {
                Mail::send([], [], function ($message) use ($user, $otp) {
                    $message->to($user->email, $user->name)
                        ->subject('RetailDaddy — Password Reset OTP')
                        ->html(
                            '<p>Hello ' . e($user->name) . ',</p>' .
                            '<p>Your password reset OTP is: <strong style="font-size:24px;letter-spacing:4px;">' . $otp . '</strong></p>' .
                            '<p>This OTP is valid for <strong>15 minutes</strong>.</p>' .
                            '<p>If you did not request this, please ignore this email.</p>'
                        );
                });
            } catch (\Throwable) {
                // Email failure should not reveal account existence
            }

            return response()->json([
                'success' => true,
                'message' => 'If that email is registered, an OTP has been sent.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * POST /retaildaddy/v1/auth/reset-password
     *
     * Step 2 of password reset: verifies OTP and sets a new password.
     * Body: { email: string, otp: string, password: string, password_confirmation: string }
     */
    public function resetPassword(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'email'                 => 'required|email',
                'otp'                   => 'required|string|size:6',
                'password'              => 'required|string|min:8|confirmed',
                'password_confirmation' => 'required|string',
            ]);

            $record = DB::table('password_reset_tokens')
                ->where('email', $request->email)
                ->first();

            if (! $record) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid or expired OTP.',
                ], 422);
            }

            // OTP expires after 15 minutes
            $createdAt = \Carbon\Carbon::parse($record->created_at);
            if ($createdAt->diffInMinutes(now()) > 15) {
                DB::table('password_reset_tokens')->where('email', $request->email)->delete();

                return response()->json([
                    'success' => false,
                    'message' => 'The OTP has expired. Please request a new one.',
                ], 422);
            }

            if (! Hash::check($request->otp, $record->token)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid OTP.',
                ], 422);
            }

            $user = User::where('email', $request->email)
                ->whereNotIn('role', ['customer'])
                ->whereNull('deleted_at')
                ->first();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Account not found.',
                ], 404);
            }

            $user->password = Hash::make($request->password);
            $user->save();

            // Clean up the token
            DB::table('password_reset_tokens')->where('email', $request->email)->delete();

            // Revoke all existing tokens to force re-login
            $user->tokens()->where('name', 'retaildaddy-device')->delete();

            return response()->json([
                'success' => true,
                'message' => 'Password has been reset successfully. Please log in.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * GET /retaildaddy/v1/auth/me
     *
     * Returns the currently authenticated user's details.
     */
    public function me(Request $request): JsonResponse
    {
        try {
            /** @var User $user */
            $user = $request->user();

            return response()->json([
                'success' => true,
                'user'    => $this->formatUser($user),
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * POST /retaildaddy/v1/auth/logout
     *
     * Revokes the current device token.
     */
    public function logout(Request $request): JsonResponse
    {
        try {
            $request->user()->currentAccessToken()->delete();

            return response()->json([
                'success' => true,
                'message' => 'Logged out successfully.',
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    // ── Private helpers ─────────────────────────────────────────────────────

    private function formatUser(User $user): array
    {
        return [
            'id'             => $user->id,
            'name'           => $user->name,
            'email'          => $user->email,
            'phone'          => $user->phone,
            'country_code'   => $user->country_code,
            'role'           => $user->role,
            'is_super_admin' => (bool) $user->is_super_admin,
            'is_active'      => (bool) $user->is_active,
            'created_at'     => $user->created_at?->toIso8601String(),
        ];
    }
}
