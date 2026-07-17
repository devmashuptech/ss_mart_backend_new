<?php

namespace App\Support;

class DeliveryIssueReason
{
    public const STORE_CLOSED = 'store_closed';

    public const ORDER_NOT_READY = 'order_not_ready';

    public const CANNOT_REACH_STORE = 'cannot_reach_store';

    public const CUSTOMER_UNREACHABLE = 'customer_unreachable';

    public const WRONG_ADDRESS_REFUSED = 'wrong_address_refused';

    public const VEHICLE_EMERGENCY = 'vehicle_emergency';

    public const UNSAFE_LOCATION = 'unsafe_location';

    public const OTHER = 'other';

    /**
     * @return array<int, string>
     */
    public static function beforePickup(): array
    {
        return [
            self::STORE_CLOSED,
            self::ORDER_NOT_READY,
            self::CANNOT_REACH_STORE,
            self::OTHER,
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function afterPickup(): array
    {
        return [
            self::CUSTOMER_UNREACHABLE,
            self::WRONG_ADDRESS_REFUSED,
            self::VEHICLE_EMERGENCY,
            self::UNSAFE_LOCATION,
            self::OTHER,
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function forAssignmentStatus(string $status): array
    {
        return $status === 'accepted'
            ? self::beforePickup()
            : self::afterPickup();
    }

    public static function label(string $code): string
    {
        return match ($code) {
            self::STORE_CLOSED => 'Store closed',
            self::ORDER_NOT_READY => 'Order not ready',
            self::CANNOT_REACH_STORE => 'Cannot reach store',
            self::CUSTOMER_UNREACHABLE => 'Customer not reachable',
            self::WRONG_ADDRESS_REFUSED => 'Wrong address / customer refused',
            self::VEHICLE_EMERGENCY => 'Vehicle or personal emergency',
            self::UNSAFE_LOCATION => 'Unsafe location',
            self::OTHER => 'Other',
            default => ucfirst(str_replace('_', ' ', $code)),
        };
    }

    public static function isValidForStatus(string $code, string $status): bool
    {
        return in_array($code, self::forAssignmentStatus($status), true);
    }
}
