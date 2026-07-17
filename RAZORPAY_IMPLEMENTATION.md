# Razorpay Payment Integration - Implementation Summary

## Overview

This document summarizes the Razorpay payment integration implemented for the checkout flow.

## Changes Made

### 1. Backend - Dependencies

- **Installed**: `razorpay/razorpay` PHP SDK (v2.9.2)
    ```bash
    composer require razorpay/razorpay
    ```

### 2. Backend - Database Migration

- **Migration**: `2026_01_30_061312_add_payment_fields_to_online_orders_table.php`
- **New Fields Added to `online_orders` table**:
    - `payment_status` (varchar 30, nullable) - Stores payment status (e.g., 'PAID')
    - `razorpay_payment_id` (varchar 100, nullable) - Razorpay payment ID
    - `razorpay_order_id` (varchar 100, nullable) - Razorpay order ID

### 3. Backend - Controller Updates

**File**: `app/Http/Controllers/CheckoutController.php`

**New Imports Added**:

```php
use Illuminate\Support\Facades\Log;
use Razorpay\Api\Api;
```

**New Methods Added**:

#### a) `createRazorpayOrder(Request $request)`

- **Route**: `POST /checkout/create-razorpay-order`
- **Purpose**: Creates a Razorpay order before payment
- **Functionality**:
    - Validates user authentication
    - Validates cart items and stock
    - Gets Razorpay keys from settings table (`razorpay_key`, `razorpay_secret`)
    - Creates Razorpay order with amount in paise
    - Returns Razorpay order details for frontend
- **Request Data**:
    - `time_slot_id` (required)
    - `notes` (optional)
- **Response**:
    ```json
    {
        "type": "success",
        "razorpay_order_id": "order_xxx",
        "razorpay_key": "rzp_xxx",
        "amount": 500.0,
        "order_no": "ORDxxxxx",
        "user_name": "Customer Name",
        "user_email": "email@example.com",
        "user_phone": "9876543210"
    }
    ```

#### b) `verifyRazorpayPayment(Request $request)`

- **Route**: `POST /checkout/verify-razorpay-payment`
- **Purpose**: Verifies Razorpay payment signature and places order
- **Functionality**:
    - Verifies payment signature using Razorpay SDK
    - Creates order with payment details
    - Updates stock
    - Clears cart
    - Sends WhatsApp notifications (customer & admin)
- **Request Data**:
    - `razorpay_payment_id` (required)
    - `razorpay_order_id` (required)
    - `razorpay_signature` (required)
    - `time_slot_id` (required)
    - `notes` (optional)
- **Response**:
    ```json
    {
        "type": "success",
        "message": "Payment successful! Order placed.",
        "order_no": "ORDxxxxx",
        "order_id": 123
    }
    ```

### 4. Backend - Routes

**File**: `routes/web.php`

**New Routes Added**:

```php
Route::post('/checkout/create-razorpay-order', [CheckoutController::class, 'createRazorpayOrder'])
    ->name('checkout.razorpay.create');
Route::post('/checkout/verify-razorpay-payment', [CheckoutController::class, 'verifyRazorpayPayment'])
    ->name('checkout.razorpay.verify');
```

### 5. Frontend - TypeScript Updates

**File**: `resources/js/pages/Checkout/Index.tsx`

**New TypeScript Interfaces**:

```typescript
// Razorpay global window interface
declare global {
    interface Window {
        Razorpay: any;
    }
}

interface RazorpayOptions {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    order_id: string;
    handler: (response: RazorpayResponse) => void;
    prefill: {
        name: string;
        email: string;
        contact: string;
    };
    theme: {
        color: string;
    };
}

interface RazorpayResponse {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
}
```

**New Function**: `handleRazorpayPayment()`

- Dynamically loads Razorpay SDK script
- Creates Razorpay order via backend API
- Opens Razorpay payment modal
- Handles payment success callback
- Verifies payment with backend
- Redirects to order confirmation on success
- Handles payment failures

**Updated Function**: `handlePlaceOrder()`

- Now checks payment method
- If RAZORPAY: calls `handleRazorpayPayment()`
- If COD: proceeds with normal order placement

**UI Updates**:

- Button text changes based on payment method:
    - COD: "Place Order"
    - RAZORPAY: "Proceed to Payment"
- Payment method selection UI already existed

## Configuration Required

### Settings Table

Ensure the following keys are configured in the `settings` table:

1. **razorpay_key**: Your Razorpay API Key (e.g., `rzp_test_xxxxx` or `rzp_live_xxxxx`)
2. **razorpay_secret**: Your Razorpay API Secret

**Configure via Admin Panel**:

- Navigate to: Admin → Settings → Payment Settings
- Check "Enable Online Payment"
- Enter Razorpay Key and Secret
- Save Settings

## Payment Flow

### User Journey:

1. User completes checkout form (address, time slot, etc.)
2. User selects "Online Payment (Razorpay)" as payment method
3. User clicks "Proceed to Payment" button
4. Frontend creates Razorpay order via backend
5. Razorpay payment modal opens
6. User completes payment (UPI/Card/Net Banking/Wallet)
7. On success, payment is verified with Razorpay
8. Backend verifies signature and creates order
9. User redirected to order confirmation page
10. WhatsApp notifications sent

### Technical Flow:

```
User clicks "Proceed to Payment"
    ↓
Frontend: handleRazorpayPayment()
    ↓
POST /checkout/create-razorpay-order
    ↓
Backend: createRazorpayOrder()
    → Validates cart & user
    → Gets Razorpay credentials from settings
    → Creates Razorpay order
    → Returns order details
    ↓
Frontend: Opens Razorpay modal
    ↓
User completes payment
    ↓
Razorpay: Calls handler callback
    ↓
POST /checkout/verify-razorpay-payment
    ↓
Backend: verifyRazorpayPayment()
    → Verifies signature
    → Creates order in database
    → Updates stock
    → Clears cart
    → Sends notifications
    → Returns order details
    ↓
Frontend: Redirects to confirmation
```

## Error Handling

### Backend:

- Payment gateway not configured → Returns 500 with message
- Signature verification fails → Returns 400 with error
- Cart empty → Returns 400
- Stock insufficient → Returns 400
- All errors logged to Laravel log

### Frontend:

- Script loading failure → Shows error toast
- Payment creation failure → Shows error toast
- Payment failed → Shows error toast
- Verification failure → Shows error toast
- User can retry payment

## Testing

### Prerequisites:

1. Configure Razorpay test keys in settings
2. Add products to cart
3. Add deliverable address
4. Select time slot

### Test Cases:

#### 1. Successful Payment

- Select Razorpay payment method
- Click "Proceed to Payment"
- Complete payment in Razorpay modal
- Verify order created
- Check order confirmation page
- Verify WhatsApp notifications sent

#### 2. Failed Payment

- Select Razorpay payment method
- Click "Proceed to Payment"
- Cancel/fail payment in Razorpay modal
- Verify error message shown
- Verify no order created
- Verify cart still has items

#### 3. Payment with COD

- Select COD payment method
- Click "Place Order"
- Verify order created immediately
- Verify no Razorpay interaction

### Razorpay Test Credentials

Use Razorpay test mode credentials for testing:

- Test Card: 4111 1111 1111 1111
- Any future expiry date
- Any CVV

## Files Modified

1. ✅ `composer.json` - Added razorpay/razorpay dependency
2. ✅ `database/migrations/2026_01_30_061312_add_payment_fields_to_online_orders_table.php` - New migration
3. ✅ `app/Http/Controllers/CheckoutController.php` - Added Razorpay methods
4. ✅ `routes/web.php` - Added Razorpay routes
5. ✅ `resources/js/pages/Checkout/Index.tsx` - Frontend integration

## Security Considerations

1. **Signature Verification**: All payments are verified using Razorpay signature verification
2. **HTTPS Required**: Razorpay requires HTTPS in production
3. **Key Storage**: Razorpay keys stored in database settings (should be encrypted in production)
4. **User Authentication**: All payment APIs require authenticated user
5. **Stock Validation**: Stock checked before creating Razorpay order and before placing order

## Production Deployment Checklist

- [ ] Replace test Razorpay keys with live keys
- [ ] Enable HTTPS on domain
- [ ] Test payment flow with real payment methods
- [ ] Configure webhook URL in Razorpay dashboard (optional)
- [ ] Set up proper error monitoring
- [ ] Review and test error scenarios
- [ ] Verify WhatsApp notifications working
- [ ] Test on mobile devices

## Support

For Razorpay integration issues:

- Razorpay Documentation: https://razorpay.com/docs/
- Razorpay Support: https://razorpay.com/support/

For implementation issues:

- Check Laravel logs: `storage/logs/laravel.log`
- Check browser console for frontend errors
- Verify settings table has correct Razorpay credentials
