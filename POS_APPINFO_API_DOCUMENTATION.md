# POS & App Info API Documentation

## Overview

This document covers three API feature sets:

1. **`GET /api/app-info`** — Public endpoint returning app-wide settings.
2. **POS API (`/api/pos/*`)** — Authenticated endpoints for Point-of-Sale operations.
3. **Admin Orders API (`/api/admin/orders/*`)** — Full order management for admin users (list, detail, status update, delete, WhatsApp triggers).

---

## 1. App Info

### `GET /api/app-info`

Returns safe, public-facing settings from the `settings` table. Sensitive keys (Razorpay secret, SMTP credentials, etc.) are never included.

**Authentication:** None (public)

**Response `200 OK`:**

```json
{
    "success": true,
    "data": {
        "site_title": "My Store",
        "app_name": "My App",
        "app_email": "contact@store.com",
        "app_phone": "+919999999999",
        "app_address": "123 Main Street, City",
        "currency_symbol": "₹",
        "tax_percentage": 18.0,
        "min_order_amount": 100.0,
        "delivery_charge": 40.0,
        "free_delivery_above": 500.0,
        "whatsapp_number": "9999999999",
        "order_prefix": "ORD",
        "enable_cod": true,
        "enable_online_payment": true,
        "enable_wallet": false,
        "razorpay_key": "rzp_live_xxxxxxxxxxxx",
        "upi_id": "store@upi",
        "gst_number": "22AAAAA0000A1Z5",
        "gst_registered_name": "My Store Pvt Ltd",
        "app_logo": "https://yourdomain.com/storage/logo.png",
        "favicon": null,
        "timeslot_required": false
    }
}
```

**Returned Fields:**

| Field                   | Type         | Description                                       |
| ----------------------- | ------------ | ------------------------------------------------- |
| `site_title`            | string\|null | Browser/SEO title                                 |
| `app_name`              | string\|null | App display name                                  |
| `app_email`             | string\|null | Store contact email                               |
| `app_phone`             | string\|null | Store contact phone                               |
| `app_address`           | string\|null | Store address                                     |
| `currency_symbol`       | string\|null | e.g. `₹`, `$`                                     |
| `tax_percentage`        | float\|null  | Default tax rate                                  |
| `min_order_amount`      | float\|null  | Minimum cart value to place order                 |
| `delivery_charge`       | float\|null  | Flat delivery fee                                 |
| `free_delivery_above`   | float\|null  | Cart value threshold for free delivery            |
| `whatsapp_number`       | string\|null | WhatsApp contact number                           |
| `order_prefix`          | string\|null | Prefix for order numbers                          |
| `enable_cod`            | boolean      | Cash-on-delivery enabled                          |
| `enable_online_payment` | boolean      | Online payment (Razorpay) enabled                 |
| `enable_wallet`         | boolean      | Wallet payments enabled                           |
| `razorpay_key`          | string\|null | Razorpay publishable key (safe to expose)         |
| `upi_id`                | string\|null | UPI payment ID                                    |
| `gst_number`            | string\|null | GST registration number                           |
| `gst_registered_name`   | string\|null | Legal name for GST                                |
| `app_logo`              | string\|null | Full URL to logo image                            |
| `favicon`               | string\|null | Full URL to favicon                               |
| `timeslot_required`     | boolean      | Whether delivery time slot selection is mandatory |

> **Note:** `app_logo` and `favicon` are resolved to absolute URLs automatically.

---

## 2. POS API

All POS routes require a valid **Sanctum token** (`Authorization: Bearer <token>`).

**Base URL:** `/api/pos`

---

### 2.1 Get Products & Categories

#### `GET /api/pos/products`

Returns all active products and categories for the POS screen.

**Authentication:** Required (`auth:sanctum`)

**Response `200 OK`:**

```json
{
    "success": true,
    "products": [
        {
            "id": 1,
            "name": "Basmati Rice",
            "short_name": "Rice",
            "original_price": 120.0,
            "selling_price": 99.0,
            "stock": 50,
            "image": "https://yourdomain.com/storage/products/rice.jpg",
            "weight": "1000",
            "unit": "gm",
            "tax_rate": 5.0,
            "barcode": "8901234567890",
            "category_id": 3,
            "category_name": "Grains",
            "is_weight_based": false,
            "weight_unit": "kg",
            "price_per_unit": 99.0
        }
    ],
    "categories": [
        {
            "id": 3,
            "name": "Grains",
            "image": "https://yourdomain.com/storage/categories/grains.jpg"
        }
    ]
}
```

---

### 2.2 Customer Lookup

#### `GET /api/pos/customer-lookup`

Searches for an existing customer by phone number.

**Authentication:** Required (`auth:sanctum`)

**Query Parameters:**

| Parameter | Type   | Required | Description                                   |
| --------- | ------ | -------- | --------------------------------------------- |
| `phone`   | string | ✅       | Customer phone number (min: 6, max: 20 chars) |

**Response — Customer Found `200 OK`:**

```json
{
    "success": true,
    "found": true,
    "user": {
        "id": 42,
        "name": "John Doe",
        "phone": "9999999999",
        "country_code": "+91",
        "email": "john@example.com"
    }
}
```

**Response — Not Found `200 OK`:**

```json
{
    "success": true,
    "found": false,
    "user": null
}
```

**Error Responses:**

| Code  | Reason                             |
| ----- | ---------------------------------- |
| `422` | `phone` field missing or too short |
| `401` | Unauthenticated                    |

---

### 2.3 Place POS Order

#### `POST /api/pos/order`

Places a POS order. If `customer_phone` is provided and the customer does not exist, a walk-in customer record is automatically created. Stock is decremented for non-weight-based products.

**Authentication:** Required (`auth:sanctum`)

**Request Body (JSON):**

| Field                | Type    | Required | Validation                     | Description                                   |
| -------------------- | ------- | -------- | ------------------------------ | --------------------------------------------- |
| `items`              | array   | ✅       | min 1 element                  | Line items                                    |
| `items[].product_id` | integer | ✅       | must exist in `product` table  | Product ID                                    |
| `items[].quantity`   | numeric | ✅       | min 0.001                      | Quantity (supports decimals for weight-based) |
| `items[].price`      | numeric | ✅       | min 0                          | Unit selling price at time of sale            |
| `payment_method`     | string  | ✅       | `cash`, `upi`, `card`, `other` | How the customer paid                         |
| `discount_amount`    | numeric | ❌       | min 0, default `0`             | Flat discount applied to the order            |
| `customer_name`      | string  | ❌       | max 100                        | Walk-in customer name                         |
| `customer_phone`     | string  | ❌       | max 20                         | Customer phone; triggers lookup / auto-create |

**Example Request:**

```json
{
    "items": [
        { "product_id": 1, "quantity": 2, "price": 99.0 },
        { "product_id": 5, "quantity": 0.5, "price": 200.0 }
    ],
    "payment_method": "cash",
    "discount_amount": 20.0,
    "customer_name": "John Doe",
    "customer_phone": "9999999999"
}
```

**Response `200 OK`:**

```json
{
    "success": true,
    "message": "Order placed successfully.",
    "data": {
        "order_no": "POS20260308AB1C2D",
        "subtotal": 298.0,
        "discount_amount": 20.0,
        "total_amount": 278.0,
        "payment_method": "cash",
        "customer_name": "John Doe",
        "customer_phone": "9999999999",
        "created_at": "08 Mar 2026, 02:30 PM",
        "items": [
            { "name": "Basmati Rice", "qty": 2, "price": 99.0, "total": 198.0 },
            {
                "name": "Cooking Oil",
                "qty": 0.5,
                "price": 200.0,
                "total": 100.0
            }
        ]
    }
}
```

**Error Responses:**

| Code  | Reason                                                                     |
| ----- | -------------------------------------------------------------------------- |
| `401` | Unauthenticated                                                            |
| `422` | Validation failure (missing fields, product not found, insufficient stock) |
| `500` | Unexpected server error (order is rolled back)                             |

**`422` — Insufficient Stock:**

```json
{
    "success": false,
    "message": "Insufficient stock for \"Basmati Rice\". Available: 3."
}
```

**`422` — Validation Error:**

```json
{
    "message": "The items field is required.",
    "errors": {
        "items": ["The items field is required."]
    }
}
```

---

### 2.4 Recent POS Orders

#### `GET /api/pos/recent-orders`

Returns paginated POS orders (newest first) with optional search and status filter.

**Authentication:** Required (`auth:sanctum`)

**Query Parameters:**

| Parameter  | Type    | Default | Description                             |
| ---------- | ------- | ------- | --------------------------------------- |
| `per_page` | integer | `15`    | Results per page (max 100)              |
| `page`     | integer | `1`     | Page number                             |
| `search`   | string  | —       | Searches order_no, customer name, phone |
| `status`   | string  | —       | e.g. `COMPLETED`, `CANCELLED`           |

**Response `200 OK`:**

```json
{
    "success": true,
    "data": {
        "current_page": 1,
        "data": [
            {
                "id": 101,
                "order_no": "POS20260308AB1C2D",
                "total_amount": "278.00",
                "discount_amount": "20.00",
                "payment_method": "cash",
                "payment_status": "paid",
                "pos_customer_name": "John Doe",
                "guest_phone": "9999999999",
                "status": "COMPLETED",
                "created_at": "2026-03-08T14:30:00.000000Z"
            }
        ],
        "per_page": 15,
        "total": 120,
        "last_page": 8,
        "next_page_url": "https://yourdomain.com/api/pos/recent-orders?page=2",
        "prev_page_url": null
    }
}
```

---

## Error Reference

| HTTP Code | Meaning                                                     |
| --------- | ----------------------------------------------------------- |
| `200`     | Success                                                     |
| `401`     | Unauthenticated — missing or invalid Bearer token           |
| `422`     | Unprocessable — validation failed or business rule violated |
| `500`     | Server error — check logs                                   |

---

## Notes

- POS orders are stored with `source = 'pos'` and `status = 'COMPLETED'` immediately.
- No delivery address or time slot is required for POS orders.
- If `customer_phone` is omitted, the order is created as a fully anonymous walk-in sale (`user_id = null`).
- Weight-based products (`is_weight_based = true`) do not have stock decremented.
- The `razorpay_secret` key is **never** returned by `/api/app-info`.

---

## 3. Admin Orders API

All routes require a valid **Sanctum token** (`Authorization: Bearer <token>`) **and** the authenticated user must have `role = admin`.

**Base URL:** `/api/admin/orders`

### Quick Reference

| Method   | Endpoint                                         | Description                         |
| -------- | ------------------------------------------------ | ----------------------------------- |
| `GET`    | `/api/admin/orders`                              | List orders (search, filter, paged) |
| `GET`    | `/api/admin/orders/{id}`                         | Full order detail                   |
| `PUT`    | `/api/admin/orders/{id}/status`                  | Update order status                 |
| `DELETE` | `/api/admin/orders/{id}`                         | Delete an order                     |
| `POST`   | `/api/admin/orders/{id}/notify-picked-up`        | WhatsApp: order picked up           |
| `POST`   | `/api/admin/orders/{id}/notify-arriving-early`   | WhatsApp: arriving early            |
| `POST`   | `/api/admin/orders/{id}/notify-delivery-delayed` | WhatsApp: delivery delayed          |
| `POST`   | `/api/admin/orders/{id}/notify-cod-to-prepaid`   | WhatsApp: COD to prepaid link       |

---

### 3.1 List Orders

#### `GET /api/admin/orders`

Returns a paginated list of all orders with customer info, time slot, and summary stats.

**Query Parameters:**

| Parameter  | Type    | Default | Description                                                                                             |
| ---------- | ------- | ------- | ------------------------------------------------------------------------------------------------------- |
| `search`   | string  | —       | Searches order_no, customer name, email, phone                                                          |
| `status`   | string  | —       | `NEW` \| `CONFIRMED` \| `PROCESSING` \| `OUT_FOR_DELIVERY` \| `DELIVERED` \| `COMPLETED` \| `CANCELLED` |
| `source`   | string  | —       | `pos` \| `app`                                                                                          |
| `sort`     | string  | `id`    | `id` \| `order_no` \| `total_amount` \| `created_at`                                                    |
| `order`    | string  | `desc`  | `asc` \| `desc`                                                                                         |
| `per_page` | integer | `15`    | Max 100                                                                                                 |
| `page`     | integer | `1`     | Page number                                                                                             |

**Response `200 OK`:**

```json
{
    "success": true,
    "stats": {
        "total": 320,
        "new": 5,
        "confirmed": 12,
        "processing": 8,
        "out_for_delivery": 3,
        "delivered": 150,
        "completed": 130,
        "cancelled": 12
    },
    "orders": {
        "current_page": 1,
        "data": [
            {
                "id": 101,
                "order_no": "ORD20260308XXXX",
                "total_amount": "499.00",
                "delivery_charge": "40.00",
                "discount_amount": "0.00",
                "payment_method": "cod",
                "payment_status": "pending",
                "status": "NEW",
                "source": "app",
                "guest_phone": null,
                "pos_customer_name": null,
                "created_at": "2026-03-08T10:00:00.000000Z",
                "user_name": "Jane Doe",
                "user_email": "jane@example.com",
                "user_phone": "9876543210",
                "time_slot": "10:00 AM - 12:00 PM"
            }
        ],
        "per_page": 15,
        "total": 320,
        "last_page": 22
    }
}
```

---

### 3.2 Order Detail

#### `GET /api/admin/orders/{id}`

Returns complete order data including delivery address, all line items with product images, variant labels, deal breakdown (paid qty / free qty), and tax info.

**Response `200 OK`:**

```json
{
    "success": true,
    "data": {
        "id": 101,
        "order_no": "ORD20260308XXXX",
        "status": "NEW",
        "payment_method": "cod",
        "payment_status": "pending",
        "total_amount": "499.00",
        "delivery_charge": "40.00",
        "discount_amount": "0.00",
        "source": "app",
        "user_name": "Jane Doe",
        "user_email": "jane@example.com",
        "user_phone": "9876543210",
        "time_slot": "10:00 AM - 12:00 PM",
        "address": {
            "full_address": "123 Park Street",
            "city": "Mumbai",
            "pincode": "400001",
            "state": "Maharashtra",
            "landmark": "Near Metro",
            "address_type": "home"
        },
        "items": [
            {
                "id": 501,
                "product_id": 1,
                "product_name": "Basmati Rice",
                "product_image": "https://yourdomain.com/storage/products/rice.jpg",
                "quantity": 2,
                "price": "99.00",
                "original_price": "120.00",
                "tax_rate": "5.00",
                "tax_amount": "9.43",
                "paid_qty": 2,
                "free_qty": 0,
                "deal_id": null,
                "deal_type": null,
                "deal_title": null,
                "variant_id": null,
                "variant_label": null,
                "variant_sku": null,
                "variant_image": null
            }
        ]
    }
}
```

**Errors:**

| Code  | Reason          |
| ----- | --------------- |
| `404` | Order not found |
| `401` | Unauthenticated |
| `403` | Not an admin    |

---

### 3.3 Update Order Status

#### `PUT /api/admin/orders/{id}/status`

Updates the order status. Automatically fires an FCM push notification and a WhatsApp message to the customer when the status changes.

**Request Body:**

```json
{ "status": "OUT_FOR_DELIVERY" }
```

| Field    | Type   | Required | Allowed values                                                                              |
| -------- | ------ | -------- | ------------------------------------------------------------------------------------------- |
| `status` | string | ✅       | `NEW`, `CONFIRMED`, `PROCESSING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `COMPLETED`, `CANCELLED` |

**Response `200 OK`:**

```json
{
    "success": true,
    "message": "Order status updated successfully.",
    "data": {
        "id": 101,
        "status": "OUT_FOR_DELIVERY"
    }
}
```

**Errors:**

| Code  | Reason                    |
| ----- | ------------------------- |
| `404` | Order not found           |
| `422` | Invalid or missing status |
| `401` | Unauthenticated           |
| `403` | Not an admin              |

---

### 3.4 Delete Order

#### `DELETE /api/admin/orders/{id}`

Permanently deletes an order record.

**Response `200 OK`:**

```json
{ "success": true, "message": "Order deleted successfully." }
```

**Errors:**

| Code  | Reason          |
| ----- | --------------- |
| `404` | Order not found |
| `401` | Unauthenticated |
| `403` | Not an admin    |

---

### 3.5 WhatsApp Manual Notification Triggers

All four trigger endpoints return the same response shape:

```json
{ "success": true,  "message": "WhatsApp message sent successfully." }
{ "success": false, "message": "No phone number found for this order." }
```

#### `POST /api/admin/orders/{id}/notify-picked-up`

Sends a "order picked up" WhatsApp message. No request body required.

---

#### `POST /api/admin/orders/{id}/notify-arriving-early`

**Body:**

```json
{ "eta": "10 mins" }
```

| Field | Type   | Required | Description            |
| ----- | ------ | -------- | ---------------------- |
| `eta` | string | ❌       | Estimated arrival time |

---

#### `POST /api/admin/orders/{id}/notify-delivery-delayed`

**Body:**

```json
{ "reason": "Heavy traffic on highway" }
```

| Field    | Type   | Required | Description  |
| -------- | ------ | -------- | ------------ |
| `reason` | string | ❌       | Delay reason |

---

#### `POST /api/admin/orders/{id}/notify-cod-to-prepaid`

**Body:**

```json
{ "payment_link": "https://rzp.io/l/xxxxx" }
```

| Field          | Type   | Required | Description                   |
| -------------- | ------ | -------- | ----------------------------- |
| `payment_link` | string | ✅       | Valid URL for prepaid payment |
