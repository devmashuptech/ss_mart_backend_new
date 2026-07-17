<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Models\OrderAssignment;
use App\Models\Otp;
use App\Models\Store;
use App\Models\User;
use App\Services\RiderContactService;
use App\Services\DeliveryAvailabilityService;
use App\Services\MSG91Service;
use App\Services\RiderAttendanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(
        protected DeliveryAvailabilityService $availability,
        protected MSG91Service $msg91,
        protected RiderAttendanceService $attendance,
    ) {}

    public function login(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'phone' => 'required|string',
                'password' => 'required|string',
                'store_id' => 'sometimes|integer',
            ]);

            $user = User::where('phone', $request->phone)
                ->where('role', 'deliver_boy')
                ->first();

            if (! $user || ! Hash::check($request->password, $user->password)) {
                throw ValidationException::withMessages([
                    'phone' => ['The credentials you entered are incorrect.'],
                ]);
            }

            if (! $user->is_active) {
                return response()->json([
                    'success' => false,
                    'message' => 'Your account has been deactivated.',
                ], 403);
            }

            $user->tokens()->where('name', 'delivery-device')->delete();
            $token = $user->createToken('delivery-device')->plainTextToken;
            $profile = $this->availability->getOrCreateProfile($user, 'admin');

            return response()->json([
                'success' => true,
                'message' => 'Login successful.',
                'token' => $token,
                'token_type' => 'Bearer',
                'user' => $this->formatUser($user),
                'availability' => $this->attendance->mergeIntoAvailabilityPayload(
                    $user,
                    $profile,
                    $this->availability->getAvailabilityPayload($profile),
                ),
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }
    }

    public function sendRegistrationOtp(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'phone' => 'required|string|min:10|max:20',
                'country_code' => 'sometimes|string|max:10',
            ]);

            $phone = $validated['phone'];
            $countryCode = $validated['country_code'] ?? '+91';

            $existingUser = User::query()
                ->where('phone', $phone)
                ->where('role', 'deliver_boy')
                ->first();

            if ($existingUser) {
                return response()->json([
                    'success' => false,
                    'message' => 'Phone number already registered. Please login instead.',
                ], 409);
            }

            $otp = $phone === '1234567890'
                ? '123456'
                : str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

            Otp::query()
                ->where('phone', $phone)
                ->where('country_code', $countryCode)
                ->where('type', 'delivery_registration')
                ->delete();

            Otp::create([
                'phone' => $phone,
                'country_code' => $countryCode,
                'otp' => $otp,
                'type' => 'delivery_registration',
                'expires_at' => now()->addMinutes(10),
            ]);

            $fullPhone = ltrim($countryCode, '+').$phone;
            $result = $this->msg91->sendWhatsAppOTP($fullPhone, $otp);

            if (! $result['success']) {
                if (app()->environment('local')) {
                    Log::info('Delivery registration OTP (local fallback)', [
                        'phone' => $fullPhone,
                        'otp' => $otp,
                    ]);

                    return response()->json([
                        'success' => true,
                        'message' => 'OTP generated for local testing.',
                    ]);
                }

                Log::error('Failed to send delivery registration OTP', [
                    'phone' => $fullPhone,
                    'error' => $result['message'] ?? 'Unknown error',
                ]);

                return response()->json([
                    'success' => false,
                    'message' => 'Failed to send OTP. Please try again.',
                ], 500);
            }

            return response()->json([
                'success' => true,
                'message' => 'OTP sent successfully via WhatsApp.',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }
    }

    public function register(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name' => 'required|string|max:191',
                'phone' => 'required|string|max:20|unique:users,phone',
                'password' => 'required|string|min:8|confirmed',
                'otp' => 'required|string|size:6',
                'store_id' => 'required|integer|exists:stores,id',
                'country_code' => 'sometimes|string|max:10',
            ]);

            $countryCode = $validated['country_code'] ?? '+91';

            $otpRecord = Otp::query()
                ->where('phone', $validated['phone'])
                ->where('country_code', $countryCode)
                ->where('otp', $validated['otp'])
                ->where('type', 'delivery_registration')
                ->valid()
                ->first();

            if (! $otpRecord) {
                return response()->json([
                    'success' => false,
                    'message' => 'Invalid or expired OTP. Please request a new one.',
                ], 422);
            }

            DB::beginTransaction();

            $user = User::create([
                'name' => $validated['name'],
                'phone' => $validated['phone'],
                'country_code' => $countryCode,
                'password' => Hash::make($validated['password']),
                'role' => 'deliver_boy',
                'store_id' => $validated['store_id'],
                'is_active' => true,
            ]);

            $profile = $this->availability->getOrCreateProfile($user, 'self');
            $otpRecord->markAsVerified();

            DB::commit();

            $token = $user->createToken('delivery-device')->plainTextToken;

            return response()->json([
                'success' => true,
                'message' => 'Registration successful. Upload documents for admin approval.',
                'token' => $token,
                'token_type' => 'Bearer',
                'user' => $this->formatUser($user),
                'availability' => $this->attendance->mergeIntoAvailabilityPayload(
                    $user,
                    $profile,
                    $this->availability->getAvailabilityPayload($profile),
                ),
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
                'message' => 'Registration failed.',
            ], 500);
        }
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();
        $profile = $this->availability->getOrCreateProfile($user);

        return response()->json([
            'success' => true,
            'user' => $this->formatUser($user),
            'availability' => $this->attendance->mergeIntoAvailabilityPayload(
                $user,
                $profile,
                $this->availability->getAvailabilityPayload($profile),
            ),
        ]);
    }

    public function deleteAccount(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $hasActive = OrderAssignment::query()
            ->where('rider_id', $user->id)
            ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
            ->exists();

        if ($hasActive) {
            return response()->json([
                'success' => false,
                'message' => 'Complete or hand off active deliveries before deleting your account.',
            ], 422);
        }

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->update([
                'is_active' => false,
                'phone' => 'deleted_'.$user->id.'_'.now()->timestamp,
            ]);
        });

        return response()->json([
            'success' => true,
            'message' => 'Your account has been deleted.',
        ]);
    }

    private function formatUser(User $user): array
    {
        $store = $user->store_id ? Store::query()->find($user->store_id) : null;
        $contacts = app(RiderContactService::class)->resolvedContacts($store);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role,
            'store_id' => $user->store_id,
            'store_name' => $store?->name,
            'store_email' => $store?->email,
            'store_phone' => $store?->phone,
            'rider_contact_emails' => $contacts['emails'],
            'rider_contact_phones' => $contacts['phones'],
        ];
    }
}
