<?php

namespace App\Services;

use App\Models\Setting;
use App\Models\WhatsappTemplateMapping;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MSG91Service
{
    protected string $authKey;

    protected string $integratedNumber;

    protected string $templateName;

    protected string $namespace;

    protected bool $usingCustomCredentials = false;

    protected CreditService $creditService;

    public function __construct(CreditService $creditService)
    {
        // DB-stored custom credentials take precedence over env/config
        $dbKey = Setting::get('msg91_auth_key', '');
        $dbNumber = Setting::get('msg91_integrated_number', '');
        $usingCustom = ! empty($dbKey) && ! empty($dbNumber);

        $this->usingCustomCredentials = $usingCustom;
        $this->authKey = $usingCustom ? $dbKey : config('services.msg91.auth_key', '');
        $this->integratedNumber = $usingCustom ? $dbNumber : config('services.msg91.integrated_number', '');

        $dbTpl = Setting::get('msg91_otp_template_name', '');
        $dbNs = Setting::get('msg91_namespace', '');
        $this->templateName = ($usingCustom && $dbTpl) ? $dbTpl : config('services.msg91.otp_template_name', 'raintech_otp');
        $this->namespace = ($usingCustom && $dbNs) ? $dbNs : config('services.msg91.namespace', '');

        $this->creditService = $creditService;
    }

    // ─── Credit helpers ──────────────────────────────────────────────────────────

    /**
     * Whether the account can afford $amount credits.
     * When using custom MSG91 credentials the cost is always 0, so this always
     * returns true (we do not consume platform credits on the user's own account).
     */
    private function hasCreditFor(int $amount): bool
    {
        if ($this->usingCustomCredentials) {
            return true;
        }

        return $this->creditService->hasSufficientCredits($amount);
    }

    /**
     * Record credit usage for an outgoing message.
     * When using custom MSG91 credentials the real cost is 0 — a zero-amount
     * transaction is still written so the history remains complete.
     */
    private function billCredits(int $amount, string $serviceType, string $description, array $metadata = []): void
    {
        $charge = $this->usingCustomCredentials ? 0 : $amount;
        $meta   = array_merge($metadata, $this->usingCustomCredentials ? ['custom_credentials' => true] : []);
        try {
            $this->creditService->deductCredits($charge, $serviceType, $description, $meta);
        } catch (\Exception $e) {
            Log::warning('MSG91 credit billing skipped: '.$e->getMessage(), $meta);
        }
    }

    // ─── Trigger helpers ─────────────────────────────────────────────────────────

    /**
     * Check whether a message-settings WhatsApp trigger is enabled.
     *
     * Resolution order:
     *  1. settings key wa_trigger_{key}_enabled = '0'  → explicitly disabled, honour it
     *  2. settings key wa_trigger_{key}_enabled = '1'  → explicitly enabled
     *  3. Setting not found → treat as enabled when a global seeded mapping exists
     *     (user_id IS NULL in whatsapp_template_mappings), so the service works
     *     out-of-the-box without requiring admins to reconfigure every toggle.
     */
    public function isTriggerEnabled(string $key): bool
    {
        $val = Setting::get("wa_trigger_{$key}_enabled", null);

        if ($val === '0') {
            return false;
        }

        if ($val === '1') {
            return true;
        }

        // Setting never saved — fall back: enabled if a seeded global mapping exists
        return WhatsappTemplateMapping::whereNull('user_id')
            ->where('trigger_key', $key)
            ->exists();
    }

    /**
     * Get the MSG91 template name configured for a trigger.
     *
     * Resolution order:
     *  1. settings key wa_trigger_{key}_template (set via Message Settings UI)
     *  2. whatsapp_template_mappings WHERE user_id IS NULL (seeded global defaults)
     *  3. $fallback   — only when using ENV credentials (not custom)
     *
     * This ensures WhatsApp notifications work out-of-the-box for both super admins
     * and regular admins who haven't configured their own credentials — they all
     * share the seeded global template mappings backed by the ENV credentials.
     */
    public function getTriggerTemplate(string $key, string $fallback = ''): string
    {
        // Tier 1: explicit Message Settings configuration
        $tpl = Setting::get("wa_trigger_{$key}_template", '');
        if ($tpl !== '') {
            return $tpl;
        }

        // Tier 2: seeded global mapping (user_id IS NULL)
        $seeded = WhatsappTemplateMapping::whereNull('user_id')
            ->where('trigger_key', $key)
            ->value('template_name');

        if ($seeded) {
            return $seeded;
        }

        // Tier 3: hard-coded fallback (only valid for ENV account)
        if ($this->usingCustomCredentials) {
            return '';
        }

        return $fallback;
    }

    // ─── Existing send methods ────────────────────────────────────────────────

    /**
     * Send WhatsApp OTP
     *
     * @param  string  $phoneNumber  Phone number with country code (e.g., 919876543210)
     * @param  string  $otp  The OTP code to send
     * @param  string|null  $urlValue  Optional URL parameter for button
     * @return array Response with success status and message
     */
    public function sendWhatsAppOTP(string $phoneNumber, string $otp, ?string $urlValue = null): array
    {
        // Check if sufficient credits available
        if (! $this->hasCreditFor(1)) {
            return [
                'success' => false,
                'message' => 'Insufficient credits. Please top-up to send WhatsApp messages.',
                'data' => null,
            ];
        }

        try {
            // Remove + sign if present and ensure it's a valid number
            $phoneNumber = ltrim($phoneNumber, '+');

            $payload = [
                'integrated_number' => $this->integratedNumber,
                'content_type' => 'template',
                'payload' => [
                    'messaging_product' => 'whatsapp',
                    'type' => 'template',
                    'template' => [
                        'name' => $this->templateName,
                        'language' => [
                            'code' => 'en',
                            'policy' => 'deterministic',
                        ],
                        'namespace' => $this->namespace,
                        'to_and_components' => [
                            [
                                'to' => [$phoneNumber],
                                'components' => [
                                    'body_1' => [
                                        'type' => 'text',
                                        'value' => $otp,
                                    ],
                                    'button_1' => [
                                        'subtype' => 'url',
                                        'type' => 'text',
                                        'value' => $otp,
                                    ],
                                ],
                            ],
                        ],
                    ],
                ],
            ];

            // Add button component if URL is provided
            if ($urlValue) {
                $payload['payload']['template']['to_and_components'][0]['components']['button_1'] = [
                    'subtype' => 'url',
                    'type' => 'text',
                    'value' => $urlValue,
                ];
            }

            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'authkey' => $this->authKey,
            ])->post('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', $payload);

            if ($response->successful()) {
                // Deduct credits for WhatsApp message
                $this->billCredits(
                    1,
                    'whatsapp',
                    "WhatsApp OTP sent to {$phoneNumber}",
                    ['phone' => $phoneNumber]
                );

                Log::info('MSG91 WhatsApp OTP sent successfully', [
                    'phone' => $phoneNumber,
                    'response' => $response->json(),
                ]);

                return [
                    'success' => true,
                    'message' => 'OTP sent successfully via WhatsApp',
                    'data' => $response->json(),
                ];
            } else {
                Log::error('MSG91 WhatsApp OTP failed', [
                    'phone' => $phoneNumber,
                    'status' => $response->status(),
                    'response' => $response->body(),
                ]);

                return [
                    'success' => false,
                    'message' => 'Failed to send OTP',
                    'error' => $response->body(),
                ];
            }
        } catch (\Exception $e) {
            Log::error('MSG91 WhatsApp OTP exception', [
                'phone' => $phoneNumber,
                'error' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => 'Error sending OTP: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Send bulk WhatsApp OTP to multiple numbers
     *
     * @param  array  $recipients  Array of ['phone' => '919876543210', 'otp' => '123456']
     * @return array Response with success status and message
     */
    public function sendBulkWhatsAppOTP(array $recipients): array
    {
        try {
            $phoneNumbers = array_column($recipients, 'phone');

            // For bulk, we'll need to handle differently if each has different OTP
            // This is a simplified version - adjust based on your needs
            $payload = [
                'integrated_number' => $this->integratedNumber,
                'content_type' => 'template',
                'payload' => [
                    'messaging_product' => 'whatsapp',
                    'type' => 'template',
                    'template' => [
                        'name' => $this->templateName,
                        'language' => [
                            'code' => 'en',
                            'policy' => 'deterministic',
                        ],
                        'namespace' => $this->namespace,
                        'to_and_components' => array_map(function ($recipient) {
                            return [
                                'to' => [ltrim($recipient['phone'], '+')],
                                'components' => [
                                    'body_1' => [
                                        'type' => 'text',
                                        'value' => $recipient['otp'],
                                    ],
                                ],
                            ];
                        }, $recipients),
                    ],
                ],
            ];

            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'authkey' => $this->authKey,
            ])->post('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', $payload);

            if ($response->successful()) {
                Log::info('MSG91 Bulk WhatsApp OTP sent successfully', [
                    'count' => count($recipients),
                    'response' => $response->json(),
                ]);

                return [
                    'success' => true,
                    'message' => 'Bulk OTP sent successfully',
                    'data' => $response->json(),
                ];
            } else {
                Log::error('MSG91 Bulk WhatsApp OTP failed', [
                    'status' => $response->status(),
                    'response' => $response->body(),
                ]);

                return [
                    'success' => false,
                    'message' => 'Failed to send bulk OTP',
                    'error' => $response->body(),
                ];
            }
        } catch (\Exception $e) {
            Log::error('MSG91 Bulk WhatsApp OTP exception', [
                'error' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => 'Error sending bulk OTP: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Send WhatsApp order confirmation
     *
     * @param  string  $phoneNumber  Phone number with country code (e.g., 919876543210)
     * @param  string  $orderId  The order ID/number
     * @param  string  $deliveryTime  Expected delivery time slot
     * @param  string  $contactInfo  Contact information for support
     * @return array Response with success status and message
     */
    public function sendOrderConfirmation(string $phoneNumber, string $orderId, string $deliveryTime, string $contactInfo): array
    {
        // Honour the enabled toggle from message-settings
        if (! $this->isTriggerEnabled('order_placed')) {
            return ['success' => false, 'message' => "WhatsApp 'order_placed' trigger is disabled."];
        }

        // Check if sufficient credits available
        if (! $this->hasCreditFor(4)) {
            return [
                'success' => false,
                'message' => 'Insufficient credits. Please top-up to send WhatsApp messages.',
                'data' => null,
            ];
        }

        try {
            // Remove + sign if present and ensure it's a valid number
            $phoneNumber = ltrim($phoneNumber, '+');

            $templateName = $this->getTriggerTemplate('order_placed', 'formal_order_confirmation_with_contact');
            if ($templateName === '') {
                return ['success' => false, 'message' => "Template for 'order_placed' is not configured. Please set it in Message Settings → WhatsApp."];
            }

            $payload = [
                'integrated_number' => $this->integratedNumber,
                'content_type' => 'template',
                'payload' => [
                    'messaging_product' => 'whatsapp',
                    'type' => 'template',
                    'template' => [
                        'name' => $templateName,
                        'language' => [
                            'code' => 'en',
                            'policy' => 'deterministic',
                        ],
                        'namespace' => $this->namespace,
                        'to_and_components' => [
                            [
                                'to' => [$phoneNumber],
                                'components' => [
                                    'body_1' => [
                                        'type' => 'text',
                                        'value' => $orderId,
                                    ],
                                    'body_2' => [
                                        'type' => 'text',
                                        'value' => $deliveryTime,
                                    ],
                                    'body_3' => [
                                        'type' => 'text',
                                        'value' => $contactInfo,
                                    ],
                                ],
                            ],
                        ],
                    ],
                ],
            ];

            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'authkey' => $this->authKey,
            ])->post('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', $payload);

            if ($response->successful()) {
                // Deduct credits for WhatsApp message
                $this->billCredits(
                    4,
                    'whatsapp',
                    "WhatsApp order confirmation sent to {$phoneNumber} for order {$orderId}",
                    ['phone' => $phoneNumber, 'order_id' => $orderId]
                );

                Log::info('MSG91 WhatsApp Order Confirmation sent successfully', [
                    'phone' => $phoneNumber,
                    'order_id' => $orderId,
                    'response' => $response->json(),
                ]);

                return [
                    'success' => true,
                    'message' => 'Order confirmation sent successfully via WhatsApp',
                    'data' => $response->json(),
                ];
            } else {
                Log::error('MSG91 WhatsApp Order Confirmation failed', [
                    'phone' => $phoneNumber,
                    'order_id' => $orderId,
                    'status' => $response->status(),
                    'response' => $response->body(),
                ]);

                return [
                    'success' => false,
                    'message' => 'Failed to send order confirmation',
                    'error' => $response->body(),
                ];
            }
        } catch (\Exception $e) {
            Log::error('MSG91 WhatsApp Order Confirmation exception', [
                'phone' => $phoneNumber,
                'order_id' => $orderId,
                'error' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => 'Error sending order confirmation: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Send WhatsApp order notification to admin
     *
     * @param  string  $phoneNumber  Admin phone number with country code (e.g., 919876543210)
     * @param  string  $orderId  The order ID/number
     * @param  string  $amount  Total order amount
     * @param  string  $paymentMode  Payment method (COD/RAZORPAY)
     * @param  string  $deliveryAddress  Customer delivery address
     * @param  string  $timeSlot  Delivery time slot
     * @param  string  $customerContact  Customer contact number
     * @return array Response with success status and message
     */
    public function sendAdminOrderNotification(
        string $phoneNumber,
        string $orderId,
        string $amount,
        string $paymentMode,
        string $deliveryAddress,
        string $timeSlot,
        string $customerContact
    ): array {
        // Honour the enabled toggle from message-settings
        if (! $this->isTriggerEnabled('admin_order_notification')) {
            return ['success' => false, 'message' => "WhatsApp 'admin_order_notification' trigger is disabled."];
        }

        // Check if sufficient credits available
        if (! $this->hasCreditFor(4)) {
            return [
                'success' => false,
                'message' => 'Insufficient credits. Please top-up to send WhatsApp messages.',
                'data' => null,
            ];
        }

        try {
            // Strip everything except digits (handles +, spaces, dashes, country code duplicates)
            $phoneNumber = preg_replace('/[^0-9]/', '', $phoneNumber);

            // Sanitize all parameters to remove problematic characters
            $orderId = trim($orderId);
            $amount = trim($amount);
            $paymentMode = trim($paymentMode);
            $deliveryAddress = trim(preg_replace('/\s+/', ' ', $deliveryAddress)); // Normalize whitespace
            $timeSlot = trim($timeSlot);
            $customerContact = trim($customerContact);

            $adminTemplateName = $this->getTriggerTemplate('admin_order_notification', 'order_placed_notification_admin');
            if ($adminTemplateName === '') {
                return ['success' => false, 'message' => "Template for 'admin_order_notification' is not configured. Please set it in Message Settings → WhatsApp."];
            }

            $payload = [
                'integrated_number' => $this->integratedNumber,
                'content_type' => 'template',
                'payload' => [
                    'messaging_product' => 'whatsapp',
                    'type' => 'template',
                    'template' => [
                        'name' => $adminTemplateName,
                        'language' => [
                            'code' => 'en',
                            'policy' => 'deterministic',
                        ],
                        'namespace' => $this->namespace,
                        'to_and_components' => [
                            [
                                'to' => [$phoneNumber],
                                'components' => [
                                    'body_1' => [
                                        'type' => 'text',
                                        'value' => $orderId,
                                    ],
                                    'body_2' => [
                                        'type' => 'text',
                                        'value' => $amount,
                                    ],
                                    'body_3' => [
                                        'type' => 'text',
                                        'value' => $paymentMode,
                                    ],
                                    'body_4' => [
                                        'type' => 'text',
                                        'value' => $deliveryAddress,
                                    ],
                                    'body_5' => [
                                        'type' => 'text',
                                        'value' => $timeSlot,
                                    ],
                                    'body_6' => [
                                        'type' => 'text',
                                        'value' => $customerContact,
                                    ],
                                ],
                            ],
                        ],
                    ],
                ],
            ];

            // Log the payload for debugging
            Log::info('MSG91 Admin Order Notification - Sending payload', [
                'phone' => $phoneNumber,
                'order_id' => $orderId,
                'payload' => $payload,
            ]);

            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'authkey' => $this->authKey,
            ])->post('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', $payload);

            if ($response->successful()) {
                // Deduct credits for WhatsApp message
                $this->billCredits(
                    4,
                    'whatsapp',
                    "WhatsApp admin notification sent to {$phoneNumber} for order {$orderId}",
                    ['phone' => $phoneNumber, 'order_id' => $orderId]
                );

                Log::info('MSG91 WhatsApp Admin Order Notification sent successfully', [
                    'phone' => $phoneNumber,
                    'order_id' => $orderId,
                    'response' => $response->json(),
                ]);

                return [
                    'success' => true,
                    'message' => 'Admin order notification sent successfully via WhatsApp',
                    'data' => $response->json(),
                ];
            } else {
                Log::error('MSG91 WhatsApp Admin Order Notification failed', [
                    'phone' => $phoneNumber,
                    'order_id' => $orderId,
                    'status' => $response->status(),
                    'response' => $response->body(),
                    'payload_sent' => $payload,
                ]);

                return [
                    'success' => false,
                    'message' => 'Failed to send admin order notification',
                    'error' => $response->body(),
                ];
            }
        } catch (\Exception $e) {
            Log::error('MSG91 WhatsApp Admin Order Notification exception', [
                'phone' => $phoneNumber,
                'order_id' => $orderId,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            return [
                'success' => false,
                'message' => 'Error sending admin order notification: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Send order status update via WhatsApp to customer.
     *
     * Template: "Your order with Order No. {{1}} is now {{2}}. Thank you for shopping with us!"
     *
     * @param  string  $phoneNumber  Customer phone with country code (e.g. 919876543210)
     * @param  string  $orderNo  Order number
     * @param  string  $status  New order status (e.g. DELIVERED)
     */
    public function sendOrderStatusNotification(string $phoneNumber, string $orderNo, string $status): array
    {
        try {
            $phoneNumber = ltrim($phoneNumber, '+');

            $statusLabels = [
                'NEW' => 'Received',
                'CONFIRMED' => 'Confirmed',
                'PROCESSING' => 'Being Prepared',
                'OUT_FOR_DELIVERY' => 'Out for Delivery',
                'DELIVERED' => 'Delivered',
                'COMPLETED' => 'Completed',
                'CANCELLED' => 'Cancelled',
                'APPROVED' => 'Return Approved',
                'REJECTED' => 'Return Rejected',
                'REFUND_ISSUED' => 'Refund Issued',
            ];

            $statusLabel = $statusLabels[$status] ?? ucwords(strtolower(str_replace('_', ' ', $status)));

            // Map order status to message-settings trigger keys
            $triggerMap = [
                'CONFIRMED' => 'order_confirmed',
                'PROCESSING' => 'order_assigned',
                'OUT_FOR_DELIVERY' => 'out_for_delivery',
                'ARRIVING_EARLY' => 'arriving_early',
                'DELIVERY_DELAYED' => 'delivery_delayed',
                'DELIVERED' => 'delivered',
                'COMPLETED' => 'order_completed',
                'CANCELLED' => 'order_cancelled',
                'APPROVED' => 'return_scheduled',
                'REJECTED' => 'return_rejected',
                'REFUND_ISSUED' => 'return_picked_up',
            ];
            $triggerKey = $triggerMap[$status] ?? null;

            // Honour the enabled toggle when this status has a mapped trigger
            if ($triggerKey && ! $this->isTriggerEnabled($triggerKey)) {
                return ['success' => false, 'message' => "WhatsApp trigger '{$triggerKey}' is disabled."];
            }

            $defaultTemplate = config('services.msg91.order_status_template_name', 'order_status_notification');
            $templateName = $triggerKey
                ? $this->getTriggerTemplate($triggerKey, $defaultTemplate)
                : ($this->usingCustomCredentials ? '' : $defaultTemplate);

            if ($templateName === '') {
                $label = $triggerKey ?? 'order_status';

                return ['success' => false, 'message' => "Template for '{$label}' is not configured. Please set it in Message Settings → WhatsApp."];
            }

            $payload = [
                'integrated_number' => $this->integratedNumber,
                'content_type' => 'template',
                'payload' => [
                    'messaging_product' => 'whatsapp',
                    'type' => 'template',
                    'template' => [
                        'name' => $templateName,
                        'language' => [
                            'code' => 'en',
                            'policy' => 'deterministic',
                        ],
                        'namespace' => $this->namespace,
                        'to_and_components' => [
                            [
                                'to' => [$phoneNumber],
                                'components' => [
                                    'body_1' => [
                                        'type' => 'text',
                                        'value' => $orderNo,
                                    ],
                                    'body_2' => [
                                        'type' => 'text',
                                        'value' => $statusLabel,
                                    ],
                                ],
                            ],
                        ],
                    ],
                ],
            ];

            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'authkey' => $this->authKey,
            ])->post('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', $payload);

            if ($response->successful()) {
                Log::info('MSG91 order status WhatsApp sent', [
                    'phone' => $phoneNumber,
                    'order_no' => $orderNo,
                    'status' => $status,
                ]);

                return ['success' => true, 'message' => 'Order status notification sent', 'data' => $response->json()];
            }

            Log::error('MSG91 order status WhatsApp failed', [
                'phone' => $phoneNumber,
                'order_no' => $orderNo,
                'status' => $response->status(),
                'response' => $response->body(),
            ]);

            return ['success' => false, 'message' => 'Failed to send order status notification', 'error' => $response->body()];

        } catch (\Exception $e) {
            Log::error('MSG91 order status WhatsApp exception', [
                'phone' => $phoneNumber,
                'order_no' => $orderNo,
                'error' => $e->getMessage(),
            ]);

            return ['success' => false, 'message' => 'Error: '.$e->getMessage()];
        }
    }

    // ─── Per-trigger send methods ─────────────────────────────────────────────

    /**
     * Notify customer that their order has been assigned to a delivery agent.
     * Trigger key: order_assigned
     * Expected template variables: {{1}} order_no, {{2}} agent_name (optional)
     */
    public function sendOrderAssigned(string $phoneNumber, string $orderNo, string $agentName = ''): array
    {
        return $this->sendTriggerMessage('order_assigned', $phoneNumber, $orderNo, $agentName ?: 'our delivery partner', 'order_assigned_notification');
    }

    /**
     * Notify customer that their order has been picked up by the courier.
     * Trigger key: picked_up
     * Expected template variables: {{1}} order_no
     */
    public function sendPickedUp(string $phoneNumber, string $orderNo): array
    {
        return $this->sendTriggerMessage('picked_up', $phoneNumber, $orderNo, 'Picked Up', 'order_picked_up_notification');
    }

    /**
     * Notify customer that their delivery is arriving earlier than expected.
     * Trigger key: arriving_early
     * Expected template variables: {{1}} order_no, {{2}} eta
     */
    public function sendArrivingEarly(string $phoneNumber, string $orderNo, string $eta = ''): array
    {
        return $this->sendTriggerMessage('arriving_early', $phoneNumber, $orderNo, $eta ?: 'earlier than expected', 'order_arriving_early_notification');
    }

    /**
     * Notify customer that their delivery has been delayed.
     * Trigger key: delivery_delayed
     * Expected template variables: {{1}} order_no, {{2}} reason
     */
    public function sendDeliveryDelayed(string $phoneNumber, string $orderNo, string $reason = ''): array
    {
        return $this->sendTriggerMessage('delivery_delayed', $phoneNumber, $orderNo, $reason ?: 'unforeseen circumstances', 'order_delivery_delayed_notification');
    }

    /**
     * Notify customer that a return pickup has been scheduled.
     * Trigger key: return_scheduled
     * Expected template variables: {{1}} order_no, {{2}} pickup_date
     */
    public function sendReturnScheduled(string $phoneNumber, string $orderNo, string $pickupDate = ''): array
    {
        return $this->sendTriggerMessage('return_scheduled', $phoneNumber, $orderNo, $pickupDate ?: 'shortly', 'return_scheduled_notification');
    }

    /**
     * Notify customer that their return item has been picked up.
     * Trigger key: return_picked_up
     * Expected template variables: {{1}} order_no
     */
    public function sendReturnPickedUp(string $phoneNumber, string $orderNo): array
    {
        return $this->sendTriggerMessage('return_picked_up', $phoneNumber, $orderNo, 'Picked Up for Return', 'return_picked_up_notification');
    }

    /**
     * Send a COD-to-prepaid payment link to the customer.
     * Trigger key: cod_to_prepaid
     * Expected template variables: {{1}} order_no, {{2}} payment_link
     */
    public function sendCodToPrepaid(string $phoneNumber, string $orderNo, string $paymentLink): array
    {
        return $this->sendTriggerMessage('cod_to_prepaid', $phoneNumber, $orderNo, $paymentLink, 'cod_to_prepaid_notification');
    }

    /**
     * Notify customer their order has been confirmed.
     * Trigger key: order_confirmed
     * Expected template variables: {{1}} order_no
     */
    public function sendOrderConfirmed(string $phoneNumber, string $orderNo): array
    {
        return $this->sendTriggerMessage('order_confirmed', $phoneNumber, $orderNo, 'Confirmed', 'order_confirmed_notification');
    }

    /**
     * Notify customer their order has been cancelled.
     * Trigger key: order_cancelled
     * Expected template variables: {{1}} order_no
     */
    public function sendOrderCancelled(string $phoneNumber, string $orderNo): array
    {
        return $this->sendTriggerMessage('order_cancelled', $phoneNumber, $orderNo, 'Cancelled', 'order_cancelled_notification');
    }

    /**
     * Notify customer their order has been completed.
     * Trigger key: order_completed
     * Expected template variables: {{1}} order_no
     */
    public function sendOrderCompleted(string $phoneNumber, string $orderNo): array
    {
        return $this->sendTriggerMessage('order_completed', $phoneNumber, $orderNo, 'Completed', 'order_completed_notification');
    }

    /**
     * Notify customer their return/refund request has been rejected.
     * Trigger key: return_rejected
     * Expected template variables: {{1}} order_no, {{2}} reason
     */
    public function sendReturnRejected(string $phoneNumber, string $orderNo, string $reason = ''): array
    {
        return $this->sendTriggerMessage('return_rejected', $phoneNumber, $orderNo, $reason ?: 'it did not meet our return policy', 'return_rejected_notification');
    }

    /**
     * Generic helper used by all per-trigger send methods.
     * Checks the enabled toggle, resolves the template name from DB, then sends
     * a 2-component (body_1 = order_no, body_2 = detail) WhatsApp message.
     * When $detail is empty only body_1 is sent.
     */
    private function sendTriggerMessage(
        string $triggerKey,
        string $phoneNumber,
        string $orderNo,
        string $detail,
        string $fallbackTemplate
    ): array {
        if (! $this->isTriggerEnabled($triggerKey)) {
            return ['success' => false, 'message' => "WhatsApp trigger '{$triggerKey}' is disabled."];
        }

        try {
            $phoneNumber = ltrim($phoneNumber, '+');
            $templateName = $this->getTriggerTemplate($triggerKey, $fallbackTemplate);

            if ($templateName === '') {
                return ['success' => false, 'message' => "Template for '{$triggerKey}' is not configured. Please set it in Message Settings → WhatsApp."];
            }

            $components = [
                'body_1' => ['type' => 'text', 'value' => $orderNo],
                'body_2' => ['type' => 'text', 'value' => $detail],
            ];

            $payload = [
                'integrated_number' => $this->integratedNumber,
                'content_type' => 'template',
                'payload' => [
                    'messaging_product' => 'whatsapp',
                    'type' => 'template',
                    'template' => [
                        'name' => $templateName,
                        'language' => ['code' => 'en', 'policy' => 'deterministic'],
                        'namespace' => $this->namespace,
                        'to_and_components' => [
                            [
                                'to' => [$phoneNumber],
                                'components' => $components,
                            ],
                        ],
                    ],
                ],
            ];

            $response = Http::withHeaders([
                'Content-Type' => 'application/json',
                'authkey' => $this->authKey,
            ])->post('https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/', $payload);

            if ($response->successful()) {
                Log::info("MSG91 trigger '{$triggerKey}' sent", [
                    'phone' => $phoneNumber,
                    'order_no' => $orderNo,
                    'template' => $templateName,
                ]);

                return ['success' => true, 'message' => "Trigger '{$triggerKey}' notification sent.", 'data' => $response->json()];
            }

            Log::error("MSG91 trigger '{$triggerKey}' failed", [
                'phone' => $phoneNumber,
                'order_no' => $orderNo,
                'status' => $response->status(),
                'response' => $response->body(),
            ]);

            return ['success' => false, 'message' => "Failed to send '{$triggerKey}' notification.", 'error' => $response->body()];

        } catch (\Exception $e) {
            Log::error("MSG91 trigger '{$triggerKey}' exception", [
                'phone' => $phoneNumber,
                'order_no' => $orderNo,
                'error' => $e->getMessage(),
            ]);

            return ['success' => false, 'message' => 'Error: '.$e->getMessage()];
        }
    }
}
