# Flutter Mobile API Documentation

**Base URL:** `https://yourdomain.com/api`  
**Auth:** Laravel Sanctum — Bearer token in `Authorization` header  
**Content-Type:** `application/json`

---

## Table of Contents

1. [Authentication](#1-authentication)
2. [App Settings](#2-app-settings)
3. [Home Page](#3-home-page)
4. [Categories](#4-categories)
5. [Products](#5-products)
6. [AI Search](#6-ai-search)
7. [Delivery](#7-delivery)
8. [User Profile](#8-user-profile)
9. [Addresses](#9-addresses)
10. [Wishlist](#10-wishlist)
11. [Cart](#11-cart)
12. [Orders](#12-orders)
13. [Payments (Razorpay)](#13-payments-razorpay)
14. [Cancel & Returns](#14-cancel--returns)
15. [Notifications (FCM)](#15-notifications-fcm)
16. [Error Responses](#16-error-responses)
17. [Order & Return Status Enums](#17-order--return-status-enums)

---

## 1. Authentication

All protected routes require the header:

```
Authorization: Bearer {token}
```

The token is returned on login (`verify-otp`) and registration.

---

### 1.1 Check if Phone is Registered

`POST /api/check-phone`  
**Auth:** Public

**Request:**

```json
{
    "phone": "9876543210",
    "country_code": "+91"
}
```

**Response 200 — exists:**

```json
{
    "success": true,
    "exists": true,
    "user": {
        "name": "Rahul Sharma",
        "phone": "9876543210",
        "country_code": "+91"
    }
}
```

**Response 200 — not registered:**

```json
{
    "success": true,
    "exists": false,
    "message": "Phone number not registered. Please sign up first."
}
```

---

### 1.2 Send Login OTP

`POST /api/send-otp`  
**Auth:** Public

**Request:**

```json
{
    "phone": "9876543210",
    "country_code": "+91"
}
```

**Response 200:**

```json
{
    "success": true,
    "message": "OTP sent successfully via WhatsApp",
    "user_exists": true,
    "user": {
        "name": "Rahul Sharma",
        "phone": "9876543210",
        "country_code": "+91"
    }
}
```

**Response 404 — not registered:**

```json
{
    "success": false,
    "message": "Phone number not registered. Please sign up first.",
    "user_exists": false
}
```

---

### 1.3 Verify Login OTP

`POST /api/verify-otp`  
**Auth:** Public

**Request:**

```json
{
    "phone": "9876543210",
    "country_code": "+91",
    "otp": "123456"
}
```

**Response 200:**

```json
{
    "success": true,
    "message": "Authenticated successfully",
    "token": "1|aBcDeFgHiJkLmN...",
    "user": {
        "id": 42,
        "name": "Rahul Sharma",
        "email": "rahul@example.com",
        "phone": "9876543210",
        "country_code": "+91",
        "role": "customer"
    }
}
```

**Response 400 — invalid OTP:**

```json
{
    "success": false,
    "message": "Invalid or expired OTP. Please request a new one."
}
```

---

### 1.4 Send Registration OTP

`POST /api/register/send-otp`  
**Auth:** Public

**Request:**

```json
{
    "phone": "9876543210",
    "country_code": "+91"
}
```

**Response 200:**

```json
{
    "success": true,
    "message": "OTP sent successfully via WhatsApp"
}
```

**Response 409 — already registered:**

```json
{
    "success": false,
    "message": "Phone number already registered. Please login instead."
}
```

---

### 1.5 Register

`POST /api/register`  
**Auth:** Public

**Request:**

```json
{
    "phone": "9876543210",
    "country_code": "+91",
    "otp": "123456",
    "name": "Rahul Sharma",
    "email": "rahul@example.com",
    "full_address": "12, MG Road, Koramangala",
    "city": "Bengaluru",
    "pincode": "560034",
    "state": null,
    "landmark": "Near Sony Centre",
    "address_type": "home"
}
```

> **Notes:**
>
> - `email` — optional (nullable)
> - `pincode` — required in **pincode mode**, nullable in **state mode**
> - `state` — required in **state mode**, nullable in **pincode mode**  
>   Check the delivery mode first via `GET /api/delivery-mode`
> - `address_type` — `"home"` | `"work"` | `"other"`

**Response 201:**

```json
{
    "success": true,
    "message": "Registration successful",
    "token": "1|aBcDeFgHiJkLmN...",
    "user": {
        "id": 43,
        "name": "Rahul Sharma",
        "email": "rahul@example.com",
        "phone": "9876543210",
        "country_code": "+91",
        "role": "customer"
    }
}
```

---

### 1.6 Logout

`POST /api/logout`  
**Auth:** Required

**Request:** _(no body)_

**Response 200:**

```json
{
    "success": true,
    "message": "Logged out successfully"
}
```

---

### 1.7 Get Authenticated User

`GET /api/me`  
**Auth:** Required

**Response 200:**

```json
{
    "success": true,
    "authenticated": true,
    "user": {
        "id": 42,
        "name": "Rahul Sharma",
        "email": "rahul@example.com",
        "phone": "9876543210",
        "country_code": "+91",
        "role": "customer"
    }
}
```

---

## 2. App Settings

### 2.1 Payment Settings (Public)

`GET /api/settings/payment`  
**Auth:** Public

**Response 200:**

```json
{
    "cod_enabled": true,
    "online_payment_enabled": true,
    "razorpay_key": "rzp_live_xxxxxxxxxxxxxxxx"
}
```

---

### 2.2 Payment Methods (Protected)

`GET /api/settings/payment-methods`  
**Auth:** Required

**Response 200:**

```json
{
    "cod": true,
    "razorpay": true,
    "wallet": false
}
```

---

## 3. Home Page

### 3.1 Get Home Data

`GET /api/home`  
**Auth:** Public

**Response 200:**

```json
{
    "success": true,
    "data": {
        "banners": [
            {
                "id": 1,
                "image": "https://yourdomain.com/storage/banners/banner1.jpg",
                "title": "Summer Sale",
                "link": "https://yourdomain.com/sale"
            }
        ],
        "categories": [
            {
                "id": 3,
                "name": "Fruits",
                "image": "https://yourdomain.com/storage/categories/fruits.png"
            }
        ],
        "featured_products": [
            /* see Product Object */
        ],
        "popular_products": [
            /* see Product Object */
        ]
    }
}
```

---

## 4. Categories

### 4.1 List Categories

`GET /api/categories`  
**Auth:** Public

**Response 200:**

```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "name": "Vegetables",
            "image": "https://yourdomain.com/storage/categories/veg.png",
            "subcategories": [{ "id": 5, "name": "Leafy Greens" }]
        }
    ]
}
```

---

### 4.2 Get Category

`GET /api/categories/{id}`  
**Auth:** Public

---

## 5. Products

### Product Object

```json
{
    "id": 10,
    "name": "Fresh Spinach",
    "short_name": "Spinach",
    "description": "Farm fresh organic spinach",
    "weight": "250",
    "original_price": 40.0,
    "selling_price": 35.0,
    "discount": 12,
    "stock": 100,
    "image": "https://yourdomain.com/storage/products/spinach.jpg",
    "is_popular": true,
    "category_id": 1,
    "subcategory_id": 5,
    "barcode": "8901234567890",
    "is_wishlisted": false,
    "features": []
}
```

---

### 5.1 List Products

`GET /api/products`  
**Auth:** Public

**Query Parameters:**

| Param            | Type    | Description                                                                         |
| ---------------- | ------- | ----------------------------------------------------------------------------------- |
| `search`         | string  | Search in product name                                                              |
| `category_id`    | integer | Filter by category                                                                  |
| `subcategory_id` | integer | Filter by subcategory                                                               |
| `min_price`      | number  | Minimum selling price                                                               |
| `max_price`      | number  | Maximum selling price                                                               |
| `sort`           | string  | `price_low` \| `price_high` \| `name_asc` \| `name_desc` \| `popular` \| `discount` |
| `per_page`       | integer | Items per page (default: 20)                                                        |
| `page`           | integer | Page number                                                                         |

**Response 200:**

```json
{
    "success": true,
    "data": {
        "products": [
            /* Product Object */
        ],
        "pagination": {
            "current_page": 1,
            "last_page": 5,
            "per_page": 20,
            "total": 98
        }
    }
}
```

---

### 5.2 Get Product Details

`GET /api/products/{id}`  
**Auth:** Public

**Response 200:**

```json
{
    "success": true,
    "data": {
        "product": {
            /* Product Object */
        },
        "gallery_images": [
            {
                "id": 3,
                "image": "https://yourdomain.com/storage/products/spinach_2.jpg",
                "sort_order": 1
            }
        ],
        "features": [{ "id": 1, "name": "Origin", "value": "Karnataka" }],
        "category": { "id": 1, "name": "Vegetables" },
        "subcategory": { "id": 5, "name": "Leafy Greens" },
        "related_products": [
            /* Product Object */
        ]
    }
}
```

---

### 5.3 Featured Products

`GET /api/products/featured/list`  
**Auth:** Public

**Query:** `?limit=10`

**Response 200:**

```json
{
    "success": true,
    "data": {
        "products": [
            /* Product Object */
        ],
        "total": 6
    }
}
```

---

### 5.4 Popular Products

`GET /api/products/popular/list`  
**Auth:** Public

**Query:** `?limit=10`

**Response 200:** _(same structure as Featured Products)_

---

### 5.5 Search Products

`GET /api/products/search?q=spinach`  
**Auth:** Public

---

### 5.6 AI-Powered Search

`POST /api/search/ai`  
**Auth:** Public

**Request:**

```json
{
    "query": "I need something healthy for breakfast"
}
```

**Response 200:**

```json
{
    "success": true,
    "data": {
        "products": [
            /* Product Object */
        ],
        "query_interpretation": "Showing healthy breakfast options"
    }
}
```

---

## 6. AI Search

> See [5.6 AI-Powered Search](#56-ai-powered-search)

---

## 7. Delivery

### 7.1 Get Delivery Mode

`GET /api/delivery-mode`  
**Auth:** Public

**Response 200:**

```json
{
    "success": true,
    "mode": "pincode"
}
```

> `mode` — `"pincode"` | `"state"`  
> Use this to decide whether to show a pincode input or state dropdown in the address form.

---

### 7.2 Get Available Delivery States

`GET /api/delivery-states`  
**Auth:** Public

**Response 200:**

```json
{
    "success": true,
    "states": [
        { "state_name": "Karnataka", "delivery_charge": 40.0 },
        { "state_name": "Tamil Nadu", "delivery_charge": 50.0 }
    ]
}
```

---

### 7.3 Check Delivery by Pincode

`GET /api/check-delivery/{pincode}`  
**Auth:** Public

**Example:** `GET /api/check-delivery/560034`

**Response 200 — deliverable:**

```json
{
    "success": true,
    "is_deliverable": true,
    "pincode": "560034",
    "delivery_charge": 30.0
}
```

**Response 200 — not deliverable:**

```json
{
    "success": true,
    "is_deliverable": false,
    "pincode": "999999",
    "message": "Delivery not available for this pincode"
}
```

---

### 7.4 Check Delivery by State

`GET /api/check-delivery-state/{state}`  
**Auth:** Public

**Example:** `GET /api/check-delivery-state/Karnataka`

**Response 200 — deliverable:**

```json
{
    "success": true,
    "is_deliverable": true,
    "state": "Karnataka",
    "delivery_charge": 40.0
}
```

---

### 7.5 Get Available Pincodes

`GET /api/pincodes`  
**Auth:** Public

**Response 200:**

```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "pincode": "560034",
            "area_name": "Koramangala",
            "delivery_charge": 30.0
        }
    ],
    "total": 12
}
```

---

### 7.6 Get Time Slots

`GET /api/time-slots`  
**Auth:** Public

**Response 200:**

```json
{
    "success": true,
    "data": [
        {
            "id": 1,
            "min_time": "09:00",
            "max_time": "12:00",
            "label": "09:00 - 12:00"
        },
        {
            "id": 2,
            "min_time": "14:00",
            "max_time": "18:00",
            "label": "14:00 - 18:00"
        }
    ],
    "total": 2
}
```

---

## 8. User Profile

### 8.1 Get Profile

`GET /api/user/profile`  
**Auth:** Required

**Response 200:**

```json
{
    "success": true,
    "user": {
        "id": 42,
        "name": "Rahul Sharma",
        "email": "rahul@example.com",
        "phone": "9876543210",
        "country_code": "+91",
        "role": "customer",
        "is_active": true,
        "phone_verified_at": "2025-01-15T10:30:00.000000Z",
        "created_at": "2025-01-15T10:25:00.000000Z",
        "addresses": [
            /* Address Object */
        ]
    }
}
```

---

### 8.2 Update Profile

`PUT /api/user/profile`  
**Auth:** Required

**Request:**

```json
{
    "name": "Rahul Kumar Sharma",
    "email": "newemail@example.com"
}
```

> All fields are optional (use `sometimes`). Only send what needs updating.

**Response 200:**

```json
{
    "success": true,
    "message": "Profile updated successfully",
    "user": {
        "id": 42,
        "name": "Rahul Kumar Sharma",
        "email": "newemail@example.com",
        "phone": "9876543210",
        "country_code": "+91",
        "role": "customer"
    }
}
```

---

## 9. Addresses

### Address Object

```json
{
    "id": 5,
    "full_address": "12, MG Road, Koramangala",
    "city": "Bengaluru",
    "pincode": "560034",
    "state": null,
    "landmark": "Near Sony Centre",
    "address_type": "home",
    "is_default": true,
    "is_deliverable": true,
    "delivery_charge": 30.0,
    "created_at": "2025-01-15T10:25:00.000000Z",
    "updated_at": "2025-01-15T10:25:00.000000Z"
}
```

---

### 9.1 List Addresses

`GET /api/user/addresses`  
**Auth:** Required

**Response 200:**

```json
{
    "success": true,
    "addresses": [
        /* Address Object */
    ]
}
```

---

### 9.2 Add Address

`POST /api/user/addresses`  
**Auth:** Required

**Request:**

```json
{
    "full_address": "45, Brigade Road",
    "city": "Bengaluru",
    "pincode": "560001",
    "state": null,
    "landmark": "Next to KFC",
    "address_type": "work",
    "is_default": false
}
```

> - `pincode` / `state` — send whichever the delivery mode requires; both nullable
> - `address_type` — `"home"` | `"work"` | `"other"`

**Response 201:**

```json
{
    "success": true,
    "message": "Address added successfully",
    "address": {
        /* Address Object */
    }
}
```

---

### 9.3 Update Address

`PUT /api/user/addresses/{id}`  
**Auth:** Required

**Request:** _(all fields optional — send only what changes)_

```json
{
    "full_address": "45, Brigade Road, 2nd Floor",
    "pincode": "560001",
    "is_default": true
}
```

**Response 200:**

```json
{
    "success": true,
    "message": "Address updated successfully",
    "address": {
        /* Address Object */
    }
}
```

---

### 9.4 Delete Address

`DELETE /api/user/addresses/{id}`  
**Auth:** Required

**Response 200:**

```json
{
    "success": true,
    "message": "Address deleted successfully"
}
```

---

## 10. Wishlist

### 10.1 Get Wishlist

`GET /api/wishlist`  
**Auth:** Required

**Response 200:**

```json
{
    "success": true,
    "data": {
        "products": [
            /* Product Object with is_wishlisted: true */
        ],
        "total": 3
    }
}
```

---

### 10.2 Toggle Wishlist

`POST /api/wishlist/toggle`  
**Auth:** Required

**Request:**

```json
{
    "product_id": 10
}
```

**Response 200 — added:**

```json
{
    "success": true,
    "message": "Added to wishlist",
    "wishlisted": true
}
```

**Response 200 — removed:**

```json
{
    "success": true,
    "message": "Removed from wishlist",
    "wishlisted": false
}
```

---

## 11. Cart

> **Note:** The cart endpoints exist but use a generic cart model. For this app the recommended pattern is to manage cart state locally in Flutter and only call the Orders API to place orders. The endpoints below are available if server-side cart is needed.

### 11.1 Get Cart

`GET /api/cart`  
**Auth:** Required

**Response 200:**

```json
{
    "success": true,
    "cart": [
        {
            "id": 1,
            "product_id": 10,
            "quantity": 2,
            "price": 35.0,
            "product": {
                /* Product Object */
            }
        }
    ],
    "total": 70.0
}
```

---

### 11.2 Add to Cart

`POST /api/cart/add`  
**Auth:** Required

**Request:**

```json
{
    "product_id": 10,
    "quantity": 2
}
```

**Response 200:**

```json
{
    "success": true,
    "message": "Item added to cart successfully",
    "cart_item": { "id": 1, "product_id": 10, "quantity": 2, "price": 35.0 }
}
```

---

### 11.3 Update Cart Item

`PUT /api/cart/{id}`  
**Auth:** Required

**Request:**

```json
{ "quantity": 3 }
```

---

### 11.4 Remove from Cart

`DELETE /api/cart/{id}`  
**Auth:** Required

**Response 200:**

```json
{ "success": true, "message": "Item removed from cart successfully" }
```

---

### 11.5 Clear Cart

`DELETE /api/cart`  
**Auth:** Required

---

### 11.6 Cart Count

`GET /api/cart/count`  
**Auth:** Required

**Response 200:**

```json
{ "success": true, "count": 5 }
```

---

## 12. Orders

### Order Object

```json
{
    "id": 101,
    "order_no": "ORD2025011400A3F2",
    "user_id": 42,
    "address_id": 5,
    "total_amount": 135.0,
    "delivery_charge": 30.0,
    "payment_method": "COD",
    "payment_status": null,
    "status": "NEW",
    "delivery_notes": "Leave at door",
    "cancelled_at": null,
    "cancel_reason": null,
    "cancel_note": null,
    "min_time": "09:00",
    "max_time": "12:00",
    "full_address": "12, MG Road, Koramangala",
    "city": "Bengaluru",
    "pincode": "560034",
    "landmark": "Near Sony Centre",
    "created_at": "2025-01-14T08:30:00.000000Z",
    "items": [
        {
            "id": 201,
            "online_order_id": 101,
            "product_id": 10,
            "quantity": 3,
            "price": 35.0,
            "tax_rate": 0,
            "tax_amount": 0.0,
            "pname": "Fresh Spinach",
            "sname": "Spinach",
            "pimg": "https://yourdomain.com/storage/products/spinach.jpg",
            "pgms": "250"
        }
    ]
}
```

**Order Status Values:** `NEW` → `CONFIRMED` → `DISPATCHED` → `DELIVERED` | `CANCELLED`

---

### 12.1 Place Order (COD)

`POST /api/orders`  
**Auth:** Required

**Request:**

```json
{
    "items": [
        { "product_id": 10, "quantity": 3 },
        { "product_id": 15, "quantity": 1 }
    ],
    "address_id": 5,
    "time_slot_id": 1,
    "payment_method": "COD",
    "delivery_notes": "Leave at door"
}
```

> `payment_method` — `"COD"` | `"ONLINE"`

**Response 201:**

```json
{
    "success": true,
    "message": "Order placed successfully",
    "order": {
        "id": 101,
        "order_no": "ORD2025011400A3F2",
        "total_amount": 135.0,
        "delivery_charge": 30.0,
        "payment_method": "COD",
        "status": "NEW",
        "created_at": "2025-01-14T08:30:00.000000Z"
    }
}
```

---

### 12.2 Get Orders List

`GET /api/orders`  
**Auth:** Required

**Query Parameters:**

| Param    | Type    | Description                                |
| -------- | ------- | ------------------------------------------ |
| `limit`  | integer | Max results (default: 10)                  |
| `status` | string  | Filter by status (e.g. `NEW`, `DELIVERED`) |

**Response 200:**

```json
{
    "success": true,
    "orders": [
        /* Order Object */
    ]
}
```

---

### 12.3 Get Order Details

`GET /api/orders/{orderNo}`  
**Auth:** Required

**Example:** `GET /api/orders/ORD2025011400A3F2`

**Response 200:**

```json
{
    "success": true,
    "order": {
        /* Order Object */
    }
}
```

---

## 13. Payments (Razorpay)

### Online Payment Flow

```
1. GET  /api/razorpay/key              → get key_id
2. POST /api/razorpay/create-order     → get razorpay_order_id + amount
3.      [Open Razorpay SDK in Flutter]
4. POST /api/razorpay/verify-payment   → verify signature + place order
```

---

### 13.1 Get Razorpay Key

`GET /api/razorpay/key`  
**Auth:** Required

**Response 200:**

```json
{
    "success": true,
    "data": {
        "key": "rzp_live_xxxxxxxxxxxxxxxx"
    }
}
```

---

### 13.2 Create Razorpay Order

`POST /api/razorpay/create-order`  
**Auth:** Required

**Request:**

```json
{
    "items": [{ "product_id": 10, "quantity": 3 }],
    "address_id": 5,
    "time_slot_id": 1,
    "delivery_notes": "Leave at door"
}
```

**Response 200:**

```json
{
    "success": true,
    "data": {
        "razorpay_order_id": "order_xxxxxxxxxxxxxx",
        "razorpay_key": "rzp_live_xxxxxxxxxxxxxxxx",
        "amount": 135.0,
        "currency": "INR",
        "order_no": "ORD2025011400A3F2",
        "user": {
            "name": "Rahul Sharma",
            "email": "rahul@example.com",
            "phone": "9876543210"
        }
    }
}
```

---

### 13.3 Verify Payment & Place Order

`POST /api/razorpay/verify-payment`  
**Auth:** Required

**Request:**

```json
{
    "razorpay_payment_id": "pay_xxxxxxxxxxxxxx",
    "razorpay_order_id": "order_xxxxxxxxxxxxxx",
    "razorpay_signature": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    "items": [{ "product_id": 10, "quantity": 3 }],
    "address_id": 5,
    "time_slot_id": 1,
    "delivery_notes": "Leave at door"
}
```

> Send the **same items/address/time_slot** used in `create-order`.

**Response 200:**

```json
{
    "success": true,
    "message": "Order placed successfully",
    "data": {
        "order_no": "ORD2025011400A3F2",
        "order_id": 101,
        "total_amount": 135.0,
        "delivery_charge": 30.0,
        "payment_status": "PAID",
        "status": "NEW",
        "time_slot": {
            "id": 1,
            "min_time": "09:00",
            "max_time": "12:00"
        }
    }
}
```

**Response 400 — signature mismatch:**

```json
{
    "success": false,
    "message": "Payment verification failed",
    "error": "Invalid payment signature"
}
```

---

## 14. Cancel & Returns

### 14.1 Cancel Order

`POST /api/orders/{orderNo}/cancel`  
**Auth:** Required

> Only orders with status `NEW` can be cancelled.

**Request:**

```json
{
    "cancel_reason": "Ordered by mistake",
    "cancel_note": "Please process refund if any payment was made"
}
```

| Field           | Required | Type   | Max  |
| --------------- | -------- | ------ | ---- |
| `cancel_reason` | ✅       | string | 255  |
| `cancel_note`   | ❌       | string | 1000 |

**Response 200:**

```json
{
    "success": true,
    "message": "Order cancelled successfully."
}
```

**Response 422 — wrong status:**

```json
{
    "success": false,
    "message": "Only new orders can be cancelled."
}
```

---

### 14.2 Request Return

`POST /api/orders/{orderNo}/return`  
**Auth:** Required

> Only orders with status `DELIVERED` and no active return request can have returns.

**Request:**

```json
{
    "overall_note": "Products were damaged on arrival",
    "items": [
        {
            "order_item_id": 201,
            "product_id": 10,
            "product_name": "Fresh Spinach",
            "quantity_returned": 3,
            "unit_price": 35.0,
            "return_reason": "Damaged / Spoiled",
            "return_note": "Leaves were yellow and wilted"
        }
    ]
}
```

| Field                       | Required | Type              |
| --------------------------- | -------- | ----------------- |
| `overall_note`              | ❌       | string (max 1000) |
| `items`                     | ✅       | array, min 1      |
| `items[].order_item_id`     | ✅       | integer           |
| `items[].product_id`        | ✅       | integer           |
| `items[].product_name`      | ✅       | string (max 255)  |
| `items[].quantity_returned` | ✅       | integer ≥ 1       |
| `items[].unit_price`        | ✅       | number ≥ 0        |
| `items[].return_reason`     | ✅       | string (max 255)  |
| `items[].return_note`       | ❌       | string (max 1000) |

**Response 201:**

```json
{
    "success": true,
    "message": "Return request submitted successfully.",
    "return_id": 7
}
```

**Response 422 — already returned:**

```json
{
    "success": false,
    "message": "A return request already exists for this order."
}
```

---

### 14.3 Get Return Status

`GET /api/orders/{orderNo}/return`  
**Auth:** Required

**Response 200 — return exists:**

```json
{
    "success": true,
    "return": {
        "id": 7,
        "online_order_id": 101,
        "user_id": 42,
        "status": "PENDING",
        "overall_note": "Products were damaged on arrival",
        "admin_note": null,
        "created_at": "2025-01-20T14:00:00.000000Z",
        "updated_at": "2025-01-20T14:00:00.000000Z",
        "items": [
            {
                "id": 12,
                "order_return_id": 7,
                "order_item_id": 201,
                "product_id": 10,
                "product_name": "Fresh Spinach",
                "quantity_returned": 3,
                "unit_price": 35.0,
                "return_reason": "Damaged / Spoiled",
                "return_note": "Leaves were yellow and wilted",
                "created_at": "2025-01-20T14:00:00.000000Z"
            }
        ]
    }
}
```

**Response 200 — no return:**

```json
{
    "success": true,
    "return": null
}
```

**Return Status Values:** `PENDING` → `APPROVED` | `REJECTED`

---

## 15. Notifications (FCM)

### 15.1 Register Token (Guest / Public)

`POST /api/fcm/register-token`  
**Auth:** Public

**Request:**

```json
{
    "token": "fcm_device_token_here",
    "platform": "android"
}
```

---

### 15.2 Register Token (Authenticated)

`POST /api/fcm/register`  
**Auth:** Required

**Request:**

```json
{
    "token": "fcm_device_token_here",
    "platform": "android"
}
```

---

### 15.3 Get Registered Devices

`GET /api/fcm/devices`  
**Auth:** Required

---

### 15.4 Remove Device

`DELETE /api/fcm/devices/{id}`  
**Auth:** Required

---

## 16. Error Responses

### Validation Error (422)

```json
{
    "success": false,
    "message": "Validation failed",
    "errors": {
        "phone": ["The phone field is required."],
        "items": ["The items field must have at least 1 items."]
    }
}
```

### Unauthenticated (401)

```json
{
    "success": false,
    "message": "Unauthenticated"
}
```

### Not Found (404)

```json
{
    "success": false,
    "message": "Order not found."
}
```

### Server Error (500)

```json
{
    "success": false,
    "message": "Failed to place order. Please try again."
}
```

---

## 17. Order & Return Status Enums

### Order Status

| Value        | Description                         |
| ------------ | ----------------------------------- |
| `NEW`        | Order placed, awaiting confirmation |
| `CONFIRMED`  | Order confirmed by admin            |
| `DISPATCHED` | Out for delivery                    |
| `DELIVERED`  | Delivery completed                  |
| `CANCELLED`  | Cancelled by customer or admin      |

### Return Status

| Value      | Description                             |
| ---------- | --------------------------------------- |
| `PENDING`  | Return requested, awaiting admin review |
| `APPROVED` | Return approved                         |
| `REJECTED` | Return rejected by admin                |

### Payment Method

| Value      | Description                         |
| ---------- | ----------------------------------- |
| `COD`      | Cash on Delivery                    |
| `ONLINE`   | Online payment (Razorpay)           |
| `RAZORPAY` | Set after Razorpay payment verified |

### Address Type

| Value   |
| ------- |
| `home`  |
| `work`  |
| `other` |

### Delivery Mode

| Value     | Address Field Required |
| --------- | ---------------------- |
| `pincode` | `pincode`              |
| `state`   | `state`                |

---

## 18. Quick Reference

### Public Endpoints (No Auth)

| Method | URL                                 | Description           |
| ------ | ----------------------------------- | --------------------- |
| GET    | `/api/home`                         | Home data             |
| GET    | `/api/settings/payment`             | Payment config        |
| GET    | `/api/categories`                   | All categories        |
| GET    | `/api/products`                     | Product listing       |
| GET    | `/api/products/{id}`                | Product detail        |
| GET    | `/api/products/featured/list`       | Featured products     |
| GET    | `/api/products/popular/list`        | Popular products      |
| GET    | `/api/products/search`              | Search                |
| POST   | `/api/search/ai`                    | AI search             |
| GET    | `/api/pincodes`                     | Delivery pincodes     |
| GET    | `/api/time-slots`                   | Time slots            |
| GET    | `/api/delivery-mode`                | Delivery mode         |
| GET    | `/api/delivery-states`              | Delivery states       |
| GET    | `/api/check-delivery/{pincode}`     | Check pincode         |
| GET    | `/api/check-delivery-state/{state}` | Check state           |
| POST   | `/api/check-phone`                  | Check if registered   |
| POST   | `/api/send-otp`                     | Send login OTP        |
| POST   | `/api/verify-otp`                   | Verify login OTP      |
| POST   | `/api/register/send-otp`            | Send registration OTP |
| POST   | `/api/register`                     | Register              |

### Protected Endpoints (Bearer Token Required)

| Method | URL                             | Description           |
| ------ | ------------------------------- | --------------------- |
| GET    | `/api/me`                       | Auth check            |
| POST   | `/api/logout`                   | Logout                |
| GET    | `/api/user/profile`             | Get profile           |
| PUT    | `/api/user/profile`             | Update profile        |
| GET    | `/api/user/addresses`           | List addresses        |
| POST   | `/api/user/addresses`           | Add address           |
| PUT    | `/api/user/addresses/{id}`      | Update address        |
| DELETE | `/api/user/addresses/{id}`      | Delete address        |
| GET    | `/api/wishlist`                 | Get wishlist          |
| POST   | `/api/wishlist/toggle`          | Toggle wishlist       |
| GET    | `/api/cart`                     | Get cart              |
| POST   | `/api/cart/add`                 | Add to cart           |
| PUT    | `/api/cart/{id}`                | Update cart item      |
| DELETE | `/api/cart/{id}`                | Remove cart item      |
| DELETE | `/api/cart`                     | Clear cart            |
| GET    | `/api/cart/count`               | Cart count            |
| POST   | `/api/orders`                   | Place order (COD)     |
| GET    | `/api/orders`                   | Order list            |
| GET    | `/api/orders/{orderNo}`         | Order detail          |
| POST   | `/api/orders/{orderNo}/cancel`  | Cancel order          |
| POST   | `/api/orders/{orderNo}/return`  | Request return        |
| GET    | `/api/orders/{orderNo}/return`  | Return status         |
| GET    | `/api/razorpay/key`             | Razorpay key          |
| POST   | `/api/razorpay/create-order`    | Create Razorpay order |
| POST   | `/api/razorpay/verify-payment`  | Verify & place order  |
| GET    | `/api/settings/payment-methods` | Payment methods       |
| POST   | `/api/fcm/register`             | Register FCM token    |
| GET    | `/api/fcm/devices`              | List devices          |
| DELETE | `/api/fcm/devices/{id}`         | Remove device         |
