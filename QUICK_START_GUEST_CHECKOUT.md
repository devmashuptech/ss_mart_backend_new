# Quick Start Guide - Guest Checkout Implementation

## ✅ What's Been Done

1. **Database Migration** ✓
    - Added `country_code`, `is_guest`, `password_set_at` fields to users table
    - Made `password` nullable
    - Updated unique constraint to `(country_code, phone)`
    - Migration already run successfully

2. **Backend Implementation** ✓
    - `GuestCheckoutController.php` - Handles guest registration and password setup
    - `User.php` model updated with new fields and methods
    - `CheckoutController.php` updated for country code validation
    - Routes added for guest checkout and password setup

3. **Frontend Components** ✓
    - `PhoneInput.tsx` - Country code selector component
    - `SetPassword.tsx` - Password setup page for logged-in guests
    - `GuestPasswordSetup.tsx` - OTP-based password setup page
    - `Checkout/Index.tsx` - Updated with PhoneInput integration

4. **NPM Package** ✓
    - `react-international-phone` installed

## 🚀 Next Steps

### 1. Test Guest Checkout Flow

Navigate to your checkout page and test:

```
1. Add items to cart
2. Go to /checkout
3. Click "Continue as Guest"
4. Fill form with phone number (country code selector should appear)
5. Place order
6. Check if user is created in database with is_guest=true
```

### 2. Update Login Page (Required)

Your login page needs to support phone-based login with country code.

**Create/Update:** `resources/js/pages/Auth/Login.tsx`

Add PhoneInput component:

```tsx
import PhoneInput from '@/components/PhoneInput';

// In your form:
<PhoneInput
    value={formData.phone}
    onChange={(phone, country) => {
        setFormData({
            ...formData,
            phone: phone,
            country_code: '+' + country.dialCode,
        });
    }}
    defaultCountry="us"
/>;
```

### 3. Update Fortify Authentication (Required)

**File:** `app/Providers/FortifyServiceProvider.php`

Add custom authentication logic:

```php
use Laravel\Fortify\Fortify;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

public function boot(): void
{
    // ... existing code ...

    Fortify::authenticateUsing(function (Request $request) {
        // Check if login is by phone or email
        $field = filter_var($request->phone, FILTER_VALIDATE_EMAIL) ? 'email' : 'phone';

        if ($field === 'phone') {
            // Phone-based login
            $user = User::where('country_code', $request->country_code)
                ->where('phone', $request->phone)
                ->first();
        } else {
            // Email-based login
            $user = User::where('email', $request->email)->first();
        }

        if ($user) {
            // Check if guest without password
            if ($user->is_guest && !$user->password) {
                // Redirect to password setup
                return redirect()->route('guest.password.setup.page')
                    ->with('phone', $user->full_phone);
            }

            if (Hash::check($request->password, $user->password)) {
                return $user;
            }
        }

        return null;
    });
}
```

### 4. Configure SMS Service (Production)

**Install Twilio:**

```bash
composer require twilio/sdk
```

**Add to .env:**

```env
TWILIO_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890
```

**Update:** `app/Http/Controllers/GuestCheckoutController.php`

In `sendPasswordSetupOTP()` method, replace the TODO comment:

```php
use Twilio\Rest\Client;

// Replace TODO section with:
try {
    $twilio = new Client(
        config('services.twilio.sid'),
        config('services.twilio.token')
    );

    $twilio->messages->create(
        $user->full_phone,
        [
            'from' => config('services.twilio.from'),
            'body' => "Your verification code is: {$otp}. Valid for 10 minutes."
        ]
    );
} catch (\Exception $e) {
    \Log::error('SMS sending failed: ' . $e->getMessage());
    return response()->json([
        'type' => 'error',
        'message' => 'Failed to send OTP. Please try again.',
    ], 500);
}

// REMOVE this line (currently returns OTP for testing):
// 'otp' => $otp,
```

**Add to:** `config/services.php`

```php
'twilio' => [
    'sid' => env('TWILIO_SID'),
    'token' => env('TWILIO_AUTH_TOKEN'),
    'from' => env('TWILIO_PHONE_NUMBER'),
],
```

### 5. Add Rate Limiting (Security)

**Create middleware:** `app/Http/Middleware/ThrottleOTP.php`

```php
<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;

class ThrottleOTP
{
    public function handle(Request $request, Closure $next)
    {
        $key = 'otp-request:' . $request->ip();

        if (RateLimiter::tooManyAttempts($key, 3)) {
            $seconds = RateLimiter::availableIn($key);
            return response()->json([
                'type' => 'error',
                'message' => "Too many OTP requests. Please try again in {$seconds} seconds.",
            ], 429);
        }

        RateLimiter::hit($key, 900); // 15 minutes

        return $next($request);
    }
}
```

**Register in:** `app/Http/Kernel.php`

```php
protected $middlewareAliases = [
    // ... existing middleware ...
    'throttle.otp' => \App\Http\Middleware\ThrottleOTP::class,
];
```

**Apply to routes in:** `routes/web.php`

```php
Route::post('/guest/send-otp', [GuestCheckoutController::class, 'sendPasswordSetupOTP'])
    ->middleware('throttle.otp')
    ->name('guest.send.otp');
```

### 6. Test OTP Flow

1. Navigate to `/guest/password-setup`
2. Enter phone number with country code
3. Click "Send OTP"
4. Check terminal/logs for OTP (or SMS if configured)
5. Enter OTP and create password
6. Verify user is logged in and `is_guest` is now false

### 7. Update Order History Page

Make sure guest users can see their orders after setting password:

**File:** Your order history controller/page

```php
// In controller
public function orderHistory()
{
    $orders = OnlineOrder::where('user_id', auth()->id())
        ->orWhere(function($q) {
            if (auth()->user()->phone) {
                $q->where('guest_phone', auth()->user()->full_phone);
            }
        })
        ->orderBy('created_at', 'desc')
        ->get();

    return Inertia::render('Orders/History', [
        'orders' => $orders,
    ]);
}
```

## 📝 Testing Checklist

- [ ] Guest can checkout without registration
- [ ] Phone input shows country code selector
- [ ] Duplicate phone validation works
- [ ] Guest user created with `is_guest=true`
- [ ] Address saved correctly
- [ ] Order linked to guest user
- [ ] Guest auto-logged in after checkout
- [ ] Password setup page accessible
- [ ] OTP sent successfully (check logs or SMS)
- [ ] OTP verification works
- [ ] Password requirements enforced
- [ ] User converted to regular customer after password setup
- [ ] Login works with phone + password
- [ ] Orders visible after password setup
- [ ] Rate limiting prevents OTP spam

## 🐛 Troubleshooting

### Issue: "Phone number already registered"

**Solution:** Check if user exists in database. If they're a guest without password, they should be auto-logged in instead of showing error.

### Issue: PhoneInput component not showing

**Solution:**

```bash
npm install react-international-phone
npm run build
# or
npm run dev
```

### Issue: Migration error about unique constraint

**Solution:**

```bash
php artisan migrate:rollback --step=1
# Fix any existing duplicate phones in database
php artisan migrate
```

### Issue: OTP not being sent

**Solution:**

1. Check Twilio credentials in `.env`
2. Check logs: `storage/logs/laravel.log`
3. Verify phone number format (must include country code)
4. Check Twilio account balance/status

### Issue: "Password required" even for guest

**Solution:** Check `app/Providers/FortifyServiceProvider.php` - ensure custom authentication logic is implemented (see step 3 above)

## 📊 Database Query Examples

Check guest users:

```sql
SELECT id, name, phone, country_code, is_guest, password_set_at
FROM users
WHERE is_guest = 1;
```

Check users who set password:

```sql
SELECT id, name, phone, is_guest, password_set_at
FROM users
WHERE is_guest = 0 AND password_set_at IS NOT NULL;
```

Find orders by guest phone:

```sql
SELECT o.*
FROM online_orders o
JOIN users u ON o.user_id = u.id
WHERE u.country_code = '+1' AND u.phone = '1234567890';
```

## 🎯 Success Criteria

Your implementation is successful when:

1. ✅ User can complete checkout as guest with phone + country code
2. ✅ Guest user account created in database
3. ✅ Guest can set password via OTP or direct form
4. ✅ Guest converted to customer after password setup
5. ✅ User can login with phone + password
6. ✅ Orders accessible after setting password
7. ✅ Phone number uniqueness enforced
8. ✅ OTP rate limiting prevents abuse
9. ✅ SMS delivery works (in production)

## 📚 Documentation

Full details available in:

- `GUEST_CHECKOUT_IMPLEMENTATION.md` - Complete technical documentation
- `GUEST_PASSWORD_SOLUTION.md` - Solution approach and recommendations
- `GUEST_CHECKOUT_FLOW_DIAGRAM.md` - Visual flow diagrams

## 🆘 Need Help?

Common questions answered in documentation files above. For production deployment, ensure:

1. SMS service configured and tested
2. Rate limiting enabled
3. HTTPS enabled (for secure password transmission)
4. Privacy policy updated (phone number collection)
5. Error monitoring set up (Sentry, Bugsnag, etc.)
