<?php

namespace App\Services;

use App\Models\DeliveryProfile;
use App\Models\OrderAssignment;
use Illuminate\Support\Facades\DB;

class RiderRatingService
{
    public function isRiderOrder(?object $order): bool
    {
        return $order !== null
            && strtolower((string) ($order->fulfillment_type ?? 'courier')) === 'rider';
    }

    /**
     * @return array<string, mixed>|null
     */
    public function formatForOrder(int $orderId, int $userId): ?array
    {
        $order = DB::table('online_orders')
            ->where('id', $orderId)
            ->where('user_id', $userId)
            ->first();

        if (! $this->isRiderOrder($order)) {
            return null;
        }

        if (! in_array(strtoupper((string) $order->status), ['DELIVERED', 'COMPLETED'], true)) {
            return null;
        }

        $assignment = OrderAssignment::query()
            ->where('order_id', $orderId)
            ->where('status', 'delivered')
            ->orderByDesc('id')
            ->first();

        if (! $assignment) {
            return null;
        }

        $rider = DB::table('users')->where('id', $assignment->rider_id)->first();
        $profile = DeliveryProfile::where('user_id', $assignment->rider_id)->first();

        return [
            'can_rate' => $assignment->rider_rating === null,
            'rating' => $assignment->rider_rating !== null ? (int) $assignment->rider_rating : null,
            'comment' => $assignment->rider_rating_comment,
            'rated_at' => $assignment->rider_rated_at?->toIso8601String(),
            'rider_name' => $rider?->name,
            'rider_average_rating' => $profile?->average_rating !== null
                ? round((float) $profile->average_rating, 1)
                : null,
            'rider_ratings_count' => (int) ($profile?->ratings_count ?? 0),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function submit(int $orderId, int $userId, int $rating, ?string $comment = null): array
    {
        if ($rating < 1 || $rating > 5) {
            abort(422, 'Rating must be between 1 and 5 stars.');
        }

        $order = DB::table('online_orders')
            ->where('id', $orderId)
            ->where('user_id', $userId)
            ->first();

        if (! $order) {
            abort(404, 'Order not found.');
        }

        if (! $this->isRiderOrder($order)) {
            abort(422, 'Only delivery partner orders can be rated. Courier deliveries do not require a rating.');
        }

        if (! in_array(strtoupper((string) $order->status), ['DELIVERED', 'COMPLETED'], true)) {
            abort(422, 'You can rate the delivery partner after the order is delivered.');
        }

        $assignment = OrderAssignment::query()
            ->where('order_id', $orderId)
            ->where('status', 'delivered')
            ->orderByDesc('id')
            ->first();

        if (! $assignment) {
            abort(422, 'No delivered assignment found for this order.');
        }

        if ($assignment->rider_rating !== null) {
            abort(422, 'You have already rated this delivery.');
        }

        $comment = trim((string) $comment);
        if (strlen($comment) > 500) {
            abort(422, 'Feedback must be 500 characters or less.');
        }

        $assignment->update([
            'rider_rating' => $rating,
            'rider_rating_comment' => $comment !== '' ? $comment : null,
            'rider_rated_at' => now(),
        ]);

        $this->refreshRiderAggregate((int) $assignment->rider_id);

        return $this->formatForOrder($orderId, $userId) ?? [];
    }

    public function refreshRiderAggregate(int $riderId): void
    {
        $stats = OrderAssignment::query()
            ->where('rider_id', $riderId)
            ->where('status', 'delivered')
            ->whereNotNull('rider_rating')
            ->selectRaw('AVG(rider_rating) as average_rating, COUNT(*) as ratings_count')
            ->first();

        DeliveryProfile::query()
            ->where('user_id', $riderId)
            ->update([
                'average_rating' => $stats?->average_rating !== null
                    ? round((float) $stats->average_rating, 2)
                    : null,
                'ratings_count' => (int) ($stats?->ratings_count ?? 0),
            ]);
    }
}
