<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Address;
use App\Models\Otp;
use App\Models\User;
use App\Services\MSG91Service;
use App\Services\ReferralService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class CheckoutAuthController extends Controller
{
    protected MSG91Service $msg91;

    public function __construct(MSG91Service $msg91)
    {
        $this->msg91 = $msg91;
    }

    /**
     * Send OTP to phone number for checkout authentication
     */
    public function sendOTP(Request $request)
    {
        $validated = $request->validate([
            'phone' => 'required|string|min:10|max:15',
            'country_code' => 'required|string|max:10',
        ]);

        $phone = $validated['phone'];
        $countryCode = $validated['country_code'];

        // Check if user exists (store-scoped)
        $user = User::where('store_id', \App\Services\StoreService::currentId())
            ->where('country_code', $countryCode)
            ->where('phone', $phone)
            ->first();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'Phone number not registered. Please sign up first.',
                'user_exists' => false,
            ], 404);
        }

        // Generate 6-digit OTP (use test OTP for test phone number)
        $otp = ($phone === '1234567890') ? '123456' : str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        // Delete any existing OTPs for this phone
        Otp::where('phone', $phone)
            ->where('country_code', $countryCode)
            ->where('type', 'login')
            ->delete();

        // Store OTP in database for 10 minutes
        Otp::create([
            'phone' => $phone,
            'country_code' => $countryCode,
            'otp' => $otp,
            'type' => 'login',
            'expires_at' => now()->addMinutes(10),
        ]);

        // Send OTP via WhatsApp
        $fullPhone = ltrim($countryCode, '+').$phone;
        $result = $this->msg91->sendWhatsAppOTP($fullPhone, $otp);

        if ($result['success']) {
            Log::info('Checkout OTP sent', [
                'phone' => $fullPhone,
                'user_id' => $user->id,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'OTP sent successfully via WhatsApp',
                'user_exists' => true,
                'user' => [
                    'name' => $user->name,
                    'phone' => $phone,
                    'country_code' => $countryCode,
                ],
            ]);
        } else {
            Log::error('Failed to send checkout OTP', [
                'phone' => $fullPhone,
                'error' => $result['message'] ?? 'Unknown error',
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to send OTP. Please try again.',
            ], 500);
        }
    }

    /**
     * Verify OTP and authenticate user
     */
    public function verifyOTP(Request $request)
    {
        $validated = $request->validate([
            'phone' => 'required|string|min:10|max:15',
            'country_code' => 'required|string|max:10',
            'otp' => 'required|string|size:6',
        ]);

        $phone = $validated['phone'];
        $countryCode = $validated['country_code'];
        $otp = $validated['otp'];

        // Find valid OTP from database
        $otpRecord = Otp::where('phone', $phone)
            ->where('country_code', $countryCode)
            ->where('otp', $otp)
            ->where('type', 'login')
            ->valid()
            ->first();

        if (! $otpRecord) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired OTP. Please request a new one.',
            ], 400);
        }

        // Get user (store-scoped)
        $user = User::where('store_id', \App\Services\StoreService::currentId())
            ->where('country_code', $countryCode)
            ->where('phone', $phone)
            ->first();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'User not found.',
            ], 404);
        }

        // Verify phone if not already verified
        if (! $user->hasVerifiedPhone()) {
            $user->markPhoneAsVerified();
        }

        // Mark OTP as verified
        $otpRecord->markAsVerified();

        // Generate API token
        $token = $user->createToken('mobile-app')->plainTextToken;

        // Log the user in
        Auth::login($user);

        Log::info('User authenticated via checkout OTP', [
            'user_id' => $user->id,
            'phone' => $phone,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Authenticated successfully',
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'country_code' => $user->country_code,
                'role' => $user->role,
            ],
        ]);
    }

    /**
     * Check if phone number exists
     */
    public function checkPhone(Request $request)
    {
        $validated = $request->validate([
            'phone' => 'required|string|min:10|max:15',
            'country_code' => 'required|string|max:10',
        ]);

        $user = User::where('store_id', \App\Services\StoreService::currentId())
            ->where('country_code', $validated['country_code'])
            ->where('phone', $validated['phone'])
            ->first();

        if ($user) {
            return response()->json([
                'success' => true,
                'exists' => true,
                'user' => [
                    'name' => $user->name,
                    'phone' => $user->phone,
                    'country_code' => $user->country_code,
                ],
            ]);
        }

        return response()->json([
            'success' => true,
            'exists' => false,
            'message' => 'Phone number not registered. Please sign up first.',
        ]);
    }

    /**
     * Send OTP for registration
     */
    public function sendRegistrationOTP(Request $request)
    {
        $validated = $request->validate([
            'phone' => 'required|string|min:10|max:15',
            'country_code' => 'required|string|max:10',
        ]);

        $phone = $validated['phone'];
        $countryCode = $validated['country_code'];

        // Check if user already exists (store-scoped)
        $existingUser = User::where('store_id', \App\Services\StoreService::currentId())
            ->where('country_code', $countryCode)
            ->where('phone', $phone)
            ->first();

        if ($existingUser) {
            return response()->json([
                'success' => false,
                'message' => 'Phone number already registered. Please login instead.',
            ], 409);
        }

        // Generate 6-digit OTP (use test OTP for test phone number)
        $otp = ($phone == '1234567890') ? '123456' : str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        // Delete any existing OTPs for this phone
        Otp::where('phone', $phone)
            ->where('country_code', $countryCode)
            ->where('type', 'registration')
            ->delete();

        // Store OTP in database for 10 minutes
        Otp::create([
            'phone' => $phone,
            'country_code' => $countryCode,
            'otp' => $otp,
            'type' => 'registration',
            'expires_at' => now()->addMinutes(10),
        ]);

        // Send OTP via WhatsApp
        $fullPhone = ltrim($countryCode, '+').$phone;
        $result = $this->msg91->sendWhatsAppOTP($fullPhone, $otp);

        if ($result['success']) {
            Log::info('Registration OTP sent', [
                'phone' => $fullPhone,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'OTP sent successfully via WhatsApp',
            ]);
        } else {
            Log::error('Failed to send registration OTP', [
                'phone' => $fullPhone,
                'error' => $result['message'] ?? 'Unknown error',
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Failed to send OTP. Please try again.',
            ], 500);
        }
    }

    /**
     * Verify OTP and register new user
     */
    public function register(Request $request)
    {
        $validated = $request->validate([
            'phone' => 'required|string|min:10|max:15',
            'country_code' => 'required|string|max:10',
            'otp' => 'required|string|size:6',
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255|unique:users,email',
            'full_address' => 'required|string',
            'city' => 'required|string|max:100',
            'pincode' => 'required|string|max:10',
            'state' => 'required|string|max:100',
            'landmark' => 'nullable|string|max:150',
            'address_type' => 'required|in:home,work,other',
            'referral_code' => 'nullable|string|max:20',
        ]);

        $phone = $validated['phone'];
        $countryCode = $validated['country_code'];
        $otp = $validated['otp'];

        // Find valid OTP from database
        $otpRecord = Otp::where('phone', $phone)
            ->where('country_code', $countryCode)
            ->where('otp', $otp)
            ->where('type', 'registration')
            ->valid()
            ->first();

        if (! $otpRecord) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid or expired OTP. Please request a new one.',
            ], 400);
        }

        // Check if user was created during OTP verification (race condition, store-scoped)
        $existingUser = User::where('store_id', \App\Services\StoreService::currentId())
            ->where('country_code', $countryCode)
            ->where('phone', $phone)
            ->first();

        if ($existingUser) {
            return response()->json([
                'success' => false,
                'message' => 'Phone number already registered.',
            ], 409);
        }

        try {
            DB::beginTransaction();

            // Create new user
            $user = User::create([
                'store_id' => \App\Services\StoreService::currentId(),
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $phone,
                'country_code' => $countryCode,
                'role' => 'customer',
                'is_active' => true,
                'password' => null,
                'phone_verified_at' => now(),
            ]);

            // Create address (first address is default)
            Address::create([
                'user_id' => $user->id,
                'full_address' => $validated['full_address'],
                'city' => $validated['city'],
                'pincode' => $validated['pincode'] ?? null,
                'state' => $validated['state'] ?? null,
                'landmark' => $validated['landmark'] ?? null,
                'address_type' => $validated['address_type'],
                'is_default' => true,
            ]);

            // Generate API token
            $token = $user->createToken('mobile-app')->plainTextToken;

            // Log the user in
            Auth::login($user);

            // Mark OTP as verified
            $otpRecord->markAsVerified();

            DB::commit();

            Log::info('New user registered via API', [
                'user_id' => $user->id,
                'phone' => $phone,
            ]);

            // Auto-generate referral code for the new user (non-blocking)
            try {
                app(ReferralService::class)->getOrCreateCode($user->id);
            } catch (\Exception $e) {
                Log::warning('Referral code generation failed for new user', ['error' => $e->getMessage()]);
            }

            // Process referral reward if a code was supplied (non-blocking)
            if (! empty($validated['referral_code'])) {
                try {
                    $referralService = app(ReferralService::class);
                    $referrerId = $referralService->validateCode($validated['referral_code'], $user->id);
                    if ($referrerId) {
                        $referralService->awardReferrer($referrerId, $user->id);
                    }
                } catch (\Exception $e) {
                    Log::warning('Referral award failed on API registration', ['error' => $e->getMessage()]);
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Registration successful',
                'token' => $token,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'country_code' => $user->country_code,
                    'role' => $user->role,
                ],
            ], 201);
        } catch (\Exception $e) {
            DB::rollBack();

            Log::error('Registration failed', [
                'phone' => $phone,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Registration failed. Please try again.',
            ], 500);
        }
    }
}
