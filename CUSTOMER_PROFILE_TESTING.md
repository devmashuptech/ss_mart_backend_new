# Customer Profile & Authentication System - Testing Guide

## System Overview

The customer authentication and profile management system has been successfully implemented with the following features:

### 1. Customer Profile Page

- **Route**: `/customer/profile`
- **Access**: Requires authentication (auth middleware)
- **Features**:
    - View and edit profile information (name, phone)
    - Email is read-only
    - Manage multiple addresses
    - Pincode validation for delivery areas
    - Set default address
    - Address types: Home, Work, Other

### 2. Database Structure

#### Addresses Table

- `id` - Primary key
- `user_id` - Foreign key to users
- `full_address` - Full address text
- `city` - City name
- `pincode` - 6-digit pincode
- `landmark` - Optional landmark
- `delivery_area_id` - FK to delivery_areas (nullable)
- `is_default` - Boolean (0 or 1)
- `address_type` - home/work/other
- `created_at`, `updated_at` - Timestamps

#### Delivery Pincodes Table

- `id` - Primary key
- `pincode` - Unique pincode (UNIQUE constraint)
- `delivery_area_id` - FK to delivery_areas
- `status` - Active/Inactive (1/0)
- `created_at`, `updated_at` - Timestamps

### 3. Sample Data

#### Serviceable Pincodes

```
400001, 400002 → Zone A (₹30 delivery)
400051, 400052 → Zone B (₹40 delivery)
400101, 400102 → Zone C (₹50 delivery)
```

#### Test Users

**Customer Account**:

- Email: `customer@example.com`
- Password: `password`
- Phone: 9123456780
- Role: customer

**Admin Account**:

- Email: `admin@retaildaddy.com`
- Password: `password`
- Phone: 9876543210
- Role: admin

### 4. API Endpoints

All customer routes are protected with `auth` middleware:

```php
GET  /customer/profile                      - Profile page
POST /customer/profile/update               - Update profile
POST /customer/validate-pincode             - Validate pincode
POST /customer/address/add                  - Add new address
POST /customer/address/{id}/update          - Update address
DEL  /customer/address/{id}/delete          - Delete address
POST /customer/address/{id}/set-default     - Set default address
```

### 5. Testing Steps

#### Test 1: Login as Customer

1. Navigate to `/login`
2. Use credentials: `customer@example.com` / `password`
3. After login, you'll see your name in the header with a user icon
4. Click on your name to go to `/customer/profile`

#### Test 2: Profile Management

1. Go to "My Profile" tab
2. Click "Edit" to modify name or phone
3. Try updating your name
4. Verify changes are saved

#### Test 3: Add Address

1. Go to "My Addresses" tab
2. Click "Add New Address"
3. **Test Valid Pincode**:
    - Enter address: "123 Main Street, Apartment 4B"
    - City: "Mumbai"
    - Pincode: "400001"
    - You should see: "✓ Zone A - ₹30.00"
    - Add landmark: "Near Central Park"
    - Select type: Home
    - Check "Set as default"
    - Submit

4. **Test Invalid Pincode**:
    - Try pincode: "999999"
    - You should see error: "Pincode not serviceable"
    - Cannot save address

#### Test 4: Multiple Addresses

1. Add another address with pincode: "400051" (Zone B)
2. Select type: Work
3. Don't set as default
4. Verify both addresses appear in the list
5. Default address should have a green "Default" badge

#### Test 5: Edit Address

1. Click "Edit" on any address
2. Form should pre-fill with existing data
3. Change the city or landmark
4. Verify pincode validation still works
5. Save and verify changes

#### Test 6: Set Default Address

1. On a non-default address, click "Set as Default"
2. Page should reload
3. The new default should have the green badge
4. Old default should no longer have the badge

#### Test 7: Delete Address

1. Click "Delete" on any address
2. Confirm deletion
3. Address should be removed from list

#### Test 8: Header Integration

1. **When logged out**:
    - Header should show "Login" link
2. **When logged in**:
    - Header should show user icon + first name
    - Clicking it should navigate to `/customer/profile`

#### Test 9: Mobile Responsive

1. Resize browser to mobile view
2. Profile page should be fully responsive
3. Sidebar should stack above main content
4. Address cards should be full width
5. Forms should be mobile-friendly

### 6. Pincode Validation Rules

- Only pincodes in `delivery_pincodes` table with `status = 1` are valid
- Each pincode is linked to a delivery area
- Delivery area must also have `status = 1`
- When adding/editing address, pincode is validated in real-time
- Shows area name and delivery charge on valid pincode
- Shows error message on invalid pincode

### 7. Address Management Rules

- Users can have unlimited addresses
- Only one address can be default (is_default = 1)
- When setting a new default, old default is automatically cleared
- Each address must have a valid, serviceable pincode
- Address types help users organize their addresses
- Default address will be pre-selected in checkout (future feature)

### 8. Security Features

- All customer routes protected with `auth` middleware
- Users can only view/edit their own addresses
- Address updates verify ownership (`user_id` check)
- Email cannot be changed from profile (security)
- CSRF protection on all form submissions

### 9. Next Steps

To complete the checkout integration:

1. **Update CheckoutController**:
    - Check if user is authenticated
    - If yes, auto-fill customer info from Auth::user()
    - Load user's saved addresses
    - Pre-select default address
    - Allow user to select different address or add new one

2. **Update Checkout Page**:
    - Add login/register prompt for guest users
    - Show saved addresses for logged-in users
    - Add "Use saved address" selection
    - Keep "Add new address" option
    - Auto-fill delivery area and time slot based on selected address

3. **Guest Checkout**:
    - Allow users to checkout without account
    - Still validate pincode before order placement
    - Offer account creation after order

### 10. Testing Checklist

- [x] Database migrations run successfully
- [x] Delivery pincodes seeded (6 pincodes, 3 zones)
- [x] CustomerController created and working
- [x] Routes added with auth middleware
- [x] Profile page UI created
- [x] Address management UI created
- [x] Pincode validation frontend
- [x] Header shows login/profile link
- [x] Mobile responsive design
- [x] Frontend build successful
- [ ] Login as customer and test profile
- [ ] Test adding addresses with valid pincodes
- [ ] Test invalid pincode rejection
- [ ] Test editing addresses
- [ ] Test deleting addresses
- [ ] Test setting default address
- [ ] Test profile updates

### 11. Files Modified/Created

**New Files**:

- `resources/js/pages/Customer/Profile.tsx` - Customer profile page
- `database/migrations/2026_01_26_205115_create_delivery_pincodes_table.php` - Pincode table migration

**Modified Files**:

- `routes/web.php` - Added customer routes
- `app/Http/Controllers/CustomerController.php` - Created with all methods
- `resources/js/components/Header.tsx` - Added profile/login links

### 12. Known Test Credentials

Use these credentials to test the system:

**Customer Login**:

```
Email: customer@example.com
Password: password
```

**Admin Login** (if needed):

```
Email: admin@retaildaddy.com
Password: password
```

### 13. Sample Valid Pincodes for Testing

When adding addresses, use these pincodes:

- **400001** - Zone A, ₹30 delivery
- **400002** - Zone A, ₹30 delivery
- **400051** - Zone B, ₹40 delivery
- **400052** - Zone B, ₹40 delivery
- **400101** - Zone C, ₹50 delivery
- **400102** - Zone C, ₹50 delivery

Any other pincode will show as "not serviceable".
