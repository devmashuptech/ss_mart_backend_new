<?php

namespace App\Services;

use App\Models\Store;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RiderContactService
{
    public const KEY_EMAILS = 'rider_app_contact_emails';

    public const KEY_PHONES = 'rider_app_contact_phones';

    public function settingsForFrontend(int $storeId): array
    {
        $store = Store::query()->find($storeId);

        return [
            'emails' => $this->getSetting($storeId, self::KEY_EMAILS),
            'phones' => $this->getSetting($storeId, self::KEY_PHONES),
            'store_email' => $store?->email ?? '',
            'store_phone' => $store?->phone ?? '',
        ];
    }

    /**
     * Contacts shown in the rider app. Falls back to store email/phone when rider-specific fields are empty.
     *
     * @return array{emails: list<string>, phones: list<string>}
     */
    public function resolvedContacts(?Store $store): array
    {
        if (! $store) {
            return ['emails' => [], 'phones' => []];
        }

        $emails = $this->parseList($this->getSetting($store->id, self::KEY_EMAILS));
        $phones = $this->parseList($this->getSetting($store->id, self::KEY_PHONES));

        if ($emails === []) {
            $storeEmail = trim((string) ($store->email ?? ''));
            if ($storeEmail !== '') {
                $emails = [$storeEmail];
            }
        }

        if ($phones === []) {
            $storePhone = trim((string) ($store->phone ?? ''));
            if ($storePhone !== '') {
                $phones = [$storePhone];
            }
        }

        return [
            'emails' => $emails,
            'phones' => $phones,
        ];
    }

    /**
     * @return array{emails: string, phones: string}
     */
    public function saveSettings(int $storeId, ?string $emails, ?string $phones): array
    {
        $normalizedEmails = $this->normalizeEmails($emails);
        $normalizedPhones = $this->normalizePhones($phones);

        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => self::KEY_EMAILS],
            ['value' => $normalizedEmails]
        );
        DB::table('settings')->updateOrInsert(
            ['store_id' => $storeId, 'key' => self::KEY_PHONES],
            ['value' => $normalizedPhones]
        );

        return [
            'emails' => $normalizedEmails,
            'phones' => $normalizedPhones,
        ];
    }

    private function getSetting(int $storeId, string $key): string
    {
        return (string) (DB::table('settings')
            ->where('store_id', $storeId)
            ->where('key', $key)
            ->value('value') ?? '');
    }

    /**
     * @return list<string>
     */
    private function parseList(?string $value): array
    {
        if ($value === null || trim($value) === '') {
            return [];
        }

        return array_values(array_filter(array_map(
            static fn (string $item): string => trim($item),
            explode(',', $value),
        ), static fn (string $item): bool => $item !== ''));
    }

    private function normalizeEmails(?string $value): string
    {
        $items = $this->parseList($value);
        if ($items === []) {
            return '';
        }

        $normalized = [];
        foreach ($items as $email) {
            if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                throw ValidationException::withMessages([
                    'emails' => ["Invalid email address: {$email}"],
                ]);
            }
            $normalized[] = strtolower($email);
        }

        return implode(', ', array_values(array_unique($normalized)));
    }

    private function normalizePhones(?string $value): string
    {
        $items = $this->parseList($value);
        if ($items === []) {
            return '';
        }

        $normalized = [];
        foreach ($items as $phone) {
            $clean = preg_replace('/\s+/', ' ', trim($phone)) ?? '';
            if ($clean === '' || ! preg_match('/^[0-9+\-() ]{6,20}$/', $clean)) {
                throw ValidationException::withMessages([
                    'phones' => ["Invalid phone number: {$phone}"],
                ]);
            }
            $normalized[] = $clean;
        }

        return implode(', ', array_values(array_unique($normalized)));
    }
}
