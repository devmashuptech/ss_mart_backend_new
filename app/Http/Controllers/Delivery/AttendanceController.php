<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Services\DeliveryAutoAssignService;
use App\Services\DeliveryAvailabilityService;
use App\Services\RiderAttendanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AttendanceController extends Controller
{
    public function __construct(
        protected RiderAttendanceService $attendance,
        protected DeliveryAvailabilityService $availability,
    ) {}

    public function calendar(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'year' => 'required|integer|min:2020|max:2100',
            'month' => 'required|integer|min:1|max:12',
        ]);

        return response()->json([
            'success' => true,
            'data' => $this->attendance->calendar(
                (int) $request->user()->id,
                (int) $validated['year'],
                (int) $validated['month'],
            ),
        ]);
    }

    public function day(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => 'required|date_format:Y-m-d',
        ]);

        return response()->json([
            'success' => true,
            'data' => $this->attendance->dayDetail(
                (int) $request->user()->id,
                $validated['date'],
            ),
        ]);
    }

    public function startBreak(Request $request): JsonResponse
    {
        try {
            $profile = $this->availability->getOrCreateProfile($request->user());
            $attendance = $this->attendance->startBreak($request->user(), $profile);
            $availability = $this->attendance->mergeIntoAvailabilityPayload(
                $request->user(),
                $profile->fresh(),
                $this->availability->getAvailabilityPayload($profile->fresh()),
            );

            return response()->json([
                'success' => true,
                'message' => 'Break started. You will not receive new offers.',
                'data' => [
                    'attendance' => $attendance,
                    'availability' => $availability,
                ],
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first() ?? 'Could not start break.',
            ], 422);
        }
    }

    public function stopBreak(Request $request): JsonResponse
    {
        $request->validate([
            'latitude' => 'nullable|numeric|between:-90,90',
            'longitude' => 'nullable|numeric|between:-180,180',
        ]);

        try {
            $profile = $this->availability->getOrCreateProfile($request->user());
            $attendance = $this->attendance->endBreak($request->user(), $profile);

            if ($request->filled('latitude') && $request->filled('longitude')) {
                app(DeliveryAutoAssignService::class)->updateRiderLocation(
                    (int) $request->user()->id,
                    (float) $request->input('latitude'),
                    (float) $request->input('longitude'),
                );
            }

            $availability = $this->attendance->mergeIntoAvailabilityPayload(
                $request->user(),
                $profile->fresh(),
                $this->availability->getAvailabilityPayload($profile->fresh()),
            );

            return response()->json([
                'success' => true,
                'message' => 'Break ended. You are online again.',
                'data' => [
                    'attendance' => $attendance,
                    'availability' => $availability,
                ],
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->first() ?? 'Could not end break.',
            ], 422);
        }
    }

    public function leaveIndex(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => $this->attendance->listLeaveRequests((int) $request->user()->id)->values(),
        ]);
    }

    public function leaveStore(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'leave_type' => 'required|in:casual,sick,unpaid',
            'start_date' => 'required|date|after_or_equal:today',
            'end_date' => 'required|date|after_or_equal:start_date',
            'reason' => 'nullable|string|max:500',
        ]);

        $leave = $this->attendance->createLeaveRequest($request->user(), $validated);

        return response()->json([
            'success' => true,
            'message' => 'Leave request submitted for admin approval.',
            'data' => [
                'id' => $leave->id,
                'leave_type' => $leave->leave_type,
                'start_date' => $leave->start_date?->toDateString(),
                'end_date' => $leave->end_date?->toDateString(),
                'reason' => $leave->reason,
                'status' => $leave->status,
                'created_at' => $leave->created_at?->toIso8601String(),
            ],
        ], 201);
    }
}
