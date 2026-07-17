# Credit Deduction Implementation Summary

## Overview

Credits are now automatically deducted for all paid services across the platform.

---

## Credit Costs

| Service                         | Credits | Cost (₹) | Description                     |
| ------------------------------- | ------- | -------- | ------------------------------- |
| **WhatsApp OTP**                | 1       | .25      | OTP sent via WhatsApp           |
| **WhatsApp Order Confirmation** | 4       | 1.00     | Order confirmation to customer  |
| **WhatsApp Admin Notification** | 4       | 1.00     | New order notification to admin |
| **AI Description Generation**   | 4       | 1.00     | Product description via ChatGPT |
| **AI Feature Generation**       | 4       | 1.00     | Product features via ChatGPT    |
| **AI Image Generation**         | 8       | 2.00     | Product image via DALL-E        |

**Base Rate:** 1 credit = ₹0.25

---

## Implementation Details

### 1. WhatsApp Services (MSG91Service)

**File:** `app/Services/MSG91Service.php`

**Methods Updated:**

- `sendWhatsAppOTP()` - 1 credit
- `sendOrderConfirmation()` - 4 credits
- `sendAdminOrderNotification()` - 4 credits

**Logic:**

```php
// Check credits before sending
if (!$this->creditService->hasSufficientCredits(1)) {
    return [
        'success' => false,
        'message' => 'Insufficient credits. Please top-up to send WhatsApp messages.',
    ];
}

// Send message...

// Deduct credits after successful send
$this->creditService->deductCredits(
    1,
    'whatsapp',
    "WhatsApp OTP sent to {$phoneNumber}",
    ['phone' => $phoneNumber]
);
```

---

### 2. AI Description Generation

**File:** `routes/admin.php`

**Route:** `POST /admin/products/generate-description`

**Credits:** 4 credits

**Logic:**

```php
// Check before generation
if (!$creditService->hasSufficientCredits(4)) {
    return response()->json([
        'success' => false,
        'message' => 'Insufficient credits. You need 4 credits to generate a description.',
    ], 402);
}

// Generate description via ChatGPT...

// Deduct after successful generation
$creditService->deductCredits(
    4,
    'ai_image', // Uses ai_image service_type
    "AI description generated for product: {$validated['pname']}",
    ['product_name' => $validated['pname']]
);
```

---

### 3. AI Feature Generation

**File:** `routes/admin.php`

**Route:** `POST /admin/products/generate-features`

**Credits:** 4 credits

**Logic:**

```php
// Check before generation
if (!$creditService->hasSufficientCredits(4)) {
    return response()->json([
        'success' => false,
        'message' => 'Insufficient credits. You need 4 credits to generate features.',
    ], 402);
}

// Generate features via ChatGPT...

// Deduct after successful generation
$creditService->deductCredits(
    4,
    'ai_image',
    "AI features generated for product: {$validated['pname']}",
    ['product_name' => $validated['pname']]
);
```

---

### 4. AI Image Generation

**File:** `routes/admin.php`

**Route:** `POST /admin/products/generate-image`

**Credits:** 8 credits

**Logic:**

```php
// Check before generation
if (!$creditService->hasSufficientCredits(8)) {
    return response()->json([
        'success' => false,
        'message' => 'Insufficient credits. You need 8 credits to generate an AI image.',
    ], 402);
}

// Generate image via DALL-E...

// Deduct after successful generation
$creditService->deductCredits(
    8,
    'ai_image',
    "AI image generated for product: {$validated['pname']}",
    ['product_name' => $validated['pname'], 'image_url' => $cloudFrontUrl]
);
```

---

## Error Handling

### Insufficient Credits Response

**HTTP Status:** 402 Payment Required

**Response Format:**

```json
{
    "success": false,
    "message": "Insufficient credits. You need X credits to [action]. Please top-up."
}
```

### Service Flow

1. **Check Credits** → Validate sufficient balance
2. **Perform Action** → Execute the service (API call, message send, etc.)
3. **Deduct Credits** → Only if action succeeds
4. **Record Transaction** → Log in `credit_transactions` table

---

## Transaction Logging

All credit deductions are logged in the `credit_transactions` table with:

- **type:** 'spent'
- **amount:** Negative value (-4, -8)
- **service_type:** 'whatsapp' or 'ai_image'
- **description:** Contextual message
- **metadata:** Additional context (phone number, product name, etc.)
- **balance_after:** Remaining credits after deduction

---

## Database Schema

**Service Type Enum:**

```sql
enum('otp', 'whatsapp', 'ai_image', 'subscription', 'topup')
```

**Note:** Both AI text generation (description/features) and image generation use `'ai_image'` as the service_type.

---

## Low Balance Warning

- **Threshold:** 20 credits
- **Frontend Alert:** Displayed when balance < 20
- **API Response:** `is_low_balance: true` in `/api/admin/credits/balance`

---

## Testing Checklist

### WhatsApp Services

- [ ] Send OTP - verify 4 credits deducted
- [ ] Order confirmation - verify 4 credits deducted
- [ ] Admin notification - verify 4 credits deducted
- [ ] Insufficient credits error handling

### AI Generation

- [ ] Generate description - verify 4 credits deducted
- [ ] Generate features - verify 4 credits deducted
- [ ] Generate image - verify 8 credits deducted
- [ ] Insufficient credits blocks generation

### Credit Balance

- [ ] View transaction history shows all deductions
- [ ] Low balance warning appears at < 20 credits
- [ ] Balance updates in real-time after each action

---

## Files Modified

1. **app/Services/MSG91Service.php** - WhatsApp credit deduction
2. **routes/admin.php** - AI generation credit deduction
3. **app/Services/CreditService.php** - Core credit management (already existed)

---

## Next Steps

1. Test all services with actual credit deduction
2. Monitor transaction logs for accuracy
3. Add credit balance widget to admin dashboard
4. Implement credit usage analytics/reports
5. Add bulk top-up discounts (optional)
