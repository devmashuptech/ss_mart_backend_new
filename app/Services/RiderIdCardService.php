<?php

namespace App\Services;

use App\Models\DeliveryProfile;
use App\Models\Setting;
use App\Models\Store;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RiderIdCardService
{
    public function issueCard(DeliveryProfile $profile): DeliveryProfile
    {
        if ($profile->documents_status !== 'approved') {
            return $profile;
        }

        $updates = [];

        if (empty($profile->id_card_number)) {
            $updates['id_card_number'] = $this->formatCardNumber((int) $profile->user_id);
        }

        if (empty($profile->id_card_qr_token)) {
            $updates['id_card_qr_token'] = Str::random(48);
        }

        $verifiedAt = $profile->documents_verified_at ?? now();
        if ($profile->id_card_expires_at === null) {
            $updates['id_card_expires_at'] = $verifiedAt->copy()->addYear();
        }

        if ($updates !== []) {
            $profile->update($updates);
            $profile->refresh();
        }

        return $profile;
    }

    public function renewCard(DeliveryProfile $profile): DeliveryProfile
    {
        if ($profile->documents_status !== 'approved') {
            return $profile;
        }

        $profile->update([
            'id_card_expires_at' => now()->addYear(),
        ]);

        return $profile->fresh();
    }

    public function regenerateQrToken(DeliveryProfile $profile): DeliveryProfile
    {
        if ($profile->documents_status !== 'approved') {
            return $profile;
        }

        $profile->update([
            'id_card_qr_token' => Str::random(48),
        ]);

        return $profile->fresh();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function cardPayload(DeliveryProfile $profile, User $user, ?Store $store): ?array
    {
        if ($profile->documents_status !== 'approved') {
            return null;
        }

        $profile = $this->issueCard($profile);
        $status = $this->resolveCardStatus($profile, $user);

        return [
            'card_number' => $profile->id_card_number,
            'rider_name' => $user->name,
            'masked_phone' => $this->maskPhone($user->phone),
            'store_name' => $store?->name,
            'store_logo' => $this->resolveStoreLogo($store),
            'profile_photo_url' => $profile->profile_photo_url,
            'average_rating' => $profile->average_rating !== null
                ? round((float) $profile->average_rating, 1)
                : null,
            'ratings_count' => (int) ($profile->ratings_count ?? 0),
            'issued_at' => $profile->documents_verified_at?->toIso8601String(),
            'expires_at' => $profile->id_card_expires_at?->toIso8601String(),
            'verify_url' => $profile->id_card_qr_token
                ? url('/verify/rider/'.$profile->id_card_qr_token)
                : null,
            'is_valid' => $status === 'active',
            'status' => $status,
            'status_label' => $this->statusLabel($status),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function verifyByToken(string $token): array
    {
        $profile = DeliveryProfile::query()
            ->where('id_card_qr_token', $token)
            ->first();

        if (! $profile) {
            return [
                'valid' => false,
                'status' => 'not_found',
                'status_label' => 'ID not found',
                'message' => 'This QR code is not linked to any delivery partner.',
            ];
        }

        $user = User::query()->find($profile->user_id);
        if (! $user || $user->deleted_at !== null || $user->role !== 'deliver_boy') {
            return [
                'valid' => false,
                'status' => 'inactive',
                'status_label' => 'Inactive partner',
                'message' => 'This delivery partner account is no longer active.',
            ];
        }

        $store = Store::query()->find($profile->store_id);
        $status = $this->resolveCardStatus($profile, $user);

        return [
            'valid' => $status === 'active',
            'status' => $status,
            'status_label' => $this->statusLabel($status),
            'message' => $this->verifyMessage($status),
            'card_number' => $profile->id_card_number,
            'rider_name' => $user->name,
            'masked_phone' => $this->maskPhone($user->phone),
            'store_name' => $store?->name,
            'store_logo' => $this->resolveStoreLogo($store),
            'profile_photo_url' => $profile->profile_photo_url,
            'issued_at' => $profile->documents_verified_at?->toIso8601String(),
            'expires_at' => $profile->id_card_expires_at?->toIso8601String(),
            'verified_at' => now()->toIso8601String(),
        ];
    }

    public function formatCardNumber(int $userId): string
    {
        return 'RDR-'.str_pad((string) $userId, 5, '0', STR_PAD_LEFT);
    }

    public function maskPhone(?string $phone): ?string
    {
        if ($phone === null || trim($phone) === '') {
            return null;
        }

        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if (strlen($digits) < 6) {
            return $phone;
        }

        $prefix = substr($digits, 0, 2);
        $suffix = substr($digits, -3);

        return '+91 '.$prefix.'XX XXX'.$suffix;
    }

    private function resolveStoreLogo(?Store $store): ?string
    {
        if (! $store) {
            return null;
        }

        if (! empty($store->logo)) {
            return $store->logo;
        }

        return Setting::query()
            ->where('store_id', $store->id)
            ->where('key', 'app_logo')
            ->value('value');
    }

    private function resolveCardStatus(DeliveryProfile $profile, User $user): string
    {
        if ($user->deleted_at !== null || $user->is_active === false) {
            return 'inactive';
        }

        if ($profile->documents_status === 'rejected') {
            return 'rejected';
        }

        if ($profile->documents_status !== 'approved') {
            return 'pending';
        }

        if ($profile->id_card_expires_at !== null && $profile->id_card_expires_at->isPast()) {
            return 'expired';
        }

        if ($profile->reject_blocked_until !== null && $profile->reject_blocked_until->isFuture()) {
            return 'suspended';
        }

        return 'active';
    }

    private function statusLabel(string $status): string
    {
        return match ($status) {
            'active' => 'Verified delivery partner',
            'expired' => 'ID expired',
            'suspended' => 'Temporarily suspended',
            'rejected' => 'Documents rejected',
            'pending' => 'Verification pending',
            'inactive' => 'Inactive account',
            default => 'Unknown status',
        };
    }

    private function verifyMessage(string $status): string
    {
        return match ($status) {
            'active' => 'This is a valid delivery partner ID for the listed store.',
            'expired' => 'This partner ID has expired. Ask the rider to contact store admin.',
            'suspended' => 'This partner is temporarily suspended.',
            'rejected' => 'This partner\'s documents were rejected.',
            'pending' => 'This partner is awaiting document approval.',
            'inactive' => 'This partner account is inactive.',
            default => 'Unable to verify this ID.',
        };
    }
}
