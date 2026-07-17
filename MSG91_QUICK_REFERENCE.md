# MSG91 WhatsApp OTP - Quick Reference

## Environment Variables (Add to .env)

```env
MSG91_AUTH_KEY=your_msg91_auth_key
MSG91_INTEGRATED_NUMBER=918111950463
MSG91_OTP_TEMPLATE_NAME=raintech_otp
MSG91_NAMESPACE=916ca05b_dcf4_47c7_a91d_1aa72b71c94c
```

## Phone Number Format

| Context                   | Format               | Example         |
| ------------------------- | -------------------- | --------------- |
| User Input (Country Code) | `+91`                | +91             |
| User Input (Phone)        | `9876543210`         | 9876543210      |
| Database Storage          | `+91` + `9876543210` | Separate fields |
| MSG91 API Required        | `919876543210`       | No + sign       |

## MSG91 Template Structure

**Template Name:** `raintech_otp`

**Message:**

```
Your verification code is {{1}}. Valid for 10 minutes.

Do not share this code with anyone.
```

**Components:**

- `body_1`: OTP variable (6-digit code)
- `button_1`: Optional URL button

## API Flow

### 1. User Requests OTP

```
POST /guest/send-otp
{
  "phone": "9876543210",
  "country_code": "+91"
}
```

### 2. Backend Process

```
1. Validate phone exists
2. Generate 6-digit OTP
3. Store in session (10 min expiry)
4. Format phone: +91 9876543210 → 919876543210
5. Call MSG91Service
6. Send WhatsApp message
```

### 3. MSG91 API Call

```php
POST https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/
Headers:
  authkey: <MSG91_AUTH_KEY>
Body: {
  "integrated_number": "918111950463",
  "template": {
    "name": "raintech_otp",
    "to_and_components": [{
      "to": ["919876543210"],
      "components": {
        "body_1": {"value": "123456"}
      }
    }]
  }
}
```

### 4. User Receives WhatsApp

```
📱 WhatsApp Message:
Your verification code is 123456. Valid for 10 minutes.

Do not share this code with anyone.
```

### 5. User Submits OTP

```
POST /guest/verify-otp-set-password
{
  "otp": "123456",
  "password": "SecurePass123",
  "password_confirmation": "SecurePass123"
}
```

## Code Usage

### Send OTP (Automatic in Controller)

```php
// In GuestCheckoutController
$phoneNumber = ltrim($user->country_code, '+') . $user->phone;
$result = $this->msg91->sendWhatsAppOTP($phoneNumber, $otp);
```

### Manual Usage (If Needed)

```php
use App\Services\MSG91Service;

$msg91 = app(MSG91Service::class);
$result = $msg91->sendWhatsAppOTP('919876543210', '123456');

if ($result['success']) {
    // Success
} else {
    // Error: $result['message']
}
```

## Testing Commands

### Test OTP Request

```bash
curl -X POST http://localhost/guest/send-otp \
  -H "Content-Type: application/json" \
  -d '{"phone":"9876543210","country_code":"+91"}'
```

### Check Logs

```bash
tail -f storage/logs/laravel.log | grep MSG91
```

### Test with Actual MSG91 API

```bash
curl -X POST 'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/' \
  -H 'Content-Type: application/json' \
  -H 'authkey: YOUR_AUTH_KEY' \
  -d '{
    "integrated_number": "918111950463",
    "content_type": "template",
    "payload": {
      "messaging_product": "whatsapp",
      "type": "template",
      "template": {
        "name": "raintech_otp",
        "language": {"code": "en", "policy": "deterministic"},
        "namespace": "916ca05b_dcf4_47c7_a91d_1aa72b71c94c",
        "to_and_components": [{
          "to": ["919876543210"],
          "components": {
            "body_1": {"type": "text", "value": "123456"}
          }
        }]
      }
    }
  }'
```

## Common Errors & Solutions

| Error                  | Cause                  | Solution                           |
| ---------------------- | ---------------------- | ---------------------------------- |
| "Invalid authkey"      | Wrong auth key         | Check `MSG91_AUTH_KEY` in .env     |
| "Template not found"   | Template name mismatch | Verify `MSG91_OTP_TEMPLATE_NAME`   |
| "Invalid phone number" | Wrong format           | Use country code + phone (no +)    |
| "Insufficient balance" | No credits             | Add credits in MSG91 dashboard     |
| OTP not received       | Template not approved  | Check template status in dashboard |

## Logs to Monitor

### Success Log

```
[INFO] MSG91 WhatsApp OTP sent successfully
{"phone":"919876543210","response":{...}}
```

### Failure Log

```
[ERROR] MSG91 WhatsApp OTP failed
{"phone":"919876543210","status":400,"response":"..."}
```

### Exception Log

```
[ERROR] MSG91 WhatsApp OTP exception
{"phone":"919876543210","error":"Connection timeout"}
```

## Security Checklist

- [ ] Set `APP_DEBUG=false` in production (hides OTP in response)
- [ ] Add rate limiting: `throttle:3,15` (3 per 15 min)
- [ ] Enable HTTPS for all API calls
- [ ] Monitor logs for suspicious activity
- [ ] Set OTP expiry to 10 minutes max
- [ ] Clear OTP from session after use
- [ ] Validate phone format before sending
- [ ] Never log actual OTP values in production

## Rate Limiting Configuration

**In routes/web.php:**

```php
Route::post('/guest/send-otp', [GuestCheckoutController::class, 'sendPasswordSetupOTP'])
    ->middleware('throttle:3,15')  // 3 attempts per 15 minutes per IP
    ->name('guest.send.otp');
```

## Debug vs Production

### Debug Mode (APP_DEBUG=true)

```json
Response: {
  "type": "success",
  "message": "OTP sent to your WhatsApp number.",
  "otp": "123456"  ← OTP visible for testing
}
```

### Production Mode (APP_DEBUG=false)

```json
Response: {
  "type": "success",
  "message": "OTP sent to your WhatsApp number."
  // No OTP in response
}
```

## Quick Checklist for Production

1. ✅ MSG91 credentials added to `.env`
2. ✅ WhatsApp template created and approved
3. ✅ Template name matches config
4. ✅ Integrated number is correct
5. ✅ Namespace matches template
6. ✅ `APP_DEBUG=false` in production
7. ✅ Rate limiting enabled
8. ✅ HTTPS enabled
9. ✅ Error logging configured
10. ✅ Credits added to MSG91 account

## Support Resources

- **MSG91 Dashboard:** https://control.msg91.com/
- **API Docs:** https://docs.msg91.com/
- **Template Manager:** https://control.msg91.com/whatsapp/templates
- **Support:** support@msg91.com

## Cost Reference

| Volume    | Est. Cost (INR) |
| --------- | --------------- |
| 100 OTPs  | ₹35-50          |
| 500 OTPs  | ₹175-250        |
| 1000 OTPs | ₹350-500        |
| 5000 OTPs | ₹1,750-2,500    |

_Prices vary by plan and volume_
