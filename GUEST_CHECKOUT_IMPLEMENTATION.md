# Guest Checkout & Authentication Implementation

## Overview

This implementation adds support for guest checkout with phone-based authentication, including the ability for guest users to set passwords later to access their orders.

## Key Features

### 1. **Guest Checkout**

- Users can checkout without creating an account
- Guest user details are saved in the `users` table with `is_guest = true`
- Phone number with country code is required and must be unique
- Address is automatically saved for the guest user

### 2. **Phone Number with Country Code**

- Uses `react-international-phone` library for phone input
- Separate fields: `country_code` (e.g., "+1") and `phone` (e.g., "1234567890")
- Unique constraint on combination of `country_code` + `phone`

### 3. **Password Setup Flow for Guests**

Guest users who want to view their orders have two options:

#### Option A: Set Password While Logged In (After Checkout)

- Guest completes checkout → automatically logged in
- Prompt appears: "Set a password to access your orders anytime"
- User sets password → converted to regular customer

#### Option B: OTP-Based Password Setup (For Returning Guests)

1. Guest tries to login with phone number
2. System detects guest account without password
3. OTP sent to phone number
4. User enters OTP + creates new password
5. Account converted to regular customer with password

## Database Changes

### Migration: `2025_01_27_000001_add_guest_and_country_code_to_users.php`

Adds the following fields to `users` table:

- `country_code` (string, default: '+1')
- `is_guest` (boolean, default: false)
- `password_set_at` (timestamp, nullable)
- Makes `password` nullable

Updates unique constraint:

- Removes: `unique('phone')`
- Adds: `unique(['country_code', 'phone'])`

## Model Updates

### User Model (`app/Models/User.php`)

New fillable fields:

```php
'phone', 'country_code', 'role', 'is_active', 'is_guest', 'password_set_at'
```

New methods:

- `needsPasswordSetup()`: Returns true if guest user without password
- `getFullPhoneAttribute()`: Returns formatted phone with country code

New casts:

- `is_guest` → boolean
- `is_active` → boolean
- `password_set_at` → datetime

## Controllers

### GuestCheckoutController (`app/Http/Controllers/GuestCheckoutController.php`)

#### Methods:

1. **`registerGuest(Request $request)`**
    - Registers guest user during checkout
    - Validates phone uniqueness with country code
    - Creates user with `is_guest = true` and `password = null`
    - Saves address
    - Auto-logs in the guest user
2. **`setupPassword(Request $request)`**
    - For logged-in guest users
    - Sets password and converts to regular customer
    - Updates `password_set_at` and sets `is_guest = false`

3. **`sendPasswordSetupOTP(Request $request)`**
    - Sends OTP to guest user's phone
    - Validates phone + country code
    - Stores OTP in session (10-minute expiry)
    - **TODO**: Integrate SMS service for production

4. **`verifyOTPAndSetPassword(Request $request)`**
    - Verifies OTP from session
    - Sets password if OTP is valid
    - Converts guest to regular customer
    - Logs in the user

### Updated CheckoutController

Added validation for:

- `customer_country_code` (required)
- `customer_email` (optional for guests)

## Frontend Components

### 1. PhoneInput Component (`resources/js/components/PhoneInput.tsx`)

- Wrapper around `react-international-phone`
- Supports country selection dropdown
- Returns phone number and country metadata
- Handles error states

### 2. Updated Checkout Page (`resources/js/pages/Checkout/Index.tsx`)

- Imports `PhoneInput` component
- Shows PhoneInput for guest users (not logged in)
- Shows read-only phone for logged-in users
- Includes `customer_country_code` and `customer_email` in form

### 3. SetPassword Page (`resources/js/pages/Auth/SetPassword.tsx`)

- For logged-in guest users
- Simple password + confirmation form
- Redirects to profile after success

### 4. GuestPasswordSetup Page (`resources/js/pages/Auth/GuestPasswordSetup.tsx`)

- Two-step flow: Phone → OTP + Password
- Step 1: Enter phone number → Send OTP
- Step 2: Enter OTP + Create password
- Converts guest to regular customer

## Routes

### API Routes (POST):

```php
/guest/register              - Register guest user
/guest/send-otp             - Send OTP for password setup
/guest/verify-otp-set-password - Verify OTP and set password
/guest/setup-password        - Set password (authenticated)
```

### Page Routes (GET):

```php
/guest/password-setup       - OTP-based password setup page
/set-password              - Password setup page (for logged-in guests)
```

## User Flow Examples

### Scenario 1: Guest Checkout → Set Password Later

1. User adds items to cart
2. Goes to checkout → Chooses "Continue as Guest"
3. Enters name, phone (with country code), email, address
4. Places order → Auto logged in as guest
5. After order confirmation, shown prompt: "Set password to view orders anytime"
6. Clicks "Set Password" → Goes to `/set-password`
7. Creates password → Converted to regular customer

### Scenario 2: Guest Returns to View Orders

1. Guest user previously placed order without password
2. Goes to login page
3. Enters phone number (with country code)
4. System detects guest without password
5. Redirected to `/guest/password-setup`
6. Receives OTP on phone
7. Enters OTP + creates password
8. Converted to regular customer → Logged in
9. Can now view orders

## Security Considerations

### 1. Phone Uniqueness

- Combination of `country_code` + `phone` must be unique
- Prevents multiple accounts with same phone

### 2. OTP Security

- 6-digit random OTP
- Stored in session (not database)
- 10-minute expiry
- Single use (cleared after verification)

### 3. Password Requirements

- Uses Laravel's `Password::defaults()` rules
- Minimum 8 characters (configurable)
- Must be confirmed

### 4. Guest Session

- Guest users are logged in after checkout
- Can complete order even without password
- Password only required for future access

## SMS Integration (TODO)

Current implementation returns OTP in API response for testing.

**For Production:**

1. Integrate SMS service (Twilio, SNS, MSG91, etc.)
2. Remove OTP from API response
3. Send OTP via SMS
4. Add rate limiting for OTP requests
5. Add attempt limits for OTP verification

Example with Twilio:

```php
use Twilio\Rest\Client;

$twilio = new Client($accountSid, $authToken);
$twilio->messages->create(
    $user->full_phone, // +1234567890
    [
        'from' => $twilioNumber,
        'body' => "Your OTP is: {$otp}"
    ]
);
```

## Testing Checklist

- [ ] Run migration: `php artisan migrate`
- [ ] Test guest checkout with phone input
- [ ] Verify phone uniqueness validation
- [ ] Test password setup for logged-in guest
- [ ] Test OTP-based password setup
- [ ] Verify guest → customer conversion
- [ ] Test login with phone + country code
- [ ] Test duplicate phone prevention
- [ ] Check order association with guest/customer

## Migration Command

```bash
php artisan migrate
```

## NPM Package Installed

```bash
npm install react-international-phone
```

## Next Steps

1. **Update Login Form**: Add country code selector to login page
2. **Fortify Configuration**: Update authentication to support phone login
3. **SMS Service**: Integrate production SMS provider
4. **Order History**: Update order display to handle guest users
5. **Rate Limiting**: Add throttling for OTP requests
6. **Analytics**: Track guest vs registered conversions
