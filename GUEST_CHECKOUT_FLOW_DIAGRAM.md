# Guest Checkout Flow Diagram

## Flow 1: Guest Checkout → Immediate Password Setup

```
┌─────────────────┐
│   Cart Page     │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  Checkout Page                          │
│  ┌────────────────────────────────────┐ │
│  │  Login or Continue as Guest?       │ │
│  │  [Login] [Register] [Guest]        │ │
│  └────────────────────────────────────┘ │
└────────┬────────────────────────────────┘
         │ Click "Continue as Guest"
         ▼
┌─────────────────────────────────────────┐
│  Guest Checkout Form                    │
│  • Name: ___________                    │
│  • Phone: [+1▼] [__________]           │
│  • Email (optional): ___________        │
│  • Address: ___________                 │
│  • City, Pincode, Landmark             │
│  • Payment: [COD] [Online]             │
│  [Place Order]                          │
└────────┬────────────────────────────────┘
         │ Submit
         ▼
┌─────────────────────────────────────────┐
│  Backend: GuestCheckoutController       │
│  1. Validate phone + country_code       │
│  2. Check if phone exists:              │
│     • Exists + has password → Error     │
│     • Exists + no password → Login      │
│     • New → Create guest user           │
│  3. Create user:                        │
│     - is_guest = true                   │
│     - password = null                   │
│     - Save address                      │
│  4. Auto-login user                     │
│  5. Place order                         │
└────────┬────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  Order Confirmation Page                │
│  ✓ Order placed! Order #ORD20260127ABCD │
│  ┌────────────────────────────────────┐ │
│  │  💡 Set a password to track your   │ │
│  │     orders anytime!                │ │
│  │  [Set Password Now] [Later]        │ │
│  └────────────────────────────────────┘ │
└────────┬────────────────────────────────┘
         │ Click "Set Password Now"
         ▼
┌─────────────────────────────────────────┐
│  Set Password Page (/set-password)      │
│  • Password: ___________                │
│  • Confirm Password: ___________        │
│  [Set Password]                         │
└────────┬────────────────────────────────┘
         │ Submit
         ▼
┌─────────────────────────────────────────┐
│  Backend: Update User                   │
│  - is_guest = false                     │
│  - password = [hashed]                  │
│  - password_set_at = now()              │
└────────┬────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  ✓ Success! Redirect to Profile/Orders  │
└─────────────────────────────────────────┘
```

## Flow 2: Returning Guest → OTP Password Setup

```
┌─────────────────┐
│   Login Page    │
│  Phone: [+1▼]   │
│  [__________]   │
│  [Login]        │
└────────┬────────┘
         │ Submit phone
         ▼
┌─────────────────────────────────────────┐
│  Backend: Check User                    │
│  1. Find user by country_code + phone   │
│  2. Check status:                       │
│     • Not found → Error                 │
│     • Found + has password → Normal     │
│     • Found + is_guest + no password → │
│       Redirect to OTP flow              │
└────────┬────────────────────────────────┘
         │ is_guest=true, password=null
         ▼
┌─────────────────────────────────────────┐
│  Guest Password Setup Page              │
│  (/guest/password-setup)                │
│                                         │
│  Step 1: Phone Number                  │
│  ┌────────────────────────────────────┐│
│  │ Phone: [+1▼] [1234567890]          ││
│  │ [Send OTP]                          ││
│  └────────────────────────────────────┘│
└────────┬────────────────────────────────┘
         │ Click "Send OTP"
         ▼
┌─────────────────────────────────────────┐
│  Backend: sendPasswordSetupOTP()        │
│  1. Validate phone exists               │
│  2. Generate 6-digit OTP                │
│  3. Store in session (10 min expiry)    │
│  4. Send SMS to phone                   │
│     "Your OTP: 123456"                  │
└────────┬────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  Guest Password Setup Page              │
│                                         │
│  Step 2: Verify OTP & Set Password     │
│  ┌────────────────────────────────────┐│
│  │ OTP Code: [______]                  ││
│  │ New Password: ___________           ││
│  │ Confirm Password: ___________       ││
│  │ [Verify & Set Password]             ││
│  └────────────────────────────────────┘│
└────────┬────────────────────────────────┘
         │ Submit
         ▼
┌─────────────────────────────────────────┐
│  Backend: verifyOTPAndSetPassword()     │
│  1. Check OTP matches session           │
│  2. Check OTP not expired               │
│  3. Validate password                   │
│  4. Update user:                        │
│     - is_guest = false                  │
│     - password = [hashed]               │
│     - password_set_at = now()           │
│  5. Clear OTP from session              │
│  6. Auto-login user                     │
└────────┬────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│  ✓ Success! Redirect to Profile/Orders  │
│  Now can login with phone + password    │
└─────────────────────────────────────────┘
```

## Database State Changes

### Guest User (After Checkout)

```sql
users table:
┌─────┬───────────┬──────────┬────────────┬──────┬──────────┬──────────┬─────────────────┐
│ id  │   name    │  email   │ country_cd │phone │ password │ is_guest │ password_set_at │
├─────┼───────────┼──────────┼────────────┼──────┼──────────┼──────────┼─────────────────┤
│ 123 │ John Doe  │ j@e.com  │    +1      │ 1234 │   NULL   │   TRUE   │      NULL       │
└─────┴───────────┴──────────┴────────────┴──────┴──────────┴──────────┴─────────────────┘
```

### After Password Setup

```sql
users table:
┌─────┬───────────┬──────────┬────────────┬──────┬──────────────┬──────────┬─────────────────────┐
│ id  │   name    │  email   │ country_cd │phone │  password    │ is_guest │  password_set_at    │
├─────┼───────────┼──────────┼────────────┼──────┼──────────────┼──────────┼─────────────────────┤
│ 123 │ John Doe  │ j@e.com  │    +1      │ 1234 │ $2y$10$abc  │  FALSE   │ 2026-01-27 10:30:00 │
└─────┴───────────┴──────────┴────────────┴──────┴──────────────┴──────────┴─────────────────────┘
```

## Phone Uniqueness Check

```
Unique Constraint: (country_code, phone)

✓ Allowed:
  +1 1234567890
  +91 1234567890  (Different country code)

✗ Not Allowed:
  +1 1234567890
  +1 1234567890  (Duplicate)
```

## Component Architecture

```
resources/js/
├── components/
│   └── PhoneInput.tsx ──────────────── Reusable phone input with country selector
├── pages/
│   ├── Checkout/
│   │   └── Index.tsx ───────────────── Uses PhoneInput for guest checkout
│   └── Auth/
│       ├── SetPassword.tsx ─────────── Simple password form (logged-in guests)
│       └── GuestPasswordSetup.tsx ──── Two-step OTP + password form
└── lib/
    └── toast.ts ────────────────────── API response handlers
```

## API Endpoints

```
POST /guest/register
  Request: { name, phone, country_code, email, address... }
  Response: { type: 'success', message, user }

POST /guest/send-otp
  Request: { phone, country_code }
  Response: { type: 'success', message, otp }  # Remove otp in production

POST /guest/verify-otp-set-password
  Request: { otp, password, password_confirmation }
  Response: { type: 'success', message, user }

POST /guest/setup-password (Auth required)
  Request: { password, password_confirmation }
  Response: { type: 'success', message }
```

## Session Data Structure

```php
// During OTP flow
session([
    'password_setup_otp' => '123456',
    'password_setup_user_id' => 123,
    'password_setup_otp_expires' => Carbon('2026-01-27 10:40:00')
])

// After verification - cleared
session()->forget([
    'password_setup_otp',
    'password_setup_user_id',
    'password_setup_otp_expires'
])
```
