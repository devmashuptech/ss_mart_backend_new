# OTP Checkout Flow - Visual Guide

## Complete User Flow

```
┌─────────────────────────────────────────────────────────┐
│              USER ADDS ITEMS TO CART                    │
└──────────────────────┬──────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────┐
│           GO TO CHECKOUT PAGE                           │
│                                                         │
│  Check: Is user logged in?                             │
│  ┌──────────────┐         ┌──────────────┐            │
│  │  YES         │         │  NO          │            │
│  │ (Logged In)  │         │ (Not Logged) │            │
│  └──────┬───────┘         └──────┬───────┘            │
└─────────┼──────────────────────────┼────────────────────┘
          │                          │
          │                          ▼
          │         ┌─────────────────────────────────────┐
          │         │  SHOW OTP VERIFICATION FORM         │
          │         │  • Name: ___________                │
          │         │  • Phone: [+91▼] [__________]      │
          │         │  • Email (optional): ___________    │
          │         │  • Address: ___________             │
          │         │  • City: _________ PIN: _______     │
          │         │  • Landmark: ___________            │
          │         │  [Send OTP]                         │
          │         └──────────────┬──────────────────────┘
          │                        │ Click "Send OTP"
          │                        ▼
          │         ┌─────────────────────────────────────┐
          │         │  BACKEND: Check Phone Number        │
          │         │  ┌────────────────────────────────┐ │
          │         │  │ Query: users WHERE              │ │
          │         │  │   country_code = +91            │ │
          │         │  │   phone = 9876543210            │ │
          │         │  └────────────────────────────────┘ │
          │         │                                     │
          │         │  Result?                            │
          │         │  ┌──────────────┬──────────────┐   │
          │         │  │ Exists +     │ Exists +     │   │
          │         │  │ Password     │ No Password  │   │
          │         │  └──────┬───────┴──────┬───────┘   │
          │         │         │              │            │
          │         └─────────┼──────────────┼────────────┘
          │                   │              │
          │       ┌───────────┘              │
          │       ▼                          ▼
          │  ┌────────────┐      ┌──────────────────────┐
          │  │  ERROR     │      │  Generate OTP        │
          │  │  Response  │      │  Store in session    │
          │  │            │      │  Send via MSG91      │
          │  │ "Please    │      └──────────┬───────────┘
          │  │  login"    │                 │
          │  └────────────┘                 ▼
          │                   ┌──────────────────────────┐
          │                   │  📱 WhatsApp Message:     │
          │                   │  Your OTP is: 123456     │
          │                   │  Valid for 10 minutes    │
          │                   └──────────┬───────────────┘
          │                              │
          │                              ▼
          │                   ┌──────────────────────────┐
          │                   │  USER ENTERS OTP         │
          │                   │  Code: [1][2][3][4][5][6]│
          │                   │  [Verify]                │
          │                   └──────────┬───────────────┘
          │                              │ Submit
          │                              ▼
          │                   ┌──────────────────────────┐
          │                   │  BACKEND: Verify OTP     │
          │                   │  1. Check session OTP    │
          │                   │  2. Check expiry         │
          │                   │  3. Match code           │
          │                   └──────────┬───────────────┘
          │                              │ Valid
          │                              ▼
          │                   ┌──────────────────────────┐
          │                   │  User exists?            │
          │                   │  ┌─────────┬──────────┐  │
          │                   │  │   YES   │    NO    │  │
          │                   │  └────┬────┴────┬─────┘  │
          │                   └───────┼─────────┼────────┘
          │                           │         │
          │                           ▼         ▼
          │              ┌──────────────┐  ┌─────────────┐
          │              │ Login User   │  │ Create User │
          │              │ Mark phone   │  │ as customer │
          │              │ verified     │  │ phone_      │
          │              │              │  │ verified_at │
          │              └──────┬───────┘  │ = now()     │
          │                     │          └──────┬──────┘
          │                     └──────────┬──────┘
          │                                │
          │                                ▼
          │                     ┌─────────────────────┐
          │                     │ Save Address        │
          │                     │ INSERT INTO         │
          │                     │ addresses           │
          │                     └──────────┬──────────┘
          │                                │
          │                                ▼
          │                     ┌─────────────────────┐
          │                     │ Auth::login($user)  │
          │                     │ User is now logged  │
          │                     └──────────┬──────────┘
          │                                │
          └────────────────────────────────┘
                                           │
                                           ▼
┌─────────────────────────────────────────────────────────┐
│         USER IS NOW AUTHENTICATED                       │
│         Show Checkout Form with:                        │
│         • Delivery Area dropdown                        │
│         • Time Slot selection                           │
│         • Payment Method (COD/Online)                   │
│         • Order Notes (optional)                        │
│         [Place Order]                                   │
└──────────────────────┬──────────────────────────────────┘
                       │ Submit
                       ▼
┌─────────────────────────────────────────────────────────┐
│         BACKEND: Place Order                            │
│         1. Validate delivery area & time slot           │
│         2. Calculate total with delivery charge         │
│         3. Create order (user_id = Auth::id())          │
│         4. Create order items                           │
│         5. Update product stock                         │
│         6. Clear cart session                           │
└──────────────────────┬──────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────┐
│         ✅ ORDER CONFIRMATION                            │
│         Order #ORD20260127ABCD                          │
│         Thank you for your order!                       │
│                                                         │
│         ┌────────────────────────────────────┐         │
│         │ 💡 TIP: Set a password for easier  │         │
│         │    login next time!                │         │
│         │    [Set Password] [Later]          │         │
│         └────────────────────────────────────┘         │
└─────────────────────────────────────────────────────────┘
```

## Database State Progression

### Before OTP Verification

```sql
-- users table: User doesn't exist OR exists without password
┌────┬───────┬─────────┬──────┬────────────┬──────────┬──────────────────┐
│ id │ name  │  phone  │ c_code│  password  │ role     │ phone_verified_at│
├────┼───────┼─────────┼──────┼────────────┼──────────┼──────────────────┤
│    │       │         │      │            │          │                  │
│    │ (No record OR existing user without password)                    │
└────┴───────┴─────────┴──────┴────────────┴──────────┴──────────────────┘

-- Session data:
{
  "checkout_otp": "123456",
  "checkout_otp_data": {
    "phone": "9876543210",
    "country_code": "+91",
    "name": "John Doe",
    "email": "john@example.com"
  },
  "checkout_otp_expires": "2026-01-27 11:00:00"
}
```

### After OTP Verification

```sql
-- users table: User created/updated
┌────┬──────────┬────────────┬──────┬──────────┬──────────┬─────────────────────┐
│ id │   name   │   phone    │c_code│ password │   role   │  phone_verified_at  │
├────┼──────────┼────────────┼──────┼──────────┼──────────┼─────────────────────┤
│123 │ John Doe │ 9876543210 │ +91  │   NULL   │ customer │ 2026-01-27 10:30:00 │
└────┴──────────┴────────────┴──────┴──────────┴──────────┴─────────────────────┘

-- addresses table: Address saved
┌────┬─────────┬──────────────────┬─────────┬─────────┬──────────┐
│ id │ user_id │  full_address    │  city   │ pincode │ landmark │
├────┼─────────┼──────────────────┼─────────┼─────────┼──────────┤
│ 45 │   123   │ 123 Main St      │ Mumbai  │ 400001  │ Near Park│
└────┴─────────┴──────────────────┴─────────┴─────────┴──────────┘

-- Session cleared:
{
  // OTP data removed after verification
}

-- Auth session:
{
  "user_id": 123,
  "logged_in": true
}
```

### After Order Placement

```sql
-- online_orders table: Order created with user_id
┌────┬─────────────────┬─────────┬──────────────┬────────────────┬────────┐
│ id │    order_no     │ user_id │ total_amount │ payment_method │ status │
├────┼─────────────────┼─────────┼──────────────┼────────────────┼────────┤
│567 │ORD20260127ABCD  │   123   │    1250.00   │      COD       │  NEW   │
└────┴─────────────────┴─────────┴──────────────┴────────────────┴────────┘
```

## Comparison: Old vs New

### Old Approach (Guest Users)

```
Checkout → Create guest user (is_guest=true, password=null)
→ Save guest_phone in order
→ Later: Guest tries to login → Send OTP → Set password → Convert to customer
```

**Problems:**

- ❌ Complex guest/customer distinction
- ❌ guest_phone redundant (already in users)
- ❌ Conversion logic needed
- ❌ Unclear when to show password setup

### New Approach (OTP Authentication)

```
Checkout → Send OTP → Verify OTP → Create customer (phone_verified_at=now)
→ Save address → Login → Place order
→ Later: Can set password for traditional login (optional)
```

**Benefits:**

- ✅ Single user type (customer)
- ✅ Phone verified upfront
- ✅ Cleaner database
- ✅ Simpler logic
- ✅ OTP is authentication

## API Flow Diagram

```
Frontend                Backend                   MSG91               Database
   │                       │                        │                    │
   ├─ POST /checkout/send-otp                       │                    │
   │  {phone, name, email, address}                 │                    │
   │                       │                        │                    │
   │                       ├─ Check phone exists ───┼─────────────────►  │
   │                       │                        │                    │
   │                       ├─ Generate OTP          │                    │
   │                       │  Store in session      │                    │
   │                       │                        │                    │
   │                       ├─ Send WhatsApp ────────►                    │
   │                       │                        │                    │
   │  ◄─ {success, otp} ───┤                        │                    │
   │                       │                        │                    │
   │                       │                        │                    │
   ├─ POST /checkout/verify-otp                     │                    │
   │  {otp, full_address, city, pincode}            │                    │
   │                       │                        │                    │
   │                       ├─ Validate OTP          │                    │
   │                       │                        │                    │
   │                       ├─ Create/Update User ───┼─────────────────►  │
   │                       │                        │                    │
   │                       ├─ Save Address ─────────┼─────────────────►  │
   │                       │                        │                    │
   │                       ├─ Auth::login($user)    │                    │
   │                       │                        │                    │
   │  ◄─ {success, user} ──┤                        │                    │
   │                       │                        │                    │
   │                       │                        │                    │
   ├─ POST /checkout/place-order                    │                    │
   │  {delivery_area, time_slot, payment}           │                    │
   │                       │                        │                    │
   │                       ├─ Validate auth         │                    │
   │                       │                        │                    │
   │                       ├─ Create order ─────────┼─────────────────►  │
   │                       │  with user_id          │                    │
   │                       │                        │                    │
   │  ◄─ {success, order_no}                        │                    │
   │                       │                        │                    │
```

## Session Timeline

```
Time: 0 min
┌─────────────────────────────────┐
│ User clicks "Send OTP"          │
│ Session created:                │
│ • checkout_otp = "123456"       │
│ • checkout_otp_data = {...}     │
│ • expires_at = +10 minutes      │
└─────────────────────────────────┘

Time: 0-10 min
┌─────────────────────────────────┐
│ User can verify OTP             │
│ Session valid                   │
└─────────────────────────────────┘

Time: >10 min (if not verified)
┌─────────────────────────────────┐
│ OTP expired                     │
│ Session cleared                 │
│ Must request new OTP            │
└─────────────────────────────────┘

Time: After successful verification
┌─────────────────────────────────┐
│ OTP session cleared             │
│ Auth session created:           │
│ • user_id = 123                 │
│ • logged_in = true              │
└─────────────────────────────────┘
```

This visual guide shows the complete flow from cart to order confirmation using OTP as the authentication mechanism!
