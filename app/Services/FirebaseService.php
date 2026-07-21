<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Kreait\Firebase\Factory;
use Kreait\Firebase\Messaging\AndroidConfig;
use Kreait\Firebase\Messaging\ApnsConfig;
use Kreait\Firebase\Messaging\CloudMessage;
use Kreait\Firebase\Messaging\Notification;

class FirebaseService
{
    protected $messaging;

    public function __construct()
    {
        $credentialsPath = storage_path('firebase/firebase-service-account.json');

        if (! is_file($credentialsPath)) {
            Log::error('Firebase service account missing', ['path' => $credentialsPath]);
            throw new \RuntimeException('Firebase service account JSON is missing. Upload it in Admin → Site Config → Firebase.');
        }

        $projectId = json_decode((string) file_get_contents($credentialsPath), true)['project_id'] ?? 'unknown';
        Log::debug('Firebase messaging init', ['project_id' => $projectId]);

        $factory = (new Factory)->withServiceAccount($credentialsPath);
        $this->messaging = $factory->createMessaging();
    }

    /**
     * Build a CloudMessage. New-order alerts use custom `order_alert` sound.
     */
    protected function buildMessage(string $title, string $body, array $data = [], ?string $imageUrl = null): CloudMessage
    {
        $notificationData = ['title' => $title, 'body' => $body];
        if ($imageUrl) {
            $notificationData['image'] = $imageUrl;
        }

        $isNewOrder = ($data['type'] ?? '') === 'new_order';
        // Android: res/raw/order_alert.wav → sound name without extension
        // iOS: order_alert.caf in app bundle (most reliable for APNs)
        // Channel id must stay in sync with MainActivity / FCMService
        $androidSound = $isNewOrder ? 'order_alert' : 'default';
        $androidChannel = $isNewOrder ? 'ssmart_order_alerts_v3' : 'ssmart_alerts';
        $iosSound = $isNewOrder ? 'order_alert.caf' : 'default';

        $android = AndroidConfig::fromArray([
            'priority' => 'high',
            'notification' => [
                'sound' => $androidSound,
                'channel_id' => $androidChannel,
                'default_sound' => ! $isNewOrder,
                'default_vibrate_timings' => true,
                'notification_priority' => 'PRIORITY_MAX',
            ],
        ]);

        $apns = ApnsConfig::new()
            ->withSound($iosSound)
            ->withBadge(1);

        $message = CloudMessage::new()
            ->withNotification(Notification::fromArray($notificationData))
            ->withData($data)
            ->withAndroidConfig($android)
            ->withApnsConfig($apns)
            ->withHighestPossiblePriority();

        if (! $isNewOrder) {
            $message = $message->withDefaultSounds();
        }

        return $message;
    }

    /**
     * Send notification to a single device
     */
    public function sendToDevice(string $token, string $title, string $body, array $data = [])
    {
        try {
            $message = $this->buildMessage($title, $body, $data)
                ->toToken($token);

            $this->messaging->send($message);

            // Update last_used_at for the token
            DB::table('fcm_tokens')
                ->where('token', $token)
                ->update(['last_used_at' => now()]);

            return true;
        } catch (\Exception $e) {
            Log::error('Firebase send to device failed', [
                'error' => $e->getMessage(),
                'token' => substr($token, 0, 20).'...',
            ]);

            // If token is invalid, mark as inactive
            if (str_contains($e->getMessage(), 'not-registered') ||
                str_contains($e->getMessage(), 'invalid-registration')) {
                DB::table('fcm_tokens')
                    ->where('token', $token)
                    ->update(['is_active' => 0]);
            }

            return false;
        }
    }

    /**
     * Send notification to multiple devices
     */
    public function sendToMultipleDevices(array $tokens, string $title, string $body, array $data = [], ?string $imageUrl = null)
    {
        try {
            $message = $this->buildMessage($title, $body, $data, $imageUrl);

            $report = $this->messaging->sendMulticast($message, $tokens);

            if ($report->hasFailures()) {
                foreach ($report->failures()->getItems() as $failure) {
                    $error = $failure->error()?->getMessage() ?? 'unknown';
                    $failedToken = $failure->target()->value();
                    Log::warning('Firebase multicast item failed', [
                        'error' => $error,
                        'token' => substr($failedToken, 0, 20).'...',
                    ]);

                    if (str_contains($error, 'not-registered') ||
                        str_contains($error, 'invalid-registration') ||
                        str_contains($error, 'UNREGISTERED')) {
                        DB::table('fcm_tokens')
                            ->where('token', $failedToken)
                            ->update(['is_active' => 0]);
                    }
                }
            }

            return $report->successes()->count() > 0;
        } catch (\Exception $e) {
            Log::error('Firebase send to multiple devices failed', [
                'error' => $e->getMessage(),
                'token_count' => count($tokens),
            ]);

            return false;
        }
    }

    /**
     * Send notification to a user (all their devices)
     */
    public function sendToUser(int $userId, string $title, string $body, array $data = [])
    {
        $tokens = DB::table('fcm_tokens')
            ->where('user_id', $userId)
            ->where('is_active', 1)
            ->pluck('token')
            ->toArray();

        if (empty($tokens)) {
            return false;
        }

        return $this->sendToMultipleDevices($tokens, $title, $body, $data);
    }

    /**
     * Send notification to all admin users
     */
    public function sendToAdmins(string $title, string $body, array $data = [])
    {
        $adminTokens = $this->resolveAdminTokens(null);

        if (empty($adminTokens)) {
            return false;
        }

        return $this->sendToMultipleDevices($adminTokens, $title, $body, $data);
    }

    /**
     * Send notification to admin users of a specific store.
     * Prefer Mdaddy phone tokens (android/ios/mobile); fall back to all admin devices.
     * Also includes super-admins. Falls back to all admins if none found.
     */
    public function sendToStoreAdmins(int $storeId, string $title, string $body, array $data = [])
    {
        $adminTokens = $this->resolveAdminTokens($storeId);

        if (empty($adminTokens)) {
            return $this->sendToAdmins($title, $body, $data);
        }

        return $this->sendToMultipleDevices($adminTokens, $title, $body, $data);
    }

    /**
     * Resolve FCM tokens for store admins / super-admins.
     * Prefers phone app devices so Mdaddy admin phones get new-order alerts.
     */
    protected function resolveAdminTokens(?int $storeId): array
    {
        $query = DB::table('fcm_tokens')
            ->join('users', 'fcm_tokens.user_id', '=', 'users.id')
            ->where('fcm_tokens.is_active', 1)
            ->where(function ($q) use ($storeId) {
                if ($storeId !== null) {
                    $q->where(function ($inner) use ($storeId) {
                        $inner->where('users.role', 'admin')
                            ->where('users.store_id', $storeId);
                    })->orWhere('users.is_super_admin', 1);
                } else {
                    $q->where('users.role', 'admin')
                        ->orWhere('users.is_super_admin', 1);
                }
            });

        $mobileTokens = (clone $query)
            ->whereIn('fcm_tokens.device_type', ['android', 'ios', 'mobile'])
            ->pluck('fcm_tokens.token')
            ->unique()
            ->values()
            ->toArray();

        if (! empty($mobileTokens)) {
            return $mobileTokens;
        }

        return $query
            ->pluck('fcm_tokens.token')
            ->unique()
            ->values()
            ->toArray();
    }

    /**
     * Send notification to all users (logged-in and guests)
     */
    public function sendToAll(string $title, string $body, array $data = [], ?string $imageUrl = null)
    {
        $tokens = DB::table('fcm_tokens')
            ->where('is_active', 1)
            ->pluck('token')
            ->toArray();

        if (empty($tokens)) {
            return false;
        }

        // Send in batches of 500 (FCM limit)
        $chunks = array_chunk($tokens, 500);

        foreach ($chunks as $chunk) {
            $this->sendToMultipleDevices($chunk, $title, $body, $data, $imageUrl);
        }

        return true;
    }

    /**
     * Send notification to all guest users (not logged in)
     */
    public function sendToGuests(string $title, string $body, array $data = [])
    {
        $tokens = DB::table('fcm_tokens')
            ->whereNull('user_id')
            ->where('is_active', 1)
            ->pluck('token')
            ->toArray();

        if (empty($tokens)) {
            return false;
        }

        // Send in batches of 500 (FCM limit)
        $chunks = array_chunk($tokens, 500);

        foreach ($chunks as $chunk) {
            $this->sendToMultipleDevices($chunk, $title, $body, $data);
        }

        return true;
    }

    /**
     * Send promotional notification to all devices (logged-in and guests)
     */
    public function sendPromoNotification(string $title, string $body, array $data = [])
    {
        $data['type'] = 'promotion';

        return $this->sendToAll($title, $body, $data);
    }

    /**
     * Save FCM token
     */
    public function saveToken(?int $userId, string $token, array $deviceInfo = [])
    {
        // Check if token already exists
        $existing = DB::table('fcm_tokens')
            ->where('token', $token)
            ->first();

        if ($existing) {
            // Update existing token
            DB::table('fcm_tokens')
                ->where('token', $token)
                ->update([
                    'user_id' => $userId,
                    'device_type' => $deviceInfo['device_type'] ?? 'web',
                    'device_name' => $deviceInfo['device_name'] ?? null,
                    'browser' => $deviceInfo['browser'] ?? null,
                    'ip_address' => $deviceInfo['ip_address'] ?? null,
                    'is_active' => 1,
                    'last_used_at' => now(),
                    'updated_at' => now(),
                ]);
        } else {
            // Create new token
            DB::table('fcm_tokens')->insert([
                'user_id' => $userId,
                'token' => $token,
                'device_type' => $deviceInfo['device_type'] ?? 'web',
                'device_name' => $deviceInfo['device_name'] ?? null,
                'browser' => $deviceInfo['browser'] ?? null,
                'ip_address' => $deviceInfo['ip_address'] ?? null,
                'is_active' => 1,
                'last_used_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        return true;
    }

    /**
     * Remove FCM token
     */
    public function removeToken(string $token)
    {
        DB::table('fcm_tokens')->where('token', $token)->delete();

        return true;
    }

    /**
     * Send order placed notification to customer
     */
    public function sendOrderPlacedNotification(int $userId, string $orderNo, float $amount)
    {
        return $this->sendToUser(
            $userId,
            '🎉 Order Placed Successfully!',
            "Your order #$orderNo for ₹".number_format($amount, 2).' has been placed successfully.',
            [
                'type' => 'order_placed',
                'order_no' => $orderNo,
                'amount' => (string) $amount,
            ]
        );
    }

    /**
     * Send new order notification to admins
     */
    public function sendNewOrderNotificationToAdmins(string $orderNo, float $amount, string $customerName, ?int $storeId = null, ?int $orderId = null)
    {
        $data = [
            'type' => 'new_order',
            'order_no' => $orderNo,
            'amount' => (string) $amount,
            'customer_name' => $customerName,
        ];
        if ($orderId !== null) {
            $data['order_id'] = (string) $orderId;
        }
        if ($storeId !== null) {
            $data['store_id'] = (string) $storeId;
        }

        $title = '🔔 New Order Received!';
        $body = "New order #$orderNo from $customerName for ₹".number_format($amount, 2);

        if ($storeId !== null) {
            return $this->sendToStoreAdmins($storeId, $title, $body, $data);
        }

        return $this->sendToAdmins($title, $body, $data);
    }

    /**
     * Send order status update notification
     */
    public function sendOrderStatusUpdate(int $userId, string $orderNo, string $status)
    {
        $statusMessages = [
            'PROCESSING' => '📦 Your order is being processed',
            'SHIPPED' => '🚚 Your order has been shipped',
            'DELIVERED' => '✅ Your order has been delivered',
            'CANCELLED' => '❌ Your order has been cancelled',
        ];

        $message = $statusMessages[$status] ?? 'Order status updated';

        return $this->sendToUser(
            $userId,
            'Order Status Update',
            "Order #$orderNo: $message",
            [
                'type' => 'order_status',
                'order_no' => $orderNo,
                'status' => $status,
            ]
        );
    }

    public function sendRiderNearbyNotification(int $userId, string $orderNo, int $orderId)
    {
        return $this->sendToUser(
            $userId,
            'Delivery partner nearby',
            "Your delivery partner has reached near your location for order #$orderNo.",
            [
                'type' => 'rider_nearby',
                'order_no' => $orderNo,
                'order_id' => (string) $orderId,
            ]
        );
    }

    /**
     * Send order notification (comprehensive method for all order events)
     */
    public function sendOrderNotification(int $userId, string $orderNo, string $status, float $amount)
    {
        $statusMessages = [
            'NEW' => ['title' => '🎉 Order Placed Successfully!', 'message' => "Your order #$orderNo for ₹".number_format($amount, 2).' has been placed successfully.'],
            'PROCESSING' => ['title' => '📦 Order Processing', 'message' => "Your order #$orderNo is being processed."],
            'SHIPPED' => ['title' => '🚚 Order Shipped', 'message' => "Your order #$orderNo has been shipped."],
            'DELIVERED' => ['title' => '✅ Order Delivered', 'message' => "Your order #$orderNo has been delivered."],
            'CANCELLED' => ['title' => '❌ Order Cancelled', 'message' => "Your order #$orderNo has been cancelled."],
        ];

        $notification = $statusMessages[$status] ?? ['title' => 'Order Update', 'message' => "Order #$orderNo has been updated."];

        return $this->sendToUser(
            $userId,
            $notification['title'],
            $notification['message'],
            [
                'type' => 'order_notification',
                'order_no' => $orderNo,
                'status' => $status,
                'amount' => (string) $amount,
            ]
        );
    }

    /**
     * Send new order notification to admins (alias for sendNewOrderNotificationToAdmins)
     */
    public function sendNewOrderToAdmins(
        string $orderNo,
        float $amount,
        string $customerName,
        string $paymentMethod = 'COD',
        ?int $storeId = null,
        ?int $orderId = null
    ) {
        $data = [
            'type' => 'new_order',
            'order_no' => $orderNo,
            'amount' => (string) $amount,
            'customer_name' => $customerName,
            'payment_method' => $paymentMethod,
        ];
        if ($orderId !== null) {
            $data['order_id'] = (string) $orderId;
        }
        if ($storeId !== null) {
            $data['store_id'] = (string) $storeId;
        }

        $title = '🔔 New Order Received!';
        $body = "New order #$orderNo from $customerName for ₹".number_format($amount, 2)." ($paymentMethod)";

        if ($storeId !== null) {
            return $this->sendToStoreAdmins($storeId, $title, $body, $data);
        }

        return $this->sendToAdmins($title, $body, $data);
    }

    /**
     * Send payment notification (comprehensive payment status notification)
     */
    public function sendPaymentNotification(int $userId, string $orderNo, float $amount, string $status)
    {
        $statusMessages = [
            'PAID' => ['title' => '💳 Payment Successful!', 'message' => 'Payment of ₹'.number_format($amount, 2)." received for order #$orderNo"],
            'PENDING' => ['title' => '⏳ Payment Pending', 'message' => 'Payment of ₹'.number_format($amount, 2)." is pending for order #$orderNo"],
            'FAILED' => ['title' => '❌ Payment Failed', 'message' => 'Payment of ₹'.number_format($amount, 2)." failed for order #$orderNo"],
        ];

        $notification = $statusMessages[$status] ?? ['title' => 'Payment Update', 'message' => "Payment status updated for order #$orderNo"];

        return $this->sendToUser(
            $userId,
            $notification['title'],
            $notification['message'],
            [
                'type' => 'payment_notification',
                'order_no' => $orderNo,
                'amount' => (string) $amount,
                'status' => $status,
            ]
        );
    }

    /**
     * Send payment successful notification
     */
    public function sendPaymentSuccessNotification(int $userId, string $orderNo, float $amount, string $paymentMethod)
    {
        return $this->sendToUser(
            $userId,
            '💳 Payment Successful!',
            'Payment of ₹'.number_format($amount, 2)." received for order #$orderNo via $paymentMethod",
            [
                'type' => 'payment_success',
                'order_no' => $orderNo,
                'amount' => (string) $amount,
                'payment_method' => $paymentMethod,
            ]
        );
    }

    /**
     * Send low stock alert to admins
     */
    public function sendLowStockAlert(string $productName, int $currentStock)
    {
        return $this->sendToAdmins(
            '⚠️ Low Stock Alert!',
            "$productName is running low. Only $currentStock units left in stock.",
            [
                'type' => 'low_stock',
                'product_name' => $productName,
                'stock' => (string) $currentStock,
            ]
        );
    }

    /**
     * Register FCM token for a user or guest (null user_id for guests)
     */
    public function registerToken(string $token, ?int $userId, array $deviceInfo = [])
    {
        try {
            // Check if token already exists
            $existing = DB::table('fcm_tokens')
                ->where('token', $token)
                ->first();

            if ($existing) {
                // Update existing token
                DB::table('fcm_tokens')
                    ->where('token', $token)
                    ->update([
                        'user_id' => $userId, // Can be null for guests
                        'device_type' => $deviceInfo['device_type'] ?? 'web',
                        'device_name' => $deviceInfo['device_name'] ?? null,
                        'browser' => $deviceInfo['browser'] ?? null,
                        'is_active' => 1,
                        'last_used_at' => now(),
                        'updated_at' => now(),
                    ]);
            } else {
                // Insert new token
                DB::table('fcm_tokens')->insert([
                    'user_id' => $userId, // Can be null for guests
                    'token' => $token,
                    'device_type' => $deviceInfo['device_type'] ?? 'web',
                    'device_name' => $deviceInfo['device_name'] ?? null,
                    'browser' => $deviceInfo['browser'] ?? null,
                    'is_active' => 1,
                    'last_used_at' => now(),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            Log::info('FCM token registered', [
                'user_id' => $userId ?? 'guest',
                'device_type' => $deviceInfo['device_type'] ?? 'web',
            ]);

            return true;
        } catch (\Exception $e) {
            Log::error('Failed to register FCM token', [
                'error' => $e->getMessage(),
                'user_id' => $userId ?? 'guest',
            ]);

            return false;
        }
    }

    /**
     * Unregister FCM token
     */
    public function unregisterToken(string $token)
    {
        try {
            DB::table('fcm_tokens')
                ->where('token', $token)
                ->update([
                    'is_active' => 0,
                    'updated_at' => now(),
                ]);

            Log::info('FCM token unregistered', [
                'token' => substr($token, 0, 20).'...',
            ]);

            return true;
        } catch (\Exception $e) {
            Log::error('Failed to unregister FCM token', [
                'error' => $e->getMessage(),
            ]);

            return false;
        }
    }
}
