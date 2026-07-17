# MSG91 WhatsApp OTP Integration Guide

## Overview

This guide explains how to integrate MSG91 WhatsApp OTP service for guest checkout password setup.

## Files Created

1. **`app/Services/MSG91Service.php`** - Service class for MSG91 API integration
2. **Updated `config/services.php`** - Added MSG91 configuration
3. **Updated `app/Http/Controllers/GuestCheckoutController.php`** - Integrated MSG91 service

## Configuration

### Step 1: Add MSG91 Credentials to .env

Add the following to your `.env` file:

```env
MSG91_AUTH_KEY=your_actual_auth_key_here
MSG91_INTEGRATED_NUMBER=918111950463
MSG91_OTP_TEMPLATE_NAME=raintech_otp
MSG91_NAMESPACE=916ca05b_dcf4_47c7_a91d_1aa72b71c94c
```

**Where to find these values:**

1. **MSG91_AUTH_KEY**:
    - Login to MSG91 dashboard
    - Go to Settings → API Keys
    - Copy your Auth Key

2. **MSG91_INTEGRATED_NUMBER**:
    - Your WhatsApp Business number registered with MSG91
    - Format: Country code + number (e.g., 918111950463 for +91 8111950463)

3. **MSG91_OTP_TEMPLATE_NAME**:
    - Go to WhatsApp → Templates in MSG91 dashboard
    - Use the template name you created (e.g., "raintech_otp")

4. **MSG91_NAMESPACE**:
    - Available in template details in MSG91 dashboard
    - Format: UUID-style string

### Step 2: WhatsApp Template Setup in MSG91

You need to create a WhatsApp OTP template in MSG91 dashboard:

**Template Name:** `raintech_otp`

**Template Content:**

```
Your verification code is {{1}}. Valid for 10 minutes.

Do not share this code with anyone.
```

**Template Variables:**

- `{{1}}` - This will be replaced with the actual OTP code

**Template Category:** Authentication

**Language:** English

**Components:**

- **Body**: Contains OTP message with variable {{1}}
- **Button** (Optional): URL button for direct verification

### Step 3: Template Structure

Based on your curl example, the template should have:

```json
{
    "name": "raintech_otp",
    "language": {
        "code": "en",
        "policy": "deterministic"
    },
    "namespace": "916ca05b_dcf4_47c7_a91d_1aa72b71c94c",
    "components": {
        "body_1": {
            "type": "text",
            "value": "{{OTP_CODE}}" // This will be the 6-digit OTP
        },
        "button_1": {
            // Optional
            "subtype": "url",
            "type": "text",
            "value": "{{url_variable}}" // Optional URL parameter
        }
    }
}
```

## Usage

### Sending OTP

The `MSG91Service` is automatically injected into `GuestCheckoutController` and used when sending OTP:

```php
// In GuestCheckoutController::sendPasswordSetupOTP()

// Phone number format: country code + phone (e.g., "919876543210")
$phoneNumber = ltrim($user->country_code, '+') . $user->phone;

// Send OTP via MSG91
$result = $this->msg91->sendWhatsAppOTP($phoneNumber, $otp);

if ($result['success']) {
    // OTP sent successfully
} else {
    // Handle error
}
```

### Service Methods

#### 1. Send Single WhatsApp OTP

```php
use App\Services\MSG91Service;

$msg91 = app(MSG91Service::class);

$result = $msg91->sendWhatsAppOTP(
    phoneNumber: '919876543210',  // With country code, no +
    otp: '123456',
    urlValue: null  // Optional URL for button
);

// Response
[
    'success' => true,
    'message' => 'OTP sent successfully via WhatsApp',
    'data' => [...] // MSG91 API response
]
```

#### 2. Send Bulk WhatsApp OTP

```php
$recipients = [
    ['phone' => '919876543210', 'otp' => '123456'],
    ['phone' => '919876543211', 'otp' => '654321'],
];

$result = $msg91->sendBulkWhatsAppOTP($recipients);
```

## Phone Number Format

**Important:** Phone numbers must be in the correct format:

### Input Format (from User)

- Country Code: `+91`
- Phone: `9876543210`

### MSG91 API Format (required)

- Combined: `919876543210` (no + sign)

### Conversion in Code

```php
// Remove + sign and combine
$phoneNumber = ltrim($user->country_code, '+') . $user->phone;
// Result: "919876543210"
```

## Testing

### Development Testing

In development mode (`APP_DEBUG=true`), the OTP is returned in the API response:

```json
{
    "type": "success",
    "message": "OTP sent to your WhatsApp number.",
    "otp": "123456" // Only in debug mode
}
```

### Production Mode

In production (`APP_DEBUG=false`), OTP is NOT returned in response:

```json
{
    "type": "success",
    "message": "OTP sent to your WhatsApp number."
}
```

### Test the Integration

1. **Test endpoint:**

```bash
curl -X POST http://localhost/guest/send-otp \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "9876543210",
    "country_code": "+91"
  }'
```

2. **Check logs:**

```bash
tail -f storage/logs/laravel.log
```

You should see:

```
[2026-01-27 10:30:00] local.INFO: MSG91 WhatsApp OTP sent successfully {"phone":"919876543210","response":{...}}
```

## Error Handling

### Common Errors

1. **Invalid Auth Key**

```json
{
    "success": false,
    "message": "Failed to send OTP",
    "error": "Invalid authkey"
}
```

**Solution:** Check `MSG91_AUTH_KEY` in .env

2. **Template Not Found**

```json
{
    "error": "Template not found"
}
```

**Solution:**

- Verify template name matches `MSG91_OTP_TEMPLATE_NAME`
- Check template is approved in MSG91 dashboard

3. **Invalid Phone Number**

```json
{
    "error": "Invalid phone number"
}
```

**Solution:** Ensure phone number format is correct (no +, with country code)

4. **Insufficient Balance**

```json
{
    "error": "Insufficient balance"
}
```

**Solution:** Add credits to MSG91 account

### Logging

All OTP sending attempts are logged:

**Success:**

```php
Log::info('MSG91 WhatsApp OTP sent successfully', [
    'phone' => $phoneNumber,
    'response' => $response->json(),
]);
```

**Failure:**

```php
Log::error('MSG91 WhatsApp OTP failed', [
    'phone' => $phoneNumber,
    'status' => $response->status(),
    'response' => $response->body(),
]);
```

**Exception:**

```php
Log::error('MSG91 WhatsApp OTP exception', [
    'phone' => $phoneNumber,
    'error' => $e->getMessage(),
]);
```

## Rate Limiting

To prevent abuse, add rate limiting to OTP endpoint:

**In `routes/web.php`:**

```php
Route::post('/guest/send-otp', [GuestCheckoutController::class, 'sendPasswordSetupOTP'])
    ->middleware('throttle:3,15')  // 3 attempts per 15 minutes
    ->name('guest.send.otp');
```

## Security Best Practices

1. **Never expose OTP in production**
    - OTP only returned when `APP_DEBUG=true`
    - Remove debug mode in production

2. **Session Security**
    - OTP stored in session with 10-minute expiry
    - Cleared after verification or expiry

3. **Phone Validation**
    - Validate phone format before sending
    - Check user exists in database

4. **Rate Limiting**
    - Limit OTP requests per IP/phone
    - Add CAPTCHA for repeated failures

5. **Logging**
    - Log all OTP attempts for audit
    - Monitor for suspicious patterns

## MSG91 Dashboard Access

1. **Login:** https://control.msg91.com/
2. **WhatsApp Templates:** https://control.msg91.com/whatsapp/templates
3. **API Documentation:** https://docs.msg91.com/p/tf9GTextdNt/e/VRoxqNwGPX/MSG91

## Cost Estimation

MSG91 WhatsApp pricing (approximate):

- Per message: ₹0.35 - ₹0.50 (varies by plan)
- Minimum recharge: ₹500

**Example:**

- 1000 OTP messages ≈ ₹350-500
- Buy credits in MSG91 dashboard

## Troubleshooting

### OTP Not Received

1. **Check WhatsApp Business Number:**
    - Verify `MSG91_INTEGRATED_NUMBER` is correct
    - Ensure number is registered and approved

2. **Check Template Status:**
    - Template must be approved by WhatsApp
    - Status should show "Approved" in MSG91 dashboard

3. **Check Logs:**

```bash
tail -f storage/logs/laravel.log | grep MSG91
```

4. **Test with Postman:**

```
POST https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/
Headers:
  Content-Type: application/json
  authkey: your_auth_key

Body:
{
  "integrated_number": "918111950463",
  "content_type": "template",
  "payload": {
    "messaging_product": "whatsapp",
    "type": "template",
    "template": {
      "name": "raintech_otp",
      "language": {"code": "en", "policy": "deterministic"},
      "namespace": "916ca05b_dcf4_47c7_a91d_1aa72b71c94c",
      "to_and_components": [
        {
          "to": ["919876543210"],
          "components": {
            "body_1": {"type": "text", "value": "123456"}
          }
        }
      ]
    }
  }
}
```

### Rate Limit Issues

If hitting rate limits:

1. **Implement cooldown:**

```php
// In controller
if (session('last_otp_sent') && now()->diffInSeconds(session('last_otp_sent')) < 60) {
    return response()->json([
        'type' => 'error',
        'message' => 'Please wait before requesting another OTP.',
    ], 429);
}

session(['last_otp_sent' => now()]);
```

2. **Add IP-based throttling:**

```php
// In routes/web.php
->middleware('throttle:5,15')  // 5 attempts per 15 minutes
```

## Summary

✅ MSG91Service created for WhatsApp OTP  
✅ Configuration added to services.php  
✅ GuestCheckoutController updated  
✅ Environment variables documented  
✅ Phone number formatting handled  
✅ Error handling and logging implemented  
✅ Debug mode support for testing

**Next Steps:**

1. Add MSG91 credentials to `.env`
2. Create/verify WhatsApp template in MSG91 dashboard
3. Test OTP sending
4. Monitor logs for any issues
5. Add rate limiting in production
