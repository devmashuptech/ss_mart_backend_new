<?php

namespace App\Services;

use App\Models\DeliveryIssueReport;
use App\Models\OrderAssignment;
use App\Models\User;
use App\Support\DeliveryIssueReason;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DeliveryIssueService
{
    public function __construct(
        protected DeliveryAutoAssignService $autoAssign,
        protected FirebaseService $firebase,
    ) {}

    public function reportIssue(
        OrderAssignment $assignment,
        User $rider,
        string $reasonCode,
        ?string $notes = null,
        ?float $latitude = null,
        ?float $longitude = null,
    ): DeliveryIssueReport {
        if (! in_array($assignment->status, ['accepted', 'picked_up', 'out_for_delivery'], true)) {
            abort(422, 'This delivery can no longer be reported.');
        }

        if (! DeliveryIssueReason::isValidForStatus($reasonCode, $assignment->status)) {
            abort(422, 'Invalid issue reason for the current delivery stage.');
        }

        if ($reasonCode === DeliveryIssueReason::OTHER && blank(trim((string) $notes))) {
            abort(422, 'Please describe the issue when selecting Other.');
        }

        $pendingExists = DeliveryIssueReport::query()
            ->where('assignment_id', $assignment->id)
            ->where('resolution', DeliveryIssueReport::RESOLUTION_PENDING)
            ->exists();

        if ($pendingExists) {
            abort(422, 'An issue has already been reported for this delivery.');
        }

        return DB::transaction(function () use ($assignment, $rider, $reasonCode, $notes, $latitude, $longitude) {
            $stage = $assignment->status;
            $orderId = (int) $assignment->order_id;
            $orderNo = DB::table('online_orders')->where('id', $orderId)->value('order_no');

            $assignment->update([
                'status' => 'delivery_failed',
                'responded_at' => now(),
                'notes' => filled($notes) ? trim((string) $notes) : $assignment->notes,
            ]);

            $report = DeliveryIssueReport::create([
                'store_id' => (int) $assignment->store_id,
                'order_id' => $orderId,
                'assignment_id' => (int) $assignment->id,
                'rider_id' => (int) $rider->id,
                'reason_code' => $reasonCode,
                'notes' => filled($notes) ? trim((string) $notes) : null,
                'assignment_status_at_report' => $stage,
                'latitude' => $latitude,
                'longitude' => $longitude,
                'resolution' => DeliveryIssueReport::RESOLUTION_PENDING,
            ]);

            if ($stage === 'accepted') {
                DB::table('online_orders')
                    ->where('id', $orderId)
                    ->update(['status' => 'PROCESSING']);

                app(OrderTrackingBroadcastService::class)->broadcastStatusChange($orderId, 'PROCESSING');
                $this->autoAssign->broadcastToAvailableRiders($orderId, excludeRiderIds: [(int) $rider->id]);

                $report->update([
                    'resolution' => DeliveryIssueReport::RESOLUTION_REASSIGNED,
                    'resolved_at' => now(),
                    'admin_note' => 'Auto-released and re-offered after rider report before pickup.',
                ]);
            }

            app(RiderBroadcastService::class)->notify(
                (int) $rider->id,
                'delivery_issue_reported',
                (int) $assignment->id,
            );

            $this->firebase->sendToUser(
                (int) $rider->id,
                'Delivery issue recorded',
                $orderNo
                    ? "Order #{$orderNo} was removed from your active list. The store will follow up."
                    : 'This delivery was removed from your active list. The store will follow up.',
                [
                    'type' => 'delivery_issue_reported',
                    'order_id' => (string) $orderId,
                    'assignment_id' => (string) $assignment->id,
                ],
            );

            return $report->fresh();
        });
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    public function pendingReportsForStore(int $storeId, int $limit = 100): Collection
    {
        return DeliveryIssueReport::query()
            ->with(['rider:id,name,phone'])
            ->where('store_id', $storeId)
            ->where('resolution', DeliveryIssueReport::RESOLUTION_PENDING)
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get()
            ->map(fn (DeliveryIssueReport $report) => $this->formatReport($report));
    }

    /**
     * @return array<string, mixed>
     */
    public function formatReport(DeliveryIssueReport $report): array
    {
        $order = DB::table('online_orders')
            ->where('id', $report->order_id)
            ->select('id', 'order_no', 'status', 'total_amount', 'payment_method')
            ->first();

        return [
            'id' => $report->id,
            'order_id' => $report->order_id,
            'order_no' => $order->order_no ?? null,
            'order_status' => $order->status ?? null,
            'order_total' => $order ? (float) $order->total_amount : 0,
            'payment_method' => $order->payment_method ?? null,
            'assignment_id' => $report->assignment_id,
            'rider_id' => $report->rider_id,
            'rider_name' => $report->rider?->name,
            'rider_phone' => $report->rider?->phone,
            'reason_code' => $report->reason_code,
            'reason_label' => DeliveryIssueReason::label($report->reason_code),
            'notes' => $report->notes,
            'assignment_status_at_report' => $report->assignment_status_at_report,
            'latitude' => $report->latitude !== null ? (float) $report->latitude : null,
            'longitude' => $report->longitude !== null ? (float) $report->longitude : null,
            'resolution' => $report->resolution,
            'admin_note' => $report->admin_note,
            'created_at' => $report->created_at?->toIso8601String(),
            'resolved_at' => $report->resolved_at?->toIso8601String(),
            'goods_with_rider' => in_array($report->assignment_status_at_report, ['picked_up', 'out_for_delivery'], true),
        ];
    }

    public function resolve(
        DeliveryIssueReport $report,
        string $action,
        int $adminUserId,
        ?string $adminNote = null,
    ): DeliveryIssueReport {
        if (! $report->isPending()) {
            abort(422, 'This issue has already been resolved.');
        }

        return match ($action) {
            'cancel_order' => $this->resolveCancelOrder($report, $adminUserId, $adminNote),
            'reassign' => $this->resolveReassign($report, $adminUserId, $adminNote),
            'returned_to_store' => $this->resolveReturnedToStore($report, $adminUserId, $adminNote),
            default => abort(422, 'Invalid resolution action.'),
        };
    }

    private function resolveCancelOrder(
        DeliveryIssueReport $report,
        int $adminUserId,
        ?string $adminNote,
    ): DeliveryIssueReport {
        $orderNo = DB::table('online_orders')->where('id', $report->order_id)->value('order_no');

        DB::table('online_orders')
            ->where('id', $report->order_id)
            ->update(['status' => 'CANCELLED']);

        app(DeliveryAssignmentService::class)->cancelAssignmentsForOrder((int) $report->order_id, $orderNo);

        return $this->markResolved($report, DeliveryIssueReport::RESOLUTION_CANCELLED, $adminUserId, $adminNote);
    }

    private function resolveReassign(
        DeliveryIssueReport $report,
        int $adminUserId,
        ?string $adminNote,
    ): DeliveryIssueReport {
        $orderId = (int) $report->order_id;

        DB::table('online_orders')
            ->where('id', $orderId)
            ->update(['status' => 'PROCESSING']);

        app(OrderTrackingBroadcastService::class)->broadcastStatusChange($orderId, 'PROCESSING');
        $this->autoAssign->broadcastToAvailableRiders($orderId, excludeRiderIds: [(int) $report->rider_id]);

        return $this->markResolved($report, DeliveryIssueReport::RESOLUTION_REASSIGNED, $adminUserId, $adminNote);
    }

    private function resolveReturnedToStore(
        DeliveryIssueReport $report,
        int $adminUserId,
        ?string $adminNote,
    ): DeliveryIssueReport {
        if (! in_array($report->assignment_status_at_report, ['picked_up', 'out_for_delivery'], true)) {
            abort(422, 'Return to store only applies after pickup.');
        }

        $orderId = (int) $report->order_id;

        DB::table('online_orders')
            ->where('id', $orderId)
            ->update(['status' => 'PROCESSING']);

        app(OrderTrackingBroadcastService::class)->broadcastStatusChange($orderId, 'PROCESSING');
        $this->autoAssign->broadcastToAvailableRiders($orderId, excludeRiderIds: [(int) $report->rider_id]);

        return $this->markResolved($report, DeliveryIssueReport::RESOLUTION_RETURNED, $adminUserId, $adminNote);
    }

    private function markResolved(
        DeliveryIssueReport $report,
        string $resolution,
        int $adminUserId,
        ?string $adminNote,
    ): DeliveryIssueReport {
        $report->update([
            'resolution' => $resolution,
            'admin_note' => filled($adminNote) ? trim($adminNote) : null,
            'resolved_by' => $adminUserId,
            'resolved_at' => now(),
        ]);

        return $report->fresh();
    }
}
