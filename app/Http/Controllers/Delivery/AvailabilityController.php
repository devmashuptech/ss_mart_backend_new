<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Services\DeliveryAutoAssignService;
use App\Services\DeliveryAvailabilityService;
use App\Services\RiderAttendanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AvailabilityController extends Controller
{
    public function __construct(
        protected DeliveryAvailabilityService $availability,
        protected RiderAttendanceService $attendance,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $profile = $this->availability->getOrCreateProfile($request->user());
        $payload = $this->attendance->mergeIntoAvailabilityPayload(
            $request->user(),
            $profile,
            $this->availability->getAvailabilityPayload($profile),
        );

        return response()->json([
            'success' => true,
            'data' => $payload,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $request->validate([
            'is_online' => 'required|boolean',
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        $user = $request->user();
        $profile = $this->availability->getOrCreateProfile($user);
        $latitude = $request->filled('latitude') ? (float) $request->input('latitude') : null;
        $longitude = $request->filled('longitude') ? (float) $request->input('longitude') : null;

        if ($request->boolean('is_online') && ($latitude === null || $longitude === null)) {
            $payload = $this->attendance->mergeIntoAvailabilityPayload(
                $user,
                $profile,
                $this->availability->getAvailabilityPayload($profile),
            );

            return response()->json([
                'success' => false,
                'message' => 'Turn on device location to go online. Live GPS is required so customers can track your delivery.',
                'data' => $payload,
            ], 422);
        }

        try {
            if ($request->boolean('is_online')) {
                $attendanceBlock = $this->attendance->goOnlineBlockReason($user, $profile);
                if ($attendanceBlock !== null) {
                    $payload = $this->attendance->mergeIntoAvailabilityPayload(
                        $user,
                        $profile,
                        $this->availability->getAvailabilityPayload($profile),
                    );

                    return response()->json([
                        'success' => false,
                        'message' => $this->blockMessage($attendanceBlock),
                        'data' => $payload,
                    ], 422);
                }

                $this->attendance->checkIn($user, $profile, $latitude, $longitude);
                $data = $this->availability->setOnline($profile, true);

                // If the gate rejects going online after check-in, discard that
                // session so attendance doesn't show 0m with identical in/out times.
                if (! ($data['is_online'] ?? false)) {
                    $this->attendance->discardOpenCheckIn($user);
                    $data = $this->attendance->mergeIntoAvailabilityPayload(
                        $user,
                        $profile->fresh(),
                        $this->availability->getAvailabilityPayload($profile->fresh()),
                    );

                    return response()->json([
                        'success' => false,
                        'message' => $this->blockMessage($data['block_reason'] ?? null),
                        'data' => $data,
                    ], 422);
                }
            } else {
                $this->attendance->checkOut($user, $profile, $latitude, $longitude);
                $data = $this->availability->setOnline($profile, false);
            }
        } catch (ValidationException $e) {
            $payload = $this->attendance->mergeIntoAvailabilityPayload(
                $user,
                $profile->fresh(),
                $this->availability->getAvailabilityPayload($profile->fresh()),
            );

            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first(),
                'data' => $payload,
            ], 422);
        }

        $data = $this->attendance->mergeIntoAvailabilityPayload($user, $profile->fresh(), $data);

        if ($request->boolean('is_online') && $latitude !== null && $longitude !== null) {
            app(DeliveryAutoAssignService::class)->updateRiderLocation(
                (int) $user->id,
                $latitude,
                $longitude,
            );
        }

        return response()->json([
            'success' => true,
            'message' => $data['is_online'] ? 'You are now online.' : 'You are now offline.',
            'data' => $data,
        ]);
    }

    private function blockMessage(?string $reason): string
    {
        return match ($reason) {
            'documents_not_uploaded' => 'Upload your license and vehicle photo before going online.',
            'documents_pending_review' => 'Your documents are pending admin approval.',
            'documents_rejected' => 'Your documents were rejected. Please re-upload.',
            'reject_limit_exceeded' => 'Too many rejected offers today. Try again tomorrow or contact admin.',
            'cod_handover_required' => 'Mark today\'s COD as paid in COD history before going online.',
            'cod_handover_submitted' => 'COD marked paid for today. You can go online again tomorrow.',
            'on_approved_leave' => 'You are on approved leave today and cannot go online.',
            'on_break' => 'End your break before going online.',
            default => 'You cannot go online at this time.',
        };
    }
}
