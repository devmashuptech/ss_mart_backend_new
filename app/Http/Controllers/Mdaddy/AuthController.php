<?php

namespace App\Http\Controllers\Mdaddy;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Models\Store;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Models\User;
use App\Services\MSG91Service;
use App\Services\SubscriptionModuleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    protected MSG91Service $msg91;

    public function __construct(MSG91Service $msg91)
    {
        $this->msg91 = $msg91;
    }

    /**
     * MDaddy handheld app — employee login.
     *
     * POST /mdaddy/auth/login
     * Body: { phone: string, password: string }
     *
     * Returns a Sanctum token, full user details, and store subscription status.
     */
    public function login(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'phone' => 'sometimes|string',
                'email' => 'sometimes|email|string',
                'country_code' => 'sometimes|string|max:5',
                'password' => 'required|string',
            ]);

            if (empty($request->phone) && empty($request->email)) {
                throw ValidationException::withMessages([
                    'phone' => ['Please provide either a phone number or email address.'],
                ]);
            }

            /** @var User|null $user */
            $user = ! empty($request->email)
                ? User::where('email', $request->email)
                    ->whereNotIn('role', ['customer'])
                    ->first()
                : User::where('phone', $request->phone)
                    ->whereNotIn('role', ['customer'])
                    ->first();

            if (! $user || ! Hash::check($request->password, $user->password)) {
                throw ValidationException::withMessages([
                    'phone' => ['The credentials you entered are incorrect.'],
                ]);
            }

            if (! $user->is_active) {
                return response()->json([
                    'success' => false,
                    'message' => 'Your account has been deactivated. Please contact the store administrator.',
                ], 403);
            }

            // ── Subscription check ─────────────────────────────────────────────
            $subscription = Subscription::whereIn('status', ['trial', 'active'])
                ->latest()
                ->first();

            $isSubscribed = false;
            $subscriptionInfo = null;

            if ($subscription) {
                $isSubscribed = $subscription->isActive() || $subscription->isTrial();
                $subscriptionInfo = [
                    'status' => $subscription->status,
                    'plan' => $subscription->plan?->name,
                    'expires_at' => $subscription->end_date?->toDateString(),
                    'is_lifetime' => $subscription->isLifetime(),
                    'days_left' => $subscription->isLifetime() ? null : $subscription->daysRemaining(),
                ];
            }

            // Revoke all previous MDaddy tokens for this user to prevent stale sessions
            $user->tokens()->where('name', 'mdaddy-device')->delete();

            $token = $user->createToken('mdaddy-device')->plainTextToken;

            return response()->json([
                'success' => true,
                'message' => 'Login successful.',
                'token' => $token,
                'token_type' => 'Bearer',
                'is_subscribed' => $isSubscribed,
                'subscription' => $subscriptionInfo,
                'delivery_partner_enabled' => SubscriptionModuleService::isDeliveryPartnerEnabled(),
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'role' => $user->role,
                    'employee_id' => $user->employee_id,
                    'is_super_admin' => (bool) $user->is_super_admin,
                ],
            ], 200);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * Logout — revoke the current MDaddy device token.
     *
     * POST /mdaddy/auth/logout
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

    /**
     * Refresh subscription & user details (called periodically by the app).
     *
     * GET /mdaddy/auth/me
     */
    public function me(Request $request): JsonResponse
    {
        try {
            /** @var User $user */
            $user = $request->user();

            $subscription = Subscription::whereIn('status', ['trial', 'active'])->latest()->first();

            $isSubscribed = false;
            $subscriptionInfo = null;

            if ($subscription) {
                $isSubscribed = $subscription->isActive() || $subscription->isTrial();
                $subscriptionInfo = [
                    'status' => $subscription->status,
                    'plan' => $subscription->plan?->name,
                    'expires_at' => $subscription->end_date?->toDateString(),
                    'is_lifetime' => $subscription->isLifetime(),
                    'days_left' => $subscription->isLifetime() ? null : $subscription->daysRemaining(),
                ];
            }

            return response()->json([
                'success' => true,
                'is_subscribed' => $isSubscribed,
                'subscription' => $subscriptionInfo,
                'delivery_partner_enabled' => SubscriptionModuleService::isDeliveryPartnerEnabled(),
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'role' => $user->role,
                    'employee_id' => $user->employee_id,
                    'is_super_admin' => (bool) $user->is_super_admin,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * Send a WhatsApp OTP to a phone number before registration.
     *
     * POST /mdaddy/v1/auth/register/send-otp   (public)
     * Body: { phone: string }
     */
    public function sendRegistrationOtp(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'phone' => 'required|string|max:20',
                'country_code' => 'sometimes|string|max:5',
            ]);

            $phone = preg_replace('/[^0-9]/', '', $request->phone);

            // Check if phone is already registered as a user
            if (User::where('phone', $request->phone)->exists()) {
                return response()->json([
                    'success' => false,
                    'message' => 'This phone number is already registered. Please log in instead.',
                    'errors' => ['phone' => ['This phone number is already registered.']],
                ], 422);
            }

            $otp = (string) random_int(100000, 999999);
            $countryCode = ltrim($request->input('country_code', '+91'), '+');
            Cache::put('reg_otp:'.$request->phone, ['otp' => $otp, 'country_code' => $countryCode], now()->addMinutes(10));

            $mobile = $countryCode.preg_replace('/[^0-9]/', '', $request->phone);
            $result = $this->msg91->sendWhatsAppOTP($mobile, $otp);

            if (! $result['success']) {
                return response()->json([
                    'success' => false,
                    'message' => 'Failed to send OTP. Please try again later.',
                ], 500);
            }

            return response()->json([
                'success' => true,
                'message' => 'OTP sent to your WhatsApp number.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * Verify OTP before completing registration.
     *
     * POST /mdaddy/v1/auth/register/verify-otp   (public)
     * Body: { phone: string, otp: string }
     */
    public function verifyRegistrationOtp(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'phone' => 'required|string|max:20',
                'country_code' => 'sometimes|string|max:5',
                'otp' => 'required|string|size:6',
            ]);

            $cacheKey = 'reg_otp:'.$request->phone;
            $cached = Cache::get($cacheKey);
            $cachedOtp = is_array($cached) ? $cached['otp'] : $cached;

            if (! $cachedOtp || $cachedOtp !== $request->otp) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid or expired OTP.',
                    'errors' => ['otp' => ['The OTP you entered is incorrect or has expired.']],
                ], 422);
            }

            $countryCode = is_array($cached) ? '+'.$cached['country_code'] : '+91';

            // Mark OTP as verified with country_code; register() will consume it
            Cache::put('reg_otp_verified:'.$request->phone, ['verified' => true, 'country_code' => $countryCode], now()->addMinutes(15));
            Cache::forget($cacheKey);

            return response()->json([
                'success' => true,
                'message' => 'OTP verified. You may now complete registration.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * Register a new store + admin user.
     *
     * POST /mdaddy/v1/auth/register
     * Body: user fields + store fields (OTP must be verified first via register/verify-otp)
     */
    public function register(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                // User
                'name' => 'required|string|max:191',
                'email' => 'required|email|max:191|unique:users,email',
                'phone' => 'required|string|max:20|unique:users,phone',
                'password' => 'required|string|min:8|confirmed',
                'country_code' => 'sometimes|string|max:5',
                // Store
                'store_name' => 'required|string|max:191',
                'store_phone' => 'nullable|string|max:20',
                'store_email' => 'nullable|email|max:191',
                'store_address' => 'nullable|string|max:500',
                'store_city' => 'nullable|string|max:100',
                'store_state' => 'nullable|string|max:100',
                'store_pincode' => 'nullable|string|max:20',
                'store_gstin' => 'nullable|string|max:20',
                'store_currency' => 'nullable|string|max:10',
                'store_country_code' => 'sometimes|string|max:5',
            ]);

            // Ensure OTP was verified via register/verify-otp
            $verifiedKey = 'reg_otp_verified:'.$validated['phone'];
            $verifiedData = Cache::get($verifiedKey);
            if (! $verifiedData) {
                return response()->json([
                    'success' => false,
                    'message' => 'Phone number has not been OTP verified. Please complete verification first.',
                    'errors' => ['phone' => ['OTP verification required before registration.']],
                ], 422);
            }
            $countryCode = is_array($verifiedData) ? $verifiedData['country_code'] : '+91';
            Cache::forget($verifiedKey);

            DB::beginTransaction();

            // Build a unique employee_id for the admin
            $baseId = 'ADM'.strtoupper(substr(preg_replace('/[^a-z0-9]/i', '', $validated['name']), 0, 4));
            $employeeId = $baseId;
            $suffix = 1;
            while (User::where('employee_id', $employeeId)->exists()) {
                $employeeId = $baseId.$suffix++;
            }

            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'country_code' => $countryCode,
                'phone' => $validated['phone'],
                'password' => Hash::make($validated['password']),
                'role' => 'admin',
                'employee_id' => $employeeId,
                'is_active' => true,
            ]);

            // Build a unique slug from the store name
            $baseSlug = Str::slug($validated['store_name']);
            $slug = $baseSlug;
            $n = 1;
            while (Store::where('slug', $slug)->exists()) {
                $slug = $baseSlug.'-'.$n++;
            }

            $store = Store::create([
                'owner_user_id' => $user->id,
                'name' => $validated['store_name'],
                'slug' => $slug,
                'phone' => $validated['store_phone'] ?? null,
                'store_country_code' => $validated['store_country_code'] ?? null,
                'email' => $validated['store_email'] ?? null,
                'address' => $validated['store_address'] ?? null,
                'city' => $validated['store_city'] ?? null,
                'state' => $validated['store_state'] ?? null,
                'pincode' => $validated['store_pincode'] ?? null,
                'gstin' => $validated['store_gstin'] ?? null,
                'currency' => $validated['store_currency'] ?? 'INR',
                'timezone' => 'Asia/Kolkata',
                'is_active' => true,
            ]);

            // Link user to the newly created store
            $user->store_id = $store->id;
            $user->save();

            // Auto-subscribe new store to the monthly plan (plan ID 1)
            $plan = SubscriptionPlan::find(1);
            $subscription = null;
            if ($plan) {
                $endDate = $plan->isLifetime()
                    ? now()->addYears(100)
                    : now()->addMonths($plan->duration_months);

                $subscription = Subscription::create([
                    'store_id' => $store->id,
                    'plan_id' => $plan->id,
                    'start_date' => now(),
                    'end_date' => $endDate,
                    'status' => 'active',
                    'payment_method' => 'FREE',
                    'amount_paid' => 0,
                    'credits' => $plan->initial_credits ?? 0,
                    'auto_renew' => false,
                ]);
            }

            DB::commit();

            $token = $user->createToken('mdaddy-device')->plainTextToken;

            $subscriptionInfo = $subscription && $plan ? [
                'status' => $subscription->status,
                'plan' => $plan->name,
                'expires_at' => $subscription->end_date?->toDateString(),
                'is_lifetime' => $plan->isLifetime(),
                'days_left' => $plan->isLifetime() ? null : $subscription->daysRemaining(),
            ] : null;

            return response()->json([
                'success' => true,
                'message' => 'Registration successful.',
                'token' => $token,
                'token_type' => 'Bearer',
                'is_subscribed' => (bool) $subscription,
                'subscription' => $subscriptionInfo,
                'delivery_partner_enabled' => SubscriptionModuleService::isDeliveryPartnerEnabled(),
                'store' => [
                    'id' => $store->id,
                    'name' => $store->name,
                    'slug' => $store->slug,
                ],
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'role' => $user->role,
                    'employee_id' => $user->employee_id,
                    'is_super_admin' => false,
                ],
            ], 201);

        } catch (ValidationException $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Registration failed. Please try again.',
            ], 500);
        }
    }

    /**
     * Send an SMS OTP to the user's registered phone number for password reset.
     *
     * POST /mdaddy/v1/auth/forgot-password   (public)
     * Body: { phone: string }
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'phone' => 'sometimes|string',
                'email' => 'sometimes|email|string',
                'country_code' => 'sometimes|string|max:5',
            ]);

            if (empty($request->phone) && empty($request->email)) {
                throw ValidationException::withMessages([
                    'phone' => ['Please provide either a phone number or email address.'],
                ]);
            }

            $user = ! empty($request->email)
                ? User::where('email', $request->email)
                    ->whereNotIn('role', ['customer'])
                    ->first()
                : User::where('phone', $request->phone)
                    ->whereNotIn('role', ['customer'])
                    ->first();

            if (! $user) {
                // Deliberately vague to avoid enumeration
                return response()->json([
                    'success' => true,
                    'message' => 'If this account is registered, an OTP has been sent.',
                    'phone' => null,
                    'country_code' => null,
                ]);
            }

            // Build MSG91-compatible mobile: strip leading + from country_code + phone
            $countryCode = ltrim($user->country_code ?? '+91', '+');
            $mobile = $countryCode.preg_replace('/[^0-9]/', '', $user->phone);

            $otp = (string) random_int(100000, 999999);
            Cache::put('pwd_reset_otp:'.$user->phone, $otp, now()->addMinutes(10));

            $result = $this->msg91->sendWhatsAppOTP($mobile, $otp);

            if (! $result['success']) {
                return response()->json([
                    'success' => false,
                    'message' => 'Failed to send OTP. Please try again later.',
                ], 500);
            }

            return response()->json([
                'success' => true,
                'message' => 'OTP sent to your registered WhatsApp number.',
                'phone' => $user->phone,
                'country_code' => $user->country_code ?? '+91',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * Reset password by verifying the SMS OTP sent to the user's phone.
     *
     * POST /mdaddy/v1/auth/reset-password   (public)
     * Body: { phone, otp, password, password_confirmation }
     */
    public function resetPassword(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'phone' => 'required|string',
                'otp' => 'required|string|size:6',
                'password' => 'required|string|min:8|confirmed',
                'country_code' => 'sometimes|string|max:5',
            ]);

            $user = User::where('phone', $request->phone)
                ->whereNotIn('role', ['customer'])
                ->first();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'No account found with this phone number.',
                ], 422);
            }

            $cacheKey = 'pwd_reset_otp:'.$request->phone;
            $cachedOtp = Cache::get($cacheKey);

            if (! $cachedOtp || $cachedOtp !== $request->otp) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid or expired OTP.',
                    'errors' => ['otp' => ['The OTP you entered is incorrect or has expired.']],
                ], 422);
            }

            Cache::forget($cacheKey);

            $user->forceFill([
                'password' => Hash::make($request->password),
                'remember_token' => Str::random(60),
            ])->save();

            // Revoke all MDaddy tokens so existing sessions must re-login
            $user->tokens()->where('name', 'mdaddy-device')->delete();

            return response()->json([
                'success' => true,
                'message' => 'Password reset successfully. Please log in with your new password.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * Change password for the currently authenticated user.
     *
     * POST /mdaddy/v1/auth/change-password   (protected)
     * Body: { current_password, password, password_confirmation }
     */
    public function changePassword(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'current_password' => 'required|string',
                'password' => 'required|string|min:8|confirmed|different:current_password',
            ]);

            /** @var User $user */
            $user = $request->user();

            if (! Hash::check($request->current_password, $user->password)) {
                return response()->json([
                    'success' => false,
                    'message' => 'The current password you entered is incorrect.',
                    'errors' => ['current_password' => ['Incorrect password.']],
                ], 422);
            }

            $user->update(['password' => Hash::make($request->password)]);

            // Revoke all other MDaddy tokens (keep current session active)
            $currentTokenId = $request->user()->currentAccessToken()->id;
            $user->tokens()
                ->where('name', 'mdaddy-device')
                ->where('id', '!=', $currentTokenId)
                ->delete();

            return response()->json([
                'success' => true,
                'message' => 'Password changed successfully.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * GET /mdaddy/v1/auth/profile   (protected)
     *
     * Show the authenticated admin's profile along with store details.
     */
    public function profile(Request $request): JsonResponse
    {
        try {
            /** @var User $user */
            $user = $request->user();
            $storeId = $user->store_id ?? 1;
            $store = Store::where('owner_user_id', $user->id)->first()
                ?? Store::find($storeId);

            // Settings table is the primary source of truth for store display info.
            // Fall back to it whenever the stores row fields are empty.
            $settingKeys = ['app_name', 'app_phone', 'app_email', 'app_address',
                'gst_number', 'app_logo', 'currency_symbol', 'upi_id'];
            $settings = Setting::where('store_id', $storeId)
                ->whereIn('key', $settingKeys)
                ->pluck('value', 'key');

            $storeData = [
                'id' => $store?->id ?? $storeId,
                'name' => $store?->name ?: $settings->get('app_name', ''),
                'slug' => $store?->slug ?? '',
                'phone' => $store?->phone ?: $settings->get('app_phone', ''),
                'email' => $store?->email ?: $settings->get('app_email', ''),
                'address' => $store?->address ?: $settings->get('app_address', ''),
                'city' => $store?->city ?? '',
                'state' => $store?->state ?? '',
                'pincode' => $store?->pincode ?? '',
                'gstin' => $store?->gstin ?: $settings->get('gst_number', ''),
                'logo' => $store?->logo ?: $settings->get('app_logo', ''),
                'currency' => $store?->currency ?: $settings->get('currency_symbol', '₹'),
                'upi_id' => $settings->get('upi_id', ''),
            ];

            return response()->json([
                'success' => true,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'role' => $user->role,
                    'employee_id' => $user->employee_id,
                    'is_super_admin' => (bool) $user->is_super_admin,
                ],
                'store' => $storeData,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }

    /**
     * PUT /mdaddy/v1/auth/profile   (protected)
     *
     * Update the authenticated admin's profile and optionally their store details.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'name' => 'sometimes|string|max:255',
                'email' => 'sometimes|email|max:255|unique:users,email,'.$request->user()->id,
                'phone' => 'sometimes|string|max:20|unique:users,phone,'.$request->user()->id,
                'store_name' => 'sometimes|string|max:255',
                'store_phone' => 'sometimes|string|max:20',
                'store_email' => 'sometimes|email|max:255',
                'address' => 'nullable|string|max:500',
                'city' => 'nullable|string|max:100',
                'state' => 'nullable|string|max:100',
                'pincode' => 'nullable|string|max:10',
                'gstin' => 'nullable|string|max:20',
            ]);

            /** @var User $user */
            $user = $request->user();

            // Update user fields
            $userFields = $request->only(['name', 'email', 'phone']);
            if (! empty($userFields)) {
                $user->update($userFields);
            }

            // Update store fields — prefer stores the user owns, fall back to assigned store
            $store = Store::where('owner_user_id', $user->id)->first()
                ?? ($user->store_id ? Store::find($user->store_id) : null);

            if ($store) {
                $storeFields = array_filter([
                    'name' => $request->input('store_name'),
                    'phone' => $request->input('store_phone'),
                    'email' => $request->input('store_email'),
                    'address' => $request->input('address'),
                    'city' => $request->input('city'),
                    'state' => $request->input('state'),
                    'pincode' => $request->input('pincode'),
                    'gstin' => $request->input('gstin'),
                ], fn ($v) => ! is_null($v));

                if (! empty($storeFields)) {
                    $store->update($storeFields);
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Profile updated successfully.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Throwable $e) {
            return response()->json([
                'success' => false,
                'message' => 'An unexpected error occurred. Please try again.',
            ], 500);
        }
    }
}
