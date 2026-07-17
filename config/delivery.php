<?php

return [
    'offer_timeout_seconds' => (int) env('DELIVERY_OFFER_TIMEOUT', 60),
    'tracking_interval_seconds' => (int) env('DELIVERY_TRACKING_INTERVAL', 5),
    'tracking_min_distance_meters' => (int) env('DELIVERY_TRACKING_MIN_DISTANCE_METERS', 1),
    'rider_nearby_radius_meters' => (int) env('DELIVERY_RIDER_NEARBY_RADIUS_METERS', 100),
    'daily_reject_limit' => (int) env('DELIVERY_DAILY_REJECT_LIMIT', 5),
    'delivery_otp_channel' => env('DELIVERY_OTP_CHANNEL', 'whatsapp'),
    'delivery_otp_length' => 6,
    'delivery_otp_expiry_minutes' => (int) env('DELIVERY_OTP_EXPIRY', 5),
    'delivery_otp_max_attempts' => 3,

    'auto_assign_enabled' => filter_var(env('DELIVERY_AUTO_ASSIGN', true), FILTER_VALIDATE_BOOL),
    'auto_assign_on_statuses' => ['PROCESSING'],
    'auto_assign_max_rider_distance_km' => (float) env('DELIVERY_AUTO_ASSIGN_MAX_DISTANCE_KM', 50),
    'auto_assign_max_attempts' => (int) env('DELIVERY_AUTO_ASSIGN_MAX_ATTEMPTS', 10),
    'max_orders_per_rider' => (int) env('DELIVERY_MAX_ORDERS_PER_RIDER', 2),

    // Add-on batch: max extra road distance (km) vs delivering only the rider's current order.
    'batch_max_detour_km' => (float) env('DELIVERY_BATCH_MAX_DETOUR_KM', 2),
    // Add-on fallback when detour exceeds limit: max straight-line km between delivery pins.
    'batch_max_address_distance_km' => (float) env(
        'DELIVERY_BATCH_MAX_ADDRESS_DISTANCE_KM',
        env('DELIVERY_ADDON_BATCH_MAX_DISTANCE_KM', 3)
    ),

    // Late attach only: stack a new PROCESSING order onto a rider waiting at the store.
    'addon_batch_window_minutes' => (int) env('DELIVERY_ADDON_BATCH_WINDOW_MINUTES', 15),

    // Fallback store coordinates when stores.latitude/longitude are not set.
    'default_store_latitude' => (float) env('STORE_LATITUDE', 9.9312),
    'default_store_longitude' => (float) env('STORE_LONGITUDE', 76.2673),

    // Pusher Channels settings exposed to mobile clients (hosted WebSockets).
    'broadcasting' => [
        'enabled' => env('BROADCAST_CONNECTION', 'null') === 'pusher'
            && filled(env('PUSHER_APP_KEY')),
        'driver' => 'pusher',
        'key' => env('PUSHER_APP_KEY'),
        'cluster' => env('PUSHER_APP_CLUSTER', 'ap2'),
        'use_tls' => env('PUSHER_SCHEME', 'https') === 'https',
    ],
];
