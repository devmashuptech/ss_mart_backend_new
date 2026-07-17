<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Address;
use App\Models\Otp;
use App\Services\MSG91Service;
use App\Services\DeliveryService;
use App\Services\ReferralService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rules\Password;

class CheckoutOTPController extends Controller
{
    protected MSG91Service $msg91;

    public function __construct(MSG91Service $msg91)
    {
        $this->msg91 = $msg91;
    }

    /**
     * Check if phone number exists in database
     */
    public function checkPhone(Request $request)
    {
        $validated = $request->validate([
            'phone' => 'required|string|max:20',
            'country_code' => 'required|string|max:10',
        ]);

        $user = User::where('country_code', $validated['country_code'])
            ->where('phone', $validated['phone'])
            ->first();

        return response()->json([
            'exists' => $user ? true : false,
            'user' => $user ? [
                'name' => $user->name,
                'has_password' => $user->password ? true : false,
            ] : null,
        ]);
    }

    /**
     * Send OTP for checkout verification (existing or new user)
     */
    public function sendCheckoutOTP(Request $request)
    {
        $validated = $request->validate([
            'phone' => 'required|string|max:20',
            'country_code' => 'required|string|max:10',
        ]);

        // Check if user exists
        $user = User::where('country_code', $validated['country_code'])
            ->where('phone', $validated['phone'])
            ->first();

        // Generate OTP (6-digit) - use test OTP for test phone number
        $otp = ($validated['phone'] === '1234567890') ? '123456' : str_pad(random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        
        // Delete any existing valid OTPs for this phone number
        Otp::where('phone', $validated['phone'])
            ->where('country_code', $validated['country_code'])
            ->where('type', 'login')
            ->delete();
        
        // Store OTP in database (valid for 10 minutes)
        Otp::create([
            'phone' => $validated['phone'],
            'country_code' => $validated['country_code'],
            'otp' => $otp,
            'type' => 'login',
            'expires_at' => now()->addMinutes(10),
        ]);

        // Send OTP via MSG91 WhatsApp
        $phoneNumber = ltrim($validated['country_code'], '+') . $validated['phone'];
        $result = $this->msg91->sendWhatsAppOTP($phoneNumber, $otp);

        if (!$result['success']) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to send OTP. Please try again.',
            ], 500);
        }

        $message = $user 
            ? 'OTP sent to your WhatsApp. Verify to login.' 
            : 'OTP sent to your WhatsApp. Complete registration after verification.';

        return response()->json([
            'type' => 'success',
            'message' => $message,
            // Remove 'otp' key in production - only for testing
            'otp' => config('app.debug') ? $otp : null,
        ]);
    }

    /**
     * Verify OTP (for existing users - login directly, for new users - return needs_registration flag)
     */
    public function verifyOTP(Request $request)
    {
        $validated = $request->validate([
            'otp' => 'required|string|size:6',
            'phone' => 'required|string|max:20',
            'country_code' => 'required|string|max:10',
        ]);

        // Find valid OTP from database
        $otpRecord = Otp::where('phone', $validated['phone'])
            ->where('country_code', $validated['country_code'])
            ->where('otp', $validated['otp'])
            ->where('type', 'login')
            ->valid()
            ->first();

        if (!$otpRecord) {
            return response()->json([
                'type' => 'error',
                'message' => 'Invalid or expired OTP. Please request a new one.',
            ], 400);
        }

        // Find user
        $user = User::where('country_code', $validated['country_code'])
            ->where('phone', $validated['phone'])
            ->first();

        if (!$user) {
            // User doesn't exist - mark OTP as verified for registration
            $otpRecord->markAsVerified();
            
            return response()->json([
                'type' => 'success',
                'message' => 'Phone verified! Please complete your registration.',
                'needs_registration' => true,
                'phone' => $validated['phone'],
                'country_code' => $validated['country_code'],
            ]);
        }

        // Mark phone as verified
        if (!$user->hasVerifiedPhone()) {
            $user->markPhoneAsVerified();
        }

        // Mark OTP as used
        $otpRecord->markAsVerified();

        // Log the user in
        Auth::login($user);

        return response()->json([
            'type' => 'success',
            'message' => 'Verified successfully! Welcome back.',
            'user' => $user,
            'needs_registration' => false,
        ]);
    }

    /**
     * Complete registration for new user (OTP already verified)
     */
    public function completeRegistration(Request $request)
    {
        $isPincodeMode = DeliveryService::getMode() === 'pincode';
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255|unique:users,email',
            'phone' => 'required|string|max:20',
            'country_code' => 'required|string|max:10',
            'full_address' => 'required|string',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'pincode' => ($isPincodeMode ? 'required' : 'nullable') . '|string|max:10',
            'landmark' => 'nullable|string|max:150',
            'address_type' => 'required|in:home,work,other',
            'referral_code' => 'nullable|string|max:20',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        // Check if OTP was verified for this phone
        $otpRecord = Otp::where('phone', $validated['phone'])
            ->where('country_code', $validated['country_code'])
            ->where('type', 'login')
            ->where('is_verified', true)
            ->where('verified_at', '>', now()->subMinutes(15)) // Within 15 minutes
            ->first();

        if (!$otpRecord) {
            return response()->json([
                'type' => 'error',
                'message' => 'Please verify your phone number first.',
            ], 400);
        }

        $phone = $validated['phone'];
        $countryCode = $validated['country_code'];

        // Check if user already exists (shouldn't happen but safety check)
        $existingUser = User::where('country_code', $countryCode)
            ->where('phone', $phone)
            ->first();

        if ($existingUser) {
            return response()->json([
                'type' => 'error',
                'message' => 'This phone number is already registered.',
            ], 400);
        }

        try {
            DB::beginTransaction();

            // Create new user
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $phone,
                'country_code' => $countryCode,
                'role' => 'customer',
                'is_active' => true,
                'password' => null,
                'phone_verified_at' => now(),
                'store_id' => $this->storeId(),
            ]);

            // Create address (first address is default)
            Address::create([
                'user_id' => $user->id,
                'full_address' => $validated['full_address'],
                'city' => $validated['city'],
                'state' => $validated['state'] ?? null,
                'pincode' => $validated['pincode'] ?? '',
                'landmark' => $validated['landmark'] ?? '',
                'latitude' => $validated['latitude'] ?? null,
                'longitude' => $validated['longitude'] ?? null,
                'address_type' => $validated['address_type'],
                'is_default' => 1,
                'created_at' => now(),
            ]);

            DB::commit();

            // Auto-generate referral code for the new user (non-blocking)
            try {
                $referralService = app(ReferralService::class);
                $referralService->getOrCreateCode($user->id);
            } catch (\Exception $e) {
                Log::warning('Referral code generation failed', ['error' => $e->getMessage()]);
            }

            // Process referral reward (non-blocking)
            if (! empty($validated['referral_code'])) {
                try {
                    $referralService = app(ReferralService::class);
                    $referrerId = $referralService->validateCode($validated['referral_code'], $user->id);
                    if ($referrerId) {
                        $referralService->awardReferrer($referrerId, $user->id);
                    }
                } catch (\Exception $e) {
                    Log::warning('Referral award failed', ['error' => $e->getMessage()]);
                }
            }

            // Log the user in
            Auth::login($user);

            return response()->json([
                'type' => 'success',
                'message' => 'Registration successful! Welcome aboard.',
                'user' => $user,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Registration failed: ' . $e->getMessage());

            return response()->json([
                'type' => 'error',
                'message' => 'Registration failed. Please try again.',
            ], 500);
        }
    }

    /**
     * Verify OTP and register new user with address
     */
    public function verifyAndRegister(Request $request)
    {
        $isPincodeMode = DeliveryService::getMode() === 'pincode';
        $validated = $request->validate([
            'otp' => 'required|string|size:6',
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255|unique:users,email',
            'phone' => 'required|string|max:20',
            'country_code' => 'required|string|max:10',
            'full_address' => 'required|string',
            'city' => 'required|string|max:100',
            'state' => 'required|string|max:100',
            'pincode' => ($isPincodeMode ? 'required' : 'nullable') . '|string|max:10',
            'landmark' => 'nullable|string|max:150',
            'address_type' => 'required|in:home,work,other',
            'referral_code' => 'nullable|string|max:20',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        // Find valid OTP from database
        $otpRecord = Otp::where('phone', $validated['phone'])
            ->where('country_code', $validated['country_code'])
            ->where('otp', $validated['otp'])
            ->where('type', 'login')
            ->valid()
            ->first();

        if (!$otpRecord) {
            return response()->json([
                'type' => 'error',
                'message' => 'Invalid or expired OTP. Please request a new one.',
            ], 400);
        }

        try {
            DB::beginTransaction();

            // Create new user
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'phone' => $validated['phone'],
                'country_code' => $validated['country_code'],
                'role' => 'customer',
                'is_active' => true,
                'password' => null,
                'phone_verified_at' => now(),
                'store_id' => $this->storeId(),
            ]);

            // Create address (first address is default)
            Address::create([
                'user_id' => $user->id,
                'full_address' => $validated['full_address'],
                'city' => $validated['city'],
                'state' => $validated['state'] ?? null,
                'pincode' => $validated['pincode'] ?? '',
                'landmark' => $validated['landmark'] ?? '',
                'latitude' => $validated['latitude'] ?? null,
                'longitude' => $validated['longitude'] ?? null,
                'address_type' => $validated['address_type'],
                'is_default' => 1,
                'created_at' => now(),
            ]);
            // Mark OTP as verified
            $otpRecord->markAsVerified();
            // Clear OTP session
            session()->forget(['checkout_otp', 'checkout_otp_phone', 'checkout_otp_country_code', 'checkout_otp_expires']);

            // Log the user in
            Auth::login($user);

            DB::commit();

            // Auto-generate referral code for the new user (non-blocking)
            try {
                app(ReferralService::class)->getOrCreateCode($user->id);
            } catch (\Exception $e) {
                Log::warning('Referral code generation failed', ['error' => $e->getMessage()]);
            }

            // Process referral reward (non-blocking)
            if (! empty($validated['referral_code'])) {
                try {
                    $referralService = app(ReferralService::class);
                    $referrerId = $referralService->validateCode($validated['referral_code'], $user->id);
                    if ($referrerId) {
                        $referralService->awardReferrer($referrerId, $user->id);
                    }
                } catch (\Exception $e) {
                    Log::warning('Referral award failed', ['error' => $e->getMessage()]);
                }
            }

            return response()->json([
                'type' => 'success',
                'message' => 'Registration successful! Welcome.',
                'user' => $user,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            
            return response()->json([
                'type' => 'error',
                'message' => 'Registration failed: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Set password for user who verified via OTP (optional)
     */
    public function setupPassword(Request $request)
    {
        $user = Auth::user();

        if (! $user instanceof User || ! $user->hasVerifiedPhone()) {
            return response()->json([
                'type' => 'error',
                'message' => 'Invalid request',
            ], 400);
        }

        $validated = $request->validate([
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        try {
            $user->update([
                'password' => Hash::make($validated['password']),
                'password_set_at' => now(),
            ]);

            return response()->json([
                'type' => 'success',
                'message' => 'Password set successfully! You can now login with phone and password.',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to set password: ' . $e->getMessage(),
            ], 500);
        }
    }
}
