# MDaddy Flutter App — Full API Reference

**Base URL:** `https://yourdomain.com/mdaddy/v1`  
**Content-Type:** `application/json`  
**Accept:** `application/json`

---

## Authentication

All endpoints **except `POST /auth/login`** require a Bearer token in the header:

```
Authorization: Bearer <token>
```

### Response envelope (all endpoints)

```json
// Success (list)
{ "success": true, "data": [...], "meta": { "current_page": 1, "last_page": 5, "per_page": 20, "total": 98 } }

// Success (single item / action)
{ "success": true, "data": { ... } }
{ "success": true, "message": "Action completed" }

// Error
{ "success": false, "message": "Error description" }

// Validation error — HTTP 422
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "field_name": ["The field name field is required."],
        "another_field": ["The selected another field is invalid."]
    }
}
```

> **Validation errors** always return HTTP `422`. The `errors` object maps each invalid field name to an array of human-readable error strings. Multiple rules can fail for the same field, producing multiple strings in the array.

---

## Table of Contents

1. [Auth](#1-auth)
2. [Dashboard](#2-dashboard)
3. [POS](#3-pos)
    - 3.1 [Get POS products](#31-get-pos-products)
    - 3.2 [Customer lookup by phone](#32-customer-lookup-by-phone)
    - 3.3 [Place POS order](#33-place-pos-order)
    - 3.4 [Recent POS orders](#34-recent-pos-orders)
    - 3.5 [Get POS order detail](#35-get-pos-order-detail)
    - 3.6 [Update order status](#36-update-order-status)
    - 3.7 [List all orders](#37-list-all-orders)
    - 3.8 [Process order return](#38-process-order-return)
    - 3.9 [Process order refund](#39-process-order-refund)
    - 3.10 [Create Razorpay order for POS](#310-create-razorpay-order-for-pos)
    - 3.11 [Verify Razorpay payment for POS](#311-verify-razorpay-payment-for-pos)
    - 3.12 [Get product variants for POS](#312-get-product-variants-for-pos)
4. [Inventory — Products](#4-inventory--products)
    - 4.1 [Get all products (no pagination)](#41-get-all-products-no-pagination)
    - 4.2 [Search products](#42-search-products)
    - 4.3 [List product attributes](#43-list-product-attributes)
    - 4.4 [Create product attribute](#44-create-product-attribute)
    - 4.5 [Update product attribute](#45-update-product-attribute)
    - 4.6 [Delete product attribute](#46-delete-product-attribute)
5. [Inventory — Stock Adjustment](#5-inventory--stock-adjustment)
6. [Inventory — Stock Movements](#6-inventory--stock-movements)
7. [Inventory — Categories](#7-inventory--categories)
    - 7.1 [Get categories & subcategories](#71-get-categories--subcategories)
    - 7.2–7.5 [Category CRUD & Image](#72-create-category)
    - 7.6–7.10 [Subcategory CRUD & Image](#76-list-subcategories)
8. [Brands](#8-brands)
9. [Expenses](#9-expenses)
10. [Expense Categories](#10-expense-categories)
11. [Parties (Suppliers / Customers)](#11-parties-suppliers--customers)
    - 11.7 [Get Party Purchases](#117-get-party-purchases)
12. [Store Settings](#12-store-settings)
13. [Purchases](#13-purchases)
14. [Purchase Returns](#14-purchase-returns)
15. [Customer Dues](#15-customer-dues)
16. [GST Rates](#16-gst-rates)
17. [Reports](#17-reports)

---

## 1. Auth

### 1.1 Login

**`POST /auth/login`** — Public (no token required)

#### Body parameters

| Field         | Type   | Required | Description                   |
| ------------- | ------ | -------- | ----------------------------- |
| `employee_id` | string | ✅       | Staff employee ID (not email) |
| `password`    | string | ✅       | Account password              |

#### Sample request

```json
{
    "employee_id": "EMP001",
    "password": "secret123"
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Login successful.",
    "token": "3|aBcDeFgHiJkLmNoPqRsTuVwXyZ1234567890",
    "token_type": "Bearer",
    "is_subscribed": true,
    "subscription": {
        "status": "active",
        "plan": "Pro",
        "expires_at": "2026-12-31",
        "is_lifetime": false,
        "days_left": 275
    },
    "user": {
        "id": 5,
        "name": "Rahul Sharma",
        "email": "rahul@store.com",
        "phone": "9876543210",
        "role": "staff",
        "employee_id": "EMP001",
        "is_super_admin": false
    }
}
```

#### Error responses

| HTTP | Condition           |
| ---- | ------------------- |
| 422  | Wrong credentials   |
| 403  | Account deactivated |

---

### 1.2 Logout

**`POST /auth/logout`** — 🔒 Protected

Revokes the current device token.

#### Sample response — 200 OK

```json
{ "success": true, "message": "Logged out successfully." }
```

---

### 1.3 Get current user

**`GET /auth/me`** — 🔒 Protected

#### Sample response — 200 OK

```json
{
    "success": true,
    "user": {
        "id": 5,
        "name": "Rahul Sharma",
        "email": "rahul@store.com",
        "phone": "9876543210",
        "role": "staff",
        "employee_id": "EMP001",
        "is_super_admin": false
    }
}
```

---

## 2. Dashboard

### 2.1 Summary stats

**`GET /dashboard`** — 🔒 Protected

Returns today's sales summary and key metrics.

#### Sample response — 200 OK

```json
{
    "success": true,
    "today_orders": 12,
    "today_revenue": 4850.0,
    "pending_orders": 3,
    "low_stock_products": 5
}
```

---

## 3. POS

### 3.1 Get products for POS screen

**`GET /pos/products`** — 🔒 Protected

Returns all active products with variants and category list.

#### Sample response — 200 OK

```json
{
    "success": true,
    "products": [
        {
            "id": 12,
            "name": "Classic White Tee",
            "short_name": "White T-Shirt",
            "original_price": 599.0,
            "selling_price": 499.0,
            "stock": 0,
            "image": "https://yourdomain.com/storage/products/tee.jpg",
            "weight": 200,
            "unit": "g",
            "tax_rate": 5.0,
            "barcode": "TSHIRT001",
            "category_id": 3,
            "category_name": "Apparel",
            "is_weight_based": false,
            "weight_unit": "kg",
            "price_per_unit": 499.0,
            "variants": [
                {
                    "id": 7,
                    "sku": "TEE-WHT-M",
                    "price": 499.0,
                    "sale_price": null,
                    "stock": 15,
                    "image": null,
                    "attributes": [
                        { "name": "Color", "value": "White" },
                        { "name": "Size", "value": "M" }
                    ]
                }
            ]
        }
    ],
    "categories": [{ "id": 3, "name": "Apparel", "image": null }]
}
```

---

### 3.2 Customer lookup by phone

**`GET /pos/customer-lookup?phone=9876543210`** — 🔒 Protected

#### Query parameters

| Param   | Type   | Required | Description           |
| ------- | ------ | -------- | --------------------- |
| `phone` | string | ✅       | Customer phone number |

#### Sample response — found

```json
{
    "success": true,
    "found": true,
    "user": {
        "id": 42,
        "name": "Priya Mehta",
        "phone": "9876543210",
        "country_code": "91",
        "email": "priya@example.com"
    }
}
```

#### Sample response — not found

```json
{ "success": true, "found": false, "user": null }
```

#### Error responses

| HTTP | Condition                    |
| ---- | ---------------------------- |
| 422  | `phone` missing or too short |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "phone": ["The phone field is required."]
    }
}
```

---

### 3.3 Place POS order

**`POST /pos/order`** — 🔒 Protected

Validates stock, creates order, decrements stock, and sends WhatsApp receipt.

#### Body parameters

| Field | Type | Required | Description |
| Field | Type | Required | Description |
| -------------------- | ------- | -------- | --------------------------------------- |
| `items` | array | ✅ | Array of order items (min 1) |
| `items[].product_id` | integer | ✅ | Product ID (must exist) |
| `items[].variant_id` | integer | ❌ | Variant ID (if applicable, must exist) |
| `items[].quantity` | number | ✅ | Qty (decimals allowed for weight-based) |
| `items[].price` | number | ✅ | Selling price per unit (min 0) |
| `payment_method` | string | ✅ | `cash`, `upi`, `card`, or `other` |
| `discount_amount` | number | ❌ | Flat discount from total (default `0`) |
| `amount_paid` | number | ❌ | Amount paid now (default `0`) |
| `customer_name` | string | ❌ | Customer name (max 100) |
| `customer_phone` | string | ❌ | Customer phone (max 20) |

#### Sample request

```json
{
    "items": [
        { "product_id": 12, "variant_id": 7, "quantity": 2, "price": 499.0 },
        { "product_id": 5, "variant_id": null, "quantity": 1.5, "price": 60.0 }
    ],
    "payment_method": "upi",
    "discount_amount": 50.0,
    "customer_name": "Priya Mehta",
    "customer_phone": "9876543210"
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Order placed successfully.",
    "data": {
        "order_no": "POS20260330A1B2C3",
        "subtotal": 1088.0,
        "discount_amount": 50.0,
        "total_amount": 1038.0,
        "payment_method": "upi",
        "customer_name": "Priya Mehta",
        "customer_phone": "9876543210",
        "created_at": "30 Mar 2026, 02:45 PM",
        "items": [
            {
                "name": "Classic White Tee",
                "qty": 2,
                "price": 499.0,
                "total": 998.0
            },
            {
                "name": "Fresh Tomatoes",
                "qty": 1.5,
                "price": 60.0,
                "total": 90.0
            }
        ]
    }
}
```

#### Error responses

| HTTP | Condition                                               |
| ---- | ------------------------------------------------------- |
| 422  | Validation failed (missing/invalid fields)              |
| 422  | Product not found, variant inactive, insufficient stock |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "items": ["The items field is required."],
        "payment_method": ["The selected payment method is invalid."]
    }
}
```

---

### 3.4 Recent POS orders

**`GET /pos/recent-orders`** — 🔒 Protected

Returns the last 20 POS orders with items.

#### Sample response — 200 OK

```json
{
    "success": true,
    "orders": [
        {
            "id": 201,
            "order_no": "POS20260330A1B2C3",
            "customer_name": "Priya Mehta",
            "customer_phone": "9876543210",
            "total_amount": 1038.0,
            "payment_method": "upi",
            "status": "COMPLETED",
            "created_at": "2026-03-30T14:45:00.000000Z",
            "items": [
                {
                    "product_id": 12,
                    "product_name": "Classic White Tee",
                    "quantity": 2,
                    "price": 499.0
                }
            ]
        }
    ]
}
```

---

### 3.5 Get POS order detail

**`GET /pos/orders/{id}`** — 🔒 Protected

Returns the full detail of a single POS order including all line items, customer info, and payment summary.

#### Path parameters

| Param | Type    | Description |
| ----- | ------- | ----------- |
| `id`  | integer | Order ID    |

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "id": 201,
        "order_no": "POS20260330A1B2C3",
        "status": "COMPLETED",
        "payment_method": "upi",
        "payment_status": "paid",
        "customer": {
            "id": 45,
            "name": "Priya Mehta",
            "phone": "9876543210",
            "email": null
        },
        "totals": {
            "subtotal": 998.0,
            "discount_amount": 50.0,
            "delivery_charge": 0.0,
            "total_amount": 948.0,
            "amount_paid": 948.0,
            "balance_due": 0.0
        },
        "items": [
            {
                "id": 501,
                "product_id": 12,
                "product_name": "Classic White Tee",
                "product_image": "https://cdn.example.com/products/tee.jpg",
                "variant_id": null,
                "variant_sku": null,
                "variant_image": null,
                "unit": "pcs",
                "is_weight_based": false,
                "weight_unit": null,
                "quantity": 2.0,
                "price": 499.0,
                "original_price": 499.0,
                "tax_rate": 5.0,
                "tax_amount": 47.52,
                "subtotal": 998.0
            }
        ],
        "created_at": "2026-03-30T14:45:00.000000Z"
    }
}
```

#### Error responses

| HTTP | Condition       |
| ---- | --------------- |
| 404  | Order not found |

---

### 3.6 Update order status

**`PUT /pos/orders/{id}/status`** — 🔒 Protected

Updates the status of a POS order. Sends an FCM push notification and WhatsApp message to the customer if the status changes.

#### Path parameters

| Param | Type    | Description |
| ----- | ------- | ----------- |
| `id`  | integer | Order ID    |

#### Body parameters

| Field    | Type   | Required | Description                                                                                         |
| -------- | ------ | -------- | --------------------------------------------------------------------------------------------------- |
| `status` | string | ✅       | One of: `NEW`, `CONFIRMED`, `PROCESSING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `COMPLETED`, `CANCELLED` |

#### Sample request

```json
{ "status": "COMPLETED" }
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Order status updated successfully.",
    "data": {
        "id": 201,
        "order_no": "POS20260330A1B2C3",
        "status": "COMPLETED"
    }
}
```

#### Error responses

| HTTP | Condition                   |
| ---- | --------------------------- |
| 404  | Order not found             |
| 422  | Invalid or missing `status` |

---

### 3.7 List all orders

**`GET /pos/orders`** — 🔒 Protected

Paginated list of **all orders** (POS + online) with search, date range, and status filters.

#### Query parameters

| Param      | Type                | Description                                                                                    |
| ---------- | ------------------- | ---------------------------------------------------------------------------------------------- |
| `search`   | string              | Match by `order_no` or numeric order `id`                                                      |
| `from`     | date (`YYYY-MM-DD`) | Filter orders created on or after this date                                                    |
| `to`       | date (`YYYY-MM-DD`) | Filter orders created on or before this date                                                   |
| `status`   | string              | `NEW`, `CONFIRMED`, `PROCESSING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `COMPLETED`, or `CANCELLED` |
| `source`   | string              | `pos` or `online` — omit to return all                                                         |
| `per_page` | integer             | Results per page (default `20`, max `100`)                                                     |
| `page`     | integer             | Page number (default `1`)                                                                      |

#### Sample requests

```
GET /pos/orders?source=pos&from=2026-03-01&to=2026-03-31
GET /pos/orders?search=POS20260330
GET /pos/orders?search=201
GET /pos/orders?status=COMPLETED&per_page=50
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 201,
            "order_no": "POS20260330A1B2C3",
            "status": "COMPLETED",
            "source": "pos",
            "payment_method": "upi",
            "payment_status": "paid",
            "total_amount": 948.0,
            "discount_amount": 50.0,
            "amount_paid": 948.0,
            "balance_due": 0.0,
            "customer": {
                "id": 45,
                "name": "Priya Mehta",
                "phone": "9876543210"
            },
            "created_at": "2026-03-30T14:45:00.000000Z"
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 5,
        "per_page": 20,
        "total": 98
    }
}
```

---

### 3.8 Process order return

**`POST /pos/orders/{id}/return`** — 🔒 Protected

Creates a return request for an order (partial or full). Validates that items exist in the order, increases stock back, and creates a return record for approval.

#### Path parameters

| Param | Type    | Description |
| ----- | ------- | ----------- |
| `id`  | integer | Order ID    |

#### Body parameters

| Field                   | Type    | Required | Description                           |
| ----------------------- | ------- | -------- | ------------------------------------- |
| `items`                 | array   | ✅       | Array of items to return (min 1)      |
| `items[].order_item_id` | integer | ✅       | ID of the original order item         |
| `items[].quantity`      | number  | ✅       | Quantity to return (decimals allowed) |
| `items[].reason`        | string  | ✅       | Reason for return (max 255 chars)     |
| `items[].note`          | string  | ❌       | Additional notes (max 500 chars)      |
| `overall_note`          | string  | ❌       | Overall return notes (max 500 chars)  |

#### Sample request

```json
{
    "items": [
        {
            "order_item_id": 123,
            "quantity": 2.5,
            "reason": "Damaged packaging",
            "note": "Box was crushed during delivery"
        }
    ],
    "overall_note": "Customer reported damaged items"
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Return request submitted successfully",
    "data": {
        "return_id": 45
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 404  | Order or order item not found       |
| 400  | Order cannot be returned            |
| 422  | Validation failed (missing/invalid) |

---

### 3.9 Process order refund

**`POST /pos/orders/{id}/refund`** — 🔒 Protected

Processes refund for an approved return. Supports multiple refund methods including Razorpay for automatic refunds.

#### Path parameters

| Param | Type    | Description |
| ----- | ------- | ----------- |
| `id`  | integer | Order ID    |

#### Body parameters

| Field           | Type    | Required | Description                                                                 |
| --------------- | ------- | -------- | --------------------------------------------------------------------------- |
| `return_id`     | integer | ✅       | ID of the return record                                                     |
| `refund_amount` | number  | ✅       | Amount to refund (min 0.01)                                                 |
| `refund_method` | string  | ✅       | `cash`, `upi`, `card`, `bank_transfer`, `razorpay`, `wallet`, or `original` |

#### Sample request

```json
{
    "return_id": 45,
    "refund_amount": 1250.0,
    "refund_method": "razorpay"
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Refund processed successfully"
}
```

#### Error responses

| HTTP | Condition                                |
| ---- | ---------------------------------------- |
| 404  | Order or return not found                |
| 400  | Return not approved or already processed |
| 422  | Validation failed (missing/invalid)      |

---

### 3.10 Create Razorpay order for POS

**`POST /pos/razorpay/create-order`** — 🔒 Protected

Creates a Razorpay order for payment of an existing POS order's balance due. Returns order details for the mobile app to display the payment screen.

#### Body parameters

| Field      | Type    | Required | Description                    |
| ---------- | ------- | -------- | ------------------------------ |
| `order_id` | integer | ✅       | ID of the POS order to pay for |

#### Sample request

```json
{
    "order_id": 201
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "razorpay_order_id": "order_K9qZv8H8Vz8Jz",
        "razorpay_key": "rzp_test_abc123def456",
        "amount": 948.0,
        "currency": "INR",
        "order_no": "POS20260330A1B2C3"
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 400  | Order already paid                  |
| 422  | Validation failed (missing/invalid) |
| 500  | Razorpay not configured             |

---

### 3.11 Verify Razorpay payment for POS

**`POST /pos/razorpay/verify-payment`** — 🔒 Protected

Verifies Razorpay payment signature and updates the POS order payment status. Call this after the mobile app completes the payment flow.

#### Body parameters

| Field                 | Type    | Required | Description              |
| --------------------- | ------- | -------- | ------------------------ |
| `order_id`            | integer | ✅       | ID of the POS order      |
| `razorpay_payment_id` | string  | ✅       | Payment ID from Razorpay |
| `razorpay_order_id`   | string  | ✅       | Order ID from Razorpay   |
| `razorpay_signature`  | string  | ✅       | Signature from Razorpay  |

#### Sample request

```json
{
    "order_id": 201,
    "razorpay_payment_id": "pay_K9qZv8H8Vz8Jz",
    "razorpay_order_id": "order_K9qZv8H8Vz8Jz",
    "razorpay_signature": "abc123def456..."
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Payment verified successfully"
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 400  | Payment verification failed         |
| 422  | Validation failed (missing/invalid) |
| 500  | Razorpay configuration error        |

---

### 3.12 List product attributes

**`GET /pos/attributes`** — 🔒 Protected

Returns all product attributes with their values for managing product variants.

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "name": "Color",
            "type": "color",
            "values": [
                {
                    "id": 1,
                    "value": "Red",
                    "color_code": "#FF0000"
                },
                {
                    "id": 2,
                    "value": "Blue",
                    "color_code": "#0000FF"
                }
            ]
        },
        {
            "id": 2,
            "name": "Size",
            "type": "select",
            "values": [
                {
                    "id": 3,
                    "value": "Small",
                    "color_code": null
                },
                {
                    "id": 4,
                    "value": "Medium",
                    "color_code": null
                }
            ]
        }
    ]
}
```

---

### 3.12 Get product variants for POS

**`GET /pos/products/{productId}/variants`** — 🔒 Protected

Returns detailed variant information for a product when selected in the POS interface. This endpoint is called when a user clicks on a variant-based product in POS to display available variants for selection.

#### Path parameters

| Param       | Type    | Description |
| ----------- | ------- | ----------- |
| `productId` | integer | Product ID  |

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "product": {
            "id": 12,
            "name": "Classic White Tee",
            "image": "https://yourdomain.com/storage/products/tee.jpg",
            "has_variants": true
        },
        "variants": [
            {
                "id": 1,
                "sku": "TEE-WHT-S",
                "price": 499.0,
                "sale_price": null,
                "stock": 10,
                "image": "https://yourdomain.com/storage/variants/tee-white-s.jpg",
                "shipping_weight_grams": 200,
                "attributes": [
                    {
                        "name": "Color",
                        "value": "White",
                        "color_code": "#FFFFFF"
                    },
                    { "name": "Size", "value": "Small", "color_code": null }
                ],
                "images": [
                    {
                        "id": 1,
                        "url": "https://yourdomain.com/storage/variants/tee-white-s-1.jpg",
                        "sort_order": 0
                    }
                ]
            },
            {
                "id": 2,
                "sku": "TEE-WHT-M",
                "price": 499.0,
                "sale_price": null,
                "stock": 15,
                "image": "https://yourdomain.com/storage/variants/tee-white-m.jpg",
                "shipping_weight_grams": 200,
                "attributes": [
                    {
                        "name": "Color",
                        "value": "White",
                        "color_code": "#FFFFFF"
                    },
                    { "name": "Size", "value": "Medium", "color_code": null }
                ],
                "images": []
            }
        ]
    }
}
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Product not found |

---

### 3.12 Get product variants for POS

**`GET /pos/products/{productId}/variants`** — 🔒 Protected

Returns detailed variant information for a product when selected in the POS interface. This endpoint is called when a user clicks on a variant-based product in POS to display available variants for selection.

#### Path parameters

| Param       | Type    | Description |
| ----------- | ------- | ----------- |
| `productId` | integer | Product ID  |

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "product": {
            "id": 12,
            "name": "Classic White Tee",
            "image": "https://yourdomain.com/storage/products/tee.jpg",
            "has_variants": true
        },
        "variants": [
            {
                "id": 1,
                "sku": "TEE-WHT-S",
                "price": 499.0,
                "sale_price": null,
                "stock": 10,
                "image": "https://yourdomain.com/storage/variants/tee-white-s.jpg",
                "shipping_weight_grams": 200,
                "attributes": [
                    {
                        "name": "Color",
                        "value": "White",
                        "color_code": "#FFFFFF"
                    },
                    { "name": "Size", "value": "Small", "color_code": null }
                ],
                "images": [
                    {
                        "id": 1,
                        "url": "https://yourdomain.com/storage/variants/tee-white-s-1.jpg",
                        "sort_order": 0
                    }
                ]
            },
            {
                "id": 2,
                "sku": "TEE-WHT-M",
                "price": 499.0,
                "sale_price": null,
                "stock": 15,
                "image": "https://yourdomain.com/storage/variants/tee-white-m.jpg",
                "shipping_weight_grams": 200,
                "attributes": [
                    {
                        "name": "Color",
                        "value": "White",
                        "color_code": "#FFFFFF"
                    },
                    { "name": "Size", "value": "Medium", "color_code": null }
                ],
                "images": []
            }
        ]
    }
}
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Product not found |

---

## 4. Inventory — Products

### 4.1 Get all products (no pagination)

**`GET /inventory/products/all`** — 🔒 Protected

Returns the **full product list in a single response** — no pagination. Ideal for offline sync, POS dropdowns, or small-to-medium catalogues. Supports the same filters as the paginated endpoint.

#### Query parameters

| Param         | Type    | Description                            |
| ------------- | ------- | -------------------------------------- |
| `search`      | string  | Search by name, short name, or barcode |
| `category_id` | integer | Filter by category                     |
| `status`      | integer | `1` = active, `0` = inactive           |

#### Sample request

```
GET /inventory/products/all?status=1
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 12,
            "name": "Classic White Tee",
            "short_name": "White T-Shirt",
            "barcode": "TSHIRT001",
            "original_price": 599.0,
            "selling_price": 499.0,
            "stock": 0,
            "image": "https://yourdomain.com/storage/products/tee.jpg",
            "status": 1,
            "is_weight_based": false,
            "weight_unit": null,
            "price_per_unit": null,
            "brand_id": 2,
            "brand_name": "BasicWear",
            "category_id": 3,
            "category_name": "Apparel",
            "subcategory_id": 8,
            "subcategory_name": "T-Shirts",
            "variant_count": 3,
            "variant_stock": 45,
            "created_at": "2026-01-15T10:00:00.000000Z",
            "updated_at": "2026-03-20T08:30:00.000000Z"
        }
    ],
    "meta": { "total": 72 }
}
```

---

### 3.13 Create product attribute

**`POST /inventory/attributes`** — 🔒 Protected

Creates a new product attribute with its values.

#### Body parameters

| Field                 | Type   | Required | Description                                   |
| --------------------- | ------ | -------- | --------------------------------------------- |
| `name`                | string | ✅       | Attribute name (max 100 chars, unique)        |
| `type`                | string | ✅       | `select`, `color`, or `text`                  |
| `values`              | array  | ✅       | Array of attribute values (min 1)             |
| `values[].value`      | string | ✅       | Value text (max 100 chars)                    |
| `values[].color_code` | string | ❌       | Hex color code (max 10 chars, for color type) |

#### Sample request

```json
{
    "name": "Size",
    "type": "select",
    "values": [
        { "value": "Small" },
        { "value": "Medium" },
        { "value": "Large" }
    ]
}
```

#### Sample response — 201 Created

```json
{
    "success": true,
    "message": "Attribute created successfully",
    "data": {
        "id": 3,
        "name": "Size",
        "type": "select",
        "values": [
            { "id": 5, "value": "Small", "color_code": null },
            { "id": 6, "value": "Medium", "color_code": null },
            { "id": 7, "value": "Large", "color_code": null }
        ]
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 422  | Validation failed (missing/invalid) |

---

### 4.4 Update product attribute

**`PUT /inventory/attributes/{id}`** — 🔒 Protected

Updates an existing product attribute and its values.

#### Path parameters

| Param | Type    | Description  |
| ----- | ------- | ------------ |
| `id`  | integer | Attribute ID |

#### Body parameters

| Field                 | Type    | Required | Description                                   |
| --------------------- | ------- | -------- | --------------------------------------------- |
| `name`                | string  | ✅       | Attribute name (max 100 chars, unique)        |
| `type`                | string  | ✅       | `select`, `color`, or `text`                  |
| `values`              | array   | ✅       | Array of attribute values (min 1)             |
| `values[].id`         | integer | ❌       | Existing value ID (omit for new values)       |
| `values[].value`      | string  | ✅       | Value text (max 100 chars)                    |
| `values[].color_code` | string  | ❌       | Hex color code (max 10 chars, for color type) |

#### Sample request

```json
{
    "name": "Size",
    "type": "select",
    "values": [
        { "id": 5, "value": "Small" },
        { "id": 6, "value": "Medium" },
        { "value": "Extra Large" }
    ]
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Attribute updated successfully",
    "data": {
        "id": 3,
        "name": "Size",
        "type": "select",
        "values": [
            { "id": 5, "value": "Small", "color_code": null },
            { "id": 6, "value": "Medium", "color_code": null },
            { "id": 8, "value": "Extra Large", "color_code": null }
        ]
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 404  | Attribute not found                 |
| 422  | Validation failed (missing/invalid) |

---

### 4.5 Delete product attribute

**`DELETE /inventory/attributes/{id}`** — 🔒 Protected

Deletes a product attribute and all its values. Cannot delete if the attribute is used in any product variants.

#### Path parameters

| Param | Type    | Description  |
| ----- | ------- | ------------ |
| `id`  | integer | Attribute ID |

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Attribute deleted successfully"
}
```

#### Error responses

| HTTP | Condition                             |
| ---- | ------------------------------------- |
| 400  | Attribute is used in product variants |
| 404  | Attribute not found                   |

---

            "original_price": 599.0,
            "selling_price": 499.0,
            "stock": 0,
            "image": "https://yourdomain.com/storage/products/tee.jpg",
            "status": 1,
            "is_weight_based": false,
            "weight_unit": null,
            "price_per_unit": null,
            "brand_id": 2,
            "brand_name": "BasicWear",
            "category_id": 3,
            "category_name": "Apparel",
            "subcategory_id": 8,
            "subcategory_name": "T-Shirts",
            "variant_count": 3,
            "variant_stock": 45,
            "created_at": "2026-01-15T10:00:00.000000Z",
            "updated_at": "2026-03-20T08:30:00.000000Z"
        }
    ],
    "meta": { "total": 1 }

}

```

#### Error responses

| HTTP | Condition                        |
| ---- | -------------------------------- |
| 422  | `q` missing or less than 2 chars |

---

### 4.3 List products (paginated)

**`GET /inventory/products`** — 🔒 Protected

#### Query parameters

| Param         | Type    | Description                            |
| ------------- | ------- | -------------------------------------- |
| `search`      | string  | Search by name, short name, or barcode |
| `category_id` | integer | Filter by category                     |
| `status`      | integer | `1` = active, `0` = inactive           |
| `page`        | integer | Page number (default `1`)              |

#### Sample request

```

GET /inventory/products?search=tee&status=1&page=1

````

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 12,
            "name": "Classic White Tee",
            "short_name": "White T-Shirt",
            "barcode": "TSHIRT001",
            "original_price": 599.0,
            "selling_price": 499.0,
            "stock": 0,
            "image": "https://yourdomain.com/storage/products/tee.jpg",
            "status": 1,
            "is_weight_based": false,
            "weight_unit": null,
            "price_per_unit": null,
            "brand_id": 2,
            "brand_name": "BasicWear",
            "category_id": 3,
            "category_name": "Apparel",
            "subcategory_id": 8,
            "subcategory_name": "T-Shirts",
            "variant_count": 3,
            "variant_stock": 45,
            "created_at": "2026-01-15T10:00:00.000000Z",
            "updated_at": "2026-03-20T08:30:00.000000Z"
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 4,
        "per_page": 20,
        "total": 72
    }
}
````

---

### 4.4 Get product detail

**`GET /inventory/products/{id}`** — 🔒 Protected

Returns full product detail including all variants with attribute combinations and gallery images.

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "id": 12,
        "name": "Classic White Tee",
        "short_name": "White T-Shirt",
        "description": "100% cotton comfort fit.",
        "barcode": "TSHIRT001",
        "original_price": 599.0,
        "selling_price": 499.0,
        "discount": 16,
        "tax_percentage": 5.0,
        "stock": 0,
        "weight": 200,
        "unit": "g",
        "image": "https://yourdomain.com/storage/products/tee.jpg",
        "status": 1,
        "is_featured": false,
        "is_weight_based": false,
        "weight_unit": null,
        "price_per_unit": null,
        "brand_id": 2,
        "brand_name": "BasicWear",
        "category_id": 3,
        "category_name": "Apparel",
        "subcategory_id": 8,
        "subcategory_name": "T-Shirts",
        "variants": [
            {
                "id": 7,
                "sku": "TEE-WHT-M",
                "price": 499.0,
                "sale_price": null,
                "stock": 15,
                "status": 1,
                "attribute_values": [
                    {
                        "id": 2,
                        "value": "White",
                        "color_code": "#FFFFFF",
                        "attribute": {
                            "id": 1,
                            "name": "Color",
                            "type": "color"
                        }
                    },
                    {
                        "id": 6,
                        "value": "M",
                        "color_code": null,
                        "attribute": {
                            "id": 2,
                            "name": "Size",
                            "type": "select"
                        }
                    }
                ],
                "images": [
                    {
                        "id": 3,
                        "url": "https://yourdomain.com/storage/variant-images/tee-wht-m.jpg",
                        "sort_order": 0
                    }
                ]
            }
        ],
        "gallery": [
            {
                "id": 11,
                "url": "https://yourdomain.com/storage/gallery/tee-back.jpg",
                "sort_order": 0
            }
        ],
        "created_at": "2026-01-15T10:00:00.000000Z",
        "updated_at": "2026-03-20T08:30:00.000000Z"
    }
}
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Product not found |

---

### 4.5 Create product

**`POST /inventory/products`** — 🔒 Protected

> Note: Image upload is not supported via this endpoint. Use the admin panel or a dedicated upload API.

#### Body parameters

| Field             | Type    | Required | Description                          |
| ----------------- | ------- | -------- | ------------------------------------ |
| `name`            | string  | ✅       | Product name (max 500)               |
| `short_name`      | string  | ✅       | Short display name                   |
| `description`     | string  | ❌       | Full description                     |
| `category_id`     | integer | ✅       | Must exist in `category` table       |
| `subcategory_id`  | integer | ❌       | Must exist in `subcategory` table    |
| `brand_id`        | integer | ❌       | Must exist in `brands` table         |
| `barcode`         | string  | ❌       | Unique barcode                       |
| `original_price`  | number  | ❌       | MRP (default `0`)                    |
| `selling_price`   | number  | ❌       | Selling price (default `0`)          |
| `stock`           | integer | ❌       | Initial stock quantity (default `0`) |
| `discount`        | integer | ❌       | Discount % (0–100)                   |
| `tax_percentage`  | number  | ❌       | GST % (0–100)                        |
| `weight`          | integer | ❌       | Weight in grams                      |
| `unit`            | string  | ❌       | e.g. `g`, `kg`, `ml`, `L`, `pcs`     |
| `status`          | integer | ✅       | `1` = active, `0` = inactive         |
| `is_featured`     | boolean | ❌       | Feature on homepage                  |
| `is_weight_based` | boolean | ❌       | Weight-based pricing                 |
| `weight_unit`     | string  | ❌       | `g`, `kg`, `ml`, `L`                 |
| `price_per_unit`  | number  | ❌       | Price per weight unit                |

#### Sample request

```json
{
    "name": "Organic Basmati Rice",
    "short_name": "Basmati Rice",
    "description": "Premium long-grain basmati rice.",
    "category_id": 2,
    "subcategory_id": 5,
    "brand_id": 1,
    "barcode": "RICE001",
    "original_price": 250.0,
    "selling_price": 220.0,
    "stock": 100,
    "discount": 12,
    "tax_percentage": 0,
    "weight": 1000,
    "unit": "g",
    "status": 1
}
```

#### Sample response — 201 Created

```json
{
    "success": true,
    "message": "Product created",
    "data": { "id": 87, "name": "Organic Basmati Rice" }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 422  | Validation failed (missing/invalid) |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "name": ["The name field is required."],
        "category_id": ["The selected category id is invalid."],
        "status": ["The selected status is invalid."]
    }
}
```

---

### 4.6 Update product

**`PUT /inventory/products/{id}`** — 🔒 Protected

All fields are optional (`sometimes` validation). Send only the fields you want to change.

#### Body parameters

Same as [Create product](#45-create-product) with all fields optional.  
Exception: `barcode` unique rule ignores the current product's own ID.

#### Sample request (partial update)

```json
{
    "selling_price": 200.0,
    "stock": 80,
    "status": 1
}
```

#### Sample response — 200 OK

```json
{ "success": true, "message": "Product updated" }
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Product not found |
| 422  | Validation failed |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "selling_price": ["The selling price must be a number."],
        "status": ["The selected status is invalid."]
    }
}
```

---

### 4.7 Delete product

**`DELETE /inventory/products/{id}`** — 🔒 Protected

Permanently deletes the product and all its variants and variant images.

#### Sample response — 200 OK

```json
{ "success": true, "message": "Product deleted" }
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Product not found |

---

### 4.8 Add variant

**`POST /inventory/products/{id}/variants`** — 🔒 Protected

Adds a new variant (SKU) to an existing product.

#### Body parameters

| Field        | Type    | Required | Description                                |
| ------------ | ------- | -------- | ------------------------------------------ |
| `sku`        | string  | ✅       | Must be unique across all variants         |
| `price`      | number  | ✅       | Regular price                              |
| `sale_price` | number  | ❌       | Sale / discounted price (nullable)         |
| `stock`      | integer | ❌       | Initial stock count (default `0`)          |
| `status`     | integer | ❌       | `1` = active, `0` = inactive (default `1`) |

#### Sample request

```json
{
    "sku": "SHIRT-RED-L",
    "price": 599.0,
    "sale_price": 499.0,
    "stock": 25,
    "status": 1
}
```

#### Sample response — 201 Created

```json
{ "success": true, "message": "Variant created", "data": { "id": 88 } }
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Product not found |
| 422  | Validation failed |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "sku": ["The sku has already been taken."],
        "price": ["The price field is required."]
    }
}
```

---

### 4.9 Update variant

**`PUT /inventory/products/{id}/variants/{variantId}`** — 🔒 Protected

All body fields are optional — only supply what you want to change.

#### Body parameters

| Field        | Type    | Description                          |
| ------------ | ------- | ------------------------------------ |
| `sku`        | string  | New SKU (must still be unique)       |
| `price`      | number  | Regular price                        |
| `sale_price` | number  | Sale price — send `null` to clear it |
| `stock`      | integer | Direct stock override                |
| `status`     | integer | `1` = active, `0` = inactive         |

#### Sample request

```json
{ "price": 649.0, "sale_price": 549.0 }
```

#### Sample response — 200 OK

```json
{ "success": true, "message": "Variant updated" }
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Variant not found |
| 422  | Validation failed |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "sku": ["The sku has already been taken."]
    }
}
```

---

### 4.10 Delete variant

**`DELETE /inventory/products/{id}/variants/{variantId}`** — 🔒 Protected

Deletes the variant and all its images from storage.

#### Sample response — 200 OK

```json
{ "success": true, "message": "Variant deleted" }
```

---

### 4.11 Upload product image

**`POST /inventory/products/{id}/image`** — 🔒 Protected

Upload or replace the main product thumbnail. Send as **`multipart/form-data`** (not JSON).

#### Form field

| Field   | Type | Constraints                         |
| ------- | ---- | ----------------------------------- |
| `image` | file | jpg, jpeg, png, webp — max **2 MB** |

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Image uploaded",
    "data": { "url": "https://yourstore.com/storage/products/abc123.jpg" }
}
```

> The old image is automatically deleted from storage before the new one is saved.

#### Error responses

| HTTP | Condition                               |
| ---- | --------------------------------------- |
| 404  | Product not found                       |
| 422  | Missing file / wrong format / too large |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "image": ["The image field is required.", "The image must be an image."]
    }
}
```

---

## 5. Inventory — Stock Adjustment

### 5.1 Adjust stock

**`POST /inventory/adjustment`** — 🔒 Protected

Adds or removes stock for a product or a specific variant. Creates a `stock_movements` log entry.

#### Body parameters

| Field        | Type    | Required | Description                                   |
| ------------ | ------- | -------- | --------------------------------------------- |
| `product_id` | integer | ✅       | Product to adjust                             |
| `variant_id` | integer | ❌       | Adjust variant stock instead of product stock |
| `type`       | string  | ✅       | `adjustment_add` or `adjustment_remove`       |
| `quantity`   | number  | ✅       | Positive quantity to add or remove (min 1)    |
| `notes`      | string  | ❌       | Reason / note for the adjustment              |

#### Sample request — add 50 units to a variant

```json
{
    "product_id": 12,
    "variant_id": 7,
    "type": "adjustment_add",
    "quantity": 50,
    "notes": "Stock correction after physical count"
}
```

#### Sample request — remove 10 from product

```json
{
    "product_id": 5,
    "type": "adjustment_remove",
    "quantity": 10,
    "notes": "Damaged goods removed"
}
```

#### Sample response — 200 OK

```json
{ "success": true, "message": "Stock adjusted" }
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 422  | Validation failed (missing/invalid) |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "product_id": ["The selected product id is invalid."],
        "type": ["The selected type is invalid."],
        "quantity": ["The quantity field is required."]
    }
}
```

---

## 6. Inventory — Stock Movements

### 6.1 List movements

**`GET /inventory/movements`** — 🔒 Protected

Paginated stock movement history (20 per page, newest first).

#### Query parameters

| Param        | Type                | Description                                                                                                                  |
| ------------ | ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `product_id` | integer             | Filter by product                                                                                                            |
| `type`       | string              | One of: `purchase_in`, `sale_out`, `sale_return_in`, `purchase_return_out`, `adjustment_add`, `adjustment_remove`, `opening` |
| `from`       | date (`YYYY-MM-DD`) | Start date filter                                                                                                            |
| `to`         | date (`YYYY-MM-DD`) | End date filter                                                                                                              |
| `page`       | integer             | Page number                                                                                                                  |

#### Sample request

```
GET /inventory/movements?product_id=12&type=adjustment_add&from=2026-03-01&to=2026-03-30
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 345,
            "product_id": 12,
            "product_name": "Classic White Tee",
            "variant_id": 7,
            "variant_sku": "TEE-WHT-M",
            "type": "adjustment_add",
            "quantity": 50.0,
            "before_stock": 5.0,
            "after_stock": 55.0,
            "reference_type": "adjustment",
            "reference_id": null,
            "notes": "Stock correction after physical count",
            "created_at": "2026-03-25T11:00:00.000000Z"
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 1,
        "per_page": 20,
        "total": 1
    }
}
```

**Movement type reference:**

| Type                  | Meaning                             |
| --------------------- | ----------------------------------- |
| `opening`             | Opening stock entry                 |
| `purchase_in`         | Stock received from a purchase      |
| `sale_out`            | Stock sold                          |
| `sale_return_in`      | Customer return — stock comes back  |
| `purchase_return_out` | Return to supplier — stock goes out |
| `adjustment_add`      | Manual stock addition               |
| `adjustment_remove`   | Manual stock removal                |

---

## 7. Inventory — Categories

### 7.1 Get categories & subcategories

**`GET /inventory/categories`** — 🔒 Protected

Returns all categories and subcategories for product create/edit dropdowns.

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "categories": [
            { "id": 2, "name": "Grocery", "image": null },
            {
                "id": 3,
                "name": "Apparel",
                "image": "https://yourdomain.com/storage/cats/apparel.jpg"
            }
        ],
        "subcategories": [
            { "id": 5, "name": "Rice", "category_id": 2 },
            { "id": 8, "name": "T-Shirts", "category_id": 3 }
        ]
    }
}
```

---

### 7.2 Create category

**`POST /inventory/categories`** — 🔒 Protected

#### Body parameters

| Field  | Type   | Required | Description             |
| ------ | ------ | -------- | ----------------------- |
| `name` | string | ✅       | Category name (max 255) |

#### Sample request

```json
{ "name": "Electronics" }
```

#### Sample response — 201 Created

```json
{
    "success": true,
    "message": "Category created",
    "data": { "id": 4, "name": "Electronics", "image": null }
}
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 422  | Validation failed |

---

### 7.3 Update category

**`PUT /inventory/categories/{id}`** — 🔒 Protected

#### Body parameters

| Field  | Type   | Required | Description       |
| ------ | ------ | -------- | ----------------- |
| `name` | string | ✅       | New category name |

#### Sample request

```json
{ "name": "Consumer Electronics" }
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Category updated",
    "data": { "id": 4, "name": "Consumer Electronics", "image": null }
}
```

#### Error responses

| HTTP | Condition          |
| ---- | ------------------ |
| 404  | Category not found |
| 422  | Validation failed  |

---

### 7.4 Delete category

**`DELETE /inventory/categories/{id}`** — 🔒 Protected

Deletes the category and its image. **Fails if the category still has subcategories** — remove subcategories first.

#### Sample response — 200 OK

```json
{ "success": true, "message": "Category deleted" }
```

#### Error responses

| HTTP | Condition                                  |
| ---- | ------------------------------------------ |
| 404  | Category not found                         |
| 422  | Category has subcategories — cannot delete |

---

### 7.5 Upload category image

**`POST /inventory/categories/{id}/image`** — 🔒 Protected

Upload or replace the category image. Send as **`multipart/form-data`**.

#### Form field

| Field   | Type | Constraints                         |
| ------- | ---- | ----------------------------------- |
| `image` | file | jpg, jpeg, png, webp — max **2 MB** |

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Category image uploaded",
    "data": { "url": "https://cdn.yourdomain.com/categories/abc123.jpg" }
}
```

#### Error responses

| HTTP | Condition                               |
| ---- | --------------------------------------- |
| 404  | Category not found                      |
| 422  | Missing file / wrong format / too large |

---

### 7.6 List subcategories

**`GET /inventory/subcategories`** — 🔒 Protected

Returns all subcategories with their parent category name. Filter by `category_id` to narrow results.

#### Query parameters

| Param         | Type    | Description                             |
| ------------- | ------- | --------------------------------------- |
| `category_id` | integer | Filter subcategories by parent category |

#### Sample request

```
GET /inventory/subcategories?category_id=3
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 8,
            "name": "T-Shirts",
            "image": null,
            "category_id": 3,
            "category_name": "Apparel"
        }
    ],
    "meta": { "total": 1 }
}
```

---

### 7.7 Create subcategory

**`POST /inventory/subcategories`** — 🔒 Protected

#### Body parameters

| Field         | Type    | Required | Description                     |
| ------------- | ------- | -------- | ------------------------------- |
| `name`        | string  | ✅       | Subcategory name (max 255)      |
| `category_id` | integer | ✅       | Parent category ID (must exist) |

#### Sample request

```json
{ "name": "Polo T-Shirts", "category_id": 3 }
```

#### Sample response — 201 Created

```json
{
    "success": true,
    "message": "Subcategory created",
    "data": {
        "id": 9,
        "name": "Polo T-Shirts",
        "image": null,
        "category_id": 3,
        "category_name": "Apparel"
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 422  | Validation failed (missing/invalid) |

---

### 7.8 Update subcategory

**`PUT /inventory/subcategories/{id}`** — 🔒 Protected

All fields optional — send only what you want to change.

#### Body parameters

| Field         | Type    | Description                         |
| ------------- | ------- | ----------------------------------- |
| `name`        | string  | New subcategory name                |
| `category_id` | integer | Move to a different parent category |

#### Sample request

```json
{ "name": "Polo Shirts" }
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Subcategory updated",
    "data": {
        "id": 9,
        "name": "Polo Shirts",
        "image": null,
        "category_id": 3,
        "category_name": "Apparel"
    }
}
```

#### Error responses

| HTTP | Condition             |
| ---- | --------------------- |
| 404  | Subcategory not found |
| 422  | Validation failed     |

---

### 7.9 Delete subcategory

**`DELETE /inventory/subcategories/{id}`** — 🔒 Protected

#### Sample response — 200 OK

```json
{ "success": true, "message": "Subcategory deleted" }
```

#### Error responses

| HTTP | Condition             |
| ---- | --------------------- |
| 404  | Subcategory not found |

---

### 7.10 Upload subcategory image

**`POST /inventory/subcategories/{id}/image`** — 🔒 Protected

Upload or replace the subcategory image. Send as **`multipart/form-data`**.

#### Form field

| Field   | Type | Constraints                         |
| ------- | ---- | ----------------------------------- |
| `image` | file | jpg, jpeg, png, webp — max **2 MB** |

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Subcategory image uploaded",
    "data": { "url": "https://cdn.yourdomain.com/subcategories/xyz456.jpg" }
}
```

#### Error responses

| HTTP | Condition                               |
| ---- | --------------------------------------- |
| 404  | Subcategory not found                   |
| 422  | Missing file / wrong format / too large |

---

## 8. Brands

### 8.1 List brands

**`GET /brands`** — 🔒 Protected

#### Query parameters

| Param    | Type    | Description                  |
| -------- | ------- | ---------------------------- |
| `search` | string  | Search by name               |
| `status` | integer | `1` = active, `0` = inactive |
| `page`   | integer | Page number                  |

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 2,
            "name": "BasicWear",
            "slug": "basicwear",
            "description": "Everyday essentials.",
            "logo": "https://yourdomain.com/storage/brands/basicwear.png",
            "status": 1,
            "created_at": "2026-01-10T08:00:00.000000Z",
            "updated_at": "2026-01-10T08:00:00.000000Z"
        }
    ],
    "meta": { "current_page": 1, "last_page": 1, "per_page": 20, "total": 6 }
}
```

---

### 8.2 Get brand

**`GET /brands/{id}`** — 🔒 Protected

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "id": 2,
        "name": "BasicWear",
        "slug": "basicwear",
        "description": "Everyday essentials.",
        "logo": "https://yourdomain.com/storage/brands/basicwear.png",
        "status": 1,
        "created_at": "2026-01-10T08:00:00.000000Z",
        "updated_at": "2026-01-10T08:00:00.000000Z"
    }
}
```

---

### 8.3 Create brand

**`POST /brands`** — 🔒 Protected

#### Body parameters

| Field         | Type    | Required | Description                                    |
| ------------- | ------- | -------- | ---------------------------------------------- |
| `name`        | string  | ✅       | Unique brand name (max 255)                    |
| `slug`        | string  | ❌       | URL slug (auto-generated from name if omitted) |
| `description` | string  | ❌       | Short description                              |
| `status`      | integer | ✅       | `1` = active, `0` = inactive                   |

#### Sample request

```json
{
    "name": "FreshFarm",
    "description": "Organic produce brand",
    "status": 1
}
```

#### Sample response — 201 Created

```json
{
    "success": true,
    "message": "Brand created",
    "data": { "id": 7, "name": "FreshFarm" }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 422  | Validation failed (missing/invalid) |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "name": ["The name has already been taken."],
        "status": ["The selected status is invalid."]
    }
}
```

---

### 8.4 Update brand

**`PUT /brands/{id}`** — 🔒 Protected

All fields optional.

#### Sample request

```json
{ "description": "Updated description", "status": 0 }
```

#### Sample response — 200 OK

```json
{ "success": true, "message": "Brand updated" }
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Brand not found   |
| 422  | Validation failed |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "name": ["The name has already been taken."]
    }
}
```

---

### 8.5 Delete brand

**`DELETE /brands/{id}`** — 🔒 Protected

#### Sample response — 200 OK

```json
{ "success": true, "message": "Brand deleted" }
```

---

## 9. Expenses

### 9.1 List expenses

**`GET /expenses`** — 🔒 Protected

#### Query parameters

| Param            | Type                | Description                                      |
| ---------------- | ------------------- | ------------------------------------------------ |
| `search`         | string              | Search by title or reference                     |
| `category_id`    | integer             | Filter by expense category                       |
| `payment_method` | string              | `cash`, `bank`, `upi`, `card`, `cheque`, `other` |
| `from`           | date (`YYYY-MM-DD`) | Start date (`expense_date`)                      |
| `to`             | date (`YYYY-MM-DD`) | End date                                         |
| `page`           | integer             | Page number                                      |

#### Sample request

```
GET /expenses?from=2026-03-01&to=2026-03-31&payment_method=upi
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 18,
            "title": "March Office Rent",
            "description": null,
            "expense_date": "2026-03-01",
            "amount": 25000.0,
            "expense_category_id": 1,
            "category_name": "Rent",
            "payment_method": "bank",
            "reference": "TXN20260301",
            "recorded_by": 1,
            "created_at": "2026-03-01T10:00:00.000000Z",
            "updated_at": "2026-03-01T10:00:00.000000Z"
        }
    ],
    "meta": { "current_page": 1, "last_page": 2, "per_page": 20, "total": 22 }
}
```

---

### 9.2 Get expense

**`GET /expenses/{id}`** — 🔒 Protected

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "id": 18,
        "title": "March Office Rent",
        "description": null,
        "expense_date": "2026-03-01",
        "amount": 25000.0,
        "expense_category_id": 1,
        "category_name": "Rent",
        "payment_method": "bank",
        "reference": "TXN20260301",
        "recorded_by": 1,
        "created_at": "2026-03-01T10:00:00.000000Z",
        "updated_at": "2026-03-01T10:00:00.000000Z"
    }
}
```

---

### 9.3 Create expense

**`POST /expenses`** — 🔒 Protected

#### Body parameters

| Field                 | Type    | Required | Description                                      |
| --------------------- | ------- | -------- | ------------------------------------------------ |
| `title`               | string  | ✅       | Expense title (max 255)                          |
| `description`         | string  | ❌       | Optional notes                                   |
| `expense_date`        | date    | ✅       | Date in `YYYY-MM-DD` format                      |
| `amount`              | number  | ✅       | Amount (min 0)                                   |
| `expense_category_id` | integer | ❌       | ID from `/expenses/categories`                   |
| `payment_method`      | string  | ❌       | `cash`, `bank`, `upi`, `card`, `cheque`, `other` |
| `reference`           | string  | ❌       | Transaction ID or cheque number (max 255)        |

#### Sample request

```json
{
    "title": "Internet Bill - April",
    "expense_date": "2026-04-01",
    "amount": 1499.0,
    "expense_category_id": 2,
    "payment_method": "upi",
    "reference": "UPI202604011234"
}
```

#### Sample response — 201 Created

```json
{
    "success": true,
    "message": "Expense recorded",
    "data": {
        "id": 23,
        "title": "Internet Bill - April",
        "description": null,
        "expense_date": "2026-04-01",
        "amount": 1499.0,
        "expense_category_id": 2,
        "category_name": "Utilities",
        "payment_method": "upi",
        "reference": "UPI202604011234",
        "recorded_by": 5,
        "created_at": "2026-04-01T09:00:00.000000Z",
        "updated_at": "2026-04-01T09:00:00.000000Z"
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 422  | Validation failed (missing/invalid) |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "title": ["The title field is required."],
        "expense_date": ["The expense date field is required."],
        "amount": ["The amount field is required."]
    }
}
```

---

### 9.4 Update expense

**`PUT /expenses/{id}`** — 🔒 Protected

All fields optional.

#### Sample request

```json
{ "amount": 1599.0, "reference": "CORRECTED-REF" }
```

#### Sample response — 200 OK

```json
{
  "success": true,
  "message": "Expense updated",
  "data": { ... }
}
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Expense not found |
| 422  | Validation failed |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "payment_method": ["The selected payment method is invalid."]
    }
}
```

---

### 9.5 Delete expense

**`DELETE /expenses/{id}`** — 🔒 Protected

#### Sample response — 200 OK

```json
{ "success": true, "message": "Expense deleted" }
```

---

## 10. Expense Categories

### 10.1 List expense categories

**`GET /expenses/categories`** — 🔒 Protected

Returns all **active** expense categories for dropdowns.

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "name": "Rent",
            "description": "Office, warehouse, or shop rent"
        },
        {
            "id": 2,
            "name": "Utilities",
            "description": "Electricity, water, internet, gas"
        },
        {
            "id": 3,
            "name": "Salaries & Wages",
            "description": "Employee salaries and wages"
        },
        { "id": 4, "name": "Marketing & Advertising", "description": null },
        { "id": 5, "name": "Logistics & Delivery", "description": null },
        { "id": 6, "name": "Maintenance & Repairs", "description": null },
        { "id": 7, "name": "Office Supplies", "description": null },
        { "id": 8, "name": "Travel & Fuel", "description": null },
        { "id": 9, "name": "Taxes & Government Fees", "description": null },
        { "id": 10, "name": "Insurance", "description": null },
        { "id": 11, "name": "Software & Subscriptions", "description": null },
        { "id": 12, "name": "Stock Purchases", "description": null },
        { "id": 13, "name": "Packaging Material", "description": null },
        { "id": 14, "name": "Miscellaneous", "description": null }
    ]
}
```

---

## 11. Parties (Suppliers / Customers)

### 11.1 Get suppliers dropdown

**`GET /parties/suppliers`** — 🔒 Protected

Unpaginated list of **active** parties with type `supplier` or `both`. Use this to populate the supplier picker on the purchase creation form.

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 3,
            "name": "Vinod Traders",
            "company_name": "Vinod Traders Pvt Ltd",
            "phone": "9988776655",
            "gstin": "27AAPFV1234A1Z5",
            "type": "supplier",
            "due_amount": 2900.0
        }
    ],
    "meta": { "total": 12 }
}
```

---

### 11.2 List parties

**`GET /parties`** — 🔒 Protected

#### Query parameters

| Param       | Type    | Description                              |
| ----------- | ------- | ---------------------------------------- |
| `search`    | string  | Search by name, company, phone, or GSTIN |
| `type`      | string  | `supplier`, `customer`, or `both`        |
| `is_active` | integer | `1` = active, `0` = inactive             |
| `page`      | integer | Page number                              |

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 3,
            "name": "Vinod Traders",
            "type": "supplier",
            "company_name": "Vinod Traders Pvt Ltd",
            "phone": "9988776655",
            "email": "vinod@traders.com",
            "address": "12, Market Road",
            "city": "Mumbai",
            "state": "Maharashtra",
            "pincode": "400001",
            "gstin": "27AAPFV1234A1Z5",
            "pan": "AAPFV1234A",
            "credit_limit": 50000.0,
            "opening_balance": 0.0,
            "notes": null,
            "is_active": true,
            "due_amount": 2900.0,
            "created_at": "2026-02-10T08:00:00.000000Z",
            "updated_at": "2026-02-10T08:00:00.000000Z"
        }
    ],
    "meta": { "current_page": 1, "last_page": 2, "per_page": 20, "total": 25 }
}
```

---

### 11.3 Get party detail

**`GET /parties/{id}`** — 🔒 Protected

Returns full detail **including `current_balance`** from the ledger (credit − debit).

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "id": 3,
        "name": "Vinod Traders",
        "type": "supplier",
        "company_name": "Vinod Traders Pvt Ltd",
        "phone": "9988776655",
        "email": "vinod@traders.com",
        "address": "12, Market Road",
        "city": "Mumbai",
        "state": "Maharashtra",
        "pincode": "400001",
        "gstin": "27AAPFV1234A1Z5",
        "pan": "AAPFV1234A",
        "credit_limit": 50000.0,
        "opening_balance": 0.0,
        "notes": null,
        "is_active": true,
        "due_amount": 2900.0,
        "current_balance": -12500.0,
        "created_at": "2026-02-10T08:00:00.000000Z",
        "updated_at": "2026-02-10T08:00:00.000000Z"
    }
}
```

> **`due_amount`** — total unpaid `balance_due` across all purchases for this party. Included in all party responses (list, detail, and suppliers dropdown).  
> **`current_balance`** — ledger balance (credit − debit). Only included in the single-record response (`GET /parties/{id}`).  
> Negative `current_balance` = you owe the party money. Positive = they owe you.

---

### 11.4 Create party

**`POST /parties`** — 🔒 Protected

#### Body parameters

| Field             | Type    | Required | Description                              |
| ----------------- | ------- | -------- | ---------------------------------------- |
| `name`            | string  | ✅       | Contact / person name                    |
| `type`            | string  | ✅       | `supplier`, `customer`, or `both`        |
| `company_name`    | string  | ❌       | Business name                            |
| `phone`           | string  | ❌       | Mobile / landline                        |
| `email`           | string  | ❌       | Email address                            |
| `address`         | string  | ❌       | Street address                           |
| `city`            | string  | ❌       | City                                     |
| `state`           | string  | ❌       | State                                    |
| `pincode`         | string  | ❌       | PIN code                                 |
| `gstin`           | string  | ❌       | GST number (max 20)                      |
| `pan`             | string  | ❌       | PAN number (max 20)                      |
| `credit_limit`    | number  | ❌       | Max credit allowed (default `0`)         |
| `opening_balance` | number  | ❌       | Opening ledger balance (can be negative) |
| `notes`           | string  | ❌       | Internal notes                           |
| `is_active`       | boolean | ❌       | Default `true`                           |

#### Sample request

```json
{
    "name": "Kavitha Reddy",
    "type": "supplier",
    "company_name": "KR Distributors",
    "phone": "9900112233",
    "city": "Hyderabad",
    "state": "Telangana",
    "gstin": "36AAKFK1234B1Z1",
    "credit_limit": 100000.0,
    "is_active": true
}
```

#### Sample response — 201 Created

```json
{
  "success": true,
  "message": "Party created",
  "data": {
    "id": 26,
    "name": "Kavitha Reddy",
    "type": "supplier",
    ...
  }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 422  | Validation failed (missing/invalid) |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "name": ["The name field is required."],
        "type": ["The selected type is invalid."]
    }
}
```

---

### 11.5 Update party

**`PUT /parties/{id}`** — 🔒 Protected

All fields optional.

#### Sample request

```json
{ "credit_limit": 150000.0, "notes": "Preferred vendor for rice & pulses" }
```

#### Sample response — 200 OK

```json
{
  "success": true,
  "message": "Party updated",
  "data": { ... }
}
```

#### Error responses

| HTTP | Condition         |
| ---- | ----------------- |
| 404  | Party not found   |
| 422  | Validation failed |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "email": ["The email must be a valid email address."]
    }
}
```

---

### 11.6 Delete party

**`DELETE /parties/{id}`** — 🔒 Protected

Soft-deletes the party (record is recoverable from the database; does not cascade to purchases).

#### Sample response — 200 OK

```json
{ "success": true, "message": "Party deleted" }
```

---

### 11.7 Get party purchases

**`GET /parties/{id}/purchases`** — 🔒 Protected

Paginated list of all purchases made with a specific party (supplier/wholesaler/etc.). Includes payment status and balance due per purchase.

#### Query parameters

| Param    | Type    | Description                    |
| -------- | ------- | ------------------------------ |
| `status` | string  | `paid`, `partial`, or `unpaid` |
| `from`   | date    | Start date (`YYYY-MM-DD`)      |
| `to`     | date    | End date (`YYYY-MM-DD`)        |
| `page`   | integer | Page number (default `1`)      |

#### Sample request

```
GET /parties/3/purchases?status=partial&from=2026-01-01
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "party": {
        "id": 3,
        "name": "Vinod Traders",
        "type": "supplier"
    },
    "data": [
        {
            "id": 14,
            "invoice_number": "PUR-00014",
            "purchase_date": "2026-03-20",
            "supplier_invoice_no": "SI-5500",
            "subtotal": 5000.0,
            "discount_amount": 0.0,
            "tax_amount": 900.0,
            "total_amount": 5900.0,
            "amount_paid": 3000.0,
            "balance_due": 2900.0,
            "payment_status": "partial",
            "payment_method": "bank_transfer",
            "notes": null,
            "created_at": "2026-03-20T10:15:00.000000Z"
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 1,
        "per_page": 20,
        "total": 1
    }
}
```

#### Error responses

| HTTP | Condition       |
| ---- | --------------- |
| 404  | Party not found |

---

## 13. Purchases

### 13.1 List purchases

**`GET /purchases`** — 🔒 Protected

#### Query parameters

| Param    | Type    | Description                            |
| -------- | ------- | -------------------------------------- |
| `search` | string  | Search by invoice number or party name |
| `status` | string  | `paid`, `partial`, or `unpaid`         |
| `from`   | date    | Start date (`YYYY-MM-DD`)              |
| `to`     | date    | End date (`YYYY-MM-DD`)                |
| `page`   | integer | Page number (20 per page)              |

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 14,
            "invoice_number": "PUR-00014",
            "party_id": 3,
            "party_name": "Vinod Traders",
            "purchase_date": "2026-03-20",
            "supplier_invoice_no": "SI-4421",
            "supplier_invoice_date": "2026-03-19",
            "subtotal": 5000.0,
            "discount_amount": 0.0,
            "tax_amount": 900.0,
            "total_amount": 5900.0,
            "amount_paid": 3000.0,
            "balance_due": 2900.0,
            "payment_status": "partial",
            "payment_method": "bank_transfer",
            "notes": null,
            "created_at": "2026-03-20T10:15:00.000000Z",
            "updated_at": "2026-03-20T10:15:00.000000Z"
        }
    ],
    "meta": { "current_page": 1, "last_page": 3, "per_page": 20, "total": 52 }
}
```

---

### 13.2 Get purchase detail

**`GET /purchases/{id}`** — 🔒 Protected

Returns full detail including `items`, `payments`, and any `returns`.

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "id": 14,
        "invoice_number": "PUR-00014",
        "party_id": 3,
        "party_name": "Vinod Traders",
        "purchase_date": "2026-03-20",
        "subtotal": 5000.0,
        "discount_amount": 0.0,
        "tax_amount": 900.0,
        "total_amount": 5900.0,
        "amount_paid": 3000.0,
        "balance_due": 2900.0,
        "payment_status": "partial",
        "payment_method": "bank_transfer",
        "notes": null,
        "items": [
            {
                "id": 31,
                "product_id": 7,
                "variant_id": null,
                "product_name": "Basmati Rice 1kg",
                "sku": "RICE-1KG",
                "quantity": 100.0,
                "unit": "kg",
                "purchase_price": 50.0,
                "selling_price": 65.0,
                "discount_percent": 0.0,
                "tax_percent": 18.0,
                "tax_amount": 900.0,
                "total": 5900.0
            }
        ],
        "payments": [
            {
                "id": 9,
                "amount": 3000.0,
                "payment_date": "2026-03-20",
                "payment_method": "cash",
                "reference": null,
                "notes": null,
                "created_at": "2026-03-20T10:15:00.000000Z"
            }
        ],
        "returns": []
    }
}
```

---

### 13.3 Create purchase

**`POST /purchases`** — 🔒 Protected

Creates a purchase, updates stock for each tagged product/variant via `InventoryService` (movement type `purchase_in`), and posts a debit entry to the party ledger.

#### Body parameters

| Field                      | Type    | Required | Description                               |
| -------------------------- | ------- | -------- | ----------------------------------------- |
| `party_id`                 | integer | ✅       | Supplier ID from `GET /parties/suppliers` |
| `purchase_date`            | date    | ✅       | `YYYY-MM-DD`                              |
| `supplier_invoice_no`      | string  | ❌       | Supplier's invoice reference              |
| `supplier_invoice_date`    | date    | ❌       | Supplier invoice date                     |
| `discount_amount`          | number  | ❌       | Overall discount (default `0`)            |
| `amount_paid`              | number  | ❌       | Amount paid at time of purchase           |
| `payment_method`           | string  | ❌       | E.g. `cash`, `bank_transfer`, `upi`       |
| `notes`                    | string  | ❌       | Internal notes                            |
| `items`                    | array   | ✅       | Line items (min 1)                        |
| `items[].product_id`       | integer | ❌       | Link to product (stock auto-updated)      |
| `items[].variant_id`       | integer | ❌       | Link to specific variant                  |
| `items[].product_name`     | string  | ✅       | Name (can differ from catalogue)          |
| `items[].sku`              | string  | ❌       | SKU reference                             |
| `items[].quantity`         | number  | ✅       | Min `0.001`                               |
| `items[].unit`             | string  | ❌       | Unit label (e.g. `kg`, `pcs`)             |
| `items[].purchase_price`   | number  | ✅       | Price per unit                            |
| `items[].selling_price`    | number  | ❌       | Optionally update selling price           |
| `items[].discount_percent` | number  | ❌       | Line-level discount %                     |
| `items[].tax_percent`      | number  | ❌       | GST / tax %                               |

#### Sample request

```json
{
    "party_id": 3,
    "purchase_date": "2026-03-28",
    "supplier_invoice_no": "SI-5500",
    "amount_paid": 5000.0,
    "payment_method": "cash",
    "items": [
        {
            "product_id": 7,
            "product_name": "Basmati Rice 1kg",
            "sku": "RICE-1KG",
            "quantity": 50,
            "unit": "kg",
            "purchase_price": 48.0,
            "selling_price": 65.0,
            "tax_percent": 5.0
        }
    ]
}
```

#### Sample response — 201 Created

```json
{
    "success": true,
    "message": "Purchase #PUR-00015 created",
    "data": {
        "id": 15,
        "invoice_number": "PUR-00015",
        "total_amount": 2520.0,
        "payment_status": "partial"
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 422  | Validation failed (missing/invalid) |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "party_id": ["The party id field is required."],
        "items": ["The items field is required."],
        "items.0.product_name": ["The items.0.product name field is required."]
    }
}
```

---

### 13.4 Update purchase

**`PUT /purchases/{id}`** — 🔒 Protected

Updates the header fields of an existing purchase. **Items are not replaced** via this endpoint — item changes affect stock and ledger entries and should be handled through the returns flow. If `discount_amount` is changed, `total_amount`, `balance_due`, and `payment_status` are automatically recalculated.

#### Body parameters (all optional)

| Field                   | Type   | Description                                             |
| ----------------------- | ------ | ------------------------------------------------------- |
| `purchase_date`         | date   | `YYYY-MM-DD`                                            |
| `supplier_invoice_no`   | string | Supplier's invoice reference (max 100)                  |
| `supplier_invoice_date` | date   | Supplier invoice date                                   |
| `discount_amount`       | number | Overall discount — triggers total/balance recalculation |
| `payment_method`        | string | E.g. `cash`, `bank_transfer`, `upi`                     |
| `notes`                 | string | Internal notes                                          |

#### Sample request

```json
{
    "supplier_invoice_no": "SI-5500-REV",
    "discount_amount": 200.0,
    "notes": "Updated after supplier confirmed discount"
}
```

#### Sample response — 200 OK

Returns the full updated purchase detail (same shape as `GET /purchases/{id}`).

```json
{
    "success": true,
    "message": "Purchase updated",
    "data": { ... }
}
```

#### Error responses

| HTTP | Condition          |
| ---- | ------------------ |
| 404  | Purchase not found |
| 422  | Validation failed  |

---

### 13.5 Record payment

**`POST /purchases/{id}/payment`** — 🔒 Protected

Record a new payment (full or partial). Updates `amount_paid`, `balance_due`, and `payment_status` automatically.

#### Body parameters

| Field            | Type   | Required | Description                          |
| ---------------- | ------ | -------- | ------------------------------------ |
| `amount`         | number | ✅       | Payment amount (min `0.01`)          |
| `payment_date`   | date   | ✅       | `YYYY-MM-DD`                         |
| `payment_method` | string | ✅       | `cash`, `bank_transfer`, `upi`, etc. |
| `reference`      | string | ❌       | Cheque/UTR/reference number          |
| `notes`          | string | ❌       | Internal notes                       |

#### Sample request

```json
{
    "amount": 2900.0,
    "payment_date": "2026-03-30",
    "payment_method": "bank_transfer",
    "reference": "UTR987654321"
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Payment recorded",
    "data": {
        "payment_id": 10,
        "amount_paid": 5900.0,
        "balance_due": 0.0,
        "payment_status": "paid"
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 404  | Purchase not found                  |
| 422  | Validation failed (missing/invalid) |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "amount": ["The amount field is required."],
        "payment_date": ["The payment date field is required."],
        "payment_method": ["The payment method field is required."]
    }
}
```

---

## 14. Purchase Returns

### 14.1 List purchase returns

**`GET /purchases/returns`** — 🔒 Protected

#### Query parameters

| Param    | Type    | Description               |
| -------- | ------- | ------------------------- |
| `status` | string  | `approved` or `pending`   |
| `from`   | date    | Start date (`YYYY-MM-DD`) |
| `to`     | date    | End date                  |
| `page`   | integer | Page number (20 per page) |

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": [
        {
            "id": 5,
            "return_number": "RET-00005",
            "credit_note_number": "CN-00005",
            "purchase_id": 14,
            "invoice_number": "PUR-00014",
            "party_id": 3,
            "party_name": "Vinod Traders",
            "return_date": "2026-03-22",
            "total_amount": 500.0,
            "reason": "Damaged goods",
            "status": "approved",
            "created_at": "2026-03-22T11:00:00.000000Z"
        }
    ],
    "meta": { "current_page": 1, "last_page": 1, "per_page": 20, "total": 5 }
}
```

---

### 14.2 Create purchase return

**`POST /purchases/{id}/returns`** — 🔒 Protected

Creates a return for a specific purchase. Stock is **immediately deducted** (`purchase_return_out`) and a credit note is issued. The party ledger is updated with a credit entry.

#### Body parameters

| Field                      | Type    | Required | Description                              |
| -------------------------- | ------- | -------- | ---------------------------------------- |
| `return_date`              | date    | ✅       | `YYYY-MM-DD`                             |
| `reason`                   | string  | ❌       | Reason for return                        |
| `items`                    | array   | ✅       | Items being returned (min 1)             |
| `items[].purchase_item_id` | integer | ❌       | Original purchase item ID (recommended)  |
| `items[].product_id`       | integer | ❌       | Product ID (for stock deduction)         |
| `items[].variant_id`       | integer | ❌       | Variant ID (if applicable)               |
| `items[].product_name`     | string  | ✅       | Product name for records                 |
| `items[].quantity`         | number  | ✅       | Quantity being returned                  |
| `items[].purchase_price`   | number  | ✅       | Price at which it was purchased          |
| `items[].total`            | number  | ✅       | Line total (`quantity × purchase_price`) |

#### Sample request

```json
{
    "return_date": "2026-03-22",
    "reason": "Damaged goods",
    "items": [
        {
            "purchase_item_id": 31,
            "product_id": 7,
            "product_name": "Basmati Rice 1kg",
            "quantity": 10,
            "purchase_price": 48.0,
            "total": 480.0
        }
    ]
}
```

#### Sample response — 201 Created

```json
{
    "success": true,
    "message": "Return #RET-00005 created and stock updated",
    "data": {
        "id": 5,
        "return_number": "RET-00005",
        "credit_note_number": "CN-00005",
        "total_amount": 480.0,
        "status": "approved"
    }
}
```

#### Error responses

| HTTP | Condition                           |
| ---- | ----------------------------------- |
| 404  | Purchase not found                  |
| 422  | Validation failed (missing/invalid) |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "return_date": ["The return date field is required."],
        "items": ["The items field is required."]
    }
}
```

---

## 12. Store Settings

### 12.1 Get store settings

**`GET /store/settings`** — 🔒 Protected

Returns the store's configuration — identity, contact, pricing rules, payment methods, app links, and version info. Call this on app startup to configure currency, delivery rules, and force-update checks.

> **Security note:** `razorpay_secret` and all internal credentials are **never** included in this response.

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "app_name": "My Store",
        "site_title": "My Store — Fresh Groceries & More",
        "app_logo": "https://cdn.yourdomain.com/logos/logo.png",
        "favicon": null,

        "app_email": "support@mystore.com",
        "app_phone": "9876543210",
        "app_address": "12, Nehru Nagar, Mumbai, Maharashtra",
        "whatsapp_number": "9876543210",

        "gst_number": "27AAPFV1234A1Z5",
        "gst_registered_name": "My Store Pvt Ltd",

        "currency_symbol": "₹",
        "tax_percentage": 5.0,
        "min_order_amount": 100.0,
        "delivery_charge": 50.0,
        "free_delivery_above": 500.0,
        "order_prefix": "ORD",

        "enable_cod": true,
        "enable_online_payment": true,
        "razorpay_key": "rzp_live_xxxxxxxxxxxxxxxx",
        "upi_id": "mystore@upi",

        "ios_app_link": "https://apps.apple.com/app/id123456789",
        "android_app_link": "https://play.google.com/store/apps/details?id=com.mystore",

        "android_version": "2.1.0",
        "ios_version": "2.1.0",
        "android_force_update": false,
        "ios_force_update": false
    }
}
```

#### Field reference

| Field                   | Type         | Description                                             |
| ----------------------- | ------------ | ------------------------------------------------------- |
| `app_name`              | string       | Store / brand name                                      |
| `site_title`            | string       | Full page / SEO title                                   |
| `app_logo`              | string\|null | Full URL to store logo                                  |
| `favicon`               | string\|null | Full URL to favicon                                     |
| `app_email`             | string       | Store contact email                                     |
| `app_phone`             | string       | Store contact phone                                     |
| `app_address`           | string       | Store physical address                                  |
| `whatsapp_number`       | string       | WhatsApp support number                                 |
| `gst_number`            | string\|null | GST registration number                                 |
| `gst_registered_name`   | string\|null | Legal business name on GST                              |
| `currency_symbol`       | string       | Currency symbol (e.g. `₹`)                              |
| `tax_percentage`        | float        | Default GST % applied to orders                         |
| `min_order_amount`      | float        | Minimum cart value to place an order                    |
| `delivery_charge`       | float        | Fixed delivery fee                                      |
| `free_delivery_above`   | float        | Cart value threshold for free delivery (0 = never free) |
| `order_prefix`          | string       | Prefix for generated order numbers (e.g. `ORD`)         |
| `enable_cod`            | boolean      | Cash-on-delivery enabled                                |
| `enable_online_payment` | boolean      | Razorpay / online payment enabled                       |
| `razorpay_key`          | string\|null | Razorpay **public** key (safe to embed in app)          |
| `upi_id`                | string\|null | Store UPI ID for direct UPI payments                    |
| `ios_app_link`          | string\|null | App Store link                                          |
| `android_app_link`      | string\|null | Play Store link                                         |
| `android_version`       | string       | Latest required Android app version (e.g. `2.1.0`)      |
| `ios_version`           | string       | Latest required iOS app version                         |
| `android_force_update`  | boolean      | If `true`, Android users must update before continuing  |
| `ios_force_update`      | boolean      | If `true`, iOS users must update before continuing      |

#### Suggested Flutter usage

```dart
// On app startup:
final res = await apiClient.get('/store/settings');
final data = res['data'];

// Force update check
if (Platform.isAndroid && data['android_force_update'] == true) {
  final info = await PackageInfo.fromPlatform();
  if (info.version != data['android_version']) {
    showForceUpdateDialog(storeUrl: data['android_app_link']);
    return; // block further navigation
  }
}

// Cache globals
AppConfig.currencySymbol    = data['currency_symbol'];   // '₹'
AppConfig.deliveryCharge    = data['delivery_charge'];
AppConfig.freeDeliveryAbove = data['free_delivery_above'];
AppConfig.minOrderAmount    = data['min_order_amount'];
AppConfig.enableCod         = data['enable_cod'];
AppConfig.razorpayKey       = data['razorpay_key'];
```

---

### 12.2 Get Razorpay keys

**`GET /razorpay/keys`** — 🔒 Protected

Returns the current Razorpay API keys for admin configuration and verification.

#### Sample response — 200 OK

```json
{
    "success": true,
    "data": {
        "razorpay_key": "rzp_test_abc123def456",
        "razorpay_secret": "secret_key_here"
    }
}
```

---

### 12.3 Update Razorpay keys

**`PUT /razorpay/keys`** — 🔒 Protected

Updates the Razorpay API keys. Both fields are optional — send only what you want to change.

#### Body parameters

| Field             | Type   | Required | Description             |
| ----------------- | ------ | -------- | ----------------------- |
| `razorpay_key`    | string | ❌       | New Razorpay key ID     |
| `razorpay_secret` | string | ❌       | New Razorpay secret key |

#### Sample request

```json
{
    "razorpay_key": "rzp_live_newkey123",
    "razorpay_secret": "new_secret_key_here"
}
```

#### Sample response — 200 OK

```json
{
    "success": true,
    "message": "Razorpay keys updated successfully"
}
```

#### Error responses

| HTTP | Condition                          |
| ---- | ---------------------------------- |
| 422  | Validation failed (invalid format) |

---

## 15. Customer Dues

Manage credit customers — view outstanding balances, ledger history, POS order payments, and record due payments.

---

### 15.1 List Customers with Dues

**`GET /customers`** — 🔒 Auth required

Returns a paginated list of customers. By default only customers with an outstanding balance (`current_due > 0`) are returned.

**Query Parameters**

| Parameter        | Type    | Default | Description                            |
| ---------------- | ------- | ------- | -------------------------------------- |
| `search`         | string  | —       | Filter by name, phone, or email        |
| `with_dues_only` | boolean | `true`  | Set to `false` to return all customers |
| `per_page`       | integer | `20`    | Results per page                       |

**Response**

```json
{
    "success": true,
    "total_outstanding": 48750.0,
    "data": [
        {
            "id": 12,
            "name": "Rajesh Kumar",
            "phone": "9876543210",
            "email": "rajesh@example.com",
            "current_due": 1250.0
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 3,
        "per_page": 20,
        "total": 48
    }
}
```

> **`total_outstanding`** — sum of `current_due` across **all** customers with balances (not just the current page).

---

### 15.2 Customer Profile

**`GET /customers/{id}`** — 🔒 Auth required

Full customer profile with current due balance and POS order summary.

**Response**

```json
{
    "success": true,
    "data": {
        "id": 12,
        "name": "Rajesh Kumar",
        "phone": "9876543210",
        "country_code": "+91",
        "email": "rajesh@example.com",
        "member_since": "2024-03-15T10:00:00.000000Z",
        "current_due": 1250.0,
        "order_summary": {
            "total_orders": 8,
            "total_billed": 12400.0,
            "total_unpaid": 1250.0
        }
    }
}
```

---

### 15.3 Customer Ledger

**`GET /customers/{id}/ledger`** — 🔒 Auth required

Paginated ledger statement for a specific customer.

**Query Parameters**

| Parameter  | Type    | Default        | Description                           |
| ---------- | ------- | -------------- | ------------------------------------- |
| `from`     | date    | start of month | Filter from date (`YYYY-MM-DD`)       |
| `to`       | date    | today          | Filter to date (`YYYY-MM-DD`)         |
| `type`     | string  | —              | Filter by entry type (e.g. `payment`) |
| `per_page` | integer | `20`           | Results per page                      |

**Response**

```json
{
    "success": true,
    "current_due": 1250.0,
    "data": [
        {
            "id": 45,
            "type": "sale",
            "transaction_date": "2024-03-20",
            "debit": 800.0,
            "credit": 0.0,
            "balance": 1250.0,
            "description": "POS order #ORD-0042",
            "payment_method": null,
            "reference_type": "online_order",
            "reference_id": 42
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 2,
        "per_page": 20,
        "total": 25
    }
}
```

---

### 15.4 Customer POS Orders

**`GET /customers/{id}/orders`** — 🔒 Auth required

Paginated list of POS orders for a customer with payment status.

**Query Parameters**

| Parameter  | Type    | Default | Description                             |
| ---------- | ------- | ------- | --------------------------------------- |
| `status`   | string  | —       | Filter: `paid` \| `partial` \| `unpaid` |
| `per_page` | integer | `20`    | Results per page                        |

**Response**

```json
{
    "success": true,
    "data": [
        {
            "id": 42,
            "order_no": "ORD-0042",
            "total_amount": 800.0,
            "amount_paid": 350.0,
            "balance_due": 450.0,
            "payment_method": "cash",
            "payment_status": "partial",
            "discount_amount": 0.0,
            "status": "DELIVERED",
            "created_at": "2024-03-20T14:30:00.000000Z"
        }
    ],
    "meta": {
        "current_page": 1,
        "last_page": 1,
        "per_page": 20,
        "total": 8
    }
}
```

---

### 15.5 Record Due Payment

**`POST /customers/{id}/payment`** — 🔒 Auth required

Record a payment received from a customer against their outstanding due. Also creates a cash book entry.

**Request Body**

| Field            | Type   | Required | Description                                  |
| ---------------- | ------ | -------- | -------------------------------------------- |
| `amount`         | number | ✅       | Payment amount (must not exceed current due) |
| `payment_method` | string | ✅       | `cash` \| `upi` \| `card` \| `other`         |
| `note`           | string | —        | Optional description / note                  |
| `payment_date`   | date   | —        | `YYYY-MM-DD` (defaults to today)             |

**Response**

```json
{
    "success": true,
    "message": "Payment recorded successfully.",
    "data": {
        "customer_id": 12,
        "customer_name": "Rajesh Kumar",
        "payment_amount": 500.0,
        "previous_due": 1250.0,
        "remaining_due": 750.0,
        "payment_method": "cash",
        "payment_date": "2024-03-22"
    }
}
```

**Error Responses**

| HTTP | Condition                          |
| ---- | ---------------------------------- |
| 404  | Customer not found                 |
| 422  | Validation failed                  |
| 422  | Customer has no outstanding dues   |
| 422  | Amount exceeds current due balance |

**HTTP 422 — Validation failed**

```json
{
    "success": false,
    "message": "Validation failed.",
    "errors": {
        "amount": ["The amount field is required."],
        "payment_method": ["The selected payment method is invalid."]
    }
}
```

---

## 16. GST Rates

### 16.1 List GST Rates

**`GET /gst-rates`** — 🔒 Auth required

Returns all active GST slabs. Use this to populate GST rate pickers in the product create / edit screens.

**Response**

```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "name": "GST 5%",
            "rate": 5.0,
            "cgst": 2.5,
            "sgst": 2.5,
            "igst": 5.0
        },
        {
            "id": 2,
            "name": "GST 12%",
            "rate": 12.0,
            "cgst": 6.0,
            "sgst": 6.0,
            "igst": 12.0
        },
        {
            "id": 3,
            "name": "GST 18%",
            "rate": 18.0,
            "cgst": 9.0,
            "sgst": 9.0,
            "igst": 18.0
        }
    ]
}
```

**Field Notes**

- `rate` — the combined GST percentage (e.g. 18 for 18%)
- `cgst` / `sgst` — half the rate each, for intrastate supplies
- `igst` — full rate for interstate supplies

---

## 17. Reports

Financial reports for profit & loss analysis, GST tax summary, and ledger statements.

All report endpoints accept `from` and `to` query parameters (`YYYY-MM-DD`). Defaults are start-of-month to today.

---

### 17.1 Profit & Loss

**`GET /reports/profit-loss`** — 🔒 Auth required

Summary of revenue, purchases, expenses, and profit for a date range, with a month-by-month breakdown.

**Query Parameters**

| Parameter | Type | Default        | Description               |
| --------- | ---- | -------------- | ------------------------- |
| `from`    | date | start of month | Start date (`YYYY-MM-DD`) |
| `to`      | date | today          | End date (`YYYY-MM-DD`)   |

**Response**

```json
{
    "from": "2024-03-01",
    "to": "2024-03-31",
    "revenue": 125000.0,
    "purchases_total": 72000.0,
    "total_expenses": 8500.0,
    "gross_profit": 53000.0,
    "net_profit": 44500.0,
    "by_month": [
        {
            "month": "2024-03",
            "revenue": 125000.0,
            "orders": 94,
            "purchases": 72000.0,
            "expenses": 8500.0,
            "gross_profit": 53000.0,
            "net_profit": 44500.0
        }
    ]
}
```

**Field Notes**

- `revenue` — sum of non-cancelled order totals
- `gross_profit` = `revenue` − `purchases_total`
- `net_profit` = `gross_profit` − `total_expenses`
- `by_month` — one entry per calendar month within the range; months with purchases or expenses but no sales are still included
- `by_month[].purchases` — purchases cost for that month
- `by_month[].expenses` — expenses for that month
- `by_month[].gross_profit` — `revenue − purchases` for that month
- `by_month[].net_profit` — `revenue − purchases − expenses` for that month

---

### 17.2 Tax / GST Report

**`GET /reports/tax`** — 🔒 Auth required

GSTR-1 / GSTR-2 style GST summary grouped by supply type, with paginated row-level sales data.

**Query Parameters**

| Parameter | Type | Default        | Description               |
| --------- | ---- | -------------- | ------------------------- |
| `from`    | date | start of month | Start date (`YYYY-MM-DD`) |
| `to`      | date | today          | End date (`YYYY-MM-DD`)   |

**Response**

```json
{
    "from": "2024-03-01",
    "to": "2024-03-31",
    "sales_gst": [
        {
            "supply_type": "intrastate",
            "invoice_count": 62,
            "total_taxable": 85000.0,
            "total_cgst": 7650.0,
            "total_sgst": 7650.0,
            "total_igst": 0.0
        }
    ],
    "sales_totals": {
        "total_cgst": 7650.0,
        "total_sgst": 7650.0,
        "total_igst": 1200.0,
        "invoice_count": 94
    },
    "purchase_gst": [
        {
            "supply_type": "intrastate",
            "invoice_count": 5,
            "total_taxable": 60000.0,
            "total_cgst": 5400.0,
            "total_sgst": 5400.0,
            "total_igst": 0.0,
            "total_tax": 10800.0
        }
    ],
    "purchase_totals": {
        "total_taxable": 60000.0,
        "total_cgst": 5400.0,
        "total_sgst": 5400.0,
        "total_igst": 0.0,
        "total_tax": 10800.0
    },
    "sales_rows": {
        "current_page": 1,
        "last_page": 2,
        "per_page": 50,
        "total": 62,
        "data": [
            {
                "id": 101,
                "order_number": "ORD-0101",
                "date": "2024-03-28",
                "total_amount": 1180.0,
                "cgst_amount": 90.0,
                "sgst_amount": 90.0,
                "igst_amount": 0.0,
                "supply_type": "intrastate",
                "customer_gstin": null
            }
        ]
    }
}
```

---

### 17.3 Customer Ledger Report

**`GET /reports/ledger/customers`** — 🔒 Auth required

Customer picker + filtered ledger entries for a specific customer. Returns the full customer list for the picker even when no `customer_id` is provided.

**Query Parameters**

| Parameter     | Type    | Default        | Description                    |
| ------------- | ------- | -------------- | ------------------------------ |
| `from`        | date    | start of month | Start date (`YYYY-MM-DD`)      |
| `to`          | date    | today          | End date (`YYYY-MM-DD`)        |
| `customer_id` | integer | —              | Customer ID to load ledger for |

**Response (no `customer_id`)**

```json
{
    "from": "2024-03-01",
    "to": "2024-03-31",
    "customers": [
        {
            "id": 12,
            "name": "Rajesh Kumar",
            "phone": "9876543210",
            "email": "rajesh@example.com"
        }
    ],
    "customer": null,
    "entries": [],
    "balance": null
}
```

**Response (with `customer_id`)**

```json
{
  "from": "2024-03-01",
  "to": "2024-03-31",
  "customers": [ ... ],
  "customer": {
    "id": 12,
    "name": "Rajesh Kumar",
    "phone": "9876543210",
    "email": "rajesh@example.com"
  },
  "entries": [
    {
      "id": 45,
      "type": "sale",
      "reference_type": "online_order",
      "reference_id": 42,
      "transaction_date": "2024-03-20",
      "debit": 800.00,
      "credit": 0.00,
      "balance": 1250.00,
      "description": "POS order #ORD-0042",
      "payment_method": null
    }
  ],
  "balance": 1250.00
}
```

---

### 17.4 Supplier / Party Ledger Report

**`GET /reports/ledger/suppliers`** — 🔒 Auth required

Party picker + filtered ledger entries for a specific supplier/party. Returns the full party list for the picker even when no `party_id` is provided.

**Query Parameters**

| Parameter  | Type    | Default        | Description                 |
| ---------- | ------- | -------------- | --------------------------- |
| `from`     | date    | start of month | Start date (`YYYY-MM-DD`)   |
| `to`       | date    | today          | End date (`YYYY-MM-DD`)     |
| `party_id` | integer | —              | Party ID to load ledger for |

**Response (no `party_id`)**

```json
{
    "from": "2024-03-01",
    "to": "2024-03-31",
    "parties": [
        {
            "id": 3,
            "name": "Sharma Traders",
            "phone": "9100000001",
            "type": "wholesaler"
        }
    ],
    "party": null,
    "entries": [],
    "balance": null
}
```

**Response (with `party_id`)**

```json
{
  "from": "2024-03-01",
  "to": "2024-03-31",
  "parties": [ ... ],
  "party": {
    "id": 3,
    "name": "Sharma Traders",
    "phone": "9100000001",
    "type": "wholesaler"
  },
  "entries": [
    {
      "id": 18,
      "type": "purchase",
      "reference_type": "purchase",
      "reference_id": 7,
      "transaction_date": "2024-03-10",
      "debit": 15000.00,
      "credit": 0.00,
      "balance": 15000.00,
      "description": "Purchase #PUR-0007",
      "payment_method": null
    }
  ],
  "balance": 15000.00
}
```

---

## Quick Reference

| Module        | Method | Endpoint                                  | Auth   |
| ------------- | ------ | ----------------------------------------- | ------ |
| Auth          | POST   | `/auth/login`                             | Public |
| Auth          | POST   | `/auth/logout`                            | 🔒     |
| Auth          | GET    | `/auth/me`                                | 🔒     |
| Dashboard     | GET    | `/dashboard`                              | 🔒     |
| POS           | GET    | `/pos/products`                           | 🔒     |
| POS           | GET    | `/pos/customer-lookup`                    | 🔒     |
| POS           | POST   | `/pos/order`                              | 🔒     |
| POS           | GET    | `/pos/recent-orders`                      | 🔒     |
| Inventory     | GET    | `/inventory/categories`                   | 🔒     |
| Inventory     | POST   | `/inventory/categories`                   | 🔒     |
| Inventory     | PUT    | `/inventory/categories/{id}`              | 🔒     |
| Inventory     | DELETE | `/inventory/categories/{id}`              | 🔒     |
| Inventory     | POST   | `/inventory/categories/{id}/image`        | 🔒     |
| Inventory     | GET    | `/inventory/subcategories`                | 🔒     |
| Inventory     | POST   | `/inventory/subcategories`                | 🔒     |
| Inventory     | PUT    | `/inventory/subcategories/{id}`           | 🔒     |
| Inventory     | DELETE | `/inventory/subcategories/{id}`           | 🔒     |
| Inventory     | POST   | `/inventory/subcategories/{id}/image`     | 🔒     |
| Inventory     | GET    | `/inventory/products/all`                 | 🔒     |
| Inventory     | GET    | `/inventory/products/search`              | 🔒     |
| Inventory     | GET    | `/inventory/products`                     | 🔒     |
| Inventory     | POST   | `/inventory/products`                     | 🔒     |
| Inventory     | GET    | `/inventory/products/{id}`                | 🔒     |
| Inventory     | PUT    | `/inventory/products/{id}`                | 🔒     |
| Inventory     | DELETE | `/inventory/products/{id}`                | 🔒     |
| Inventory     | POST   | `/inventory/products/{id}/image`          | 🔒     |
| Inventory     | POST   | `/inventory/products/{id}/variants`       | 🔒     |
| Inventory     | PUT    | `/inventory/products/{id}/variants/{vid}` | 🔒     |
| Inventory     | DELETE | `/inventory/products/{id}/variants/{vid}` | 🔒     |
| Inventory     | POST   | `/inventory/adjustment`                   | 🔒     |
| Inventory     | GET    | `/inventory/movements`                    | 🔒     |
| Brands        | GET    | `/brands`                                 | 🔒     |
| Brands        | POST   | `/brands`                                 | 🔒     |
| Brands        | GET    | `/brands/{id}`                            | 🔒     |
| Brands        | PUT    | `/brands/{id}`                            | 🔒     |
| Brands        | DELETE | `/brands/{id}`                            | 🔒     |
| Expenses      | GET    | `/expenses/categories`                    | 🔒     |
| Expenses      | GET    | `/expenses`                               | 🔒     |
| Expenses      | POST   | `/expenses`                               | 🔒     |
| Expenses      | GET    | `/expenses/{id}`                          | 🔒     |
| Expenses      | PUT    | `/expenses/{id}`                          | 🔒     |
| Expenses      | DELETE | `/expenses/{id}`                          | 🔒     |
| Parties       | GET    | `/parties/suppliers`                      | 🔒     |
| Parties       | GET    | `/parties`                                | 🔒     |
| Parties       | POST   | `/parties`                                | 🔒     |
| Parties       | GET    | `/parties/{id}`                           | 🔒     |
| Parties       | PUT    | `/parties/{id}`                           | 🔒     |
| Parties       | DELETE | `/parties/{id}`                           | 🔒     |
| Parties       | GET    | `/parties/{id}/purchases`                 | 🔒     |
| Purchases     | GET    | `/purchases`                              | 🔒     |
| Purchases     | POST   | `/purchases`                              | 🔒     |
| Purchases     | GET    | `/purchases/{id}`                         | 🔒     |
| Purchases     | POST   | `/purchases/{id}/payment`                 | 🔒     |
| Purchases     | GET    | `/purchases/returns`                      | 🔒     |
| Purchases     | POST   | `/purchases/{id}/returns`                 | 🔒     |
| Store         | GET    | `/store/settings`                         | 🔒     |
| Customer Dues | GET    | `/customers`                              | 🔒     |
| Customer Dues | GET    | `/customers/{id}`                         | 🔒     |
| Customer Dues | GET    | `/customers/{id}/ledger`                  | 🔒     |
| Customer Dues | GET    | `/customers/{id}/orders`                  | 🔒     |
| Customer Dues | POST   | `/customers/{id}/payment`                 | 🔒     |
| GST Rates     | GET    | `/gst-rates`                              | 🔒     |
| Reports       | GET    | `/reports/profit-loss`                    | 🔒     |
| Reports       | GET    | `/reports/tax`                            | 🔒     |
| Reports       | GET    | `/reports/ledger/customers`               | 🔒     |
| Reports       | GET    | `/reports/ledger/suppliers`               | 🔒     |

---

## Flutter Implementation Notes

### 1. Storing the token

After login, persist `token` using `flutter_secure_storage` so it survives app restarts:

```dart
const storage = FlutterSecureStorage();
await storage.write(key: 'mdaddy_token', value: response['token']);
```

### 2. Attaching the token to requests

```dart
final token = await storage.read(key: 'mdaddy_token');
final response = await http.get(
  Uri.parse('$baseUrl/inventory/products'),
  headers: {
    'Authorization': 'Bearer $token',
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
);
```

### 3. Handling 401 Unauthorized

When any protected request returns HTTP `401`, the token is expired or revoked. Clear storage and redirect to login.

### 4. Pagination

All list endpoints support `?page=N`. Use `meta.last_page` to know when to stop loading more pages.

```dart
bool hasMore = meta['current_page'] < meta['last_page'];
```

### 5. Date format

- Send dates as `YYYY-MM-DD` (e.g., `"2026-03-30"`)
- Timestamps in responses are ISO 8601 UTC: `"2026-03-30T14:45:00.000000Z"`
