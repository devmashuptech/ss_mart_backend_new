# Login & Registration Flow Documentation

## Overview

The login system now seamlessly handles both existing users (login) and new users (registration) through a single OTP-based flow.

## User Journey

### For Existing Users:

1. **Phone Entry** → User enters phone number
2. **OTP Sent** → System sends OTP via WhatsApp
3. **OTP Verification** → User verifies OTP
4. **Auto Login** → User is automatically logged in and redirected

### For New Users:

1. **Phone Entry** → User enters phone number
2. **OTP Sent** → System sends OTP via WhatsApp
3. **OTP Verification** → User verifies OTP
4. **Registration Form** → User fills in registration details (name, email, address)
5. **Auto Login** → User is automatically registered, logged in, and redirected

## Technical Implementation

### Backend Changes

#### 1. CheckoutOTPController.php - Modified Methods

##### `verifyOTP()` - Enhanced to handle new users

```php
/**
 * Now returns 'needs_registration' flag for new users instead of error
 * Existing users are logged in directly
 */
public function verifyOTP(Request $request)
{
    // ... OTP validation ...

    if (!$user) {
        // Keep session for registration
        session(['otp_verified' => true]);

        return response()->json([
            'type' => 'success',
            'message' => 'Phone verified! Please complete your registration.',
            'needs_registration' => true,
            'phone' => $phone,
            'country_code' => $countryCode,
        ]);
    }

    // Login existing user
    Auth::login($user);
    return response()->json([...]);
}
```

##### `completeRegistration()` - New method for two-step registration

```php
/**
 * Completes registration for new users after OTP verification
 * Requires: name, email (optional), address details
 */
public function completeRegistration(Request $request)
{
    // Check if OTP was verified
    if (!session('otp_verified')) {
        return error response;
    }

    // Create user and address
    DB::beginTransaction();
    $user = User::create([...]);
    Address::create([...]);
    DB::commit();

    // Clear sessions and login
    Auth::login($user);
    return success response;
}
```

#### 2. Routes (web.php)

```php
// New route for completing registration
Route::post('/checkout/complete-registration', [CheckoutOTPController::class, 'completeRegistration'])
    ->name('checkout.complete.registration');

// Existing routes still work
Route::post('/checkout/verify-otp', [CheckoutOTPController::class, 'verifyOTP']);
Route::post('/checkout/verify-and-register', [CheckoutOTPController::class, 'verifyAndRegister']); // Legacy
```

### Frontend Changes

#### 1. login.tsx - State Management

```typescript
type Step = 'phone' | 'otp' | 'registration'; // Added 'registration' step

// Added registration data state
const [registrationData, setRegistrationData] = useState({
    name: '',
    email: '',
    full_address: '',
    city: '',
    pincode: '',
    landmark: '',
    address_type: 'home' as 'home' | 'work' | 'other',
});
```

#### 2. OTP Verification Handler

```typescript
const handleOTPVerify = async (e: React.FormEvent) => {
    const response = await axios.post('/checkout/verify-otp', {...});

    // Check if user needs to complete registration
    if (response.data.needs_registration) {
        setStep('registration');
        return;
    }

    // Redirect existing users
    router.visit('/');
};
```

#### 3. Registration Form Submit Handler

```typescript
const handleRegistrationSubmit = async (e: React.FormEvent) => {
    const response = await axios.post(
        '/checkout/complete-registration',
        registrationData,
    );

    // Redirect after successful registration
    router.visit('/');
};
```

#### 4. UI Components

- **Phone Step**: Same as before
- **OTP Step**: Shows "Welcome back" message for existing users
- **Registration Step**: New form with:
    - Full Name (required)
    - Email (optional)
    - Full Address (required)
    - City (required)
    - Pincode (required)
    - Landmark (optional)
    - Address Type: Home/Work/Other (required)

## API Endpoints

### POST /checkout/verify-otp

**Request:**

```json
{
    "otp": "123456"
}
```

**Response (Existing User):**

```json
{
    "type": "success",
    "message": "Verified successfully! Welcome back.",
    "user": {...},
    "needs_registration": false
}
```

**Response (New User):**

```json
{
    "type": "success",
    "message": "Phone verified! Please complete your registration.",
    "needs_registration": true,
    "phone": "9876543210",
    "country_code": "+91"
}
```

### POST /checkout/complete-registration

**Request:**

```json
{
    "name": "John Doe",
    "email": "john@example.com",
    "full_address": "123 Main St, Apartment 4B",
    "city": "Mumbai",
    "pincode": "400001",
    "landmark": "Near Central Park",
    "address_type": "home"
}
```

**Response:**

```json
{
    "type": "success",
    "message": "Registration successful! Welcome aboard.",
    "user": {...}
}
```

## Session Management

### OTP Flow Sessions:

1. `checkout_otp` - The OTP code
2. `checkout_otp_phone` - Phone number
3. `checkout_otp_country_code` - Country code
4. `checkout_otp_expires` - Expiration timestamp

### Registration Flow Sessions:

5. `otp_verified` - Set to `true` after OTP verification (cleared after registration)

All sessions are cleared after successful login or registration.

## Security Features

1. **OTP Validation**: 6-digit code with expiration (5 minutes)
2. **Session Verification**: Registration requires prior OTP verification
3. **Duplicate Check**: Prevents duplicate registration of same phone number
4. **Transaction Safety**: Uses database transactions for user + address creation
5. **Auto Phone Verification**: `phone_verified_at` is set automatically
6. **Secure Password**: Random password generated (can be set later by user)

## User Experience Benefits

✅ Single continuous flow - no need to choose "Login" vs "Register"
✅ Automatic detection of new vs existing users
✅ No confusing error messages for new users
✅ Seamless OTP verification for both scenarios
✅ One-time address collection during registration
✅ Immediate login after registration - no need to login again

## Testing Scenarios

### Test Case 1: Existing User Login

1. Enter phone number (existing in database)
2. Receive and enter OTP
3. Verify successful login
4. Check redirect to homepage

### Test Case 2: New User Registration

1. Enter phone number (not in database)
2. Receive and enter OTP
3. Fill registration form
4. Verify account created with address
5. Check automatic login and redirect

### Test Case 3: OTP Expiration

1. Wait 5+ minutes after OTP sent
2. Try to verify - should get expiration error
3. Resend OTP
4. Verify with new OTP - should work

### Test Case 4: Invalid OTP

1. Enter wrong OTP code
2. Should get error message
3. Enter correct OTP - should work

### Test Case 5: Duplicate Registration Prevention

1. Verify OTP for new number
2. Close browser/clear cookies
3. Try to register same number again
4. Should prevent duplicate creation

## Migration Notes

- **Backward Compatibility**: Old `verifyAndRegister` endpoint still works for existing integrations
- **No Database Changes**: Uses existing users and addresses tables
- **Session-based**: No changes to authentication guards or middleware

## Future Enhancements

- [ ] Add profile picture upload during registration
- [ ] Optional GST details for business addresses
- [ ] Support for multiple addresses during registration
- [ ] Email verification flow (optional)
- [ ] SMS fallback if WhatsApp OTP fails
