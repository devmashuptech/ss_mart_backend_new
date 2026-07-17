# RetailDaddy Flutter App — API Reference

**Base URL:** `https://<your-domain>/retaildaddy/v1`  
**Local (Herd):** `https://ecom_ai_raintech.test/retaildaddy/v1`  
**Auth:** Sanctum Bearer token — `Authorization: Bearer <token>`  
**Content-Type:** `application/json`

---

## Legend

| Symbol | Meaning                                                    |
| ------ | ---------------------------------------------------------- |
| 🔓     | Public — no token required                                 |
| 🔐     | Protected — Bearer token required                          |
| ⚠️     | Endpoint exists (admin web), needs RetailDaddy route added |
| 🆕     | Needs new controller + route                               |

---

## 1. App Settings

### `GET /app/settings` 🔓

Returns store configuration. Cached in SharedPreferences on the device.

**Response 200:**

```json
{
    "success": true,
    "data": {
        "app_name": "My Store",
        "site_title": "My Store — Official App",
        "app_logo": "https://cdn.example.com/logo.png",
        "favicon": null,
        "app_email": "hello@mystore.com",
        "app_phone": "+919876543210",
        "app_address": "123 Main Street, Chennai",
        "whatsapp_number": "9876543210",
        "currency_symbol": "₹",
        "tax_percentage": 18.0,
        "min_order_amount": 100.0,
        "delivery_charge": 40.0,
        "free_delivery_above": 500.0,
        "order_prefix": "ORD",
        "enable_cod": true,
        "enable_online_payment": true,
        "enable_wallet": false,
        "razorpay_key": "rzp_live_xxxx",
        "upi_id": "store@upi",
        "gst_number": "22AAAAA0000A1Z5",
        "gst_registered_name": "My Store Pvt Ltd",
        "timeslot_required": false,
        "rd_android_version": "1.0.0",
        "rd_ios_version": "1.0.0",
        "rd_android_force_update": false,
        "rd_ios_force_update": false
    }
}
```

---

## 2. Authentication

### `POST /auth/login` 🔓

**Body:**

```json
{
    "email": "admin@store.com",
    "password": "secret123"
}
```

**Response 200:**

```json
{
    "success": true,
    "message": "Login successful.",
    "token": "1|abcdefghijklmnopqrstuvwxyz",
    "token_type": "Bearer",
    "user": {
        "id": 1,
        "name": "Store Admin",
        "email": "admin@store.com",
        "phone": "9876543210",
        "country_code": "+91",
        "role": "admin",
        "is_super_admin": true,
        "is_active": true,
        "created_at": "2024-01-01T00:00:00+00:00"
    }
}
```

**Response 422 (wrong credentials):**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": { "email": ["The credentials you entered are incorrect."] }
}
```

**Response 403 (deactivated):**

```json
{
    "success": false,
    "message": "Your account has been deactivated. Please contact the administrator."
}
```

---

### `POST /auth/forgot-password` 🔓

Sends a 6-digit OTP to the admin's email. Always returns success to prevent email enumeration.

**Body:**

```json
{ "email": "admin@store.com" }
```

**Response 200:**

```json
{
    "success": true,
    "message": "If that email is registered, an OTP has been sent."
}
```

---

### `POST /auth/reset-password` 🔓

Verifies OTP (valid 15 min) and sets new password. Revokes all existing tokens.

**Body:**

```json
{
    "email": "admin@store.com",
    "otp": "482910",
    "password": "newSecret123",
    "password_confirmation": "newSecret123"
}
```

**Response 200:**

```json
{
    "success": true,
    "message": "Password has been reset successfully. Please log in."
}
```

**Response 422 (expired/wrong OTP):**

```json
{
    "success": false,
    "message": "The OTP has expired. Please request a new one."
}
```

---

### `GET /auth/me` 🔐

Returns currently authenticated user.

**Response 200:**

```json
{
    "success": true,
    "user": {
        "id": 1,
        "name": "Store Admin",
        "email": "admin@store.com",
        "phone": "9876543210",
        "country_code": "+91",
        "role": "admin",
        "is_super_admin": true,
        "is_active": true,
        "created_at": "2024-01-01T00:00:00+00:00"
    }
}
```

---

### `POST /auth/logout` 🔐

Revokes the current device Sanctum token.

**Response 200:**

```json
{ "success": true, "message": "Logged out successfully." }
```

---

## 3. Dashboard ⚠️ `🆕 needs route`

**Route to add:** `GET /dashboard`

Returns KPI stats, sales charts (weekly/monthly/yearly), top products, recent orders.

**Response 200:**

```json
{
    "success": true,
    "data": {
        "stats": {
            "revenue": { "total": 125000.0, "month": 18500.0, "growth": 12.5 },
            "orders": {
                "total": 842,
                "today": 14,
                "month": 120,
                "growth": 8.3
            },
            "customers": { "total": 310, "new": 22, "growth": 15.0 },
            "products": { "total": 95, "active": 88, "inactive": 7 }
        },
        "orders_by_status": {
            "NEW": 5,
            "CONFIRMED": 3,
            "PROCESSING": 8,
            "OUT_FOR_DELIVERY": 2,
            "DELIVERED": 400,
            "COMPLETED": 420,
            "CANCELLED": 4
        },
        "current_month": "April 2026",
        "weekly_chart": [
            { "date": "Mon", "orders": 12, "revenue": 4800.0 },
            { "date": "Tue", "orders": 9, "revenue": 3600.0 }
        ],
        "monthly_chart": [{ "date": "01", "orders": 5, "revenue": 2000.0 }],
        "yearly_chart": [
            { "date": "May 2025", "orders": 80, "revenue": 32000.0 }
        ],
        "top_products": [
            {
                "pname": "Basmati Rice 5kg",
                "pimg": "https://cdn.example.com/rice.jpg",
                "total_sold": 120,
                "revenue": 24000.0
            }
        ],
        "recent_orders": [
            {
                "id": 842,
                "order_no": "ORD20260405001",
                "total_amount": 560.0,
                "status": "NEW",
                "created_at": "2026-04-05T10:22:00+00:00",
                "customer_name": "Ravi Kumar",
                "customer_email": "ravi@example.com",
                "customer_phone": "9876543210"
            }
        ],
        "revenue_by_payment": [
            { "name": "razorpay", "value": 90000.0 },
            { "name": "cod", "value": 35000.0 }
        ],
        "low_stock_products": [
            {
                "id": 12,
                "pname": "Toor Dal 1kg",
                "stock": 3,
                "pimg": "https://cdn.example.com/dal.jpg"
            }
        ]
    }
}
```

---

## 4. POS (Point of Sale) ⚠️ `🆕 needs routes`

### `GET /pos/products` 🔐 `🆕`

Returns all active products with category info. Used to populate the POS product grid.

**Query params:** `?search=rice&category_id=5`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "products": [
            {
                "id": 12,
                "name": "Basmati Rice 5kg",
                "short_name": "Basmati 5kg",
                "original_price": 600.0,
                "selling_price": 540.0,
                "stock": 48,
                "image": "https://cdn.example.com/rice.jpg",
                "weight": 5000,
                "unit": "g",
                "tax_rate": 5.0,
                "barcode": "8901234567890",
                "category_id": 3,
                "category_name": "Grains",
                "is_weight_based": false,
                "weight_unit": "kg",
                "price_per_unit": 540.0
            }
        ],
        "categories": [{ "id": 3, "name": "Grains", "image": null }]
    }
}
```

---

### `GET /pos/customer-lookup` 🔐 `⚠️`

Look up a customer by phone number.

**Query params:** `?phone=9876543210`

**Response 200 (found):**

```json
{
    "found": true,
    "user": {
        "id": 55,
        "name": "Ravi Kumar",
        "phone": "9876543210",
        "email": "ravi@example.com"
    }
}
```

**Response 200 (not found):**

```json
{ "found": false, "user": null }
```

---

### `POST /pos/order` 🔐 `⚠️`

Place a POS sale order. Creates the customer record if phone given but not found.

**Body:**

```json
{
    "items": [
        { "product_id": 12, "quantity": 2, "price": 540.0 },
        { "product_id": 7, "quantity": 0.5, "price": 200.0 }
    ],
    "payment_method": "cash",
    "discount_amount": 50.0,
    "customer_name": "Ravi Kumar",
    "customer_phone": "9876543210"
}
```

| Field                | Type    | Required | Notes                          |
| -------------------- | ------- | -------- | ------------------------------ |
| `items`              | array   | ✅       | min 1 item                     |
| `items[].product_id` | integer | ✅       | must exist                     |
| `items[].quantity`   | number  | ✅       | min 0.001 (supports weight)    |
| `items[].price`      | number  | ✅       | selling price at time of sale  |
| `payment_method`     | string  | ✅       | `cash`, `upi`, `card`, `other` |
| `discount_amount`    | number  |          | default 0                      |
| `customer_name`      | string  |          | max 100                        |
| `customer_phone`     | string  |          | max 20                         |

**Response 200:**

```json
{
    "type": "success",
    "message": "Order placed successfully.",
    "data": {
        "order_no": "POS202604050A1B2C",
        "subtotal": 1130.0,
        "discount_amount": 50.0,
        "total_amount": 1080.0,
        "payment_method": "cash",
        "customer_name": "Ravi Kumar",
        "customer_phone": "9876543210",
        "created_at": "05 Apr 2026, 10:35 AM",
        "items": [
            {
                "name": "Basmati Rice 5kg",
                "qty": 2,
                "price": 540.0,
                "total": 1080.0
            },
            {
                "name": "Mustard Oil 500ml",
                "qty": 0.5,
                "price": 200.0,
                "total": 100.0
            }
        ]
    }
}
```

**Response 422 (insufficient stock):**

```json
{
    "type": "error",
    "message": "Insufficient stock for \"Basmati Rice 5kg\". Available: 1."
}
```

---

### `GET /pos/recent-orders` 🔐 `⚠️`

Returns the last 50 POS orders with line items.

**Response 200:**

```json
{
    "type": "success",
    "data": [
        {
            "id": 840,
            "order_no": "POS202604050A1B2C",
            "total_amount": 1080.0,
            "discount_amount": 50.0,
            "subtotal": 1130.0,
            "payment_method": "cash",
            "customer_name": "Ravi Kumar",
            "customer_phone": "9876543210",
            "created_at": "05 Apr 2026, 10:35 AM",
            "items": [
                {
                    "name": "Basmati Rice 5kg",
                    "qty": 2,
                    "price": 540.0,
                    "total": 1080.0
                }
            ]
        }
    ]
}
```

---

## 5. Orders ⚠️ `🆕 needs routes`

### `GET /orders` 🔐 `🆕`

Paginated order list with search and status filter.

**Query params:**
| Param | Type | Default | Notes |
|-------|------|---------|-------|
| `search` | string | | order_no, customer name/email/phone |
| `status` | string | | `NEW`, `CONFIRMED`, `PROCESSING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `COMPLETED`, `CANCELLED` |
| `sort` | string | `id` | `id`, `order_no`, `total_amount`, `created_at` |
| `order` | string | `desc` | `asc`, `desc` |
| `per_page` | integer | 15 | |
| `page` | integer | 1 | |

**Response 200:**

```json
{
    "success": true,
    "data": {
        "orders": {
            "data": [
                {
                    "id": 842,
                    "order_no": "ORD20260405001",
                    "total_amount": 560.0,
                    "delivery_charge": 40.0,
                    "discount_amount": 0.0,
                    "payment_method": "razorpay",
                    "payment_status": "paid",
                    "status": "NEW",
                    "source": "app",
                    "created_at": "2026-04-05T10:22:00+00:00",
                    "user_name": "Ravi Kumar",
                    "user_phone": "9876543210",
                    "user_email": "ravi@example.com",
                    "full_address": "12 MG Road",
                    "city": "Chennai",
                    "pincode": "600001",
                    "state": "Tamil Nadu",
                    "time_slot": "10:00 AM - 12:00 PM"
                }
            ],
            "current_page": 1,
            "last_page": 5,
            "per_page": 15,
            "total": 72
        },
        "stats": {
            "total": 842,
            "new": 5,
            "confirmed": 3,
            "processing": 8,
            "out_for_delivery": 2,
            "delivered": 400,
            "completed": 420,
            "cancelled": 4
        }
    }
}
```

---

### `GET /orders/{id}` 🔐 `🆕`

Full order detail with items.

**Response 200:**

```json
{
    "success": true,
    "data": {
        "id": 842,
        "order_no": "ORD20260405001",
        "total_amount": 560.0,
        "delivery_charge": 40.0,
        "discount_amount": 0.0,
        "payment_method": "razorpay",
        "payment_status": "paid",
        "status": "NEW",
        "source": "app",
        "created_at": "2026-04-05T10:22:00+00:00",
        "user_name": "Ravi Kumar",
        "user_phone": "9876543210",
        "user_email": "ravi@example.com",
        "time_slot": "10:00 AM - 12:00 PM",
        "address": {
            "full_address": "12 MG Road",
            "city": "Chennai",
            "pincode": "600001",
            "state": "Tamil Nadu",
            "landmark": "Near Bus Stand",
            "address_type": "home"
        },
        "items": [
            {
                "id": 1001,
                "product_id": 12,
                "product_name": "Basmati Rice 5kg",
                "product_image": "https://cdn.example.com/rice.jpg",
                "quantity": 2,
                "price": 540.0,
                "original_price": 600.0,
                "tax_rate": 5.0,
                "tax_amount": 51.43
            }
        ]
    }
}
```

---

### `PUT /orders/{id}/status` 🔐 `🆕`

Update order status. Triggers push notification to customer.

**Body:**

```json
{ "status": "CONFIRMED" }
```

Valid status transitions: `NEW` → `CONFIRMED` → `PROCESSING` → `OUT_FOR_DELIVERY` → `DELIVERED` → `COMPLETED`  
Any status can be set to `CANCELLED`.

**Response 200:**

```json
{
    "success": true,
    "message": "Order status updated to CONFIRMED.",
    "data": { "id": 842, "status": "CONFIRMED" }
}
```

---

## 6. Products ⚠️ `🆕 needs routes`

### `GET /products` 🔐 `🆕`

**Query params:**
| Param | Type | Default |
|-------|------|---------|
| `search` | string | |
| `category_id` | integer | |
| `status` | integer | | `1` (active), `0` (inactive) |
| `stock_filter` | string | | `out`, `low`, `ok` |
| `sort` | string | `id` |
| `order` | string | `desc` |
| `per_page` | integer | 20 |

**Response 200:**

```json
{
    "success": true,
    "data": {
        "products": {
            "data": [
                {
                    "id": 12,
                    "pname": "Basmati Rice 5kg",
                    "sname": "Basmati 5kg",
                    "pprice": 600.0,
                    "sprice": 540.0,
                    "stock": 48,
                    "pimg": "https://cdn.example.com/rice.jpg",
                    "pgms": 5000,
                    "unit": "g",
                    "tax_percentage": 5.0,
                    "Barcode": "8901234567890",
                    "sku": "RICE-BAS-5KG",
                    "status": 1,
                    "featured": false,
                    "is_weight_based": false,
                    "category_id": 3,
                    "category_name": "Grains",
                    "subcategory_name": "Rice",
                    "brand_name": "India Gate"
                }
            ],
            "current_page": 1,
            "last_page": 5,
            "per_page": 20,
            "total": 95
        },
        "stats": { "total": 95, "active": 88, "inactive": 7, "out_of_stock": 3 }
    }
}
```

---

## 7. Inventory ⚠️ `🆕 needs routes`

### `GET /inventory` 🔐 `🆕`

Stock overview for non-weight-based products.

**Query params:** `?search=rice&stock_filter=low&sort=stock&order=asc&per_page=20`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "products": {
            "data": [
                {
                    "id": 12,
                    "name": "Basmati Rice 5kg",
                    "short_name": "Basmati 5kg",
                    "barcode": "8901234567890",
                    "stock": 3,
                    "status": 1,
                    "unit": "g",
                    "price": 540.0,
                    "category_name": "Grains",
                    "subcategory_name": "Rice"
                }
            ],
            "current_page": 1,
            "last_page": 3,
            "total": 55
        },
        "stats": { "total_products": 88, "out_of_stock": 3, "low_stock": 8 }
    }
}
```

---

### `POST /inventory/adjust` 🔐 `🆕`

Manually adjust stock quantity.

**Body:**

```json
{
    "product_id": 12,
    "type": "add",
    "quantity": 50,
    "notes": "Received new stock from supplier"
}
```

| Field      | Values                 |
| ---------- | ---------------------- |
| `type`     | `add`, `remove`, `set` |
| `quantity` | positive number        |

**Response 200:**

```json
{
    "success": true,
    "message": "Stock updated successfully.",
    "data": { "product_id": 12, "previous_stock": 3, "new_stock": 53 }
}
```

---

### `GET /inventory/{productId}/movements` 🔐 `🆕`

Stock movement history for a product.

**Response 200:**

```json
{
    "success": true,
    "data": [
        {
            "id": 201,
            "type": "sale_out",
            "quantity": 2,
            "before_stock": 50,
            "after_stock": 48,
            "reference_type": "pos_order",
            "reference_id": 840,
            "notes": null,
            "created_at": "2026-04-05T10:35:00+00:00"
        }
    ]
}
```

---

## 8. Customers ⚠️ `🆕 needs routes`

### `GET /customers` 🔐 `🆕`

**Query params:** `?search=ravi&status=verified&sort_by=created_at&sort_order=desc&per_page=20`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "customers": {
            "data": [
                {
                    "id": 55,
                    "name": "Ravi Kumar",
                    "email": "ravi@example.com",
                    "phone": "9876543210",
                    "country_code": "+91",
                    "is_active": true,
                    "phone_verified_at": "2026-01-15T08:00:00+00:00",
                    "order_count": 12,
                    "total_spent": 6400.0,
                    "created_at": "2026-01-10T00:00:00+00:00"
                }
            ],
            "current_page": 1,
            "last_page": 8,
            "per_page": 20,
            "total": 310
        },
        "stats": { "total": 310, "verified": 280, "unverified": 30 }
    }
}
```

---

### `GET /customers/{id}` 🔐 `🆕`

Customer detail with order history and wallet/loyalty balance.

**Response 200:**

```json
{
    "success": true,
    "data": {
        "id": 55,
        "name": "Ravi Kumar",
        "email": "ravi@example.com",
        "phone": "9876543210",
        "is_active": true,
        "order_count": 12,
        "total_spent": 6400.0,
        "wallet_balance": 150.0,
        "loyalty_points": 320,
        "recent_orders": [
            {
                "id": 842,
                "order_no": "ORD20260405001",
                "total_amount": 560.0,
                "status": "COMPLETED",
                "created_at": "2026-04-05T10:22:00+00:00"
            }
        ]
    }
}
```

---

## 9. Purchases ⚠️ `🆕 needs routes`

### `GET /purchases` 🔐 `🆕`

**Query params:** `?search=abc&party_id=5&per_page=20`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "purchases": {
            "data": [
                {
                    "id": 101,
                    "invoice_no": "PUR202604010001",
                    "party_name": "ABC Traders",
                    "total_amount": 25000.0,
                    "paid_amount": 15000.0,
                    "balance": 10000.0,
                    "status": "partial",
                    "purchase_date": "2026-04-01",
                    "created_at": "2026-04-01T09:00:00+00:00"
                }
            ],
            "current_page": 1,
            "last_page": 3,
            "total": 48
        }
    }
}
```

---

### `POST /purchases` 🔐 `🆕`

**Body:**

```json
{
    "party_id": 5,
    "invoice_no": "SUP-2026-0010",
    "purchase_date": "2026-04-05",
    "items": [
        { "product_id": 12, "quantity": 100, "price": 480.0, "tax_rate": 5.0 }
    ],
    "discount_amount": 0.0,
    "notes": "April restock"
}
```

**Response 200:**

```json
{
    "success": true,
    "message": "Purchase recorded successfully.",
    "data": {
        "id": 102,
        "invoice_no": "SUP-2026-0010",
        "total_amount": 50400.0
    }
}
```

---

## 10. Parties (Suppliers) ⚠️ `🆕 needs routes`

### `GET /parties` 🔐 `🆕`

**Query params:** `?search=abc&type=supplier`

**Response 200:**

```json
{
    "success": true,
    "data": [
        {
            "id": 5,
            "name": "ABC Traders",
            "phone": "9876543210",
            "email": "abc@traders.com",
            "gstin": "33AAAAA0000A1Z5",
            "type": "supplier",
            "balance": -10000.0,
            "created_at": "2025-06-01T00:00:00+00:00"
        }
    ]
}
```

---

### `POST /parties` 🔐 `🆕`

**Body:**

```json
{
    "name": "XYZ Wholesale",
    "phone": "9123456789",
    "email": "xyz@wholesale.com",
    "gstin": "33BBBBB0000B1Z5",
    "type": "supplier",
    "address": "45 Industrial Area, Chennai"
}
```

---

## 11. Expenses ⚠️ `🆕 needs routes`

### `GET /expenses` 🔐 `🆕`

**Query params:** `?category_id=3&from=2026-04-01&to=2026-04-30&per_page=20`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "expenses": {
            "data": [
                {
                    "id": 44,
                    "category_name": "Rent",
                    "amount": 15000.0,
                    "notes": "April rent",
                    "expense_date": "2026-04-01",
                    "created_at": "2026-04-01T00:00:00+00:00"
                }
            ],
            "total": 18
        },
        "total_amount": 32500.0,
        "categories": [
            { "id": 3, "name": "Rent" },
            { "id": 4, "name": "Utilities" }
        ]
    }
}
```

---

### `POST /expenses` 🔐 `🆕`

**Body:**

```json
{
    "category_id": 3,
    "amount": 15000.0,
    "notes": "April rent payment",
    "expense_date": "2026-04-01"
}
```

**Response 200:**

```json
{ "success": true, "message": "Expense recorded.", "data": { "id": 44 } }
```

---

## 12. Cash Book ⚠️ `🆕 needs routes`

### `GET /cash-book` 🔐 `🆕`

**Query params:** `?from=2026-04-01&to=2026-04-30`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "entries": [
            {
                "id": 88,
                "type": "credit",
                "amount": 5000.0,
                "description": "Cash deposit",
                "entry_date": "2026-04-05",
                "created_at": "2026-04-05T09:00:00+00:00"
            }
        ],
        "opening_balance": 10000.0,
        "total_credit": 25000.0,
        "total_debit": 18000.0,
        "closing_balance": 17000.0
    }
}
```

---

### `POST /cash-book` 🔐 `🆕`

**Body:**

```json
{
    "type": "credit",
    "amount": 5000.0,
    "description": "Cash deposit",
    "entry_date": "2026-04-05"
}
```

---

## 13. Reports ⚠️ `🆕 needs routes`

### `GET /reports/sales` 🔐 `🆕`

**Query params:** `?from=2026-04-01&to=2026-04-30&group_by=day`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "summary": {
            "total_orders": 120,
            "total_revenue": 84000.0,
            "total_discount": 2400.0,
            "total_tax": 4000.0,
            "net_revenue": 77600.0
        },
        "chart": [{ "date": "2026-04-01", "orders": 12, "revenue": 8400.0 }]
    }
}
```

---

### `GET /reports/stock` 🔐 `🆕`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "summary": {
            "total_products": 88,
            "out_of_stock": 3,
            "low_stock": 8,
            "total_stock_value": 485000.0
        },
        "products": [
            {
                "id": 12,
                "name": "Basmati Rice 5kg",
                "stock": 48,
                "price": 540.0,
                "stock_value": 25920.0,
                "category": "Grains"
            }
        ]
    }
}
```

---

### `GET /reports/profit-loss` 🔐 `🆕`

**Query params:** `?from=2026-04-01&to=2026-04-30`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "period": { "from": "2026-04-01", "to": "2026-04-30" },
        "revenue": 84000.0,
        "cost_of_goods": 52000.0,
        "gross_profit": 32000.0,
        "total_expenses": 18000.0,
        "net_profit": 14000.0,
        "gross_margin_percent": 38.1,
        "net_margin_percent": 16.7
    }
}
```

---

### `GET /reports/gst` 🔐 `🆕`

**Query params:** `?from=2026-04-01&to=2026-04-30`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "period": { "from": "2026-04-01", "to": "2026-04-30" },
        "summary": {
            "total_taxable": 80000.0,
            "total_cgst": 2000.0,
            "total_sgst": 2000.0,
            "total_igst": 0.0,
            "total_gst": 4000.0
        },
        "by_rate": [
            { "rate": 5.0, "taxable": 50000.0, "cgst": 1250.0, "sgst": 1250.0 },
            { "rate": 12.0, "taxable": 30000.0, "cgst": 1800.0, "sgst": 1800.0 }
        ]
    }
}
```

---

## 14. Returns ⚠️ `🆕 needs routes`

### `GET /returns` 🔐 `🆕`

**Query params:** `?status=pending&per_page=20`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "returns": {
            "data": [
                {
                    "id": 33,
                    "order_no": "ORD20260401005",
                    "customer_name": "Ravi Kumar",
                    "reason": "Product damaged",
                    "status": "pending",
                    "refund_amount": 540.0,
                    "created_at": "2026-04-03T14:00:00+00:00"
                }
            ],
            "total": 7
        }
    }
}
```

---

### `PATCH /returns/{id}/approve` 🔐 `🆕`

**Response 200:**

```json
{ "success": true, "message": "Return approved." }
```

---

### `PATCH /returns/{id}/reject` 🔐 `🆕`

**Body:** `{ "reason": "Product not returned within policy window." }`

---

## 15. Customer Dues ⚠️ `🆕 needs routes`

### `GET /customer-dues` 🔐 `🆕`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "customers": [
            {
                "id": 55,
                "name": "Ravi Kumar",
                "phone": "9876543210",
                "balance": -2000.0,
                "last_transaction_at": "2026-04-01T00:00:00+00:00"
            }
        ]
    }
}
```

---

### `POST /customer-dues/{customerId}/payment` 🔐 `🆕`

**Body:**

```json
{
    "amount": 1000.0,
    "payment_method": "cash",
    "notes": "Partial payment"
}
```

---

## 16. Error Responses

All endpoints return consistent error shapes:

**401 Unauthorized:**

```json
{ "message": "Unauthenticated." }
```

**403 Forbidden:**

```json
{
    "success": false,
    "message": "You do not have permission to perform this action."
}
```

**404 Not Found:**

```json
{ "success": false, "message": "Resource not found." }
```

**422 Validation Error:**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "email": ["The email field is required."],
        "password": ["The password must be at least 8 characters."]
    }
}
```

**500 Server Error:**

```json
{
    "success": false,
    "message": "An unexpected error occurred. Please try again."
}
```

---

## 17. Implementation Checklist

### Already in `retaildaddy.php` ✅

- `GET /app/settings`
- `POST /auth/login`
- `POST /auth/forgot-password`
- `POST /auth/reset-password`
- `GET /auth/me`
- `POST /auth/logout`

### Needs new routes + controllers in `retaildaddy.php` 🆕

- `GET /dashboard`
- `GET /pos/products`
- `GET /pos/customer-lookup`
- `POST /pos/order`
- `GET /pos/recent-orders`
- `GET /orders` + `GET /orders/{id}` + `PUT /orders/{id}/status`
- `GET /products`
- `GET /inventory` + `POST /inventory/adjust` + `GET /inventory/{id}/movements`
- `GET /customers` + `GET /customers/{id}`
- `GET /purchases` + `POST /purchases`
- `GET /parties` + `POST /parties`
- `GET /expenses` + `POST /expenses`
- `GET /cash-book` + `POST /cash-book`
- `GET /reports/sales` + `GET /reports/stock` + `GET /reports/profit-loss` + `GET /reports/gst`
- `GET /returns` + `PATCH /returns/{id}/approve` + `PATCH /returns/{id}/reject`
- `GET /customer-dues` + `POST /customer-dues/{id}/payment`

### New RetailDaddy controllers to create

```
app/Http/Controllers/RetailDaddy/
├── DashboardController.php
├── PosProductsController.php      (GET /pos/products)
├── OrderController.php
├── ProductController.php
├── InventoryController.php
├── CustomerController.php
├── PurchaseController.php
├── PartyController.php
├── ExpenseController.php
├── CashBookController.php
├── ReportController.php
├── ReturnController.php
└── CustomerDuesController.php
```
