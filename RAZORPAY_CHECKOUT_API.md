# Razorpay Checkout API Documentation for Flutter App

This document provides complete API endpoints, parameters, and response samples for implementing Razorpay payment flow in the Flutter mobile app.

---

## Payment Flow Overview

```
1. User adds items to cart
2. User proceeds to checkout
3. Flutter app calls "Create Razorpay Order" API
4. Flutter app opens Razorpay checkout with order details
5. User completes payment in Razorpay
6. Razorpay returns payment details to Flutter app
7. Flutter app calls "Verify Payment" API
8. Order is placed and confirmed
```

---

## API Endpoints

### 1. Get Razorpay Key

**Endpoint:** `GET /api/razorpay/key`

**Authentication:** Required (Bearer Token)

**Description:** Get the Razorpay public key needed to initialize Razorpay checkout.

#### Request Headers
```json
{
  "Authorization": "Bearer YOUR_ACCESS_TOKEN",
  "Accept": "application/json"
}
```

#### Response (Success - 200)
```json
{
  "success": true,
  "data": {
    "key": "rzp_live_xxxxxxxxxx"
  }
}
```

#### Response (Error - 401)
```json
{
  "success": false,
  "message": "Unauthenticated"
}
```

---

### 2. Create Razorpay Order

**Endpoint:** `POST /api/razorpay/create-order`

**Authentication:** Required (Bearer Token)

**Description:** Create a Razorpay order for the cart checkout. This must be called before opening Razorpay checkout.

#### Request Headers
```json
{
  "Authorization": "Bearer YOUR_ACCESS_TOKEN",
  "Accept": "application/json",
  "Content-Type": "application/json"
}
```

#### Request Body
```json
{
  "items": [
    {
      "product_id": 1,
      "quantity": 2
    },
    {
      "product_id": 5,
      "quantity": 1
    }
  ],
  "address_id": 3,
  "time_slot_id": 2,
  "delivery_notes": "Please ring the doorbell"
}
```

#### Request Parameters

| Parameter       | Type    | Required | Description                                          |
| --------------- | ------- | -------- | ---------------------------------------------------- |
| items           | array   | Yes      | Array of cart items                                  |
| items.*.product_id | integer | Yes   | Product ID (must be active)                          |
| items.*.quantity | integer | Yes     | Quantity (minimum 1)                                 |
| address_id      | integer | Yes      | User's delivery address ID                           |
| time_slot_id    | integer | Yes      | Selected delivery time slot ID                       |
| delivery_notes  | string  | No       | Special instructions (max 500 characters)            |

#### Response (Success - 200)
```json
{
  "success": true,
  "data": {
    "razorpay_order_id": "order_MNOabcdef12345",
    "razorpay_key": "rzp_live_xxxxxxxxxx",
    "amount": 1250.00,
    "currency": "INR",
    "order_no": "ORD20260131ABC123",
    "user": {
      "name": "John Doe",
      "email": "john@example.com",
      "phone": "919876543210"
    }
  }
}
```

#### Response Fields

| Field              | Type   | Description                                  |
| ------------------ | ------ | -------------------------------------------- |
| razorpay_order_id  | string | Razorpay order ID (use in checkout)          |
| razorpay_key       | string | Razorpay public key                          |
| amount             | float  | Total amount (including delivery) in ₹       |
| currency           | string | Currency code (INR)                          |
| order_no           | string | Your app's order number                      |
| user               | object | User details for prefilling in Razorpay      |

#### Response (Error - 400)
```json
{
  "success": false,
  "message": "Insufficient stock for Product Name"
}
```

```json
{
  "success": false,
  "message": "Delivery not available for this pincode"
}
```

#### Response (Error - 404)
```json
{
  "success": false,
  "message": "Product not found"
}
```

#### Response (Error - 500)
```json
{
  "success": false,
  "message": "Payment gateway not configured"
}
```

---

### 3. Verify Razorpay Payment

**Endpoint:** `POST /api/razorpay/verify-payment`

**Authentication:** Required (Bearer Token)

**Description:** Verify the payment signature and place the order. Call this after receiving payment success from Razorpay.

#### Request Headers
```json
{
  "Authorization": "Bearer YOUR_ACCESS_TOKEN",
  "Accept": "application/json",
  "Content-Type": "application/json"
}
```

#### Request Body
```json
{
  "razorpay_payment_id": "pay_XYZabcdef67890",
  "razorpay_order_id": "order_MNOabcdef12345",
  "razorpay_signature": "signature_hash_here",
  "items": [
    {
      "product_id": 1,
      "quantity": 2
    },
    {
      "product_id": 5,
      "quantity": 1
    }
  ],
  "address_id": 3,
  "time_slot_id": 2,
  "delivery_notes": "Please ring the doorbell"
}
```

#### Request Parameters

| Parameter           | Type    | Required | Description                                       |
| ------------------- | ------- | -------- | ------------------------------------------------- |
| razorpay_payment_id | string  | Yes      | Payment ID from Razorpay success callback         |
| razorpay_order_id   | string  | Yes      | Order ID from create-order response               |
| razorpay_signature  | string  | Yes      | Signature from Razorpay success callback          |
| items               | array   | Yes      | Same cart items as in create-order                |
| items.*.product_id  | integer | Yes      | Product ID                                        |
| items.*.quantity    | integer | Yes      | Quantity                                          |
| address_id          | integer | Yes      | Same address ID as in create-order                |
| time_slot_id        | integer | Yes      | Same time slot ID as in create-order              |
| delivery_notes      | string  | No       | Same delivery notes as in create-order            |

#### Response (Success - 200)
```json
{
  "success": true,
  "message": "Order placed successfully",
  "data": {
    "order_no": "ORD20260131ABC123",
    "order_id": 42,
    "total_amount": 1250.00,
    "delivery_charge": 50.00,
    "payment_status": "PAID",
    "order_status": "PENDING",
    "time_slot": {
      "id": 2,
      "name": "Morning",
      "start_time": "08:00:00",
      "end_time": "12:00:00"
    }
  }
}
```

#### Response Fields

| Field           | Type   | Description                                      |
| --------------- | ------ | ------------------------------------------------ |
| order_no        | string | Order number for tracking                        |
| order_id        | integer| Database order ID                                |
| total_amount    | float  | Total order amount (₹)                           |
| delivery_charge | float  | Delivery charge (₹)                              |
| payment_status  | string | PAID (always PAID for successful payment)        |
| order_status    | string | PENDING (initial status)                         |
| time_slot       | object | Selected delivery time slot details              |

#### Response (Error - 400 - Invalid Signature)
```json
{
  "success": false,
  "message": "Payment verification failed",
  "error": "Invalid payment signature"
}
```

#### Response (Error - 400 - Stock Issue)
```json
{
  "success": false,
  "message": "Insufficient stock for Product Name"
}
```

#### Response (Error - 500)
```json
{
  "success": false,
  "message": "Failed to place order",
  "error": "Error details"
}
```

---

## Flutter Implementation Guide

### Step 1: Add Dependencies

Add Razorpay Flutter SDK to `pubspec.yaml`:

```yaml
dependencies:
  razorpay_flutter: ^1.3.6
```

### Step 2: Initialize Razorpay

```dart
import 'package:razorpay_flutter/razorpay_flutter.dart';

class CheckoutScreen extends StatefulWidget {
  @override
  _CheckoutScreenState createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  late Razorpay _razorpay;

  @override
  void initState() {
    super.initState();
    _razorpay = Razorpay();
    _razorpay.on(Razorpay.EVENT_PAYMENT_SUCCESS, _handlePaymentSuccess);
    _razorpay.on(Razorpay.EVENT_PAYMENT_ERROR, _handlePaymentError);
    _razorpay.on(Razorpay.EVENT_EXTERNAL_WALLET, _handleExternalWallet);
  }

  @override
  void dispose() {
    super.dispose();
    _razorpay.clear();
  }
}
```

### Step 3: Create Order and Open Razorpay Checkout

```dart
Future<void> proceedToPayment() async {
  try {
    // Call your API to create Razorpay order
    final response = await http.post(
      Uri.parse('https://your-domain.com/api/razorpay/create-order'),
      headers: {
        'Authorization': 'Bearer $accessToken',
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'items': cartItems.map((item) => {
          'product_id': item.productId,
          'quantity': item.quantity,
        }).toList(),
        'address_id': selectedAddressId,
        'time_slot_id': selectedTimeSlotId,
        'delivery_notes': deliveryNotesController.text,
      }),
    );

    final data = jsonDecode(response.body);

    if (data['success']) {
      // Store order details for verification later
      _pendingOrderData = {
        'items': cartItems,
        'address_id': selectedAddressId,
        'time_slot_id': selectedTimeSlotId,
        'delivery_notes': deliveryNotesController.text,
        'razorpay_order_id': data['data']['razorpay_order_id'],
      };

      // Open Razorpay checkout
      var options = {
        'key': data['data']['razorpay_key'],
        'amount': (data['data']['amount'] * 100).toInt(), // Amount in paise
        'currency': data['data']['currency'],
        'name': 'Your Store Name',
        'description': 'Order ${data['data']['order_no']}',
        'order_id': data['data']['razorpay_order_id'],
        'prefill': {
          'contact': data['data']['user']['phone'],
          'email': data['data']['user']['email'],
          'name': data['data']['user']['name'],
        },
        'theme': {
          'color': '#3399cc'
        }
      };

      _razorpay.open(options);
    } else {
      // Show error
      showErrorDialog(data['message']);
    }
  } catch (e) {
    showErrorDialog('Failed to create order: $e');
  }
}
```

### Step 4: Handle Payment Success

```dart
Future<void> _handlePaymentSuccess(PaymentSuccessResponse response) async {
  try {
    // Verify payment with your backend
    final verifyResponse = await http.post(
      Uri.parse('https://your-domain.com/api/razorpay/verify-payment'),
      headers: {
        'Authorization': 'Bearer $accessToken',
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'razorpay_payment_id': response.paymentId,
        'razorpay_order_id': response.orderId,
        'razorpay_signature': response.signature,
        'items': _pendingOrderData['items'].map((item) => {
          'product_id': item.productId,
          'quantity': item.quantity,
        }).toList(),
        'address_id': _pendingOrderData['address_id'],
        'time_slot_id': _pendingOrderData['time_slot_id'],
        'delivery_notes': _pendingOrderData['delivery_notes'],
      }),
    );

    final data = jsonDecode(verifyResponse.body);

    if (data['success']) {
      // Payment verified and order placed successfully
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder: (context) => OrderSuccessScreen(
            orderNo: data['data']['order_no'],
            orderId: data['data']['order_id'],
          ),
        ),
      );
    } else {
      showErrorDialog(data['message']);
    }
  } catch (e) {
    showErrorDialog('Failed to verify payment: $e');
  }
}
```

### Step 5: Handle Payment Errors

```dart
void _handlePaymentError(PaymentFailureResponse response) {
  showErrorDialog(
    'Payment failed: ${response.message}\nCode: ${response.code}'
  );
}

void _handleExternalWallet(ExternalWalletResponse response) {
  showInfoDialog('External Wallet: ${response.walletName}');
}
```

---

## Complete Flow Diagram

```
┌─────────────────┐
│  Flutter App    │
│  (Cart Screen)  │
└────────┬────────┘
         │
         │ User clicks "Pay with Razorpay"
         ▼
┌─────────────────────────────────────────┐
│ POST /api/razorpay/create-order         │
│ Body: {items, address_id, time_slot_id} │
└────────┬────────────────────────────────┘
         │
         │ Returns: razorpay_order_id, key, amount
         ▼
┌─────────────────┐
│ Open Razorpay   │
│ Checkout SDK    │
└────────┬────────┘
         │
         │ User completes payment
         ▼
┌──────────────────────────────────────────┐
│ Razorpay Success Callback                │
│ Returns: payment_id, order_id, signature │
└────────┬─────────────────────────────────┘
         │
         │ Send to backend for verification
         ▼
┌──────────────────────────────────────────────────┐
│ POST /api/razorpay/verify-payment                │
│ Body: {payment_id, order_id, signature, items...}│
└────────┬─────────────────────────────────────────┘
         │
         │ Signature verified, order placed
         ▼
┌─────────────────┐
│  Order Success  │
│  Screen         │
└─────────────────┘
```

---

## Important Notes

### Security

1. **Never store Razorpay secret key** in the Flutter app
2. **Always verify payment** on the backend using `verify-payment` endpoint
3. Payment signature verification happens on the server to prevent tampering

### Error Handling

1. Handle network errors gracefully
2. Show user-friendly error messages
3. Store pending order data before opening Razorpay
4. Clear sensitive data after successful verification

### Stock Management

1. Stock is deducted only after payment verification
2. If payment fails, stock remains unchanged
3. Stock validation happens during both create-order and verify-payment

### Order Notifications

1. WhatsApp notifications are sent automatically after successful order placement
2. Customer receives order confirmation
3. Admin receives new order notification

---

## Testing

### Test Razorpay Credentials

For testing, use Razorpay test mode credentials:

- **Test Key:** `rzp_test_xxxxxxxxxx`
- **Test Secret:** `xxxxxxxxxxxx`

### Test Cards

- **Success:** 4111 1111 1111 1111
- **Failure:** 4111 1111 1111 1112

CVV: Any 3 digits  
Expiry: Any future date  
Name: Any name

---

## Support

For issues or questions:
- Check Laravel logs at `storage/logs/laravel.log`
- Review Razorpay dashboard for payment status
- Contact backend team for API issues
