<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Http\Controllers\Admin\SubscriptionController;
use App\Models\Otp;
use App\Models\User;
use App\Services\ReferralService;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        Validator::make($input, [
            ...$this->profileRules(),
            'password'      => $this->passwordRules(),
            'phone'         => 'nullable|string|max:20',
            'country_code'  => 'nullable|string|max:10',
            'referral_code' => 'nullable|string|max:20',
        ])->validate();

        // If a phone number was supplied, it must have been OTP-verified in this session
        if (!empty($input['phone']) && !empty($input['country_code'])) {
            $verified = Otp::where('phone', $input['phone'])
                ->where('country_code', $input['country_code'])
                ->where('type', 'login')
                ->where('is_verified', true)
                ->where('verified_at', '>', now()->subMinutes(15))
                ->exists();

            if (!$verified) {
                throw ValidationException::withMessages([
                    'phone' => 'Phone number has not been verified. Please complete OTP verification.',
                ]);
            }

            // Ensure the phone is not already taken by another user
            $taken = User::where('country_code', $input['country_code'])
                ->where('phone', $input['phone'])
                ->exists();

            if ($taken) {
                throw ValidationException::withMessages([
                    'phone' => 'This phone number is already registered. Please log in instead.',
                ]);
            }
        }

        $user = User::create([
            'name'              => $input['name'],
            'email'             => $input['email'] ?? null,
            'password'          => $input['password'],
            'phone'             => $input['phone'] ?? null,
            'country_code'      => $input['country_code'] ?? null,
            'phone_verified_at' => !empty($input['phone']) ? now() : null,
        ]);

        // Create app-wide trial subscription (single tenant) on first admin registration
        SubscriptionController::createTrialSubscription();

        // Auto-generate referral code for the new user (non-blocking)
        try {
            app(ReferralService::class)->getOrCreateCode($user->id);
        } catch (\Exception $e) {
            Log::warning('Referral code generation failed', ['error' => $e->getMessage()]);
        }

        // Process referral reward if a code was supplied (non-blocking)
        if (!empty($input['referral_code'])) {
            try {
                $referralService = app(ReferralService::class);
                $referrerId = $referralService->validateCode($input['referral_code'], $user->id);
                if ($referrerId) {
                    $referralService->awardReferrer($referrerId, $user->id);
                }
            } catch (\Exception $e) {
                Log::warning('Referral award failed on registration', ['error' => $e->getMessage()]);
            }
        }

        return $user;
    }
}
