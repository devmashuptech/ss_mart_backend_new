<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Services\MSG91Service;
use Illuminate\Support\Facades\Http;
use Illuminate\Foundation\Testing\RefreshDatabase;

class MSG91ServiceTest extends TestCase
{
    /**
     * Test MSG91 service can be instantiated
     */
    public function test_msg91_service_instantiation(): void
    {
        $service = app(MSG91Service::class);
        $this->assertInstanceOf(MSG91Service::class, $service);
    }

    /**
     * Test WhatsApp OTP sending with mocked HTTP response
     */
    public function test_send_whatsapp_otp_success(): void
    {
        Http::fake([
            'api.msg91.com/*' => Http::response([
                'type' => 'success',
                'message' => 'Message sent successfully',
            ], 200),
        ]);

        $service = app(MSG91Service::class);
        $result = $service->sendWhatsAppOTP('919876543210', '123456');

        $this->assertTrue($result['success']);
        $this->assertEquals('OTP sent successfully via WhatsApp', $result['message']);
    }

    /**
     * Test WhatsApp OTP sending failure
     */
    public function test_send_whatsapp_otp_failure(): void
    {
        Http::fake([
            'api.msg91.com/*' => Http::response([
                'type' => 'error',
                'message' => 'Invalid authkey',
            ], 401),
        ]);

        $service = app(MSG91Service::class);
        $result = $service->sendWhatsAppOTP('919876543210', '123456');

        $this->assertFalse($result['success']);
        $this->assertEquals('Failed to send OTP', $result['message']);
    }

    /**
     * Test phone number formatting
     */
    public function test_phone_number_formatting(): void
    {
        Http::fake([
            'api.msg91.com/*' => Http::response(['type' => 'success'], 200),
        ]);

        $service = app(MSG91Service::class);
        
        // Test with + sign (should be removed)
        $result = $service->sendWhatsAppOTP('+919876543210', '123456');
        $this->assertTrue($result['success']);

        // Test without + sign (should work as is)
        $result = $service->sendWhatsAppOTP('919876543210', '123456');
        $this->assertTrue($result['success']);
    }

    /**
     * Test bulk WhatsApp OTP sending
     */
    public function test_send_bulk_whatsapp_otp(): void
    {
        Http::fake([
            'api.msg91.com/*' => Http::response([
                'type' => 'success',
                'message' => 'Bulk messages sent',
            ], 200),
        ]);

        $service = app(MSG91Service::class);
        $recipients = [
            ['phone' => '919876543210', 'otp' => '123456'],
            ['phone' => '919876543211', 'otp' => '654321'],
        ];

        $result = $service->sendBulkWhatsAppOTP($recipients);

        $this->assertTrue($result['success']);
        $this->assertEquals('Bulk OTP sent successfully', $result['message']);
    }
}
