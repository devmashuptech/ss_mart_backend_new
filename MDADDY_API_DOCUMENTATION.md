# MDaddy Handheld Device API Documentation

> **MDaddy** is the internal Flutter app for store staff. It runs on handheld Android/iOS devices and lets employees manage orders, products, sales, and more on the go.

---

## Overview

| Property      | Value                                                         |
| ------------- | ------------------------------------------------------------- |
| Base URL      | `https://<your-domain>/mdaddy/v1`                             |
| Format        | JSON                                                          |
| Auth scheme   | Bearer token (Sanctum personal access token)                  |
| Token storage | Saved in Flutter `SharedPreferences` / `FlutterSecureStorage` |
| API prefix    | `mdaddy/v1`                                                   |
| Route file    | `routes/mdaddyapi.php`                                        |
| Controller ns | `App\Http\Controllers\Mdaddy\`                                |

---

## Authentication Flow

```
Flutter App                         Laravel Server
     │                                   │
     │── POST /mdaddy/v1/auth/login ────▶│
     │   { employee_id, password }       │
     │                                   │── Lookup user by employee_id
     │                                   │── Hash::check(password)
     │                                   │── Check user.is_active
     │                                   │── Load store subscription
     │                                   │── createToken('mdaddy-device')
     │◀── 200 OK ────────────────────────│
     │   { token, user, is_subscribed,   │
     │     subscription }                │
     │                                   │
     │   [Save token to device storage]  │
     │                                   │
     │── GET /mdaddy/v1/auth/me ─────────│  (Authorization: Bearer <token>)
     │◀── 200 OK ────────────────────────│
     │   { user, is_subscribed, ... }    │
```

---

## Headers

All protected endpoints require:

```
Authorization: Bearer <token>
Content-Type: application/json
Accept: application/json
```

---

## Endpoints

### 1. Login

**`POST /mdaddy/v1/auth/login`**

Authenticates a store employee and returns a persistent device token.

#### Request Body

| Field         | Type   | Required | Description                          |
| ------------- | ------ | -------- | ------------------------------------ |
| `employee_id` | string | ✅       | Unique employee ID assigned in admin |
| `password`    | string | ✅       | Account password                     |

#### Example Request

```json
{
    "employee_id": "EMP001",
    "password": "secret123"
}
```

#### Response — `200 OK` (success)

```json
{
    "success": true,
    "message": "Login successful.",
    "token": "1|abcdefghijklmnopqrstuvwxyz1234567890",
    "token_type": "Bearer",
    "is_subscribed": true,
    "subscription": {
        "status": "active",
        "plan": "Pro Monthly",
        "expires_at": "2026-04-27",
        "is_lifetime": false,
        "days_left": 31
    },
    "user": {
        "id": 3,
        "name": "Ravi Kumar",
        "email": "ravi@store.com",
        "phone": "9876543210",
        "role": "admin",
        "employee_id": "EMP001",
        "is_super_admin": false
    }
}
```

#### Response — `422 Unprocessable Entity` (wrong credentials)

```json
{
    "success": false,
    "message": "Validation failed",
    "errors": {
        "employee_id": ["The credentials you entered are incorrect."]
    }
}
```

#### Response — `403 Forbidden` (account deactivated)

```json
{
    "success": false,
    "message": "Your account has been deactivated. Please contact the store administrator."
}
```

---

### 2. Logout

**`POST /mdaddy/v1/auth/logout`**  
🔒 Requires Bearer token

Revokes the current device token. The Flutter app should delete the locally stored token after receiving this.

#### Response — `200 OK`

```json
{
    "success": true,
    "message": "Logged out successfully."
}
```

---

### 3. Get Current User / Refresh Subscription

**`GET /mdaddy/v1/auth/me`**  
🔒 Requires Bearer token

Returns current user details and live store subscription status. Call this on each app launch or periodically to check if the subscription is still active.

#### Response — `200 OK`

```json
{
    "success": true,
    "is_subscribed": true,
    "subscription": {
        "status": "active",
        "plan": "Pro Monthly",
        "expires_at": "2026-04-27",
        "is_lifetime": false,
        "days_left": 31
    },
    "user": {
        "id": 3,
        "name": "Ravi Kumar",
        "email": "ravi@store.com",
        "phone": "9876543210",
        "role": "admin",
        "employee_id": "EMP001",
        "is_super_admin": false
    }
}
```

---

## `is_subscribed` Flag — Gating in Flutter

The `is_subscribed` field should be used to gate access to all features inside the app:

```dart
if (!response['is_subscribed']) {
  // Show "Subscription expired" screen
  // Block all order/product management actions
  Navigator.pushReplacementNamed(context, '/subscription-expired');
  return;
}
```

`is_subscribed: true` when the store subscription `status` is `active` or `trial` and has not expired.

| Condition                        | `is_subscribed` |
| -------------------------------- | --------------- |
| `status = active`, not expired   | `true`          |
| `status = trial`, not expired    | `true`          |
| `status = active`, lifetime plan | `true`          |
| `status = expired`               | `false`         |
| No subscription record           | `false`         |

---

## User Roles

| `role` value | Description                            |
| ------------ | -------------------------------------- |
| `admin`      | Full access to all MDaddy features     |
| `manager`    | Order/inventory management, no billing |
| `staff`      | View + basic order operations only     |

> `customer` role accounts cannot log in to MDaddy (blocked at login).

---

## Employee ID Setup

Employee IDs are assigned by the store owner inside the admin web panel:

1. Go to **Admin → Customers/Users**
2. Open a staff/admin account
3. Set the **Employee ID** field (e.g. `EMP001`, `STF-23`)
4. The employee uses this ID + their account password to log in to MDaddy

Employee IDs are unique across all users.

---

## Token Management

| Behaviour                        | Detail                                               |
| -------------------------------- | ---------------------------------------------------- |
| Token name                       | `mdaddy-device`                                      |
| Previous tokens revoked on login | Yes — all prior `mdaddy-device` tokens are deleted   |
| Token expiry                     | No expiry by default (Sanctum personal access token) |
| One device at a time             | Yes (previous session revoked on new login)          |

**Flutter storage recommendation:** Use `flutter_secure_storage` to store the token. Never store in plain `SharedPreferences` on rooted devices.

---

## Error Reference

| HTTP Code | Meaning                                     |
| --------- | ------------------------------------------- |
| 200       | Success                                     |
| 401       | Unauthenticated — missing or invalid token  |
| 403       | Account is deactivated                      |
| 422       | Validation failed (wrong credentials, etc.) |
| 500       | Server error                                |

---

## Planned Endpoints (Future Phases)

The following will be added to `routes/mdaddyapi.php` as development progresses:

| Phase | Endpoint                               | Description                    |
| ----- | -------------------------------------- | ------------------------------ |
| 2     | `GET /mdaddy/v1/orders`                | List orders with filters       |
| 2     | `GET /mdaddy/v1/orders/{id}`           | Order detail view              |
| 2     | `PATCH /mdaddy/v1/orders/{id}/status`  | Update order status            |
| 3     | `GET /mdaddy/v1/products`              | Product list / search          |
| 3     | `PATCH /mdaddy/v1/products/{id}/stock` | Quick stock adjustment         |
| 4     | `GET /mdaddy/v1/sales/summary`         | Today / weekly sales dashboard |
| 4     | `GET /mdaddy/v1/sales/transactions`    | Transaction history            |
| 5     | `POST /mdaddy/v1/purchase-returns`     | Create a purchase return       |

---

## 4. Dashboard

**`GET /mdaddy/v1/dashboard`**
🔒 Requires Bearer token

Single endpoint that returns everything the MDaddy home screen needs: today's KPIs, actionable alerts, and revenue analytics for 3 time windows.

### Response — `200 OK`

```json
{
    "success": true,
    "today": {
        "revenue": 4850.0,
        "order_count": 12,
        "avg_order_value": 404.17
    },
    "alerts": {
        "low_stock": [
            {
                "id": 5,
                "name": "Organic Apples 1kg",
                "stock": 2,
                "image": "apples.jpg"
            },
            {
                "id": 9,
                "name": "Basmati Rice 5kg",
                "stock": 8,
                "image": "rice.jpg"
            }
        ],
        "pending_orders": 3,
        "processing_orders": 7,
        "pending_returns": 1
    },
    "analytics": {
        "week": {
            "total_revenue": 29400.0,
            "total_orders": 74,
            "points": [
                { "x": "Fri 21", "y": 3200.0, "orders": 9 },
                { "x": "Sat 22", "y": 5100.0, "orders": 13 },
                { "x": "Sun 23", "y": 4800.0, "orders": 11 },
                { "x": "Mon 24", "y": 3900.0, "orders": 10 },
                { "x": "Tue 25", "y": 4200.0, "orders": 12 },
                { "x": "Wed 26", "y": 3350.0, "orders": 8 },
                { "x": "Thu 27", "y": 4850.0, "orders": 11 }
            ]
        },
        "month": {
            "total_revenue": 118500.0,
            "total_orders": 310,
            "points": [
                { "x": "27 Feb", "y": 2800.0, "orders": 7 },
                { "x": "28 Feb", "y": 3100.0, "orders": 8 },
                "..."
            ]
        },
        "year": {
            "total_revenue": 1420000.0,
            "total_orders": 3850,
            "points": [
                { "x": "Apr 2025", "y": 95000.0, "orders": 240 },
                { "x": "May 2025", "y": 112000.0, "orders": 280 },
                "...",
                { "x": "Mar 2026", "y": 118500.0, "orders": 310 }
            ]
        }
    }
}
```

### Field Reference

#### `today`

| Field             | Type  | Description                                                 |
| ----------------- | ----- | ----------------------------------------------------------- |
| `revenue`         | float | Sum of `total_amount` for COMPLETED/PROCESSING orders today |
| `order_count`     | int   | Total orders placed today (all statuses)                    |
| `avg_order_value` | float | `revenue / order_count` (0 if no revenue orders)            |

#### `alerts`

| Field               | Type  | Description                                           |
| ------------------- | ----- | ----------------------------------------------------- |
| `low_stock`         | array | Active products with `stock <= 10`, sorted low → high |
| `pending_orders`    | int   | Orders in `PENDING` status                            |
| `processing_orders` | int   | Orders in `PROCESSING` status                         |
| `pending_returns`   | int   | Customer return requests awaiting approval            |

#### `analytics.{week|month|year}.points`

| Field    | Type   | Description                                                |
| -------- | ------ | ---------------------------------------------------------- |
| `x`      | string | Date/period label — `"Mon 24"` / `"24 Mar"` / `"Mar 2026"` |
| `y`      | float  | Revenue for that period (COMPLETED + PROCESSING only)      |
| `orders` | int    | Total order count for that period (all statuses)           |

**Period windows:**

- `week` — last 7 days, one point per day
- `month` — last 30 days (rolling), one point per day
- `year` — last 12 calendar months, one point per month

### Flutter Usage Example

```dart
final res = await http.get(
  Uri.parse('https://yourstore.com/mdaddy/v1/dashboard'),
  headers: {'Authorization': 'Bearer $token', 'Accept': 'application/json'},
);

final data = jsonDecode(res.body);

// Today KPIs
final todayRevenue    = data['today']['revenue'];
final todayOrderCount = data['today']['order_count'];

// Alerts badge
final pendingCount = data['alerts']['pending_orders'];
final lowStockCount = (data['alerts']['low_stock'] as List).length;

// Analytics chart (plug straight into fl_chart / syncfusion)
final weekPoints = (data['analytics']['week']['points'] as List)
    .map((p) => FlSpot(p['x'], p['y'].toDouble()))
    .toList();
```

---

## Quick Start for Flutter

```dart
// 1. Login
final response = await http.post(
  Uri.parse('https://yourstore.com/mdaddy/v1/auth/login'),
  headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
  body: jsonEncode({'employee_id': 'EMP001', 'password': 'secret'}),
);

final data = jsonDecode(response.body);

if (response.statusCode == 200 && data['success'] == true) {
  final token        = data['token'];
  final isSubscribed = data['is_subscribed'];
  final user         = data['user'];

  // Persist token
  await secureStorage.write(key: 'mdaddy_token', value: token);
}

// 2. Authenticated request
final token = await secureStorage.read(key: 'mdaddy_token');

final me = await http.get(
  Uri.parse('https://yourstore.com/mdaddy/v1/auth/me'),
  headers: {'Authorization': 'Bearer $token', 'Accept': 'application/json'},
);

// 3. Logout
await http.post(
  Uri.parse('https://yourstore.com/mdaddy/v1/auth/logout'),
  headers: {'Authorization': 'Bearer $token', 'Accept': 'application/json'},
);
await secureStorage.delete(key: 'mdaddy_token');
```
