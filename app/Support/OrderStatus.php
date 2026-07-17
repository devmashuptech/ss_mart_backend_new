<?php

namespace App\Support;

class OrderStatus
{
    public const ALL = [
        'NEW',
        'CONFIRMED',
        'PROCESSING',
        'RIDER_ASSIGNED',
        'ORDER_PICKED_UP',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'COMPLETED',
        'CANCELLED',
    ];

    public const TRACKABLE = [
        'NEW',
        'CONFIRMED',
        'PROCESSING',
        'RIDER_ASSIGNED',
        'ORDER_PICKED_UP',
        'OUT_FOR_DELIVERY',
    ];

    public const LABELS = [
        'NEW' => 'New',
        'CONFIRMED' => 'Confirmed',
        'PROCESSING' => 'Processing',
        'RIDER_ASSIGNED' => 'Delivery Partner Assigned',
        'ORDER_PICKED_UP' => 'Order Picked Up',
        'OUT_FOR_DELIVERY' => 'Out for Delivery',
        'DELIVERED' => 'Delivered',
        'COMPLETED' => 'Completed',
        'CANCELLED' => 'Cancelled',
    ];

    public static function validationRule(): string
    {
        return 'required|in:'.implode(',', self::ALL);
    }

    public static function label(string $status): string
    {
        return self::LABELS[$status] ?? $status;
    }
}
