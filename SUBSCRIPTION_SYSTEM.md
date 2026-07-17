# Subscription System Documentation

## Overview

The subscription system allows store admins to subscribe to different plans to access the admin panel. Super admins bypass all subscription checks.

## Features

- ✅ 2-day free trial for new admins
- ✅ 1-day grace period after expiration
- ✅ 4 subscription plans (Monthly, Quarterly, Semi-Annual, Annual)
- ✅ Razorpay payment integration
- ✅ Auto-renewal support
- ✅ Prorated upgrades/downgrades
- ✅ Maintenance page for expired subscriptions
- ✅ Super admin can manage all plans and subscriptions
- ✅ Automatic expiration checking (scheduled daily)

## Database Schema

### subscription_plans

- `id` - Primary key
- `name` - Plan name (e.g., "Monthly", "Quarterly")
- `duration_months` - Duration in months (1, 3, 6, 12)
- `price` - Plan price in ₹
- `discount_percentage` - Discount percentage (0-100)
- `description` - Plan description
- `is_active` - Whether plan is available for purchase
- `sort_order` - Display order
- `created_at`, `updated_at`

### subscriptions

- `id` - Primary key
- `user_id` - Foreign key to users table
- `subscription_plan_id` - Foreign key to subscription_plans table
- `start_date` - Subscription start date
- `end_date` - Subscription end date
- `status` - Enum: trial, active, expired, cancelled, suspended
- `payment_method` - razorpay, manual, etc.
- `payment_id` - Razorpay payment ID
- `razorpay_order_id` - Razorpay order ID
- `amount_paid` - Amount paid in ₹
- `auto_renew` - Boolean for auto-renewal
- `cancelled_at` - Cancellation timestamp
- `created_at`, `updated_at`

### subscription_transactions

- `id` - Primary key
- `subscription_id` - Foreign key to subscriptions table
- `transaction_type` - Enum: purchase, renewal, upgrade, refund
- `amount` - Transaction amount
- `payment_id` - Payment gateway ID
- `payment_status` - success, failed, pending
- `payment_method` - Payment method used
- `notes` - Additional notes
- `created_at`, `updated_at`

## Available Plans

| Plan        | Duration  | Price  | Discount | Description             |
| ----------- | --------- | ------ | -------- | ----------------------- |
| Monthly     | 1 month   | ₹999   | 0%       | Perfect for trying out  |
| Quarterly   | 3 months  | ₹2,699 | 10%      | Save 10% on 3 months    |
| Semi-Annual | 6 months  | ₹4,999 | 17%      | Best value for 6 months |
| Annual      | 12 months | ₹8,999 | 25%      | Maximum savings         |

## Routes

### Store Admin Routes

- `GET /admin/subscribe` - View available plans and subscribe
- `POST /admin/subscription/create-order` - Create Razorpay order
- `POST /admin/subscription/verify-payment` - Verify payment and activate
- `GET /admin/my-subscription` - View current subscription details
- `GET /admin/subscription/renew` - Renew subscription
- `GET /admin/subscription/expired` - Expired maintenance page

### Super Admin Routes (require is_super_admin = true)

- `GET /admin/subscription-plans` - List all plans
- `GET /admin/subscription-plans/create` - Create new plan form
- `POST /admin/subscription-plans` - Store new plan
- `GET /admin/subscription-plans/{id}/edit` - Edit plan form
- `PUT /admin/subscription-plans/{id}` - Update plan
- `DELETE /admin/subscription-plans/{id}` - Delete plan
- `POST /admin/subscription-plans/{id}/toggle-status` - Toggle plan active status
- `GET /admin/subscriptions` - View all subscriptions
- `POST /admin/subscription/{id}/manual-activate` - Manually activate subscription
- `POST /admin/subscription/{id}/suspend` - Suspend subscription
- `POST /admin/subscription/{id}/cancel` - Cancel subscription

## Middleware

### CheckSubscription

Applied to all admin routes except subscription management pages.

**Behavior:**

1. **Super Admins** - Bypass all checks
2. **No Subscription** - Redirect to `/admin/subscribe`
3. **Active/Trial** - Allow access
4. **Expired with Grace Period** (< 1 day) - Allow access with warning banner
5. **Expired beyond Grace** - Redirect to `/admin/subscription/expired`

## Commands

### subscriptions:check-expired

Runs daily via Laravel scheduler. Marks all subscriptions past `end_date` as expired.

```bash
php artisan subscriptions:check-expired
```

## Models

### SubscriptionPlan

**Relationships:**

- `hasMany(Subscription::class)`

### Subscription

**Relationships:**

- `belongsTo(User::class)`
- `belongsTo(SubscriptionPlan::class)`
- `hasMany(SubscriptionTransaction::class)`

**Helper Methods:**

- `isActive()` - Check if subscription is active
- `isTrial()` - Check if in trial period
- `isExpired()` - Check if expired
- `daysRemaining()` - Get days until expiration
- `isInGracePeriod()` - Check if in 1-day grace period

### User

**New Relationships:**

- `hasMany(Subscription::class)`
- `hasOne(Subscription::class, 'activeSubscription')` - Current active subscription

**Helper Methods:**

- `hasActiveSubscription()` - Check if user has valid subscription

## Frontend Pages

### For Store Admins

1. **Subscribe.tsx** - Plan selection with pricing cards, Razorpay integration
2. **MySubscription.tsx** - Current plan details, renewal options, payment history
3. **Renew.tsx** - Renewal flow with plan selection
4. **Expired.tsx** - Maintenance page when subscription expired

### For Super Admins

1. **Plans/Index.tsx** - List all subscription plans with stats
2. **Plans/Create.tsx** - Create new subscription plan
3. **Plans/Edit.tsx** - Edit existing subscription plan
4. **Subscriptions/Index.tsx** - View all user subscriptions with filters

## Payment Flow

### Subscribe Flow

1. User selects plan on `/admin/subscribe`
2. Frontend calls `POST /admin/subscription/create-order` with plan_id
3. Backend creates Razorpay order and returns order details
4. Frontend shows Razorpay checkout modal
5. On successful payment, Razorpay calls callback
6. Frontend sends payment details to `POST /admin/subscription/verify-payment`
7. Backend verifies signature, creates subscription with status 'active'
8. User redirected to dashboard with success message

### Renewal Flow

Similar to subscribe but uses existing subscription for reference.

## Trial Period

### Automatic Trial Creation

When a new store admin registers, automatically create a 2-day trial subscription:

```php
use App\Http\Controllers\Admin\SubscriptionController;

// After user creation
SubscriptionController::createTrialSubscription($user);
```

### Trial Details

- **Duration:** 2 days
- **Status:** 'trial'
- **Plan:** First active plan (usually Monthly)
- **Payment:** None required
- **Auto-converts:** To expired after 2 days (via scheduled command)

## Grace Period

After a subscription expires:

- **Day 1 after expiry:** Access allowed with warning banner
- **Day 2+ after expiry:** Hard lock, redirect to maintenance page

## Super Admin Features

### Plan Management

- Create/Edit/Delete subscription plans
- Toggle plan availability
- Set custom pricing and discounts
- Reorder plans for display

### Subscription Management

- View all user subscriptions
- Filter by status (active, trial, expired, cancelled)
- Manually activate subscriptions (for offline payments)
- Suspend/Cancel subscriptions
- View transaction history

## Testing Checklist

- [ ] Super admin can access admin panel without subscription
- [ ] New store admin gets 2-day trial automatically
- [ ] Trial expires after 2 days
- [ ] Subscribe flow: Select plan → Pay → Activate
- [ ] Payment verification works correctly
- [ ] Active subscription allows admin panel access
- [ ] Expired subscription shows maintenance page after grace period
- [ ] Grace period (1 day) allows access with warning
- [ ] Renewal extends subscription correctly
- [ ] Upgrade/downgrade with prorated calculation
- [ ] Auto-renewal works when enabled
- [ ] Scheduled command marks expired subscriptions daily
- [ ] Super admin can manage all plans
- [ ] Super admin can view all subscriptions
- [ ] Manual activation works for offline payments

## Razorpay Configuration

Add to `.env`:

```env
RAZORPAY_KEY=your_razorpay_key_id
RAZORPAY_SECRET=your_razorpay_key_secret
```

## Future Enhancements

- [ ] Email notifications for subscription events
- [ ] SMS notifications via MSG91
- [ ] Usage analytics per subscription
- [ ] Custom plan features (if needed in future)
- [ ] Bulk subscription management
- [ ] Export subscription reports
- [ ] Webhook handling for auto-renewal
- [ ] Invoice generation
- [ ] Tax calculation
- [ ] Discount coupons

## Support

For issues or questions about the subscription system, contact the super admin or development team.
