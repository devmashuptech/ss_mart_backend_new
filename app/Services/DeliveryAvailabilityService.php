<?php

namespace App\Services;

use App\Models\DeliveryProfile;
use App\Models\OrderAssignment;
use App\Models\User;
use Illuminate\Support\Carbon;

class DeliveryAvailabilityService
{
    public function __construct(
        protected RiderCodSettlementService $codSettlements,
    ) {}

    public function getOrCreateProfile(User $user, string $registrationSource = 'admin'): DeliveryProfile
    {
        return DeliveryProfile::firstOrCreate(
            ['user_id' => $user->id],
            [
                'store_id' => $user->store_id ?? 1,
                'registration_source' => $registrationSource,
                'documents_status' => 'missing',
            ]
        );
    }

    public function getAvailabilityPayload(DeliveryProfile $profile): array
    {
        $rejectCount = $this->rejectCountLast24Hours($profile->user_id);
        $gate = $this->evaluateGoOnlineGate($profile, $rejectCount);

        return [
            'is_online' => (bool) $profile->is_online,
            'can_go_online' => $gate['can_go_online'],
            'can_go_offline' => true,
            'can_accept_orders' => $gate['can_accept_orders'],
            'block_reason' => $gate['block_reason'],
            'registration_source' => $profile->registration_source,
            'documents_status' => $profile->documents_status,
            'reject_count_today' => $rejectCount,
            'blocked_until' => $profile->reject_blocked_until?->toIso8601String(),
            'has_license' => ! empty($profile->license_image_url),
            'has_vehicle' => ! empty($profile->vehicle_image_url),
            'average_rating' => $profile->average_rating !== null
                ? round((float) $profile->average_rating, 1)
                : null,
            'ratings_count' => (int) ($profile->ratings_count ?? 0),
        ];
    }

    public function evaluateGoOnlineGate(DeliveryProfile $profile, ?int $rejectCount = null): array
    {
        $rejectCount ??= $this->rejectCountLast24Hours($profile->user_id);

        if ($profile->reject_blocked_until && $profile->reject_blocked_until->isFuture()) {
            return $this->gateResult(false, false, 'reject_limit_exceeded');
        }

        if ($rejectCount >= config('delivery.daily_reject_limit', 5)) {
            return $this->gateResult(false, false, 'reject_limit_exceeded');
        }

        if ($profile->registration_source === 'admin') {
            if (! $profile->hasBothDocuments()) {
                return $this->gateResult(false, false, 'documents_not_uploaded');
            }
        } else {
            if ($profile->documents_status === 'rejected') {
                return $this->gateResult(false, false, 'documents_rejected');
            }
            if ($profile->documents_status !== 'approved') {
                return $this->gateResult(false, false, $profile->documents_status === 'pending'
                    ? 'documents_pending_review'
                    : 'documents_not_uploaded');
            }
        }

        $codBlock = null;
        if (! $profile->is_online) {
            $codBlock = $this->codSettlements->goOnlineBlockReason(
                (int) $profile->user_id,
                (int) $profile->store_id,
            );
        }
        if ($codBlock !== null) {
            return $this->gateResult(false, false, $codBlock);
        }

        $canGoOnline = true;
        $canAccept = $canGoOnline && $profile->is_online;

        return $this->gateResult($canGoOnline, $canAccept, null);
    }

    public function setOnline(DeliveryProfile $profile, bool $isOnline): array
    {
        if ($isOnline) {
            $gate = $this->evaluateGoOnlineGate($profile);
            if (! $gate['can_go_online']) {
                return array_merge($gate, ['is_online' => false]);
            }

            $profile->update([
                'is_online' => true,
                'last_online_at' => now(),
            ]);
        } else {
            $this->goOfflineForBreak($profile);

            try {
                $this->codSettlements->syncToday((int) $profile->user_id, (int) $profile->store_id);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        $profile->refresh();

        return $this->getAvailabilityPayload($profile);
    }

    public function goOfflineForBreak(DeliveryProfile $profile): void
    {
        $this->accumulateOnlineSeconds($profile);

        $profile->update([
            'is_online' => false,
            'last_offline_at' => now(),
        ]);
    }

    public function resumeOnlineAfterBreak(DeliveryProfile $profile): void
    {
        if ($profile->reject_blocked_until && $profile->reject_blocked_until->isFuture()) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'break' => ['Too many rejected offers today. Try again tomorrow or contact admin.'],
            ]);
        }

        $profile->update([
            'is_online' => true,
            'last_online_at' => now(),
        ]);
    }

    public function getOnlineSecondsToday(DeliveryProfile $profile): int
    {
        $today = now()->startOfDay();
        $seconds = 0;

        if ($profile->online_seconds_date && Carbon::parse($profile->online_seconds_date)->isSameDay($today)) {
            $seconds = (int) $profile->online_seconds_today;
        }

        if ($profile->is_online && $profile->last_online_at) {
            $sessionStart = $profile->last_online_at->lt($today)
                ? $today
                : $profile->last_online_at;
            $seconds += max(0, (int) now()->diffInSeconds($sessionStart));
        }

        return $seconds;
    }

    public function accumulateOnlineSeconds(DeliveryProfile $profile): void
    {
        if (! $profile->last_online_at) {
            return;
        }

        $today = now()->startOfDay();
        $sessionStart = $profile->last_online_at->lt($today)
            ? $today
            : $profile->last_online_at;
        $sessionSeconds = max(0, (int) now()->diffInSeconds($sessionStart));

        $storedSeconds = 0;
        if ($profile->online_seconds_date && Carbon::parse($profile->online_seconds_date)->isSameDay($today)) {
            $storedSeconds = (int) $profile->online_seconds_today;
        }

        $profile->update([
            'online_seconds_today' => $storedSeconds + $sessionSeconds,
            'online_seconds_date' => now()->toDateString(),
        ]);
    }

    public function rejectCountLast24Hours(int $riderId): int
    {
        return OrderAssignment::where('rider_id', $riderId)
            ->where('status', 'rejected')
            ->where('responded_at', '>=', now()->subDay())
            ->count();
    }

    public function applyRejectBlock(DeliveryProfile $profile): void
    {
        $count = $this->rejectCountLast24Hours($profile->user_id);
        $limit = config('delivery.daily_reject_limit', 5);

        if ($count >= $limit) {
            $this->accumulateOnlineSeconds($profile);

            $profile->update([
                'is_online' => false,
                'last_offline_at' => now(),
                'reject_blocked_until' => Carbon::tomorrow()->endOfDay(),
            ]);
        }
    }

    public function clearRejectBlock(DeliveryProfile $profile): void
    {
        $profile->update(['reject_blocked_until' => null]);
    }

    private function gateResult(bool $canGoOnline, bool $canAccept, ?string $blockReason): array
    {
        return [
            'can_go_online' => $canGoOnline,
            'can_accept_orders' => $canAccept && $canGoOnline,
            'block_reason' => $blockReason,
        ];
    }
}
