# MDaddy POS — Flutter API Reference

Base URL: `https://yourdomain.com/mdaddy/v1`

All protected routes require:

```
Authorization: Bearer <token>
Content-Type: application/json
Accept: application/json
```

---

## Error Responses (Global)

| HTTP  | Scenario                        |
| ----- | ------------------------------- |
| `401` | Missing or invalid Bearer token |
| `422` | Validation failed               |
| `500` | Unexpected server error         |

**401 Unauthorized**

```json
{
    "success": false,
    "message": "Unauthorized. Please log in to continue."
}
```

**422 Validation Failed**

```json
{
    "success": false,
    "message": "Validation failed",
    "errors": {
        "employee_id": ["The credentials you entered are incorrect."]
    }
}
```

**500 Server Error**

```json
{
    "success": false,
    "message": "An unexpected error occurred. Please try again."
}
```

---

## AUTH

### POST `/auth/login`

**Public** — no token required.

**Request Body**

```json
{
    "employee_id": "EMP001",
    "password": "secret123"
}
```

| Field         | Type   | Required | Notes             |
| ------------- | ------ | -------- | ----------------- |
| `employee_id` | string | ✅       | Staff employee ID |
| `password`    | string | ✅       | Account password  |

**200 Success**

```json
{
    "success": true,
    "message": "Login successful.",
    "token": "1|abc123xyz...",
    "token_type": "Bearer",
    "is_subscribed": true,
    "subscription": {
        "status": "active",
        "plan": "Pro",
        "expires_at": "2026-12-31",
        "is_lifetime": false,
        "days_left": 277
    },
    "user": {
        "id": 5,
        "name": "Ravi Kumar",
        "email": "ravi@store.com",
        "phone": "9876543210",
        "role": "staff",
        "employee_id": "EMP001",
        "is_super_admin": false
    }
}
```

**403 — Account deactivated**

```json
{
    "success": false,
    "message": "Your account has been deactivated. Please contact the store administrator."
}
```

---

### POST `/auth/logout`

🔒 Protected

Revokes the current device token.

**Request Body** — none

**200 Success**

```json
{
    "success": true,
    "message": "Logged out successfully."
}
```

---

### GET `/auth/me`

🔒 Protected

Returns the current user + live subscription status. Call periodically to refresh.

**200 Success**

```json
{
    "success": true,
    "is_subscribed": true,
    "subscription": {
        "status": "active",
        "plan": "Pro",
        "expires_at": "2026-12-31",
        "is_lifetime": false,
        "days_left": 277
    },
    "user": {
        "id": 5,
        "name": "Ravi Kumar",
        "email": "ravi@store.com",
        "phone": "9876543210",
        "role": "staff",
        "employee_id": "EMP001",
        "is_super_admin": false
    }
}
```

---

## DASHBOARD

### GET `/dashboard`

🔒 Protected

Returns today's stats, active alerts, and analytics for week / month / year.

**200 Success**

```json
{
    "success": true,
    "today": {
        "revenue": 18450.0,
        "order_count": 34,
        "avg_order_value": 542.65
    },
    "alerts": [
        {
            "type": "out_of_stock",
            "title": "Out of Stock",
            "message": "3 products are out of stock.",
            "severity": "critical",
            "count": 3
        },
        {
            "type": "low_stock",
            "title": "Low Stock",
            "message": "8 products are running low on stock.",
            "severity": "warning",
            "count": 8
        },
        {
            "type": "pending_orders",
            "title": "Pending Orders",
            "message": "5 orders are waiting to be confirmed.",
            "severity": "warning",
            "count": 5
        },
        {
            "type": "processing_orders",
            "title": "Processing Orders",
            "message": "2 orders are currently being processed.",
            "severity": "info",
            "count": 2
        },
        {
            "type": "pending_returns",
            "title": "Pending Returns",
            "message": "1 return request is awaiting approval.",
            "severity": "warning",
            "count": 1
        },
        {
            "type": "subscription_expiring",
            "title": "Subscription Expiring",
            "message": "Your subscription expires in 5 days. Renew now to avoid interruption.",
            "severity": "warning",
            "count": 5
        }
    ],
    "analytics": {
        "week": {
            "points": [
                { "x": "Sun 23", "y": 4200.0, "orders": 8 },
                { "x": "Mon 24", "y": 6750.5, "orders": 12 },
                { "x": "Tue 25", "y": 3100.0, "orders": 6 },
                { "x": "Wed 26", "y": 8900.75, "orders": 17 },
                { "x": "Thu 27", "y": 5600.0, "orders": 10 },
                { "x": "Fri 28", "y": 11200.0, "orders": 21 },
                { "x": "Sat 29", "y": 18450.0, "orders": 34 }
            ],
            "total_revenue": 58201.25,
            "total_orders": 108
        },
        "month": {
            "points": [
                { "x": "28 Feb", "y": 3200.0, "orders": 6 },
                { "x": "01 Mar", "y": 5400.0, "orders": 10 },
                { "x": "29 Mar", "y": 18450.0, "orders": 34 }
            ],
            "total_revenue": 245800.0,
            "total_orders": 478
        },
        "year": {
            "points": [
                { "x": "Apr 2025", "y": 142000.0, "orders": 280 },
                { "x": "May 2025", "y": 168000.0, "orders": 330 },
                { "x": "Mar 2026", "y": 245800.0, "orders": 478 }
            ],
            "total_revenue": 2350800.0,
            "total_orders": 4623
        }
    }
}
```

**Alert severity values**

| Value      | Color  |
| ---------- | ------ |
| `critical` | Red    |
| `warning`  | Orange |
| `info`     | Blue   |

**Alert types**

| type                    | Trigger                               |
| ----------------------- | ------------------------------------- |
| `out_of_stock`          | Products with stock = 0               |
| `low_stock`             | Products with stock 1–10              |
| `pending_orders`        | Orders in PENDING status              |
| `processing_orders`     | Orders in PROCESSING status           |
| `pending_returns`       | Return requests with status = pending |
| `subscription_expiring` | Subscription expiring within 7 days   |
| `subscription_expired`  | No active subscription found          |

> Only alerts with data appear in the list. Empty array `[]` means no alerts.

---

### GET `/dashboard/sample`

🔒 Protected

Same response shape as `/dashboard` but with hardcoded dummy data. Use this during Flutter UI development — no real database required.

---

## POS

### GET `/pos/products`

🔒 Protected

Returns all active products with categories and variants.

**200 Success**

```json
{
    "success": true,
    "products": [
        {
            "id": 12,
            "name": "Basmati Rice",
            "short_name": "Rice",
            "original_price": 120.0,
            "selling_price": 110.0,
            "stock": 240,
            "image": "https://yourdomain.com/uploads/products/rice.jpg",
            "weight": "1kg",
            "unit": "kg",
            "tax_rate": 5.0,
            "barcode": "8901234567890",
            "category_id": 3,
            "category_name": "Grains",
            "is_weight_based": false,
            "weight_unit": "kg",
            "price_per_unit": 110.0,
            "variants": [
                {
                    "id": 45,
                    "sku": "RICE-5KG",
                    "price": 500.0,
                    "sale_price": 480.0,
                    "stock": 50,
                    "image": null,
                    "attributes": [{ "name": "Size", "value": "5kg" }]
                }
            ]
        }
    ],
    "categories": [
        {
            "id": 3,
            "name": "Grains",
            "image": "https://yourdomain.com/uploads/categories/grains.jpg"
        }
    ]
}
```

---

### GET `/pos/customer-lookup?phone={phone}`

🔒 Protected

Look up an existing customer by phone number before placing an order.

**Query Parameters**

| Param   | Type   | Required | Notes               |
| ------- | ------ | -------- | ------------------- |
| `phone` | string | ✅       | Min 6, max 20 chars |

**200 — Customer found**

```json
{
    "success": true,
    "found": true,
    "user": {
        "id": 101,
        "name": "Anita Sharma",
        "phone": "9876543210",
        "country_code": "91",
        "email": "anita@email.com"
    }
}
```

**200 — Customer not found**

```json
{
    "success": true,
    "found": false,
    "user": null
}
```

> If `found` is `false`, a new customer record is automatically created when the order is placed.

---

### POST `/pos/order`

🔒 Protected

Place a POS order. Handles customer creation, stock validation, order insert, stock decrement, and WhatsApp notification.

**Request Body**

```json
{
    "items": [
        {
            "product_id": 12,
            "variant_id": null,
            "quantity": 2,
            "price": 110.0
        },
        {
            "product_id": 18,
            "variant_id": 45,
            "quantity": 1,
            "price": 480.0
        }
    ],
    "payment_method": "cash",
    "discount_amount": 50.0,
    "customer_name": "Anita Sharma",
    "customer_phone": "9876543210"
}
```

**Request Fields**

| Field                | Type          | Required | Notes                                      |
| -------------------- | ------------- | -------- | ------------------------------------------ |
| `items`              | array         | ✅       | Min 1 item                                 |
| `items[].product_id` | integer       | ✅       | Must exist in `product` table              |
| `items[].variant_id` | integer\|null | ❌       | Must belong to the product                 |
| `items[].quantity`   | number        | ✅       | Min 0.001 (supports weight-based)          |
| `items[].price`      | number        | ✅       | Unit selling price                         |
| `payment_method`     | string        | ✅       | `cash` / `upi` / `card` / `other`          |
| `discount_amount`    | number        | ❌       | Cart-level discount, default 0             |
| `customer_name`      | string        | ❌       | Optional                                   |
| `customer_phone`     | string        | ❌       | Optional — triggers customer lookup/create |

**200 Success**

```json
{
    "success": true,
    "message": "Order placed successfully.",
    "data": {
        "order_no": "POS2026032908AB3F",
        "subtotal": 700.0,
        "discount_amount": 50.0,
        "total_amount": 650.0,
        "payment_method": "cash",
        "customer_name": "Anita Sharma",
        "customer_phone": "9876543210",
        "created_at": "29 Mar 2026, 03:45 PM",
        "items": [
            {
                "name": "Basmati Rice",
                "qty": 2,
                "price": 110.0,
                "total": 220.0
            },
            {
                "name": "Basmati Rice 5kg",
                "qty": 1,
                "price": 480.0,
                "total": 480.0
            }
        ]
    }
}
```

**422 — Insufficient stock**

```json
{
    "success": false,
    "message": "Insufficient stock for \"Basmati Rice\". Available: 1."
}
```

---

### GET `/pos/recent-orders`

🔒 Protected

Returns paginated list of recent POS orders.

**Query Parameters**

| Param      | Type    | Default | Notes                                                                  |
| ---------- | ------- | ------- | ---------------------------------------------------------------------- |
| `page`     | integer | `1`     | Page number                                                            |
| `per_page` | integer | `15`    | Max 100                                                                |
| `search`   | string  | —       | Searches order_no, customer name, phone                                |
| `status`   | string  | —       | Filter by status: `PENDING` / `PROCESSING` / `COMPLETED` / `CANCELLED` |

**200 Success**

```json
{
    "success": true,
    "data": {
        "current_page": 1,
        "per_page": 15,
        "total": 142,
        "last_page": 10,
        "data": [
            {
                "id": 88,
                "order_no": "POS2026032908AB3F",
                "total_amount": "650.00",
                "discount_amount": "50.00",
                "payment_method": "cash",
                "payment_status": "paid",
                "pos_customer_name": "Anita Sharma",
                "guest_phone": "9876543210",
                "status": "COMPLETED",
                "created_at": "2026-03-29 15:45:22"
            }
        ]
    }
}
```

---

## Route Summary

| Method | URL                              | Auth   | Controller                        |
| ------ | -------------------------------- | ------ | --------------------------------- |
| `POST` | `/mdaddy/v1/auth/login`          | Public | `AuthController@login`            |
| `POST` | `/mdaddy/v1/auth/logout`         | 🔒     | `AuthController@logout`           |
| `GET`  | `/mdaddy/v1/auth/me`             | 🔒     | `AuthController@me`               |
| `GET`  | `/mdaddy/v1/dashboard`           | 🔒     | `DashboardController@index`       |
| `GET`  | `/mdaddy/v1/dashboard/sample`    | 🔒     | `DashboardController@sampleIndex` |
| `GET`  | `/mdaddy/v1/pos/products`        | 🔒     | `PosController@products`          |
| `GET`  | `/mdaddy/v1/pos/customer-lookup` | 🔒     | `PosController@customerLookup`    |
| `POST` | `/mdaddy/v1/pos/order`           | 🔒     | `PosController@placeOrder`        |
| `GET`  | `/mdaddy/v1/pos/recent-orders`   | 🔒     | `PosController@recentOrders`      |
