# Mobile App API Documentation

## Base URL

```
https://your-domain.com/api/admin
```

## Authentication

All admin API routes require Sanctum authentication. Include the bearer token in the Authorization header:

```
Authorization: Bearer YOUR_TOKEN_HERE
```

---

## Subscription Endpoints

### 1. Get Current Subscription

**GET** `/subscription/current`

Get details of the current active subscription.

**Response:**

```json
{
    "success": true,
    "data": {
        "id": 1,
        "plan": {
            "id": 2,
            "name": "Monthly",
            "duration_months": 1,
            "price": 999,
            "discount_percentage": 0
        },
        "status": "active",
        "start_date": "2026-01-31",
        "end_date": "2026-02-28",
        "days_remaining": 28,
        "credits": 120,
        "amount_paid": 999
    }
}
```

---

### 2. Get Available Plans

**GET** `/subscription/plans`

Get all available subscription plans.

**Response:**

```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "name": "Monthly",
            "duration_months": 1,
            "price": 999,
            "discount_percentage": 0,
            "description": "Perfect for small businesses",
            "initial_credits": 100,
            "features": [
                "Full admin panel access",
                "All features included",
                "Priority support",
                "Auto-renewal option",
                "100 credits included"
            ]
        },
        {
            "id": 2,
            "name": "Quarterly",
            "duration_months": 3,
            "price": 2799,
            "discount_percentage": 7,
            "description": "Best value for growing businesses",
            "initial_credits": 400,
            "features": [
                "Full admin panel access",
                "All features included",
                "Priority support",
                "Auto-renewal option",
                "400 credits included"
            ]
        }
    ]
}
```

---

### 3. Create Subscription Order

**POST** `/subscription/create-order`

Create a Razorpay order for subscription/renewal.

**Request Body:**

```json
{
    "plan_id": 2
}
```

**Response:**

```json
{
    "success": true,
    "data": {
        "order_id": "order_NXGq2BxqE8AEXC",
        "amount": 279900,
        "currency": "INR",
        "razorpay_key": "rzp_test_xxxxxxxxxxxxx",
        "plan": {
            "id": 2,
            "name": "Quarterly",
            "price": 2799,
            "duration_months": 3,
            "initial_credits": 400
        }
    }
}
```

---

### 4. Verify Subscription Payment

**POST** `/subscription/verify-payment`

Verify Razorpay payment and activate/renew subscription.

**Request Body:**

```json
{
    "razorpay_payment_id": "pay_NXGq5kzP7gEUXn",
    "razorpay_order_id": "order_NXGq2BxqE8AEXC",
    "razorpay_signature": "generated_signature_hash",
    "plan_id": 2
}
```

**Response:**

```json
{
    "success": true,
    "message": "Subscription activated successfully",
    "data": {
        "subscription_id": 1,
        "status": "active",
        "end_date": "2026-04-30",
        "credits": 520
    }
}
```

---

## Credit Endpoints

### 5. Get Credit Balance

**GET** `/credits/balance`

Get current credit balance and pricing information.

**Response:**

```json
{
    "success": true,
    "data": {
        "balance": 120,
        "balance_inr": 30.0,
        "is_low_balance": false,
        "low_balance_threshold": 20,
        "pricing": {
            "otp": 1,
            "whatsapp": 4,
            "ai_image": 8,
            "credit_value": 0.25
        }
    }
}
```

---

### 6. Get Credit History

**GET** `/credits/history?limit=50`

Get credit transaction history.

**Query Parameters:**

- `limit` (optional): Number of records to fetch. Default: 50

**Response:**

```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "type": "earned",
            "amount": 100,
            "balance_after": 120,
            "service_type": "subscription",
            "description": "Initial credits from Monthly plan",
            "created_at": "2026-01-31T10:30:00.000000Z"
        },
        {
            "id": 2,
            "type": "topup",
            "amount": 100,
            "balance_after": 220,
            "service_type": "credit_topup",
            "description": "Top-up purchase of 100 credits",
            "created_at": "2026-01-31T12:45:00.000000Z"
        },
        {
            "id": 3,
            "type": "spent",
            "amount": -1,
            "balance_after": 219,
            "service_type": "otp",
            "description": "OTP sent to +91XXXXXXXXXX",
            "created_at": "2026-01-31T14:20:00.000000Z"
        }
    ]
}
```

---

### 7. Create Credit Top-up Order

**POST** `/credits/create-order`

Create a Razorpay order for credit purchase.

**Request Body:**

```json
{
    "credits": 100
}
```

**Validation:**

- Credits must be in multiples of 100
- Minimum: 100 credits

**Response:**

```json
{
    "success": true,
    "data": {
        "order_id": "order_NXGtA9Hx4kLMpQ",
        "amount": 2500,
        "currency": "INR",
        "razorpay_key": "rzp_test_xxxxxxxxxxxxx",
        "credits": 100,
        "price": 25.0
    }
}
```

---

### 8. Verify Credit Top-up Payment

**POST** `/credits/verify-payment`

Verify Razorpay payment and add credits.

**Request Body:**

```json
{
    "razorpay_payment_id": "pay_NXGtC2Hx9pLMqR",
    "razorpay_order_id": "order_NXGtA9Hx4kLMpQ",
    "razorpay_signature": "generated_signature_hash",
    "credits": 100
}
```

**Response:**

```json
{
    "success": true,
    "message": "Credits added successfully",
    "data": {
        "credits_added": 100,
        "new_balance": 220,
        "amount_paid": 25.0
    }
}
```

---

## Error Responses

### Validation Error (422)

```json
{
    "success": false,
    "message": "Validation failed",
    "errors": {
        "plan_id": ["The plan id field is required."]
    }
}
```

### Payment Verification Error (400)

```json
{
    "success": false,
    "message": "Payment verification failed: Invalid signature"
}
```

### Server Error (500)

```json
{
    "success": false,
    "message": "Failed to create order: Connection timeout"
}
```

### Not Found (404)

```json
{
    "success": false,
    "message": "No active subscription found",
    "data": null
}
```

---

## Integration Notes

### Razorpay Integration Flow

#### For Subscription/Renewal:

1. Call `/subscription/create-order` with `plan_id`
2. Use returned `order_id` and `razorpay_key` to open Razorpay checkout
3. After successful payment, call `/subscription/verify-payment` with payment details
4. Handle success response and update UI

#### For Credit Top-up:

1. Call `/credits/create-order` with `credits` amount
2. Use returned `order_id` and `razorpay_key` to open Razorpay checkout
3. After successful payment, call `/credits/verify-payment` with payment details
4. Handle success response and update credit balance

### Credit System:

- **1 credit = ₹0.25**
- **OTP**: 1 credit (₹0.25)
- **WhatsApp**: 4 credits (₹1.00)
- **AI Image**: 8 credits (₹2.00)
- **Low Balance**: Alert when < 20 credits
- **Top-up**: Multiples of 100 (minimum 100 = ₹25)

### Subscription Behavior:

- **Credits carry over** when renewing or upgrading
- **Trial**: 20 credits
- **Monthly**: 100 credits
- **Quarterly**: 400 credits
- **Semi-Annual**: 800 credits
- **Annual**: 1,600 credits

---

## Example Flutter Implementation

```dart
// Get current subscription
final response = await dio.get(
  '/api/admin/subscription/current',
  options: Options(
    headers: {'Authorization': 'Bearer $token'},
  ),
);

// Create subscription order
final orderResponse = await dio.post(
  '/api/admin/subscription/create-order',
  data: {'plan_id': 2},
  options: Options(
    headers: {'Authorization': 'Bearer $token'},
  ),
);

// Open Razorpay
var options = {
  'key': orderResponse.data['data']['razorpay_key'],
  'amount': orderResponse.data['data']['amount'],
  'currency': 'INR',
  'name': 'Your App Name',
  'description': 'Subscription Payment',
  'order_id': orderResponse.data['data']['order_id'],
  'handler': (response) {
    verifyPayment(response);
  },
};

_razorpay.open(options);

// Verify payment
Future<void> verifyPayment(response) async {
  await dio.post(
    '/api/admin/subscription/verify-payment',
    data: {
      'razorpay_payment_id': response.paymentId,
      'razorpay_order_id': response.orderId,
      'razorpay_signature': response.signature,
      'plan_id': selectedPlanId,
    },
    options: Options(
      headers: {'Authorization': 'Bearer $token'},
    ),
  );
}
```
