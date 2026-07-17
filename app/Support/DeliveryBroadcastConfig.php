<?php

namespace App\Support;

use Illuminate\Http\Request;

class DeliveryBroadcastConfig
{
    public static function isEnabled(): bool
    {
        $broadcasting = config('delivery.broadcasting', []);

        return (bool) ($broadcasting['enabled'] ?? false)
            && ! empty($broadcasting['key']);
    }

    /**
     * @param  array<string, string>  $events
     * @return array<string, mixed>
     */
    public static function clientPayload(
        Request $request,
        string $channel,
        array $events,
        bool $includeTracking = false,
    ): array {
        if (! self::isEnabled()) {
            return ['enabled' => false];
        }

        $broadcasting = config('delivery.broadcasting', []);
        $apiRoot = rtrim($request->getSchemeAndHttpHost(), '/');

        $payload = [
            'enabled' => true,
            'driver' => $broadcasting['driver'] ?? 'pusher',
            'key' => $broadcasting['key'],
            'cluster' => $broadcasting['cluster'] ?? 'ap2',
            'use_tls' => (bool) ($broadcasting['use_tls'] ?? true),
            'channel' => $channel,
            'auth_endpoint' => $apiRoot.'/broadcasting/auth',
            'events' => $events,
        ];

        if ($includeTracking) {
            $payload['tracking'] = [
                'interval_seconds' => (int) config('delivery.tracking_interval_seconds', 5),
                'min_distance_meters' => (int) config('delivery.tracking_min_distance_meters', 5),
            ];
        }

        return $payload;
    }
}
