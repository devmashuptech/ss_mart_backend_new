# Retail Daddy Sync API — `/myapi` Documentation

## Overview

The `/myapi` route group provides a synchronisation bridge between the offline **Retail Daddy (RD)** desktop POS app and the **EcomDaddy (ED)** web application.

RD stores products in a single flat table with one row per variant. ED stores products in a normalised 4-table structure. This API translates RD's flat-row sync calls into the correct ED database operations without requiring any schema changes on either side.

All routes are **public** (no authentication). All routes accept **GET** requests with query-string parameters. All responses are `application/json`.

---

## Key Concept — RD → ED Data Mapping

| RD column    | ED table / column                                               | Meaning                                                  |
| ------------ | --------------------------------------------------------------- | -------------------------------------------------------- |
| `variant_id` | `product.id`                                                    | Product group key — same for all variants of one product |
| `id`         | `product_variants.sku`                                          | Per-variant row key — unique per flat RD row             |
| `color`      | `product_attribute_values.value` where attribute name = `Color` |
| `size`       | `product_attribute_values.value` where attribute name = `Size`  |

When RD sends multiple rows that share the same `variant_id`, they are multiple variants of the same product in ED. When `color` and `size` are both empty, no variant row is created.

---

## Files

| File                                                | Purpose                                   |
| --------------------------------------------------- | ----------------------------------------- |
| `app/Http/Controllers/Myapi/ProductController.php`  | Product read/write endpoints              |
| `app/Http/Controllers/Myapi/CategoryController.php` | Category & subcategory read endpoints     |
| `app/Http/Controllers/Myapi/OrderController.php`    | Order, user & delivery endpoints          |
| `routes/myapi.php`                                  | Route definitions — prefix `/myapi`       |
| `bootstrap/app.php`                                 | Registers the route group (no middleware) |

---

## Route Registration (`bootstrap/app.php`)

```php
Route::prefix('myapi')->group(base_path('routes/myapi.php'));
```

No middleware is applied — all `/myapi/*` routes are publicly accessible.

---

## ED Variant Tables (reference)

```
product_attributes      id | name (Color/Size) | type (color/select)
product_attribute_values  id | attribute_id | value (Red/XL) | color_code
product_variants        id | product_id | sku (= RD id) | price | sale_price | stock | image | status
product_variant_attributes  variant_id | attribute_value_id  (pivot)
```

`online_order_items.variant_id` references `product_variants.id`.

---

## Common Response Shape

**Success:**

```json
{ "success": true, "records": [ ... ] }
```

**Error:**

```json
{ "success": false, "message": "..." }
```

Write endpoints (`ins-*`, `OrderStatus`) wrap the result in an array:

```json
[{ "success": true, "message": "api successfully executed" }]
```

---

## Product Endpoints

### `GET /myapi/get-product`

Returns a single product with all its variants.

**Parameters:**

| Param | Required | Description                         |
| ----- | -------- | ----------------------------------- |
| `uid` | ✅       | ED `product.id` (= RD `variant_id`) |

**Response:**

```json
{
    "success": true,
    "records": [
        {
            "id": 5,
            "pname": "Cotton T-Shirt",
            "sname": "T-Shirt",
            "cid": 2,
            "sid": 7,
            "psdesc": "Short description",
            "pgms": "200",
            "pprice": "499",
            "sprice": "399",
            "status": 1,
            "stock": "50",
            "pimg": "tshirt.jpg",
            "prel": "",
            "date": "2026-01-15 10:00:00",
            "discount": 0,
            "popular": 0,
            "barcode": "TSHIRT001",
            "variants": [
                {
                    "rd_row_id": "101",
                    "price": "499",
                    "sale_price": "399",
                    "stock": "20",
                    "image": "tshirt_red_m.jpg",
                    "variant_status": 1,
                    "color": "Red",
                    "size": "M"
                }
            ]
        }
    ],
    "message": "Valid Request"
}
```

---

### `GET /myapi/ins-product`

Insert, update, or delete a product/variant.

**Parameters:**

| Param        | Required | Description                                     |
| ------------ | -------- | ----------------------------------------------- |
| `mode`       | ✅       | `i` = insert/upsert, `u` = update, `d` = delete |
| `id`         | ✅       | RD row id → maps to `product_variants.sku`      |
| `variant_id` | ✅       | RD variant_id → maps to `product.id`            |
| `pname`      | mode i/u | Product name                                    |
| `sname`      |          | Short name                                      |
| `cid`        |          | Category ID                                     |
| `sid`        |          | Subcategory ID                                  |
| `psdesc`     |          | Short description                               |
| `pgms`       |          | Weight in grams                                 |
| `pprice`     |          | Price                                           |
| `sprice`     |          | Sale price                                      |
| `status`     |          | `1` = active, `0` = inactive (default: `1`)     |
| `stock`      |          | Stock quantity (default: `0`)                   |
| `pimg`       |          | Image filename                                  |
| `prel`       |          | Related products                                |
| `dtt`        |          | Date (defaults to current datetime)             |
| `discount`   |          | Discount % (default: `0`)                       |
| `popular`    |          | Popular flag (default: `0`)                     |
| `barcode`    |          | Barcode string                                  |
| `color`      |          | Variant color value (e.g. `Red`)                |
| `size`       |          | Variant size value (e.g. `XL`)                  |

**Behaviour by mode:**

| Mode | What happens                                                                                                                                                                                                                                                                   |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `i`  | `INSERT ... ON DUPLICATE KEY UPDATE` on `product` (keyed by `variant_id`). `color`/`size` are excluded from the UPDATE so the base row's values are never overwritten. If `color` or `size` is present, upserts `product_variants` (sku = `id`) and re-syncs pivot attributes. |
| `u`  | Updates the `product` row by `variant_id`. Re-syncs variant + attributes if `color`/`size` present.                                                                                                                                                                            |
| `d`  | Deletes only `product_variants WHERE sku = id`. The base product and all other variants are unaffected. Cascade automatically removes the variant's `product_variant_attributes` rows.                                                                                         |

**Response:**

```json
[{ "success": true, "message": "api successfully executed" }]
```

---

### `GET /myapi/get-all-products`

Returns the 50 most recent products, each with a `variants` array. Uses 2 queries total (no N+1).

**Parameters:** none

**Response:**

```json
{
  "success": true,
  "records": [ { ...product with variants array... } ],
  "total": 50
}
```

---

### `GET /myapi/get-all-products1`

Filtered product listing with resolved category/subcategory names.

**Parameters (all optional):**

| Param     | Description                                |
| --------- | ------------------------------------------ |
| `cid`     | Filter by category name (partial match)    |
| `sid`     | Filter by subcategory name (partial match) |
| `barcode` | Filter by exact barcode                    |
| `search`  | Search in product name or barcode          |

Returns up to 50 results. Each record includes `category_name` and `subcategory_name` in addition to the standard product fields.

---

### `GET /myapi/get-products-by-category`

Returns all products in a given category with their variants.

**Parameters:**

| Param | Required | Description   |
| ----- | -------- | ------------- |
| `cid` | ✅       | `category.id` |

---

## Category Endpoints

### `GET /myapi/get-category`

Returns a single category row.

**Parameters:**

| Param | Required | Description   |
| ----- | -------- | ------------- |
| `cid` | ✅       | `category.id` |

**Response:**

```json
{
    "success": true,
    "records": [{ "id": 2, "catname": "Clothing", "status": 1 }],
    "message": "Valid Request"
}
```

---

### `GET /myapi/ins-category`

Insert, update, or delete a category.

**Parameters:**

| Param     | Required | Description                |
| --------- | -------- | -------------------------- |
| `mode`    | ✅       | `i` / `u` / `d`            |
| `catname` | mode i/u | Category name              |
| `status`  |          | Active flag (default: `1`) |
| `cid`     | mode u/d | Category ID                |

Mode `i` uses `ON DUPLICATE KEY UPDATE` — safe to re-sync without errors.

---

### `GET /myapi/check-category`

Check whether a category ID exists.

**Parameters:**

| Param | Required | Description   |
| ----- | -------- | ------------- |
| `cid` | ✅       | `category.id` |

**Response:**

```json
{ "success": true, "exists": true, "message": "Category exists" }
```

---

### `GET /myapi/get-category-id`

Resolve category name + subcategory name to their numeric IDs. Used by RD to map local names to ED IDs before syncing products or orders.

**Parameters:**

| Param   | Required | Description                                    |
| ------- | -------- | ---------------------------------------------- |
| `CNAME` | ✅       | Category name (case-sensitive exact match)     |
| `SNAME` |          | Subcategory name (within the matched category) |

**Response:**

```json
{
    "success": true,
    "CID": 2,
    "SID": 7,
    "CATNAME": "Clothing",
    "message": "Valid Request"
}
```

`SID` is `null` if `SNAME` is omitted or not found.

---

### `GET /myapi/get-category-list`

Returns all categories ordered by name.

**Parameters:** none

**Response:**

```json
{
  "success": true,
  "records": [{ "id": 2, "catname": "Clothing", "status": 1 }, ...]
}
```

---

### `GET /myapi/get-subcategory-list`

Returns subcategories, optionally filtered by category.

**Parameters:**

| Param | Required | Description                                  |
| ----- | -------- | -------------------------------------------- |
| `cid` |          | Filter by `category.id`. Omit to return all. |

**Response:**

```json
{
  "success": true,
  "records": [{ "id": 7, "cid": 2, "name": "T-Shirts", "status": 1 }, ...]
}
```

---

## Order Endpoints

### `GET /myapi/order-status` (also `/myapi/OrderStatus`, `/myapi/orderstatus`)

Update an order's status field.

**Parameters:**

| Param    | Required | Description        |
| -------- | -------- | ------------------ |
| `id`     | ✅       | `online_orders.id` |
| `status` | ✅       | New status value   |

---

### `GET /myapi/get-order`

Returns orders from the legacy `orders` table filtered by status. Used for backward compatibility with older RD versions.

**Parameters:**

| Param  | Required | Description         |
| ------ | -------- | ------------------- |
| `type` | ✅       | Order status string |

---

### `GET /myapi/get-ordernew`

Returns orders from the current `online_orders` table. Each order contains an `items` array where each item includes **variant color, size, and the original RD row id** — this allows RD to correctly identify which of its flat rows to deduct stock from.

**Parameters:**

| Param  | Required | Description         |
| ------ | -------- | ------------------- |
| `type` | ✅       | Order status string |

**Response:**

```json
{
    "success": true,
    "records": [
        {
            "id": 1001,
            "oid": "ORD-2026-1001",
            "uid": 42,
            "pname": "Cotton T-Shirt",
            "pid": 5,
            "pprice": "399",
            "qty": "2",
            "timesloat": "",
            "order_date": "2026-04-01 14:30:00",
            "status": "confirmed",
            "total": "798",
            "rate": "199.50",
            "p_method": "razorpay",
            "address_id": 88,
            "delivery_charge": "40",
            "payment_status": "paid",
            "razorpay_payment_id": "pay_...",
            "razorpay_order_id": "order_...",
            "delivery_notes": "",
            "is_exported_to_pos": 0,
            "items": [
                {
                    "item_id": 2001,
                    "online_order_id": 1001,
                    "product_id": 5,
                    "product_name": "Cotton T-Shirt",
                    "product_type": "",
                    "quantity": "2",
                    "price": "399",
                    "rd_row_id": "101",
                    "variant_color": "Red",
                    "variant_size": "M"
                }
            ]
        }
    ]
}
```

`rd_row_id` is `product_variants.sku` which equals the original RD `id` column. RD uses this to locate the exact flat row for stock deduction.

---

### `GET /myapi/get-order1`

Returns orders with products GROUP_CONCATed into comma-separated strings — the compact format for RD's order list screen.

**Parameters:**

| Param  | Required | Description         |
| ------ | -------- | ------------------- |
| `type` | ✅       | Order status string |

Product name, id, price, and quantity fields are comma-separated strings covering all items in the order.

---

### `GET /myapi/get-order-hdr`

Returns order header rows only (no items). Useful for order status screens.

**Parameters:**

| Param    | Required | Description                                  |
| -------- | -------- | -------------------------------------------- |
| `status` |          | Filter by status. Omit to return all orders. |

---

### `GET /myapi/ins-subcategory`

Insert, update, or delete a subcategory. Mode `i` uses `ON DUPLICATE KEY UPDATE`.

**Parameters:**

| Param    | Required | Description        |
| -------- | -------- | ------------------ |
| `mode`   | ✅       | `i` / `u` / `d`    |
| `id`     | ✅       | Subcategory ID     |
| `cat_id` | mode i/u | Parent category ID |
| `name`   | mode i/u | Subcategory name   |
| `img`    |          | Image filename     |

---

### `GET /myapi/get-user`

Returns user details joined to their address.

**Parameters:**

| Param | Required | Description |
| ----- | -------- | ----------- |
| `uid` | ✅       | `users.id`  |

**Response:**

```json
{
    "success": true,
    "records": [
        {
            "id": 42,
            "name": "Rahul Sharma",
            "hno": "home",
            "pincode": "400001",
            "email": "rahul@example.com",
            "mobile": "9876543210",
            "landmark": "Near station",
            "full_add": "123, MG Road",
            "city": "Mumbai"
        }
    ]
}
```

---

### `GET /myapi/get-dcharge`

Returns the delivery charge for a named area.

**Parameters:**

| Param | Required | Description                                                                  |
| ----- | -------- | ---------------------------------------------------------------------------- |
| `uid` | ✅       | Area name (string) — the parameter is named `uid` for backward compatibility |

**Response:**

```json
{ "success": true, "records": [{ "dcharge": "40" }] }
```

---

## Variant Sync Flow (ins-product walkthrough)

This is the sequence of internal operations when RD sends a product row with color/size:

```
RD sends: id=101, variant_id=5, pname="T-Shirt", color="Red", size="M", mode=i

1. INSERT INTO product (id=5, ...) ON DUPLICATE KEY UPDATE ...
   → product.id=5 is the group key for all variants of this product

2. SELECT * FROM product_variants WHERE sku='101'
   → If exists: UPDATE price/stock/image
   → If not:    INSERT with product_id=5, sku='101'  → returns ed_variant_id

3. DELETE FROM product_variant_attributes WHERE variant_id = ed_variant_id

4. findOrCreateAttribute('Color', 'color')   → color_attr_id
   findOrCreateAttributeValue(color_attr_id, 'Red') → color_val_id
   INSERT INTO product_variant_attributes (ed_variant_id, color_val_id)

5. findOrCreateAttribute('Size', 'select')   → size_attr_id
   findOrCreateAttributeValue(size_attr_id, 'M') → size_val_id
   INSERT INTO product_variant_attributes (ed_variant_id, size_val_id)
```

The `product_attributes` and `product_attribute_values` rows are created on first use and reused on subsequent syncs — so the same `Color: Red` value is never duplicated.

---

## Error Handling

All endpoints wrap their logic in `try/catch`. On exception:

- Read endpoints return `{ "success": false, "message": "..." }`
- Write endpoints return `[{ "success": false, "message": "..." }]`

Required-parameter validation is done at the start of each method before any DB access.

---

## Notes

- **No N+1 queries.** Variant data for list endpoints (`get-all-products`, `get-all-products1`, `get-products-by-category`) is fetched in a single `WHERE product_id IN (...)` query after the product list query.
- **Safe re-sync.** All `ins-*` write endpoints with mode `i` use `ON DUPLICATE KEY UPDATE`, so RD can re-send the same data without generating duplicate key errors.
- **Variant delete is scoped.** `ins-product?mode=d` deletes only the specific `product_variants` row (by `sku`). The base `product` row and all sibling variants survive.
- **Herd/Nginx routing.** The `public/myapi/*.php` files still exist but are bypassed. All traffic hits Laravel's front controller and is dispatched through these routes.
