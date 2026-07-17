# Deals API — Flutter Integration Guide

**Base URL:** `https://your-domain.com/api`  
**Authentication:** Not required for deal endpoints (public)  
**Content-Type:** `application/json`

---

## Table of Contents

1. [Deal Object Reference](#1-deal-object-reference)
2. [Deal Types Explained](#2-deal-types-explained)
3. [GET /home — Deals in Home Response](#3-get-home--deals-in-home-response)
4. [GET /deals — List All Active Deals](#4-get-deals--list-all-active-deals)
5. [GET /deals/{id} — Single Deal with Products](#5-get-dealsid--single-deal-with-products)
6. [Error Handling](#6-error-handling)

---

## 1. Deal Object Reference

| Field          | Type               | Description                                                      |
| -------------- | ------------------ | ---------------------------------------------------------------- |
| `id`           | `int`              | Unique deal ID                                                   |
| `title`        | `string`           | Deal name e.g. "Summer Sale"                                     |
| `description`  | `string\|null`     | Optional longer description                                      |
| `image`        | `string\|null`     | Raw storage path (use `image_url` instead)                       |
| `image_url`    | `string\|null`     | Full CDN/public URL of deal banner image                         |
| `badge_label`  | `string\|null`     | Short promo badge e.g. `"🔥 20% OFF"`                            |
| `bg_color`     | `string`           | Hex color for card background e.g. `"#FF5733"`                   |
| `type`         | `string`           | One of: `percentage`, `fixed`, `flat_price`, `buy_x_get_y`       |
| `value`        | `double`           | Discount value (meaning depends on `type`)                       |
| `buy_qty`      | `int`              | Only relevant for `buy_x_get_y` — qty to buy                     |
| `get_qty`      | `int`              | Only relevant for `buy_x_get_y` — qty given free                 |
| `scope`        | `string`           | One of: `product`, `category`, `bundle`                          |
| `priority`     | `int`              | Higher number = higher priority when multiple deals conflict     |
| `is_active`    | `bool`             | Always `true` in API responses (inactive deals are filtered out) |
| `starts_at`    | `string\|null`     | ISO 8601 datetime — deal start time                              |
| `ends_at`      | `string\|null`     | ISO 8601 datetime — deal end time (null = no expiry)             |
| `product_ids`  | `int[]`            | List of product IDs included in this deal                        |
| `category_ids` | `int[]`            | List of category IDs included in this deal                       |
| `products`     | `ProductPreview[]` | Preview products (max 10 on list, paginated on detail)           |

---

## 2. Deal Types Explained

### `percentage`

Discount by a percentage of the selling price.

- `value` = percentage (e.g. `20` means 20% off)
- `deal_price = selling_price - (selling_price × value / 100)`

### `fixed`

Flat amount deducted from selling price.

- `value` = rupee amount to subtract (e.g. `50` means ₹50 off)
- `deal_price = selling_price - value`

### `flat_price`

Override price regardless of original.

- `value` = new fixed price (e.g. `199` means the product is ₹199)
- `deal_price = value`

### `buy_x_get_y`

Buy X items, get Y items free. Price per unit is unchanged.

- `value` is ignored for pricing
- `buy_qty` = items customer pays for
- `get_qty` = items customer gets free
- `deal_price = selling_price` (same unit price)
- Free items added at cart level: `free_qty = floor(cart_qty / buy_qty) × get_qty`

**Example:** `buy_qty: 2, get_qty: 1` → Buy 2, Get 1 Free. Add 4 to cart → 2 free items. Total dispatched = 6.

---

## 3. GET /home — Deals in Home Response

The home endpoint bundles deals alongside banners, categories, and products so your app can render everything on a single request.

```
GET /api/home
```

**Authentication:** None  
**Deals key:** `data.deals` — same deal objects as `GET /api/deals`, each with up to 10 product previews.

### Relevant portion of the response

```json
{
    "success": true,
    "data": {
        "banners": ["..."],
        "categories": ["..."],
        "featured_products": ["..."],
        "popular_products": ["..."],
        "deals": [
            {
                "id": 1,
                "title": "Summer Splash Sale",
                "description": "Up to 20% off on selected beverages",
                "image_url": "https://cdn.yourdomain.com/deals/summer_banner.jpg",
                "badge_label": "🔥 20% OFF",
                "bg_color": "#FF5733",
                "type": "percentage",
                "value": "20.00",
                "buy_qty": 1,
                "get_qty": 1,
                "scope": "category",
                "priority": 10,
                "is_active": true,
                "starts_at": "2026-02-01T00:00:00.000000Z",
                "ends_at": "2026-03-31T23:59:59.000000Z",
                "product_ids": [],
                "category_ids": [3, 7],
                "products": [
                    {
                        "id": 42,
                        "pname": "Mango Juice 1L",
                        "sname": "Mango Juice",
                        "pimg": "https://cdn.yourdomain.com/products/mango.jpg",
                        "sprice": "120.00",
                        "pgms": "1000",
                        "deal": {
                            "type": "percentage",
                            "value": "20.00",
                            "buy_qty": 1,
                            "get_qty": 1,
                            "deal_price": 96.0,
                            "original_price": 120.0,
                            "badge_label": "🔥 20% OFF",
                            "bg_color": "#FF5733"
                        }
                    }
                ]
            },
            {
                "id": 2,
                "title": "Buy 2 Get 1 Free",
                "description": null,
                "image_url": null,
                "badge_label": "Buy 2 Get 1 FREE",
                "bg_color": "#27AE60",
                "type": "buy_x_get_y",
                "value": "0.00",
                "buy_qty": 2,
                "get_qty": 1,
                "scope": "product",
                "priority": 5,
                "is_active": true,
                "starts_at": null,
                "ends_at": null,
                "product_ids": [18, 19, 25],
                "category_ids": [],
                "products": ["..."]
            }
        ]
    }
}
```

> **Tip:** Use `data.deals` on the home screen to render a horizontal deals carousel. Navigate to `GET /api/deals/{id}` when the user taps a deal card to load its full paginated product list.

---

## 4. GET /deals — List All Active Deals

Returns all currently active deals with up to 10 product previews each.

```
GET /api/deals
```

### Query Parameters

None required.

### Sample Response

```json
{
    "success": true,
    "total": 2,
    "data": [
        {
            "id": 1,
            "title": "Summer Splash Sale",
            "description": "Up to 20% off on selected beverages",
            "image": "deals/summer_banner.jpg",
            "image_url": "https://cdn.yourdomain.com/deals/summer_banner.jpg",
            "badge_label": "🔥 20% OFF",
            "bg_color": "#FF5733",
            "type": "percentage",
            "value": "20.00",
            "buy_qty": 1,
            "get_qty": 1,
            "scope": "category",
            "priority": 10,
            "is_active": true,
            "starts_at": "2026-02-01T00:00:00.000000Z",
            "ends_at": "2026-03-31T23:59:59.000000Z",
            "created_at": "2026-01-28T12:00:00.000000Z",
            "updated_at": "2026-01-28T12:00:00.000000Z",
            "product_ids": [],
            "category_ids": [3, 7],
            "products": [
                {
                    "id": 42,
                    "pname": "Mango Juice 1L",
                    "sname": "Mango Juice",
                    "pimg": "https://cdn.yourdomain.com/products/mango.jpg",
                    "sprice": "120.00",
                    "pgms": "1000",
                    "deal": {
                        "id": 1,
                        "title": "Summer Splash Sale",
                        "type": "percentage",
                        "value": "20.00",
                        "buy_qty": 1,
                        "get_qty": 1,
                        "badge_label": "🔥 20% OFF",
                        "bg_color": "#FF5733",
                        "deal_price": 96.0,
                        "original_price": 120.0,
                        "image_url": "https://cdn.yourdomain.com/deals/summer_banner.jpg"
                    }
                }
            ]
        },
        {
            "id": 2,
            "title": "Buy 2 Get 1 Free",
            "description": null,
            "image": null,
            "image_url": null,
            "badge_label": "Buy 2 Get 1 FREE",
            "bg_color": "#27AE60",
            "type": "buy_x_get_y",
            "value": "0.00",
            "buy_qty": 2,
            "get_qty": 1,
            "scope": "product",
            "priority": 5,
            "is_active": true,
            "starts_at": null,
            "ends_at": null,
            "created_at": "2026-02-10T08:00:00.000000Z",
            "updated_at": "2026-02-10T08:00:00.000000Z",
            "product_ids": [18, 19, 25],
            "category_ids": [],
            "products": [
                {
                    "id": 18,
                    "pname": "Protein Bar Chocolate",
                    "sname": "Protein Bar",
                    "pimg": "https://cdn.yourdomain.com/products/proteinbar.jpg",
                    "sprice": "85.00",
                    "pgms": "60",
                    "deal": {
                        "id": 2,
                        "title": "Buy 2 Get 1 Free",
                        "type": "buy_x_get_y",
                        "value": "0.00",
                        "buy_qty": 2,
                        "get_qty": 1,
                        "badge_label": "Buy 2 Get 1 FREE",
                        "bg_color": "#27AE60",
                        "deal_price": 85.0,
                        "original_price": 85.0,
                        "image_url": null
                    }
                }
            ]
        }
    ]
}
```

---

## 5. GET /deals/{id} — Single Deal with Products

Returns a single deal with its full paginated product list.

```
GET /api/deals/{id}?per_page=20&page=1
```

### Query Parameters

| Parameter  | Type  | Default | Description       |
| ---------- | ----- | ------- | ----------------- |
| `per_page` | `int` | `20`    | Products per page |
| `page`     | `int` | `1`     | Page number       |

### Sample Response

```json
{
    "success": true,
    "data": {
        "id": 1,
        "title": "Summer Splash Sale",
        "description": "Up to 20% off on selected beverages",
        "image": "deals/summer_banner.jpg",
        "image_url": "https://cdn.yourdomain.com/deals/summer_banner.jpg",
        "badge_label": "🔥 20% OFF",
        "bg_color": "#FF5733",
        "type": "percentage",
        "value": "20.00",
        "buy_qty": 1,
        "get_qty": 1,
        "scope": "category",
        "priority": 10,
        "is_active": true,
        "starts_at": "2026-02-01T00:00:00.000000Z",
        "ends_at": "2026-03-31T23:59:59.000000Z",
        "product_ids": [],
        "category_ids": [3, 7],
        "products": {
            "current_page": 1,
            "data": [
                {
                    "id": 42,
                    "name": "Mango Juice 1L",
                    "short_name": "Mango Juice",
                    "weight": "1000",
                    "unit": "ml",
                    "image": "https://cdn.yourdomain.com/products/mango.jpg",
                    "selling_price": 120.0,
                    "original_price": 140.0,
                    "stock": 50,
                    "deal_price": 96.0
                },
                {
                    "id": 43,
                    "name": "Orange Juice 500ml",
                    "short_name": "OJ",
                    "weight": "500",
                    "unit": "ml",
                    "image": "https://cdn.yourdomain.com/products/oj.jpg",
                    "selling_price": 75.0,
                    "original_price": 90.0,
                    "stock": 0,
                    "deal_price": 60.0
                }
            ],
            "first_page_url": "https://yourdomain.com/api/deals/1?page=1",
            "last_page": 3,
            "last_page_url": "https://yourdomain.com/api/deals/1?page=3",
            "next_page_url": "https://yourdomain.com/api/deals/1?page=2",
            "prev_page_url": null,
            "per_page": 20,
            "total": 48
        },
        "pagination": {
            "current_page": 1,
            "last_page": 3,
            "total": 48,
            "per_page": 20
        }
    }
}
```

> **Note:** On `GET /deals` (list), `products` is a flat array of up to 10 items.  
> On `GET /deals/{id}` (detail), `products` is a standard Laravel paginated object with `data`, `current_page`, `last_page`, `total`, etc.

---

## 6. Error Handling

### Error Response Shape

```json
{
    "success": false,
    "message": "Deal not found"
}
```

### HTTP Status Codes

| Code  | Meaning                              |
| ----- | ------------------------------------ |
| `200` | Success                              |
| `404` | Deal not found or inactive/expired   |
| `500` | Server error — check `message` field |

---

## Quick Reference

| Endpoint              | Auth    | Pagination                  | Use Case                                                      |
| --------------------- | ------- | --------------------------- | ------------------------------------------------------------- |
| `GET /api/home`       | ❌ None | ❌ No                       | Home screen — deals carousel + banners + products in one call |
| `GET /api/deals`      | ❌ None | ❌ No                       | Dedicated deals listing page                                  |
| `GET /api/deals/{id}` | ❌ None | ✅ Yes (`per_page`, `page`) | Deal detail / browse deal products                            |

### Key Rules

- `deal_price` is the **final price to charge**. Always use it for order calculation.
- For `buy_x_get_y`, `deal_price == selling_price`. Free items are computed on the cart: `free = floor(qty / buy_qty) × get_qty`.
- `ends_at: null` means the deal never expires.
- Products with `stock: 0` should show an "Out of Stock" button instead of Add to Cart.
- If a product has two matching deals, the one with the **higher `priority`** value wins. The API already resolves conflicts server-side.
