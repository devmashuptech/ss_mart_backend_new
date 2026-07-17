<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\RiderLeaveRequest;
use App\Services\RiderAttendanceService;
use App\Services\StoreService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Inertia\Inertia;
use Inertia\Response;

class RiderAttendanceController extends Controller
{
    public function __construct(
        protected RiderAttendanceService $attendance,
    ) {}

    public function index(Request $request): Response
    {
        $year = (int) $request->input('year', now()->year);
        $month = (int) $request->input('month', now()->month);
        $date = $request->input('date', now()->toDateString());
        $view = $request->input('view', 'monthly');
        $storeId = StoreService::currentId();

        return Inertia::render('Admin/Delivery/RiderAttendance/Index', [
            'view' => in_array($view, ['monthly', 'daily'], true) ? $view : 'monthly',
            'year' => $year,
            'month' => $month,
            'date' => $date,
            'attendance' => $view === 'daily'
                ? $this->attendance->storeDailyAttendanceReport($storeId, $date)
                : $this->attendance->storeAttendanceReport($storeId, $year, $month),
            'leaveRequests' => $this->attendance->pendingLeaveRequestsForStore($storeId)->values(),
        ]);
    }

    public function report(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'view' => 'sometimes|in:monthly,daily',
            'year' => 'required_if:view,monthly|integer|min:2020|max:2100',
            'month' => 'required_if:view,monthly|integer|min:1|max:12',
            'date' => 'required_if:view,daily|date_format:Y-m-d',
        ]);

        $view = $validated['view'] ?? 'monthly';
        $storeId = StoreService::currentId();

        $data = $view === 'daily'
            ? $this->attendance->storeDailyAttendanceReport($storeId, $validated['date'])
            : $this->attendance->storeAttendanceReport(
                $storeId,
                (int) $validated['year'],
                (int) $validated['month'],
            );

        return response()->json([
            'type' => 'success',
            'data' => $data,
        ]);
    }

    public function dailyReport(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'date' => 'required|date_format:Y-m-d',
        ]);

        return response()->json([
            'type' => 'success',
            'data' => $this->attendance->storeDailyAttendanceReport(
                StoreService::currentId(),
                $validated['date'],
            ),
        ]);
    }

    public function leaveList(): JsonResponse
    {
        return response()->json([
            'type' => 'success',
            'data' => $this->attendance->pendingLeaveRequestsForStore(StoreService::currentId())->values(),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $validated = $request->validate([
            'view' => 'required|in:monthly,daily',
            'format' => 'sometimes|in:csv,xls',
            'year' => 'required_if:view,monthly|integer|min:2020|max:2100',
            'month' => 'required_if:view,monthly|integer|min:1|max:12',
            'date' => 'required_if:view,daily|date_format:Y-m-d',
        ]);

        $view = $validated['view'];
        $format = $validated['format'] ?? 'csv';
        $storeId = StoreService::currentId();

        $rows = $view === 'daily'
            ? $this->attendance->storeDailyAttendanceReport($storeId, $validated['date'])
            : $this->attendance->storeAttendanceReport(
                $storeId,
                (int) $validated['year'],
                (int) $validated['month'],
            );

        $extension = $format === 'csv' ? 'csv' : 'xls';
        $filename = $view === 'daily'
            ? sprintf('rider-attendance-daily-%s.%s', $validated['date'], $extension)
            : sprintf(
                'rider-attendance-monthly-%04d-%02d.%s',
                (int) $validated['year'],
                (int) $validated['month'],
                $extension,
            );

        $headers = $view === 'daily'
            ? ['Rider', 'Phone', 'Leave', 'Check-in', 'Check-out', 'Online', 'Break', 'Effective', 'Status']
            : ['Rider', 'Phone', 'Present days', 'Leave days', 'Online', 'Break', 'Effective'];

        $contentType = $format === 'csv'
            ? 'text/csv; charset=UTF-8'
            : 'application/vnd.ms-excel; charset=UTF-8';

        return response()->streamDownload(function () use ($rows, $headers, $view) {
            echo "\xEF\xBB\xBF";
            $out = fopen('php://output', 'w');
            fputcsv($out, $headers);

            foreach ($rows as $row) {
                if ($view === 'daily') {
                    fputcsv($out, [
                        $row['rider_name'] ?? '',
                        $row['rider_phone'] ?? '',
                        ! empty($row['is_leave']) ? 'Yes' : 'No',
                        $this->formatExportDateTime($row['check_in_at'] ?? null),
                        $this->formatExportDateTime($row['check_out_at'] ?? null),
                        $this->formatExportHours((int) ($row['work_seconds'] ?? 0)),
                        $this->formatExportHours((int) ($row['break_seconds'] ?? 0)),
                        $this->formatExportHours((int) ($row['effective_seconds'] ?? 0)),
                        str_replace('_', ' ', (string) ($row['status'] ?? '')),
                    ]);
                } else {
                    fputcsv($out, [
                        $row['rider_name'] ?? '',
                        $row['rider_phone'] ?? '',
                        $row['present_days'] ?? 0,
                        $row['leave_days'] ?? 0,
                        $this->formatExportHours((int) ($row['work_seconds'] ?? 0)),
                        $this->formatExportHours((int) ($row['break_seconds'] ?? 0)),
                        $this->formatExportHours((int) ($row['effective_seconds'] ?? 0)),
                    ]);
                }
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => $contentType,
        ]);
    }

    private function formatExportHours(int $seconds): string
    {
        $hours = intdiv($seconds, 3600);
        $minutes = intdiv($seconds % 3600, 60);

        return sprintf('%dh %dm', $hours, $minutes);
    }

    private function formatExportDateTime(?string $iso): string
    {
        if ($iso === null || $iso === '') {
            return '';
        }

        try {
            return \Illuminate\Support\Carbon::parse($iso)->timezone(config('app.timezone'))->format('d M Y h:i A');
        } catch (\Throwable) {
            return $iso;
        }
    }

    public function reviewLeave(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:approved,rejected',
            'admin_note' => 'nullable|string|max:500',
        ]);

        $leave = RiderLeaveRequest::query()
            ->where('id', $id)
            ->where('store_id', StoreService::currentId())
            ->firstOrFail();

        $reviewed = $this->attendance->reviewLeaveRequest(
            $leave,
            $validated['status'],
            (int) $request->user()->id,
            $validated['admin_note'] ?? null,
        );

        return response()->json([
            'type' => 'success',
            'message' => $validated['status'] === 'approved'
                ? 'Leave request approved.'
                : 'Leave request rejected.',
            'data' => [
                'id' => $reviewed->id,
                'status' => $reviewed->status,
                'admin_note' => $reviewed->admin_note,
                'reviewed_at' => $reviewed->reviewed_at?->toIso8601String(),
                'rider_name' => $reviewed->rider?->name,
            ],
        ]);
    }
}
