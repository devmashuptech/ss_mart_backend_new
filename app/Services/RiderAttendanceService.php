<?php

namespace App\Services;

use App\Models\DeliveryProfile;
use App\Models\OrderAssignment;
use App\Models\RiderAttendanceBreak;
use App\Models\RiderAttendanceSession;
use App\Models\RiderLeaveRequest;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class RiderAttendanceService
{
    public function __construct(
        protected DeliveryAvailabilityService $availability,
    ) {}

    public function getOpenSession(int $riderId): ?RiderAttendanceSession
    {
        return RiderAttendanceSession::query()
            ->where('rider_id', $riderId)
            ->whereNull('check_out_at')
            ->whereIn('status', [
                RiderAttendanceSession::STATUS_WORKING,
                RiderAttendanceSession::STATUS_ON_BREAK,
            ])
            ->latest('id')
            ->first();
    }

    public function isOnBreak(int $riderId): bool
    {
        $session = $this->getOpenSession($riderId);

        return $session !== null && $session->status === RiderAttendanceSession::STATUS_ON_BREAK;
    }

    public function hasActiveDelivery(int $riderId): bool
    {
        return OrderAssignment::query()
            ->where('rider_id', $riderId)
            ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
            ->exists();
    }

    public function isOnApprovedLeave(int $riderId, ?Carbon $date = null): bool
    {
        $date ??= now();

        return RiderLeaveRequest::query()
            ->where('rider_id', $riderId)
            ->where('status', RiderLeaveRequest::STATUS_APPROVED)
            ->whereDate('start_date', '<=', $date)
            ->whereDate('end_date', '>=', $date)
            ->exists();
    }

    public function goOnlineBlockReason(User $rider, DeliveryProfile $profile): ?string
    {
        if ($this->isOnApprovedLeave((int) $rider->id)) {
            return 'on_approved_leave';
        }

        $session = $this->getOpenSession((int) $rider->id);
        if ($session && $session->status === RiderAttendanceSession::STATUS_ON_BREAK) {
            return 'on_break';
        }

        return null;
    }

    public function checkIn(
        User $rider,
        DeliveryProfile $profile,
        ?float $latitude = null,
        ?float $longitude = null,
    ): RiderAttendanceSession {
        $this->ensureOpenSessionsSplitThrough();

        if ($this->isOnApprovedLeave((int) $rider->id)) {
            throw ValidationException::withMessages([
                'is_online' => ['You are on approved leave today and cannot go online.'],
            ]);
        }

        $existing = $this->getOpenSession((int) $rider->id);
        if ($existing) {
            return $existing;
        }

        $closedToday = RiderAttendanceSession::query()
            ->where('rider_id', $rider->id)
            ->whereDate('attendance_date', now())
            ->where('status', RiderAttendanceSession::STATUS_CLOSED)
            ->orderBy('check_in_at')
            ->first();

        if ($closedToday) {
            $closedToday->update([
                'check_out_at' => null,
                'status' => RiderAttendanceSession::STATUS_WORKING,
            ]);

            return $closedToday->fresh();
        }

        return RiderAttendanceSession::create([
            'rider_id' => $rider->id,
            'store_id' => $profile->store_id ?? $rider->store_id ?? 1,
            'attendance_date' => now()->toDateString(),
            'check_in_at' => now(),
            'status' => RiderAttendanceSession::STATUS_WORKING,
            'check_in_latitude' => $latitude,
            'check_in_longitude' => $longitude,
        ]);
    }

    public function checkOut(
        User $rider,
        DeliveryProfile $profile,
        ?float $latitude = null,
        ?float $longitude = null,
    ): ?RiderAttendanceSession {
        $this->ensureOpenSessionsSplitThrough();

        $session = $this->getOpenSession((int) $rider->id);
        if (! $session) {
            return null;
        }

        $this->finalizeSession($session, now(), $latitude, $longitude);

        return $session->fresh(['breaks']);
    }

    public function startBreak(User $rider, DeliveryProfile $profile): array
    {
        $this->ensureOpenSessionsSplitThrough();

        if ($this->hasActiveDelivery((int) $rider->id)) {
            throw ValidationException::withMessages([
                'break' => ['Finish your active delivery before starting a break.'],
            ]);
        }

        $session = $this->getOpenSession((int) $rider->id);
        if (! $session || $session->status !== RiderAttendanceSession::STATUS_WORKING) {
            throw ValidationException::withMessages([
                'break' => ['You must be online to start a break.'],
            ]);
        }

        if (! $profile->is_online) {
            throw ValidationException::withMessages([
                'break' => ['You must be online to start a break.'],
            ]);
        }

        $this->accumulateWorkSeconds($session);

        RiderAttendanceBreak::create([
            'session_id' => $session->id,
            'started_at' => now(),
        ]);

        $session->update(['status' => RiderAttendanceSession::STATUS_ON_BREAK]);
        $this->availability->goOfflineForBreak($profile);

        return $this->attendancePayload($rider, $profile->fresh());
    }

    public function endBreak(User $rider, DeliveryProfile $profile): array
    {
        $this->ensureOpenSessionsSplitThrough();

        $session = $this->getOpenSession((int) $rider->id);
        if (! $session || $session->status !== RiderAttendanceSession::STATUS_ON_BREAK) {
            throw ValidationException::withMessages([
                'break' => ['You are not currently on a break.'],
            ]);
        }

        $openBreak = $session->openBreak;
        if ($openBreak) {
            $this->closeBreak($openBreak, now());
            $session->refresh();
            $session->update([
                'break_seconds' => (int) $session->break_seconds + (int) $openBreak->duration_seconds,
            ]);
        }

        $session->update(['status' => RiderAttendanceSession::STATUS_WORKING]);

        $this->availability->resumeOnlineAfterBreak($profile);

        return $this->attendancePayload($rider, $profile->fresh());
    }

    public function attendancePayload(User $rider, DeliveryProfile $profile): array
    {
        $this->ensureOpenSessionsSplitThrough();

        $session = $this->getOpenSession((int) $rider->id);
        $todayStats = $this->todayStats((int) $rider->id, $session);
        $openBreak = $session?->openBreak;

        return [
            'session_open' => $session !== null,
            'on_break' => $session?->status === RiderAttendanceSession::STATUS_ON_BREAK,
            'can_start_break' => $session !== null
                && $session->status === RiderAttendanceSession::STATUS_WORKING
                && $profile->is_online
                && ! $this->hasActiveDelivery((int) $rider->id),
            'can_stop_break' => $session?->status === RiderAttendanceSession::STATUS_ON_BREAK,
            'check_in_at' => $session?->check_in_at?->toIso8601String(),
            'break_started_at' => $openBreak?->started_at?->toIso8601String(),
            'work_seconds_today' => $todayStats['work_seconds'],
            'break_seconds_today' => $todayStats['break_seconds'],
            'effective_seconds_today' => $todayStats['effective_seconds'],
        ];
    }

    public function mergeIntoAvailabilityPayload(User $rider, DeliveryProfile $profile, array $payload): array
    {
        return array_merge($payload, [
            'attendance' => $this->attendancePayload($rider, $profile),
        ]);
    }

    public function calendar(int $riderId, int $year, int $month): array
    {
        $this->ensureOpenSessionsSplitThrough();

        $start = Carbon::create($year, $month, 1)->startOfMonth();
        $end = $start->copy()->endOfMonth();

        $sessions = RiderAttendanceSession::query()
            ->where('rider_id', $riderId)
            ->whereBetween('attendance_date', [$start->toDateString(), $end->toDateString()])
            ->with('breaks')
            ->get()
            ->groupBy(fn (RiderAttendanceSession $session) => $session->attendance_date->toDateString());

        $leaveDays = $this->approvedLeaveDatesForMonth($riderId, $start, $end);

        $days = [];
        $cursor = $start->copy();
        while ($cursor->lte($end)) {
            $key = $cursor->toDateString();
            $daySessions = $sessions->get($key, collect());
            $totals = $this->dayDisplayTotals($daySessions);

            $days[] = [
                'date' => $key,
                'is_leave' => in_array($key, $leaveDays, true),
                'has_session' => $daySessions->isNotEmpty(),
                'work_seconds' => $totals['work_seconds'],
                'break_seconds' => $totals['break_seconds'],
                'effective_seconds' => $totals['effective_seconds'],
                'status' => $daySessions->firstWhere(fn (RiderAttendanceSession $session) => $session->isOpen())?->status
                    ?? $daySessions->last()?->status,
            ];

            $cursor->addDay();
        }

        return [
            'year' => $year,
            'month' => $month,
            'days' => $days,
            'summary' => $this->monthSummary($riderId, $year, $month, $sessions, $leaveDays),
        ];
    }

    public function dayDetail(int $riderId, string $date): array
    {
        $this->ensureOpenSessionsSplitThrough();

        $day = Carbon::parse($date)->startOfDay();

        $sessions = RiderAttendanceSession::query()
            ->where('rider_id', $riderId)
            ->whereDate('attendance_date', $day)
            ->with('breaks')
            ->orderBy('check_in_at')
            ->get();

        $isLeave = $this->isOnApprovedLeave($riderId, $day);

        if ($sessions->isEmpty()) {
            return [
                'date' => $day->toDateString(),
                'is_leave' => $isLeave,
                'session' => null,
            ];
        }

        $totals = $this->dayDisplayTotals($sessions);
        $primary = $sessions->first();
        $latest = $sessions->last();
        $openSession = $sessions->first(fn (RiderAttendanceSession $session) => $session->isOpen());
        $allBreaks = $sessions->flatMap(fn (RiderAttendanceSession $session) => $session->breaks)->values();

        return [
            'date' => $day->toDateString(),
            'is_leave' => $isLeave,
            'session' => [
                'id' => $primary->id,
                'status' => $openSession?->status ?? $latest->status,
                'check_in_at' => $primary->check_in_at?->toIso8601String(),
                'check_out_at' => $openSession ? null : $latest->check_out_at?->toIso8601String(),
                'work_seconds' => $totals['work_seconds'],
                'break_seconds' => $totals['break_seconds'],
                'effective_seconds' => $totals['effective_seconds'],
                'breaks' => $allBreaks->map(fn (RiderAttendanceBreak $break) => [
                    'id' => $break->id,
                    'started_at' => $break->started_at?->toIso8601String(),
                    'ended_at' => $break->ended_at?->toIso8601String(),
                    'duration_seconds' => $break->ended_at
                        ? $this->breakDurationSeconds($break)
                        : max(0, $this->secondsBetween($break->started_at, now())),
                ])->values(),
            ],
        ];
    }

    public function listLeaveRequests(int $riderId): Collection
    {
        return RiderLeaveRequest::query()
            ->where('rider_id', $riderId)
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->map(fn (RiderLeaveRequest $request) => $this->formatLeaveRequest($request));
    }

    public function createLeaveRequest(User $rider, array $data): RiderLeaveRequest
    {
        $start = Carbon::parse($data['start_date'])->startOfDay();
        $end = Carbon::parse($data['end_date'])->startOfDay();

        if ($end->lt($start)) {
            throw ValidationException::withMessages([
                'end_date' => ['End date must be on or after start date.'],
            ]);
        }

        $overlap = RiderLeaveRequest::query()
            ->where('rider_id', $rider->id)
            ->whereIn('status', [RiderLeaveRequest::STATUS_PENDING, RiderLeaveRequest::STATUS_APPROVED])
            ->whereDate('start_date', '<=', $end)
            ->whereDate('end_date', '>=', $start)
            ->exists();

        if ($overlap) {
            throw ValidationException::withMessages([
                'start_date' => ['You already have a leave request overlapping these dates.'],
            ]);
        }

        return RiderLeaveRequest::create([
            'rider_id' => $rider->id,
            'store_id' => $rider->store_id ?? 1,
            'leave_type' => $data['leave_type'],
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'reason' => $data['reason'] ?? null,
            'status' => RiderLeaveRequest::STATUS_PENDING,
        ]);
    }

    public function pendingLeaveRequestsForStore(int $storeId): Collection
    {
        return RiderLeaveRequest::query()
            ->with('rider:id,name,phone')
            ->where('store_id', $storeId)
            ->where('status', RiderLeaveRequest::STATUS_PENDING)
            ->orderBy('start_date')
            ->get()
            ->map(fn (RiderLeaveRequest $request) => $this->formatLeaveRequest($request, true));
    }

    public function reviewLeaveRequest(
        RiderLeaveRequest $request,
        string $status,
        int $adminId,
        ?string $adminNote = null,
    ): RiderLeaveRequest {
        if ($request->status !== RiderLeaveRequest::STATUS_PENDING) {
            throw ValidationException::withMessages([
                'status' => ['This leave request has already been reviewed.'],
            ]);
        }

        $request->update([
            'status' => $status,
            'reviewed_by' => $adminId,
            'reviewed_at' => now(),
            'admin_note' => $adminNote,
        ]);

        return $request->fresh(['rider:id,name,phone']);
    }

    public function storeAttendanceReport(int $storeId, int $year, int $month): array
    {
        $this->ensureOpenSessionsSplitThrough();

        $start = Carbon::create($year, $month, 1)->startOfMonth();
        $end = $start->copy()->endOfMonth();

        $sessions = RiderAttendanceSession::query()
            ->with(['rider:id,name,phone', 'breaks'])
            ->where('store_id', $storeId)
            ->whereBetween('attendance_date', [$start->toDateString(), $end->toDateString()])
            ->get()
            ->groupBy('rider_id');

        $riders = User::query()
            ->where('role', 'deliver_boy')
            ->where('store_id', $storeId)
            ->orderBy('name')
            ->get(['id', 'name', 'phone']);

        return $riders->map(function (User $rider) use ($sessions, $start, $end) {
            $riderSessions = $sessions->get($rider->id, collect());
            $leaveDays = $this->approvedLeaveDatesForMonth((int) $rider->id, $start, $end);

            $workSeconds = 0;
            $breakSeconds = 0;
            $presentDays = 0;

            foreach ($riderSessions->groupBy(fn (RiderAttendanceSession $session) => $session->attendance_date->toDateString()) as $daySessions) {
                $totals = $this->dayDisplayTotals($daySessions);
                if ($totals['work_seconds'] > 0 || $daySessions->isNotEmpty()) {
                    $presentDays++;
                }
                $workSeconds += $totals['work_seconds'];
                $breakSeconds += $totals['break_seconds'];
            }

            return [
                'rider_id' => $rider->id,
                'rider_name' => $rider->name,
                'rider_phone' => $rider->phone,
                'present_days' => $presentDays,
                'leave_days' => count($leaveDays),
                'work_seconds' => $workSeconds,
                'break_seconds' => $breakSeconds,
                'effective_seconds' => max(0, $workSeconds - $breakSeconds),
            ];
        })->values()->all();
    }

    public function storeDailyAttendanceReport(int $storeId, string $date): array
    {
        $this->ensureOpenSessionsSplitThrough();

        $day = Carbon::parse($date)->startOfDay();

        $sessions = RiderAttendanceSession::query()
            ->where('store_id', $storeId)
            ->whereDate('attendance_date', $day)
            ->with('breaks')
            ->get()
            ->groupBy('rider_id');

        $riders = User::query()
            ->where('role', 'deliver_boy')
            ->where('store_id', $storeId)
            ->orderBy('name')
            ->get(['id', 'name', 'phone']);

        return $riders->map(function (User $rider) use ($sessions, $day) {
            $riderSessions = $sessions->get($rider->id, collect());
            $isLeave = $this->isOnApprovedLeave((int) $rider->id, $day);
            $totals = $this->dayDisplayTotals($riderSessions);
            $openSession = $riderSessions->first(fn (RiderAttendanceSession $session) => $session->isOpen());
            $primary = $riderSessions->sortBy('check_in_at')->first();
            $latest = $riderSessions->sortBy('check_in_at')->last();

            return [
                'rider_id' => $rider->id,
                'rider_name' => $rider->name,
                'rider_phone' => $rider->phone,
                'is_leave' => $isLeave,
                'has_session' => $riderSessions->isNotEmpty(),
                'status' => $openSession?->status ?? $latest?->status,
                'check_in_at' => $primary?->check_in_at?->toIso8601String(),
                'check_out_at' => $openSession ? null : $latest?->check_out_at?->toIso8601String(),
                'work_seconds' => $totals['work_seconds'],
                'break_seconds' => $totals['break_seconds'],
                'effective_seconds' => $totals['effective_seconds'],
            ];
        })->values()->all();
    }

    public function closeStaleOpenSessions(?Carbon $asOf = null): int
    {
        $asOf ??= now();

        return $this->ensureOpenSessionsSplitThrough($asOf->copy()->startOfDay());
    }

    /**
     * Close open sessions at each midnight boundary and continue on the next calendar day
     * when the rider is still online and forgot to go offline.
     */
    public function ensureOpenSessionsSplitThrough(?Carbon $through = null): int
    {
        $through ??= now()->copy()->startOfDay();
        $closed = 0;

        $openSessions = RiderAttendanceSession::query()
            ->whereNull('check_out_at')
            ->whereIn('status', [
                RiderAttendanceSession::STATUS_WORKING,
                RiderAttendanceSession::STATUS_ON_BREAK,
            ])
            ->orderBy('id')
            ->get();

        foreach ($openSessions as $session) {
            $day = $session->attendance_date->copy()->startOfDay();

            while ($day->lt($through)) {
                $wasOnBreak = $session->status === RiderAttendanceSession::STATUS_ON_BREAK;
                $dayEnd = $day->copy()->endOfDay();

                $this->finalizeSession($session, $dayEnd);
                $closed++;

                $nextDay = $day->copy()->addDay();
                if ($nextDay->gte($through)) {
                    break;
                }

                $session = $this->createContinuationSession($session, $nextDay, $wasOnBreak);
                $day = $nextDay;
            }
        }

        return $closed;
    }

    private function todayStats(int $riderId, ?RiderAttendanceSession $openSession): array
    {
        $sessions = RiderAttendanceSession::query()
            ->where('rider_id', $riderId)
            ->whereDate('attendance_date', now())
            ->with('breaks')
            ->get();

        return $this->dayDisplayTotals($sessions);
    }

    private function dayDisplayTotals(Collection $sessions): array
    {
        if ($sessions->isEmpty()) {
            return [
                'work_seconds' => 0,
                'break_seconds' => 0,
                'effective_seconds' => 0,
            ];
        }

        $ordered = $sessions->sortBy('check_in_at')->values();
        $firstCheckIn = $ordered->first()->check_in_at;
        $openSession = $ordered->first(fn (RiderAttendanceSession $session) => $session->isOpen());
        $periodEnd = $openSession
            ? $this->periodEndForOpenSession($openSession)
            : $ordered->max(fn (RiderAttendanceSession $session) => $session->check_out_at);

        $onlineGross = $firstCheckIn && $periodEnd
            ? $this->secondsBetween($firstCheckIn, $periodEnd)
            : 0;

        $breakSeconds = 0;
        foreach ($ordered as $session) {
            foreach ($session->breaks as $break) {
                if ($break->ended_at) {
                    $breakSeconds += $this->breakDurationSeconds($break);
                } elseif ($session->isOpen() && $session->status === RiderAttendanceSession::STATUS_ON_BREAK) {
                    $breakSeconds += $this->secondsBetween($break->started_at, now());
                }
            }
        }

        return [
            'work_seconds' => $onlineGross,
            'break_seconds' => $breakSeconds,
            'effective_seconds' => max(0, $onlineGross - $breakSeconds),
        ];
    }

    private function resolvedSessionDisplayTotals(RiderAttendanceSession $session): array
    {
        $session->loadMissing('breaks');
        $now = now();

        if ($session->isOpen()) {
            $onlineGross = $this->secondsBetween(
                $session->check_in_at,
                $this->periodEndForOpenSession($session, $now),
            );
        } elseif ($session->check_out_at) {
            $onlineGross = $this->secondsBetween($session->check_in_at, $session->check_out_at);
        } else {
            $onlineGross = max(0, (int) $session->work_seconds + (int) $session->break_seconds);
        }

        $breakSeconds = 0;
        foreach ($session->breaks as $break) {
            if ($break->ended_at) {
                $breakSeconds += $this->breakDurationSeconds($break);
            } elseif ($session->isOpen() && $session->status === RiderAttendanceSession::STATUS_ON_BREAK) {
                $breakSeconds += $this->secondsBetween($break->started_at, $now);
            }
        }

        if ($breakSeconds === 0) {
            $breakSeconds = (int) $session->break_seconds;
        }

        return [
            'work_seconds' => $onlineGross,
            'break_seconds' => $breakSeconds,
            'effective_seconds' => max(0, $onlineGross - $breakSeconds),
        ];
    }

    private function breakDurationSeconds(RiderAttendanceBreak $break): int
    {
        if ((int) $break->duration_seconds > 0) {
            return (int) $break->duration_seconds;
        }

        if ($break->ended_at && $break->started_at) {
            return $this->secondsBetween($break->started_at, $break->ended_at);
        }

        return 0;
    }

    private function secondsBetween(\DateTimeInterface $from, \DateTimeInterface $to): int
    {
        return max(0, (int) $this->asCarbon($from)->diffInSeconds($this->asCarbon($to), true));
    }

    private function monthSummary(
        int $riderId,
        int $year,
        int $month,
        Collection $sessions,
        array $leaveDays,
    ): array {
        $workSeconds = 0;
        $breakSeconds = 0;
        $presentDays = 0;

        foreach ($sessions as $dateKey => $daySessions) {
            $totals = $this->dayDisplayTotals(collect($daySessions));
            if ($totals['work_seconds'] > 0 || collect($daySessions)->isNotEmpty()) {
                $presentDays++;
            }
            $workSeconds += $totals['work_seconds'];
            $breakSeconds += $totals['break_seconds'];
        }

        return [
            'total_work_seconds' => $workSeconds,
            'total_break_seconds' => $breakSeconds,
            'total_effective_seconds' => max(0, $workSeconds - $breakSeconds),
            'present_days' => $presentDays,
            'leave_days' => count($leaveDays),
        ];
    }

    private function approvedLeaveDatesForMonth(int $riderId, Carbon $start, Carbon $end): array
    {
        $requests = RiderLeaveRequest::query()
            ->where('rider_id', $riderId)
            ->where('status', RiderLeaveRequest::STATUS_APPROVED)
            ->whereDate('start_date', '<=', $end)
            ->whereDate('end_date', '>=', $start)
            ->get();

        $dates = [];
        foreach ($requests as $request) {
            $cursor = $request->start_date->copy()->max($start);
            $requestEnd = $request->end_date->copy()->min($end);
            while ($cursor->lte($requestEnd)) {
                $dates[] = $cursor->toDateString();
                $cursor->addDay();
            }
        }

        return array_values(array_unique($dates));
    }

    private function liveSessionSeconds(RiderAttendanceSession $session): array
    {
        $totals = $this->resolvedSessionDisplayTotals($session);

        return [
            'work_seconds' => $totals['work_seconds'],
            'break_seconds' => $totals['break_seconds'],
        ];
    }

    private function currentWorkSegmentStart(RiderAttendanceSession $session): Carbon
    {
        $lastBreakEnd = $session->breaks()
            ->whereNotNull('ended_at')
            ->orderByDesc('ended_at')
            ->value('ended_at');

        $start = $lastBreakEnd ?? $session->check_in_at;

        return $this->asCarbon($start instanceof \DateTimeInterface ? $start : (string) $start);
    }

    private function accumulateWorkSeconds(RiderAttendanceSession $session): void
    {
        $segmentStart = $this->currentWorkSegmentStart($session);
        $segmentSeconds = $this->secondsBetween($segmentStart, now());

        $session->update([
            'work_seconds' => (int) $session->work_seconds + $segmentSeconds,
        ]);
    }

    private function closeBreak(RiderAttendanceBreak $break, \DateTimeInterface $endedAt): void
    {
        $ended = $this->asCarbon($endedAt);
        $duration = $this->secondsBetween($break->started_at, $ended);
        $break->update([
            'ended_at' => $ended,
            'duration_seconds' => $duration,
        ]);
    }

    private function periodEndForOpenSession(
        RiderAttendanceSession $session,
        ?Carbon $asOf = null,
    ): Carbon {
        $asOf ??= now();
        $now = $this->asCarbon($asOf);
        $dayEnd = $session->attendance_date->copy()->endOfDay();

        return $now->lte($dayEnd) ? $now : $dayEnd;
    }

    private function createContinuationSession(
        RiderAttendanceSession $previous,
        Carbon $day,
        bool $resumeOnBreak,
    ): RiderAttendanceSession {
        $checkIn = $day->copy()->startOfDay();

        $session = RiderAttendanceSession::create([
            'rider_id' => $previous->rider_id,
            'store_id' => $previous->store_id,
            'attendance_date' => $day->toDateString(),
            'check_in_at' => $checkIn,
            'status' => $resumeOnBreak
                ? RiderAttendanceSession::STATUS_ON_BREAK
                : RiderAttendanceSession::STATUS_WORKING,
            'check_in_latitude' => $previous->check_in_latitude,
            'check_in_longitude' => $previous->check_in_longitude,
        ]);

        if ($resumeOnBreak) {
            RiderAttendanceBreak::create([
                'session_id' => $session->id,
                'started_at' => $checkIn,
            ]);
        }

        return $session;
    }

    private function finalizeSession(
        RiderAttendanceSession $session,
        \DateTimeInterface $checkoutAt,
        ?float $latitude = null,
        ?float $longitude = null,
    ): void {
        $checkout = $this->asCarbon($checkoutAt);
        $session->loadMissing('breaks');

        if ($session->status === RiderAttendanceSession::STATUS_ON_BREAK) {
            $openBreak = $session->openBreak;
            if ($openBreak) {
                $this->closeBreak($openBreak, $checkout);
                $session->refresh();
            }
        }

        $breakSeconds = 0;
        foreach ($session->fresh()->breaks as $break) {
            if ($break->ended_at) {
                $breakSeconds += $this->breakDurationSeconds($break);
            }
        }

        $onlineGross = $this->secondsBetween($session->check_in_at, $checkout);

        $session->update([
            'work_seconds' => $onlineGross,
            'break_seconds' => $breakSeconds,
            'check_out_at' => $checkout,
            'status' => RiderAttendanceSession::STATUS_CLOSED,
            'check_out_latitude' => $latitude,
            'check_out_longitude' => $longitude,
        ]);
    }

    private function asCarbon(\DateTimeInterface|string $value): Carbon
    {
        return Carbon::instance($value instanceof \DateTimeInterface ? $value : Carbon::parse($value));
    }

    private function formatLeaveRequest(RiderLeaveRequest $request, bool $withRider = false): array
    {
        $data = [
            'id' => $request->id,
            'leave_type' => $request->leave_type,
            'start_date' => $request->start_date?->toDateString(),
            'end_date' => $request->end_date?->toDateString(),
            'reason' => $request->reason,
            'status' => $request->status,
            'admin_note' => $request->admin_note,
            'reviewed_at' => $request->reviewed_at?->toIso8601String(),
            'created_at' => $request->created_at?->toIso8601String(),
        ];

        if ($withRider) {
            $data['rider_id'] = $request->rider_id;
            $data['rider_name'] = $request->rider?->name;
            $data['rider_phone'] = $request->rider?->phone;
        }

        return $data;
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
            'on_approved_leave' => 'You are on approved leave today.',
            default => 'You cannot go online at this time.',
        };
    }
}
