<?php

namespace App\Services;

use App\Models\DeliveryProfile;
use App\Models\OnlineOrder;
use App\Models\OrderAssignment;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class DeliveryAssignmentService
{
    public function __construct(
        protected FirebaseService $firebase,
        protected DeliveryAvailabilityService $availability
    ) {}

    /**
     * Manual admin assignment — offer to a single selected rider.
     */
    public function offerToRider(OnlineOrder $order, User $rider, ?int $assignedBy = null): OrderAssignment
    {
        if (! app(DeliveryAutoAssignService::class)->riderCanAcceptMoreOrders((int) $rider->id)) {
            abort(422, 'This rider cannot accept more orders right now.');
        }

        $timeout = config('delivery.offer_timeout_seconds', 60);
        $now = now();

        OrderAssignment::where('order_id', $order->id)
            ->whereIn('status', ['offered', 'accepted'])
            ->update(['status' => 'cancelled', 'updated_at' => $now]);

        $assignment = $this->createOfferRecord($order, $rider, $assignedBy, $now, $timeout);
        $this->notifyRiderOfOffer($assignment, $order, $timeout);

        return $assignment->fresh();
    }

    /**
     * Broadcast the same order offer to all eligible riders simultaneously.
     *
     * @param  Collection<int, User>  $riders
     * @return int Number of offers created
     */
    public function broadcastOffers(OnlineOrder $order, Collection $riders, ?int $assignedBy = null): int
    {
        if ($riders->isEmpty()) {
            return 0;
        }

        $timeout = config('delivery.offer_timeout_seconds', 60);
        $now = now();

        OrderAssignment::where('order_id', $order->id)
            ->where('status', 'offered')
            ->update(['status' => 'cancelled', 'updated_at' => $now]);

        $count = 0;

        foreach ($riders as $rider) {
            $assignment = $this->createOfferRecord($order, $rider, $assignedBy, $now, $timeout);
            $this->notifyRiderOfOffer($assignment, $order, $timeout);
            $count++;
        }

        return $count;
    }

    /**
     * Broadcast a batch of orders (up to 2) to eligible riders.
     *
     * @param  Collection<int, OnlineOrder>  $orders
     * @param  Collection<int, User>  $riders
     */
    public function broadcastBatchOffers(Collection $orders, Collection $riders, ?int $assignedBy = null): int
    {
        if ($orders->isEmpty() || $riders->isEmpty()) {
            return 0;
        }

        $timeout = config('delivery.offer_timeout_seconds', 60);
        $now = now();
        $orderIds = $orders->pluck('id')->all();

        OrderAssignment::whereIn('order_id', $orderIds)
            ->where('status', 'offered')
            ->update(['status' => 'cancelled', 'updated_at' => $now]);

        $count = 0;
        $autoAssign = app(DeliveryAutoAssignService::class);

        foreach ($riders as $rider) {
            if (! $autoAssign->riderCanAcceptMoreOrders((int) $rider->id, $orders->count())) {
                continue;
            }

            $created = [];
            foreach ($orders as $order) {
                $created[] = $this->createOfferRecord($order, $rider, $assignedBy, $now, $timeout);
            }

            if (count($created) !== $orders->count()) {
                continue;
            }

            if ($orders->count() > 1) {
                $this->notifyRiderOfBatchOffer($created, $orders, $timeout);
            } else {
                $this->notifyRiderOfOffer($created[0], $orders->first(), $timeout);
            }

            $count += count($created);
        }

        return $count;
    }

    /**
     * Offer a nearby new order to a rider already waiting at the store with one accepted order.
     */
    public function offerAddonToWaitingRider(
        OnlineOrder $newOrder,
        User $rider,
        int $existingOrderId,
        ?int $assignedBy = null,
    ): OrderAssignment {
        if (! app(DeliveryAutoAssignService::class)->riderCanReceiveAddonOffer((int) $rider->id)) {
            abort(422, 'This rider cannot receive an add-on order right now.');
        }

        $timeout = config('delivery.offer_timeout_seconds', 60);
        $now = now();

        OrderAssignment::where('order_id', $newOrder->id)
            ->where('status', 'offered')
            ->update(['status' => 'cancelled', 'updated_at' => $now]);

        app(DeliveryOrderBatchService::class)->linkAddonBatch($existingOrderId, (int) $newOrder->id);

        $assignment = $this->createOfferRecord($newOrder, $rider, $assignedBy, $now, $timeout);
        $existingOrder = OnlineOrder::find($existingOrderId);
        $this->notifyAddonOffer($assignment, $newOrder, $existingOrder, $timeout);

        return $assignment->fresh();
    }

    private function notifyAddonOffer(
        OrderAssignment $assignment,
        OnlineOrder $newOrder,
        ?OnlineOrder $existingOrder,
        int $timeout,
    ): void {
        $riderId = (int) $assignment->rider_id;
        $existingNo = $existingOrder?->order_no ?? '';

        app(RiderBroadcastService::class)->notify(
            $riderId,
            'new_offer',
            (int) $assignment->id,
        );

        $payload = $this->buildOfferPayload($assignment);
        $this->firebase->sendToUser(
            $riderId,
            'Nearby add-on order',
            $existingNo
                ? "Add order #{$newOrder->order_no} to #{$existingNo} within {$timeout}s"
                : "Add order #{$newOrder->order_no} to your current pickup within {$timeout}s",
            array_merge($payload, [
                'type' => 'new_addon_offer',
                'offer_type' => 'addon_batch',
            ])
        );
    }

    private function createOfferRecord(
        OnlineOrder $order,
        User $rider,
        ?int $assignedBy,
        CarbonInterface $now,
        int $timeout,
    ): OrderAssignment {
        return OrderAssignment::create([
            'store_id' => $order->store_id,
            'order_id' => $order->id,
            'rider_id' => $rider->id,
            'assigned_by' => $assignedBy,
            'status' => 'offered',
            'offered_at' => $now,
            'expires_at' => $now->copy()->addSeconds($timeout),
        ]);
    }

    private function notifyRiderOfBatchOffer(array $assignments, Collection $orders, int $timeout): void
    {
        $primary = $assignments[0];
        $riderId = (int) $primary->rider_id;
        $orderNos = $orders->pluck('order_no')->implode(', ');

        app(RiderBroadcastService::class)->notify(
            $riderId,
            'new_offer',
            (int) $primary->id,
        );

        $payload = $this->buildOfferPayload($primary);
        $this->firebase->sendToUser(
            $riderId,
            'Batch delivery offer',
            "Orders #{$orderNos} — accept both within {$timeout}s",
            array_merge($payload, [
                'type' => 'new_batch_offer',
                'offer_type' => 'batch',
                'order_count' => (string) $orders->count(),
            ])
        );
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function formatPendingOfferGroups(int $riderId): array
    {
        $assignments = OrderAssignment::query()
            ->where('rider_id', $riderId)
            ->where('status', 'offered')
            ->where('expires_at', '>', now())
            ->whereHas('order', fn ($q) => $q->where('status', '!=', 'CANCELLED'))
            ->orderByDesc('offered_at')
            ->get();

        $byKey = [];

        foreach ($assignments as $assignment) {
            $batchId = DB::table('online_orders')
                ->where('id', $assignment->order_id)
                ->value('delivery_batch_id');
            $key = $batchId ? 'batch_'.$batchId : 'solo_'.$assignment->id;
            $byKey[$key][] = $assignment;
        }

        $groups = [];

        foreach ($byKey as $key => $items) {
            if (str_starts_with($key, 'batch_')) {
                $batchId = substr($key, 6);
                $acceptedCount = OrderAssignment::query()
                    ->where('rider_id', $riderId)
                    ->where('status', 'accepted')
                    ->whereIn(
                        'order_id',
                        DB::table('online_orders')->where('delivery_batch_id', $batchId)->pluck('id')
                    )
                    ->count();

                if ($acceptedCount > 0) {
                    $groups[] = $this->formatOfferGroup(collect($items), $riderId);

                    continue;
                }

                $expectedCount = DB::table('online_orders')
                    ->where('delivery_batch_id', $batchId)
                    ->whereNotIn('status', ['CANCELLED', 'DELIVERED', 'COMPLETED'])
                    ->count();

                if (count($items) < $expectedCount) {
                    continue;
                }
            }

            $groups[] = $this->formatOfferGroup(collect($items), $riderId);
        }

        usort($groups, fn (array $a, array $b) => strcmp($b['expires_at'] ?? '', $a['expires_at'] ?? ''));

        return $groups;
    }

    /**
     * @param  Collection<int, OrderAssignment>  $assignments
     * @return array<string, mixed>
     */
    private function formatOfferGroup(Collection $assignments, int $riderId): array
    {
        $offeredAssignments = $assignments
            ->filter(fn (OrderAssignment $assignment) => $assignment->status === 'offered')
            ->sortBy('order_id')
            ->values();

        $firstAssignment = $offeredAssignments->first() ?? $assignments->first();
        $batchId = DB::table('online_orders')
            ->where('id', $firstAssignment->order_id)
            ->value('delivery_batch_id');

        $displayAssignments = $offeredAssignments;

        if ($batchId) {
            $batchOrderIds = DB::table('online_orders')
                ->where('delivery_batch_id', $batchId)
                ->pluck('id');

            $acceptedSiblings = OrderAssignment::query()
                ->where('rider_id', $riderId)
                ->whereIn('order_id', $batchOrderIds)
                ->where('status', 'accepted')
                ->get();

            $displayAssignments = $acceptedSiblings
                ->merge($offeredAssignments)
                ->unique('order_id')
                ->sortBy('order_id')
                ->values();
        }

        $details = $displayAssignments
            ->map(fn (OrderAssignment $assignment) => $this->formatOrderDetail($assignment))
            ->values()
            ->all();

        $primary = $offeredAssignments->isNotEmpty()
            ? $this->formatOrderDetail($offeredAssignments->first())
            : ($details[0] ?? []);
        $acceptedCount = $displayAssignments->where('status', 'accepted')->count();
        $offeredCount = $displayAssignments->where('status', 'offered')->count();
        $isAddon = $batchId && $acceptedCount > 0 && $offeredCount > 0;
        $isBatch = ! $isAddon && $batchId && $offeredAssignments->count() > 1;

        $offerType = match (true) {
            $isAddon => 'addon_batch',
            $isBatch => 'batch',
            default => 'single',
        };

        return array_merge($primary, [
            'offer_type' => $offerType,
            'batch_id' => $batchId ?: null,
            'assignment_ids' => $offeredAssignments->pluck('id')->values()->all(),
            'orders' => $details,
            'total_rider_earning' => round(collect($details)->sum(
                fn ($detail) => (float) ($detail['rider_earning'] ?? 0) + (float) ($detail['rider_tip_amount'] ?? 0)
            ), 2),
            'total_delivery_charge' => round(collect($details)->sum('delivery_charge'), 2),
            'expires_at' => $offeredAssignments->min('expires_at')?->toIso8601String(),
        ]);
    }

    /**
     * @return Collection<int, OrderAssignment>
     */
    private function resolveOfferGroupAssignments(OrderAssignment $assignment, User $rider): Collection
    {
        if ($assignment->rider_id !== $rider->id) {
            abort(403, 'This offer is not assigned to you.');
        }

        $batchId = DB::table('online_orders')
            ->where('id', $assignment->order_id)
            ->value('delivery_batch_id');

        if (! $batchId) {
            return collect([$assignment]);
        }

        $batchOrderIds = DB::table('online_orders')
            ->where('delivery_batch_id', $batchId)
            ->whereNotIn('status', ['CANCELLED', 'DELIVERED', 'COMPLETED'])
            ->pluck('id');

        if ($batchOrderIds->count() <= 1) {
            return collect([$assignment]);
        }

        $acceptedGroup = OrderAssignment::query()
            ->where('rider_id', $rider->id)
            ->whereIn('order_id', $batchOrderIds)
            ->where('status', 'accepted')
            ->get();

        $offeredGroup = OrderAssignment::query()
            ->where('rider_id', $rider->id)
            ->whereIn('order_id', $batchOrderIds)
            ->where('status', 'offered')
            ->where('expires_at', '>', now())
            ->get();

        if ($acceptedGroup->isNotEmpty()) {
            if ($offeredGroup->isEmpty()) {
                abort(422, 'This add-on offer is no longer available.');
            }

            return $offeredGroup->sortBy('order_id')->values();
        }

        if ($offeredGroup->count() !== $batchOrderIds->count()) {
            abort(422, 'This batch offer is incomplete. Please wait for the full batch.');
        }

        return $offeredGroup->sortBy('order_id')->values();
    }

    private function isAddonOffer(OrderAssignment $assignment, ?User $rider = null): bool
    {
        $riderId = (int) ($rider?->id ?? $assignment->rider_id);

        $batchId = DB::table('online_orders')
            ->where('id', $assignment->order_id)
            ->value('delivery_batch_id');

        if (! $batchId) {
            return false;
        }

        return OrderAssignment::query()
            ->where('rider_id', $riderId)
            ->whereIn('order_id', function ($query) use ($batchId) {
                $query->select('id')
                    ->from('online_orders')
                    ->where('delivery_batch_id', $batchId);
            })
            ->where('status', 'accepted')
            ->exists();
    }

    private function releaseAddonOffer(OrderAssignment $assignment): void
    {
        $batchId = DB::table('online_orders')
            ->where('id', $assignment->order_id)
            ->value('delivery_batch_id');

        if (! $batchId) {
            return;
        }

        $hasAcceptedSibling = OrderAssignment::query()
            ->where('rider_id', $assignment->rider_id)
            ->whereIn('order_id', function ($query) use ($batchId) {
                $query->select('id')
                    ->from('online_orders')
                    ->where('delivery_batch_id', $batchId);
            })
            ->where('status', 'accepted')
            ->exists();

        if (! $hasAcceptedSibling) {
            return;
        }

        app(DeliveryOrderBatchService::class)->unlinkAddonBatch($batchId);
    }

    private function fallbackBroadcastAfterAddonDecline(int $orderId): void
    {
        app(DeliveryAutoAssignService::class)->broadcastToAvailableRiders($orderId, null, skipAddonAttach: true);
    }

    private function acceptSingleAssignment(
        OrderAssignment $assignment,
        User $rider,
        Collection $allCancelledOffers,
    ): Collection {
        $alreadyAccepted = OrderAssignment::where('order_id', $assignment->order_id)
            ->where('id', '!=', $assignment->id)
            ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
            ->exists();

        if ($alreadyAccepted) {
            abort(422, 'Another delivery partner already accepted this order.');
        }

        $assignment->update([
            'status' => 'accepted',
            'responded_at' => now(),
        ]);

        $cancelledOffers = OrderAssignment::where('order_id', $assignment->order_id)
            ->where('id', '!=', $assignment->id)
            ->where('status', 'offered')
            ->get();

        OrderAssignment::where('order_id', $assignment->order_id)
            ->where('id', '!=', $assignment->id)
            ->where('status', 'offered')
            ->update([
                'status' => 'cancelled',
                'responded_at' => now(),
            ]);

        DB::table('online_orders')
            ->where('id', $assignment->order_id)
            ->whereNotIn('status', ['ORDER_PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED', 'CANCELLED'])
            ->update(['status' => 'RIDER_ASSIGNED']);

        app(OrderTrackingBroadcastService::class)->broadcastStatusChange(
            (int) $assignment->order_id,
            'RIDER_ASSIGNED',
        );

        return $allCancelledOffers->merge($cancelledOffers);
    }

    private function notifyRiderOfOffer(OrderAssignment $assignment, OnlineOrder $order, int $timeout): void
    {
        app(RiderBroadcastService::class)->notify(
            (int) $assignment->rider_id,
            'new_offer',
            (int) $assignment->id,
        );

        $payload = $this->buildOfferPayload($assignment);
        $this->firebase->sendToUser(
            (int) $assignment->rider_id,
            'New delivery offer',
            "Order #{$order->order_no} — accept within {$timeout}s",
            array_merge($payload, ['type' => 'new_order_offer'])
        );
    }

    public function expireStaleOffers(): int
    {
        $expired = OrderAssignment::where('status', 'offered')
            ->where('expires_at', '<=', now())
            ->get();

        $ordersToCheck = [];

        foreach ($expired as $assignment) {
            $isAddon = $this->isAddonOffer($assignment);
            $this->finalizeExpiredOffer($assignment, rebroadcast: false);

            if ($isAddon) {
                $this->releaseAddonOffer($assignment);
                $this->fallbackBroadcastAfterAddonDecline((int) $assignment->order_id);

                continue;
            }

            $ordersToCheck[(int) $assignment->order_id] = true;
        }

        foreach (array_keys($ordersToCheck) as $orderId) {
            app(DeliveryAutoAssignService::class)->maybeRebroadcastOrder($orderId);
        }

        return $expired->count();
    }

    public function expireOffer(OrderAssignment $assignment, User $rider): OrderAssignment
    {
        if ($assignment->status !== 'offered') {
            return $assignment->fresh();
        }

        $isAddon = $this->isAddonOffer($assignment, $rider);
        $group = $this->resolveOfferGroupAssignments($assignment, $rider);
        $orderIds = [];

        foreach ($group as $item) {
            if ($item->status !== 'offered') {
                continue;
            }

            $this->finalizeExpiredOffer($item, rebroadcast: false);
            $orderIds[(int) $item->order_id] = true;
        }

        if ($isAddon) {
            $this->releaseAddonOffer($assignment);
            $this->fallbackBroadcastAfterAddonDecline((int) $assignment->order_id);

            return $assignment->fresh();
        }

        foreach (array_keys($orderIds) as $orderId) {
            app(DeliveryAutoAssignService::class)->maybeRebroadcastOrder($orderId);
        }

        return $assignment->fresh();
    }

    private function finalizeExpiredOffer(OrderAssignment $assignment, bool $rebroadcast = false): void
    {
        if ($assignment->status !== 'offered') {
            return;
        }

        $assignment->update([
            'status' => 'expired',
            'responded_at' => now(),
        ]);

        app(RiderBroadcastService::class)->notify((int) $assignment->rider_id, 'offer_expired');

        $this->expireBatchSiblingOffers($assignment);

        if ($rebroadcast) {
            app(DeliveryAutoAssignService::class)->maybeRebroadcastOrder((int) $assignment->order_id);
        }
    }

    private function expireBatchSiblingOffers(OrderAssignment $assignment): void
    {
        $batchId = DB::table('online_orders')
            ->where('id', $assignment->order_id)
            ->value('delivery_batch_id');

        if (! $batchId) {
            return;
        }

        $batchOrderIds = DB::table('online_orders')
            ->where('delivery_batch_id', $batchId)
            ->pluck('id');

        $siblings = OrderAssignment::query()
            ->where('rider_id', $assignment->rider_id)
            ->whereIn('order_id', $batchOrderIds)
            ->where('status', 'offered')
            ->where('id', '!=', $assignment->id)
            ->get();

        foreach ($siblings as $sibling) {
            $sibling->update([
                'status' => 'expired',
                'responded_at' => now(),
            ]);
        }
    }

    public function accept(OrderAssignment $assignment, User $rider): OrderAssignment
    {
        $isAddonAccept = $this->isAddonOffer($assignment, $rider);

        if (! $isAddonAccept && app(DeliveryAutoAssignService::class)->riderBlocksNewAssignments((int) $rider->id)) {
            abort(422, 'Complete your current deliveries before accepting new orders.');
        }

        $group = $this->resolveOfferGroupAssignments($assignment, $rider);

        $accepted = null;
        $cancelledOffers = collect();
        $acceptingRiderId = (int) $rider->id;
        $offerGroupAssignmentId = (int) $group->first()->id;

        DB::transaction(function () use ($group, $rider, $isAddonAccept, &$accepted, &$cancelledOffers) {
            $ids = $group->pluck('id')->all();
            $locked = OrderAssignment::whereIn('id', $ids)->lockForUpdate()->get()->keyBy('id');

            foreach ($group as $expected) {
                $lockedAssignment = $locked->get($expected->id);
                if (! $lockedAssignment || ! $lockedAssignment->isOfferActive()) {
                    abort(422, 'This offer has expired or was already taken.');
                }
            }

            $activeCount = OrderAssignment::where('rider_id', $rider->id)
                ->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery'])
                ->lockForUpdate()
                ->count();

            if ($isAddonAccept) {
                if ($activeCount !== 1) {
                    abort(422, 'You can only add this order while carrying one accepted pickup.');
                }
            } elseif ($activeCount > 0) {
                abort(422, 'Complete your current deliveries before accepting new orders.');
            }

            $profile = $this->availability->getOrCreateProfile($rider);
            $gate = $this->availability->evaluateGoOnlineGate($profile);
            if (! $gate['can_accept_orders'] && ! $profile->is_online) {
                abort(422, 'You must be online to accept orders.');
            }

            $allCancelledOffers = collect();

            foreach ($group as $item) {
                $allCancelledOffers = $this->acceptSingleAssignment(
                    $locked->get($item->id),
                    $rider,
                    $allCancelledOffers,
                );
            }

            $cancelledOffers = $allCancelledOffers;
            $accepted = $group->first()->fresh();
        });

        // Notify AFTER commit so sibling riders refresh against cancelled offers,
        // not a still-visible "offered" row from an open transaction.
        app(RiderBroadcastService::class)->notify($acceptingRiderId);

        $notifiedRiderIds = [];

        foreach ($cancelledOffers as $cancelled) {
            $riderId = (int) $cancelled->rider_id;
            if (isset($notifiedRiderIds[$riderId])) {
                continue;
            }
            $notifiedRiderIds[$riderId] = true;

            app(RiderBroadcastService::class)->notify(
                $riderId,
                'offer_taken',
                (int) $cancelled->id,
            );

            $orderNo = DB::table('online_orders')
                ->where('id', $cancelled->order_id)
                ->value('order_no');

            $this->firebase->sendToUser(
                $riderId,
                'Offer no longer available',
                $orderNo
                    ? "Order #{$orderNo} was accepted by another delivery partner."
                    : 'This delivery offer was taken by another delivery partner.',
                [
                    'type' => 'offer_taken',
                    'order_id' => (string) $cancelled->order_id,
                    'assignment_id' => (string) $cancelled->id,
                    'taken_assignment_id' => (string) $offerGroupAssignmentId,
                ],
            );
        }

        return $accepted ?? $assignment->fresh();
    }

    /**
     * Cancel all active rider assignments when an order is cancelled by admin/customer.
     * Removes offers/active jobs from rider apps and sends push notifications.
     */
    public function cancelAssignmentsForOrder(int $orderId, ?string $orderNo = null): void
    {
        $activeStatuses = ['offered', 'accepted', 'picked_up', 'out_for_delivery'];

        $assignments = OrderAssignment::where('order_id', $orderId)
            ->whereIn('status', $activeStatuses)
            ->get();

        if ($assignments->isEmpty()) {
            return;
        }

        $orderNo ??= DB::table('online_orders')->where('id', $orderId)->value('order_no');
        $now = now();

        OrderAssignment::where('order_id', $orderId)
            ->whereIn('status', $activeStatuses)
            ->update([
                'status' => 'cancelled',
                'responded_at' => $now,
                'updated_at' => $now,
            ]);

        $notifiedRiderIds = [];

        foreach ($assignments as $assignment) {
            $riderId = (int) $assignment->rider_id;
            if (isset($notifiedRiderIds[$riderId])) {
                continue;
            }
            $notifiedRiderIds[$riderId] = true;

            app(RiderBroadcastService::class)->notify(
                $riderId,
                'order_cancelled',
                (int) $assignment->id,
            );

            $this->firebase->sendToUser(
                $riderId,
                'Order cancelled',
                $orderNo
                    ? "Order #{$orderNo} was cancelled by the store."
                    : 'An assigned order was cancelled by the store.',
                [
                    'type' => 'order_cancelled',
                    'order_id' => (string) $orderId,
                    'order_no' => (string) ($orderNo ?? ''),
                    'assignment_id' => (string) $assignment->id,
                ]
            );
        }
    }

    public function reject(OrderAssignment $assignment, User $rider, ?string $reason = null): OrderAssignment
    {
        if ($assignment->status !== 'offered') {
            abort(422, 'This offer can no longer be rejected.');
        }

        $isAddon = $this->isAddonOffer($assignment, $rider);
        $group = $this->resolveOfferGroupAssignments($assignment, $rider);
        $orderIds = [];

        foreach ($group as $item) {
            if ($item->status !== 'offered') {
                continue;
            }

            $item->update([
                'status' => 'rejected',
                'responded_at' => now(),
                'reject_reason' => $reason,
            ]);

            $orderIds[(int) $item->order_id] = true;
        }

        $profile = DeliveryProfile::where('user_id', $rider->id)->first();
        if ($profile) {
            $this->availability->applyRejectBlock($profile);
        }

        app(RiderBroadcastService::class)->notify((int) $rider->id, 'offer_rejected');

        if ($isAddon) {
            $this->releaseAddonOffer($assignment);
            $this->fallbackBroadcastAfterAddonDecline((int) $assignment->order_id);

            return $assignment->fresh();
        }

        foreach (array_keys($orderIds) as $orderId) {
            if (! app(DeliveryAutoAssignService::class)->orderHasPendingOffers($orderId)) {
                app(DeliveryAutoAssignService::class)->maybeRebroadcastOrder($orderId);
            }
        }

        return $assignment->fresh();
    }

    public function updateStatus(OrderAssignment $assignment, string $status): OrderAssignment
    {
        $data = ['status' => $status];

        if ($status === 'picked_up') {
            $data['picked_up_at'] = now();
            DB::table('online_orders')
                ->where('id', $assignment->order_id)
                ->update(['status' => 'ORDER_PICKED_UP']);
            app(OrderTrackingBroadcastService::class)->broadcastStatusChange($assignment->order_id, 'ORDER_PICKED_UP');
        }

        if ($status === 'out_for_delivery') {
            $data['status'] = 'out_for_delivery';
            DB::table('online_orders')
                ->where('id', $assignment->order_id)
                ->update(['status' => 'OUT_FOR_DELIVERY']);
            app(OrderTrackingBroadcastService::class)->broadcastStatusChange($assignment->order_id, 'OUT_FOR_DELIVERY');
        }

        $assignment->update($data);

        app(RiderBroadcastService::class)->notify((int) $assignment->rider_id);

        return $assignment->fresh();
    }

    public function markDelivered(OrderAssignment $assignment, ?string $codCollectionMethod = null): OrderAssignment
    {
        $now = now();
        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        $deliveryCharge = (float) ($order->delivery_charge ?? 0);
        $isPending = (bool) ($order->is_delivery_charge_pending ?? false);
        $earning = DeliveryService::resolveRiderEarning(
            $deliveryCharge,
            $isPending,
            (int) $assignment->store_id,
        );

        $codCollected = null;
        $collectionMethod = null;
        $handoverStatus = null;
        $handoverReceivedAt = null;
        $handoverReceivedAmount = null;
        $orderUpdate = ['status' => 'DELIVERED'];

        if (($order->payment_method ?? '') === 'COD') {
            $cashDue = $this->resolveCodCashDue($order);
            $collectionMethod = $codCollectionMethod === OrderAssignment::COD_COLLECTION_UPI
                ? OrderAssignment::COD_COLLECTION_UPI
                : OrderAssignment::COD_COLLECTION_CASH;

            if ($collectionMethod === OrderAssignment::COD_COLLECTION_UPI) {
                $codCollected = 0;
                $handoverStatus = OrderAssignment::COD_HANDOVER_RECEIVED;
                $handoverReceivedAt = $now;
                $handoverReceivedAmount = 0;
            } else {
                $codCollected = $cashDue;
            }

            $orderUpdate['amount_paid'] = (float) ($order->total_amount ?? 0);
            $orderUpdate['balance_due'] = 0;
            $orderUpdate['payment_status'] = 'PAID';
        }

        $assignmentUpdate = [
            'status' => 'delivered',
            'delivered_at' => $now,
            'rider_earning' => $earning['rider_earning'],
            'cod_collected_amount' => $codCollected,
            'cod_collection_method' => $collectionMethod,
        ];

        if ($handoverStatus !== null) {
            $assignmentUpdate['cod_handover_status'] = $handoverStatus;
            $assignmentUpdate['cod_received_at'] = $handoverReceivedAt;
            $assignmentUpdate['cod_received_amount'] = $handoverReceivedAmount;
        }

        $assignment->update($assignmentUpdate);

        app(DeliveryTipService::class)->syncTipToAssignment($order, $assignment->fresh());

        DB::table('online_orders')
            ->where('id', $assignment->order_id)
            ->update($orderUpdate);

        app(OrderTrackingBroadcastService::class)->broadcastStatusChange(
            (int) $assignment->order_id,
            'DELIVERED',
        );
        app(RiderBroadcastService::class)->notify((int) $assignment->rider_id);

        return $assignment->fresh();
    }

    public function buildOfferPayload(OrderAssignment $assignment): array
    {
        $order = DB::table('online_orders')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->where('online_orders.id', $assignment->order_id)
            ->select(
                'online_orders.*',
                'users.name as customer_name',
                'users.phone as customer_phone',
                'addresses.full_address',
                'addresses.city',
                'addresses.pincode',
                'addresses.latitude',
                'addresses.longitude'
            )
            ->first();

        return [
            'assignment_id' => (string) $assignment->id,
            'order_id' => (string) $assignment->order_id,
            'order_no' => $order?->order_no,
            'expires_at' => $assignment->expires_at?->toIso8601String(),
            'customer_name' => $order?->customer_name ?? $order?->pos_customer_name,
            'customer_phone' => $order?->customer_phone ?? $order?->guest_phone,
            'address' => $order?->full_address,
            'city' => $order?->city,
            'pincode' => $order?->pincode,
            'latitude' => $order?->latitude,
            'longitude' => $order?->longitude,
            'total_amount' => (string) ($order?->total_amount ?? 0),
            'payment_method' => $order?->payment_method,
            'balance_due' => (string) ($order?->balance_due ?? 0),
        ];
    }

    public function formatOrderDetail(OrderAssignment $assignment): array
    {
        $order = DB::table('online_orders')
            ->leftJoin('addresses', 'online_orders.address_id', '=', 'addresses.id')
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->where('online_orders.id', $assignment->order_id)
            ->select(
                'online_orders.*',
                'users.name as customer_name',
                'users.phone as customer_phone',
                'addresses.full_address',
                'addresses.city',
                'addresses.state',
                'addresses.pincode',
                'addresses.landmark',
                'addresses.latitude',
                'addresses.longitude'
            )
            ->first();

        $items = DB::table('online_order_items')
            ->leftJoin('product', 'online_order_items.product_id', '=', 'product.id')
            ->where('online_order_items.online_order_id', $assignment->order_id)
            ->select(
                'online_order_items.quantity',
                'online_order_items.price',
                'product.pname as product_name'
            )
            ->get();

        $store = DB::table('stores')->where('id', $assignment->store_id)->first();
        [$storeLat, $storeLng] = $this->resolveStoreCoordinates($assignment->store_id, $store);
        $deliveryCharge = (float) ($order->delivery_charge ?? 0);
        $isPending = (bool) ($order->is_delivery_charge_pending ?? false);
        $earning = DeliveryService::resolveRiderEarning(
            $deliveryCharge,
            $isPending,
            (int) $assignment->store_id,
        );

        return [
            'assignment_id' => $assignment->id,
            'order_id' => $assignment->order_id,
            'order_no' => $order->order_no,
            'assignment_status' => $assignment->status,
            'order_status' => $order->status,
            'delivery_batch_id' => $order->delivery_batch_id,
            'expires_at' => $assignment->expires_at?->toIso8601String(),
            'delivery_charge' => $earning['delivery_charge'],
            'partner_fee_percent' => $earning['partner_fee_percent'],
            'rider_earning' => $assignment->rider_earning !== null
                ? (float) $assignment->rider_earning
                : $earning['rider_earning'],
            'rider_tip_amount' => app(DeliveryTipService::class)->riderTipAmount($order, $assignment),
            'cod_collected_amount' => $this->resolveDisplayedCodCollected($assignment, $order),
            'cod_cash_due' => ($order->payment_method ?? '') === 'COD'
                ? $this->resolveCodCashDue($order)
                : 0,
            'cod_collection_method' => $assignment->cod_collection_method,
            'store_upi_available' => app(CodUpiPaymentService::class)->isConfigured((int) $assignment->store_id),
            'is_delivery_charge_pending' => $earning['is_pending'],
            'customer' => [
                'name' => $order->customer_name ?? $order->pos_customer_name,
                'phone' => $order->customer_phone ?? $order->guest_phone,
            ],
            'delivery_address' => [
                'full_address' => $order->full_address,
                'city' => $order->city,
                'state' => $order->state,
                'pincode' => $order->pincode,
                'landmark' => $order->landmark,
                'latitude' => $order->latitude ? (float) $order->latitude : null,
                'longitude' => $order->longitude ? (float) $order->longitude : null,
            ],
            'pickup_address' => [
                'name' => $store->name ?? '',
                'address' => $store->address ?? '',
                'city' => $store->city ?? '',
                'pincode' => $store->pincode ?? '',
                'phone' => $store->phone ?? null,
                'latitude' => $storeLat,
                'longitude' => $storeLng,
            ],
            'delivery_notes' => $order->delivery_notes,
            'delivered_at' => $assignment->delivered_at?->toIso8601String(),
            'payment_method' => $order->payment_method,
            'total_amount' => (float) $order->total_amount,
            'balance_due' => (float) ($order->balance_due ?? 0),
            'items' => $items->map(fn ($item) => [
                'product_name' => $item->product_name,
                'quantity' => (float) $item->quantity,
                'price' => (float) $item->price,
            ])->values()->all(),
            'items_count' => (int) round((float) $items->sum('quantity')),
        ];
    }

    /**
     * @return array{name: string, phone: ?string, avatar_url: ?string}|null
     */
    public function resolveDeliveryPartnerForOrder(int $orderId): ?array
    {
        $row = DB::table('order_assignments')
            ->join('users', 'order_assignments.rider_id', '=', 'users.id')
            ->leftJoin('delivery_profiles', 'delivery_profiles.user_id', '=', 'users.id')
            ->where('order_assignments.order_id', $orderId)
            ->whereIn('order_assignments.status', ['accepted', 'picked_up', 'out_for_delivery', 'delivered'])
            ->orderByDesc('order_assignments.id')
            ->select(
                'users.name',
                'users.phone',
                'delivery_profiles.average_rating',
                'delivery_profiles.ratings_count',
            )
            ->first();

        if (! $row || empty(trim((string) $row->name))) {
            return null;
        }

        return [
            'name' => (string) $row->name,
            'phone' => $row->phone ? (string) $row->phone : null,
            'avatar_url' => null,
            'average_rating' => $row->average_rating !== null
                ? round((float) $row->average_rating, 1)
                : null,
            'ratings_count' => (int) ($row->ratings_count ?? 0),
        ];
    }

    /**
     * @return array{0: ?float, 1: ?float}
     */
    public function resolveStoreCoordinates(int $storeId, ?object $store = null): array
    {
        $store ??= DB::table('stores')->where('id', $storeId)->first();

        if ($store?->latitude && $store?->longitude) {
            return [(float) $store->latitude, (float) $store->longitude];
        }

        return [
            config('delivery.default_store_latitude'),
            config('delivery.default_store_longitude'),
        ];
    }

    /**
     * Cash collected at delivery for history, or cash still due on active COD orders.
     */
    public function resolveDisplayedCodCollected(OrderAssignment $assignment, object $order): ?float
    {
        if (($order->payment_method ?? '') !== 'COD') {
            return null;
        }

        if ($assignment->cod_collected_amount !== null) {
            return round((float) $assignment->cod_collected_amount, 2);
        }

        if ($assignment->cod_collection_method === OrderAssignment::COD_COLLECTION_UPI) {
            return 0.0;
        }

        if ($assignment->status === 'delivered') {
            return round((float) ($order->total_amount ?? 0), 2);
        }

        return round($this->resolveCodCashDue($order), 2);
    }

    /**
     * Cash the rider should collect at the door for a COD order.
     */
    public function resolveCodCashDue(object $order): float
    {
        if (($order->payment_method ?? '') !== 'COD') {
            return 0;
        }

        $balanceDue = (float) ($order->balance_due ?? 0);
        if ($balanceDue > 0) {
            return round($balanceDue, 2);
        }

        $totalAmount = (float) ($order->total_amount ?? 0);
        $amountPaid = (float) ($order->amount_paid ?? 0);

        return round(max(0, $totalAmount - $amountPaid), 2);
    }

    /**
     * @return array{amount_paid: float, balance_due: float, payment_status: string}
     */
    public static function codPaymentFieldsAtPlacement(float $totalAmount, float $amountAlreadyPaid = 0): array
    {
        $amountPaid = max(0, round($amountAlreadyPaid, 2));
        $balanceDue = max(0, round($totalAmount - $amountPaid, 2));
        $paymentStatus = match (true) {
            $balanceDue <= 0 => 'PAID',
            $amountPaid > 0 => 'PARTIAL',
            default => 'UNPAID',
        };

        return [
            'amount_paid' => $amountPaid,
            'balance_due' => $balanceDue,
            'payment_status' => $paymentStatus,
        ];
    }

    /**
     * Customer map route mode:
     * - live_pickup: rider heading to store, then customer (accepted)
     * - at_store: order picked up, en route planning from store (picked_up)
     * - live_delivery: rider heading to customer (out_for_delivery)
     * - planned: no active rider leg yet
     */
    public function resolveTrackingRouteMode(?string $assignmentStatus, string $orderStatus): string
    {
        return match ($assignmentStatus) {
            'out_for_delivery' => 'live_delivery',
            'picked_up' => 'at_store',
            'accepted' => 'live_pickup',
            default => $orderStatus === 'RIDER_ASSIGNED' ? 'live_pickup' : 'planned',
        };
    }
}
