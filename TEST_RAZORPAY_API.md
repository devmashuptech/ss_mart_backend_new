# Razorpay API Testing Guide

## Issues Fixed

✅ Added `use Razorpay\Api\Api;` import to OrderController  
✅ Added `use Illuminate\Support\Facades\Log;` import to admin.php  
✅ Replaced all `\Log::` with `Log::` in admin.php  
✅ Cleared Laravel caches (config, route, cache)

---

## Test the API

### 1. Test Authentication

First, ensure you have a valid access token. Use the login endpoint:

```bash
POST https://demo.ecommercedaddy.in/api/send-otp
POST https://demo.ecommercedaddy.in/api/verify-otp
```

This will return an access token.

---

### 2. Test Create Razorpay Order

**Endpoint:** `POST /api/razorpay/create-order`

**Headers:**

```
Authorization: Bearer YOUR_ACCESS_TOKEN
Accept: application/json
Content-Type: application/json
```

**Sample Request Body:**

```json
{
    "items": [
        {
            "product_id": 1,
            "quantity": 2
        }
    ],
    "address_id": 1,
    "time_slot_id": 1,
    "delivery_notes": "Test order"
}
```

**Expected Success Response (200):**

```json
{
    "success": true,
    "data": {
        "razorpay_order_id": "order_xxxxx",
        "razorpay_key": "rzp_live_xxxxx",
        "amount": 1250.0,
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

**Common Errors:**

1. **401 Unauthenticated**
    - Missing or invalid Bearer token
    - Token expired

2. **400 Bad Request**
    - Invalid `product_id` (product doesn't exist or inactive)
    - Invalid `address_id` (address doesn't belong to user)
    - Invalid `time_slot_id` (time slot doesn't exist)
    - Insufficient stock for product

3. **500 Internal Server Error** (if still occurring)
    - Check logs: `storage/logs/laravel.log`
    - Verify Razorpay credentials are set in database `settings` table
    - Ensure Razorpay package is installed: `composer show razorpay/razorpay`

---

## Debugging Steps

### Check if Razorpay is installed

```bash
composer show razorpay/razorpay
```

If not installed:

```bash
composer require razorpay/razorpay
```

### Check Razorpay credentials in database

```sql
SELECT * FROM settings WHERE `key` IN ('razorpay_key', 'razorpay_secret');
```

Both values should be present and not empty.

### Check Laravel logs

```bash
tail -f storage/logs/laravel.log
```

Then make the API request and watch for errors.

### Verify user has addresses

```sql
SELECT * FROM addresses WHERE user_id = YOUR_USER_ID;
```

### Verify time slots exist

```sql
SELECT * FROM time_slots WHERE status = 1;
```

### Verify products exist and are active

```sql
SELECT id, pname, stock, status FROM product WHERE status = 1;
```

---

## Flutter App Testing

Once the API works, test from Flutter:

1. Ensure `razorpay_flutter` package is installed
2. Call `/api/razorpay/create-order` with valid cart data
3. If successful, use the returned `razorpay_order_id` to open Razorpay checkout
4. After payment, call `/api/razorpay/verify-payment`

---

## Next Steps

1. ✅ Test API with Postman/cURL
2. ✅ Verify Razorpay credentials are configured
3. ✅ Test with real product, address, and time slot data
4. ✅ Integrate with Flutter app
5. ✅ Test complete payment flow end-to-end

---

## Support

If you still get 500 errors:

1. Check `storage/logs/laravel.log` for the exact error
2. Verify all database tables have correct data
3. Ensure Razorpay credentials are valid
4. Test Razorpay credentials with a simple test:

```php
use Razorpay\Api\Api;

$api = new Api('YOUR_KEY', 'YOUR_SECRET');
$order = $api->order->create([
    'receipt' => 'TEST',
    'amount' => 10000,
    'currency' => 'INR'
]);
dd($order);
```
