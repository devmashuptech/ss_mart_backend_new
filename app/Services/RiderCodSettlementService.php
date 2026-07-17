<?php

namespace App\Services;

use App\Models\OrderAssignment;
use App\Models\RiderCodDailySummary;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RiderCodSettlementService
{
    public function __construct(
        protected RiderEarningsCalculator $calculator,
    ) {}

    public function syncForDate(int $riderId, int $storeId, Carbon $date): RiderCodDailySummary
    {
        $assignments = $this->codAssignmentsForDate($riderId, $storeId, $date);
        $this->ensureHandoverStatuses($assignments);

        $summary = RiderCodDailySummary::query()->firstOrNew([
            'store_id' => $storeId,
            'rider_id' => $riderId,
            'summary_date' => $date->toDateString(),
        ]);

        $totals = $this->aggregateAssignments($assignments);
        $summary->cod_due = $totals['cod_due'];
        $summary->order_count = $totals['order_count'];
        $summary->rider_submitted_amount = $totals['rider_submitted_amount'] > 0
            ? $totals['rider_submitted_amount']
            : null;
        $summary->cod_received = $totals['cod_received_amount'] > 0
            ? $totals['cod_received_amount']
            : null;

        if ($totals['order_count'] === 0) {
            if (! $summary->exists) {
                return $summary;
            }

            $summary->status = RiderCodDailySummary::STATUS_RECEIVED;
            $summary->cod_received = 0;
            $summary->save();

            return $summary->fresh();
        }

        $summary->status = $this->deriveDailyStatus($totals);
        $summary->rider_submitted_at = $totals['rider_submitted_count'] > 0
            ? ($summary->rider_submitted_at ?? now())
            : null;
        $summary->received_at = $totals['received_count'] === $totals['order_count']
            ? ($summary->received_at ?? now())
            : ($totals['received_count'] > 0 ? $summary->received_at : null);

        $summary->save();

        return $summary->fresh();
    }

    public function syncToday(int $riderId, int $storeId): RiderCodDailySummary
    {
        return $this->syncForDate($riderId, $storeId, Carbon::today());
    }

    /**
     * @return Collection<int, OrderAssignment>
     */
    public function codAssignmentsForDate(int $riderId, int $storeId, Carbon $date): Collection
    {
        return $this->calculator->codAssignmentsForDate($riderId, $storeId, $date);
    }

    /**
     * @return array<string, mixed>
     */
    public function formatSummary(RiderCodDailySummary $summary, bool $includeOrders = false): array
    {
        $assignments = $this->codAssignmentsForDate(
            (int) $summary->rider_id,
            (int) $summary->store_id,
            Carbon::parse($summary->summary_date)->startOfDay(),
        );
        $totals = $this->aggregateAssignments($assignments);

        $payload = [
            'id' => $summary->id,
            'summary_date' => $summary->summary_date?->toDateString(),
            'order_count' => (int) $summary->order_count,
            'cod_due' => (float) $summary->cod_due,
            'cod_pending' => $totals['cod_pending_amount'],
            'cod_submitted' => $totals['rider_submitted_amount'],
            'cod_received' => $summary->cod_received !== null ? (float) $summary->cod_received : null,
            'paid_count' => $totals['rider_submitted_count'] + $totals['received_count'],
            'pending_count' => $totals['pending_count'],
            'status' => $summary->status,
            'rider_submitted_at' => $summary->rider_submitted_at?->toIso8601String(),
            'rider_submitted_amount' => $summary->rider_submitted_amount !== null
                ? (float) $summary->rider_submitted_amount
                : null,
            'rider_note' => $summary->rider_note,
            'received_at' => $summary->received_at?->toIso8601String(),
            'admin_note' => $summary->admin_note,
            'rider_acknowledged' => $totals['rider_submitted_count'] > 0 || $totals['received_count'] > 0,
            'store_acknowledged' => $totals['received_count'] > 0,
            'received_by_admin' => $totals['received_count'] === $totals['order_count'] && $totals['order_count'] > 0,
            'can_admin_receive' => $totals['awaiting_admin_count'] > 0,
            'can_mark_all_paid' => $totals['pending_count'] > 0,
            'can_admin_receive_all' => $totals['awaiting_admin_count'] > 0,
        ];

        if ($includeOrders) {
            $payload['orders'] = $assignments
                ->map(fn (OrderAssignment $assignment) => $this->formatOrderHandover($assignment))
                ->values()
                ->all();
        }

        return $payload;
    }

    /**
     * @return array<string, mixed>
     */
    public function formatOrderHandover(OrderAssignment $assignment): array
    {
        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        $amount = round($this->calculator->resolveCodCollected($assignment), 2);
        $status = $assignment->cod_handover_status ?? OrderAssignment::COD_HANDOVER_PENDING;

        return [
            'assignment_id' => $assignment->id,
            'order_id' => $assignment->order_id,
            'order_no' => $order?->order_no,
            'amount' => $amount,
            'collection_method' => $assignment->cod_collection_method,
            'paid_via_upi' => $assignment->cod_collection_method === OrderAssignment::COD_COLLECTION_UPI,
            'status' => $status,
            'delivered_at' => $assignment->delivered_at?->toIso8601String(),
            'rider_submitted_at' => $assignment->cod_rider_submitted_at?->toIso8601String(),
            'received_at' => $assignment->cod_received_at?->toIso8601String(),
            'received_amount' => $assignment->cod_received_amount !== null
                ? (float) $assignment->cod_received_amount
                : null,
            'can_rider_submit' => $status === OrderAssignment::COD_HANDOVER_PENDING && $amount > 0,
            'can_admin_receive' => $status === OrderAssignment::COD_HANDOVER_RIDER_SUBMITTED,
        ];
    }

    public function riderSubmitOrderHandover(User $user, int $assignmentId): OrderAssignment
    {
        $assignment = $this->findRiderCodAssignment($user, $assignmentId);
        $this->assertCanRiderSubmit($assignment);

        $assignment->update([
            'cod_handover_status' => OrderAssignment::COD_HANDOVER_RIDER_SUBMITTED,
            'cod_rider_submitted_at' => now(),
        ]);

        $this->syncForDate(
            (int) $user->id,
            (int) $user->store_id,
            Carbon::parse($assignment->delivered_at ?? now())->startOfDay(),
        );

        return $assignment->fresh();
    }

    /**
     * @return array{submitted_count: int, summary: RiderCodDailySummary}
     */
    public function riderSubmitAllForDate(User $user, Carbon $date): array
    {
        $assignments = $this->codAssignmentsForDate((int) $user->id, (int) $user->store_id, $date)
            ->filter(fn (OrderAssignment $assignment) => ($assignment->cod_handover_status ?? OrderAssignment::COD_HANDOVER_PENDING)
                === OrderAssignment::COD_HANDOVER_PENDING);

        if ($assignments->isEmpty()) {
            throw ValidationException::withMessages([
                'summary_date' => 'No pending COD orders for this date.',
            ]);
        }

        foreach ($assignments as $assignment) {
            $assignment->update([
                'cod_handover_status' => OrderAssignment::COD_HANDOVER_RIDER_SUBMITTED,
                'cod_rider_submitted_at' => now(),
            ]);
        }

        $summary = $this->syncForDate((int) $user->id, (int) $user->store_id, $date);

        return [
            'submitted_count' => $assignments->count(),
            'summary' => $summary,
        ];
    }

    public function riderSubmitHandover(
        RiderCodDailySummary $summary,
        float $amount,
        ?string $note = null,
    ): RiderCodDailySummary {
        $user = User::query()->findOrFail($summary->rider_id);
        $date = Carbon::parse($summary->summary_date)->startOfDay();
        $result = $this->riderSubmitAllForDate($user, $date);

        $fresh = $result['summary'];
        if ($note !== null) {
            $fresh->rider_note = $note;
            $fresh->save();
        }

        return $fresh->fresh();
    }

    public function goOnlineBlockReason(int $riderId, int $storeId): ?string
    {
        return null;
    }

    public function adminMarkOrderReceived(
        OrderAssignment $assignment,
        float $amount,
        int $adminUserId,
        ?string $note = null,
    ): OrderAssignment {
        if ($assignment->cod_handover_status !== OrderAssignment::COD_HANDOVER_RIDER_SUBMITTED) {
            throw ValidationException::withMessages([
                'amount' => 'Rider must mark this COD order as paid before you can record receipt.',
            ]);
        }

        $due = round($this->calculator->resolveCodCollected($assignment), 2);
        $received = round($amount, 2);

        $assignment->cod_received_amount = $received;
        $assignment->cod_received_at = now();
        $assignment->cod_received_by = $adminUserId;
        $assignment->cod_handover_status = $received >= $due
            ? OrderAssignment::COD_HANDOVER_RECEIVED
            : OrderAssignment::COD_HANDOVER_PARTIAL;
        $assignment->save();

        $this->syncForDate(
            (int) $assignment->rider_id,
            (int) $assignment->store_id,
            Carbon::parse($assignment->delivered_at ?? now())->startOfDay(),
        );

        return $assignment->fresh();
    }

    public function adminMarkAllReceived(
        RiderCodDailySummary $summary,
        int $adminUserId,
        ?string $note = null,
    ): RiderCodDailySummary {
        $assignments = $this->codAssignmentsForDate(
            (int) $summary->rider_id,
            (int) $summary->store_id,
            Carbon::parse($summary->summary_date)->startOfDay(),
        )->filter(fn (OrderAssignment $assignment) => $assignment->cod_handover_status
            === OrderAssignment::COD_HANDOVER_RIDER_SUBMITTED);

        if ($assignments->isEmpty()) {
            throw ValidationException::withMessages([
                'amount' => 'No rider-paid COD orders awaiting receipt for this date.',
            ]);
        }

        foreach ($assignments as $assignment) {
            $amount = round($this->calculator->resolveCodCollected($assignment), 2);
            $this->adminMarkOrderReceived($assignment, $amount, $adminUserId, $note);
        }

        $summary->admin_note = $note;
        $summary->save();

        return $summary->fresh();
    }

    public function adminMarkReceived(
        RiderCodDailySummary $summary,
        float $amount,
        int $adminUserId,
        ?string $note = null,
    ): RiderCodDailySummary {
        $awaiting = $this->codAssignmentsForDate(
            (int) $summary->rider_id,
            (int) $summary->store_id,
            Carbon::parse($summary->summary_date)->startOfDay(),
        )->filter(fn (OrderAssignment $assignment) => $assignment->cod_handover_status
            === OrderAssignment::COD_HANDOVER_RIDER_SUBMITTED);

        if ($awaiting->isNotEmpty()) {
            return $this->adminMarkAllReceived($summary, $adminUserId, $note);
        }

        throw ValidationException::withMessages([
            'amount' => 'Rider must mark COD as paid in the app before you can record receipt.',
        ]);
    }

    public function codPendingForPeriod(
        int $riderId,
        int $storeId,
        Carbon $periodStart,
        Carbon $periodEnd,
    ): float {
        $pending = 0.0;
        $cursor = $periodStart->copy()->startOfDay();
        $end = $periodEnd->copy()->startOfDay();
        $today = Carbon::today();
        $last = $end->lt($today) ? $end : $today;

        while ($cursor->lte($last)) {
            $assignments = $this->codAssignmentsForDate($riderId, $storeId, $cursor);
            foreach ($assignments as $assignment) {
                if (($assignment->cod_handover_status ?? OrderAssignment::COD_HANDOVER_PENDING)
                    !== OrderAssignment::COD_HANDOVER_PENDING) {
                    continue;
                }

                $pending += $this->calculator->resolveCodCollected($assignment);
            }

            $cursor->addDay();
        }

        return round($pending, 2);
    }

    public function syncAllStoresForDate(Carbon $date): int
    {
        $count = 0;
        $pairs = DB::table('order_assignments')
            ->where('status', 'delivered')
            ->whereRaw('DATE(COALESCE(delivered_at, updated_at)) = ?', [$date->toDateString()])
            ->select('store_id', 'rider_id')
            ->distinct()
            ->get();

        foreach ($pairs as $pair) {
            $this->syncForDate((int) $pair->rider_id, (int) $pair->store_id, $date);
            $count++;
        }

        return $count;
    }

    public function syncRecentForRider(int $riderId, int $storeId, int $days = 14): void
    {
        $today = Carbon::today();

        for ($offset = 0; $offset < $days; $offset++) {
            $this->syncForDate($riderId, $storeId, $today->copy()->subDays($offset));
        }
    }

    public function isDayClearedForPayout(RiderCodDailySummary $summary): bool
    {
        $assignments = $this->codAssignmentsForDate(
            (int) $summary->rider_id,
            (int) $summary->store_id,
            Carbon::parse($summary->summary_date)->startOfDay(),
        );

        if ($assignments->isEmpty()) {
            return true;
        }

        foreach ($assignments as $assignment) {
            $amount = $this->calculator->resolveCodCollected($assignment);
            if ($amount <= 0) {
                continue;
            }

            if (! in_array($assignment->cod_handover_status, [
                OrderAssignment::COD_HANDOVER_RECEIVED,
                OrderAssignment::COD_HANDOVER_PARTIAL,
            ], true)) {
                return false;
            }

            if ((float) ($assignment->cod_received_amount ?? 0) < $amount) {
                return false;
            }
        }

        return true;
    }

    private function findRiderCodAssignment(User $user, int $assignmentId): OrderAssignment
    {
        $assignment = OrderAssignment::query()
            ->where('id', $assignmentId)
            ->where('rider_id', $user->id)
            ->where('store_id', $user->store_id)
            ->where('status', 'delivered')
            ->firstOrFail();

        if ($this->calculator->resolveCodCollected($assignment) <= 0) {
            throw ValidationException::withMessages([
                'assignment_id' => 'This order has no COD amount.',
            ]);
        }

        return $assignment;
    }

    private function assertCanRiderSubmit(OrderAssignment $assignment): void
    {
        if (($assignment->cod_handover_status ?? OrderAssignment::COD_HANDOVER_PENDING)
            !== OrderAssignment::COD_HANDOVER_PENDING) {
            throw ValidationException::withMessages([
                'assignment_id' => 'This COD order was already marked as paid.',
            ]);
        }
    }

    /**
     * @param  Collection<int, OrderAssignment>  $assignments
     */
    private function ensureHandoverStatuses(Collection $assignments): void
    {
        foreach ($assignments as $assignment) {
            if ($assignment->cod_handover_status === null) {
                $assignment->update(['cod_handover_status' => OrderAssignment::COD_HANDOVER_PENDING]);
            }
        }
    }

    /**
     * @param  Collection<int, OrderAssignment>  $assignments
     * @return array{
     *     order_count: int,
     *     cod_due: float,
     *     cod_pending_amount: float,
     *     rider_submitted_amount: float,
     *     cod_received_amount: float,
     *     pending_count: int,
     *     rider_submitted_count: int,
     *     awaiting_admin_count: int,
     *     received_count: int
     * }
     */
    private function aggregateAssignments(Collection $assignments): array
    {
        $orderCount = 0;
        $codDue = 0.0;
        $codPending = 0.0;
        $submittedAmount = 0.0;
        $receivedAmount = 0.0;
        $pendingCount = 0;
        $submittedCount = 0;
        $awaitingAdminCount = 0;
        $receivedCount = 0;

        foreach ($assignments as $assignment) {
            $amount = round($this->calculator->resolveCodCollected($assignment), 2);
            if ($amount <= 0) {
                continue;
            }

            $orderCount++;
            $codDue += $amount;
            $status = $assignment->cod_handover_status ?? OrderAssignment::COD_HANDOVER_PENDING;

            if ($status === OrderAssignment::COD_HANDOVER_PENDING) {
                $pendingCount++;
                $codPending += $amount;
            } elseif ($status === OrderAssignment::COD_HANDOVER_RIDER_SUBMITTED) {
                $submittedCount++;
                $awaitingAdminCount++;
                $submittedAmount += $amount;
            } elseif (in_array($status, [
                OrderAssignment::COD_HANDOVER_RECEIVED,
                OrderAssignment::COD_HANDOVER_PARTIAL,
            ], true)) {
                $receivedCount++;
                $receivedAmount += (float) ($assignment->cod_received_amount ?? $amount);
                $submittedAmount += $amount;
            }
        }

        return [
            'order_count' => $orderCount,
            'cod_due' => round($codDue, 2),
            'cod_pending_amount' => round($codPending, 2),
            'rider_submitted_amount' => round($submittedAmount, 2),
            'cod_received_amount' => round($receivedAmount, 2),
            'pending_count' => $pendingCount,
            'rider_submitted_count' => $submittedCount,
            'awaiting_admin_count' => $awaitingAdminCount,
            'received_count' => $receivedCount,
        ];
    }

    /**
     * @param  array{
     *     order_count: int,
     *     pending_count: int,
     *     rider_submitted_count: int,
     *     awaiting_admin_count: int,
     *     received_count: int
     * }  $totals
     */
    private function deriveDailyStatus(array $totals): string
    {
        if ($totals['received_count'] === $totals['order_count']) {
            return RiderCodDailySummary::STATUS_RECEIVED;
        }

        if ($totals['pending_count'] === $totals['order_count']) {
            return RiderCodDailySummary::STATUS_PENDING;
        }

        if ($totals['awaiting_admin_count'] > 0 && $totals['pending_count'] === 0) {
            return RiderCodDailySummary::STATUS_RIDER_SUBMITTED;
        }

        return RiderCodDailySummary::STATUS_PARTIAL;
    }
}
