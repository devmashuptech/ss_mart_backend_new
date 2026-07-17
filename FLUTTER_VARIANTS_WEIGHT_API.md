# Flutter API — Product Variants & Weight-Based Pricing

> **Scope:** This document covers only the variant and weight-based pricing additions.  
> **Base URL:** `https://<your-domain>/api`  
> **Auth:** Bearer token via `Authorization: Bearer <token>` header (Sanctum). Endpoints that do not require auth are marked **[Public]**.

---

## ⚠️ Backend Changes Required Before Flutter Integration

The following fields are missing from the current `Api/ProductController::formatProduct()` response and must be added:

| Field             | Location                                         |
| ----------------- | ------------------------------------------------ |
| `is_weight_based` | `formatProduct()` in `Api/ProductController.php` |
| `weight_unit`     | `formatProduct()` in `Api/ProductController.php` |
| `price_per_unit`  | `formatProduct()` in `Api/ProductController.php` |
| `variants`        | `show()` in `Api/ProductController.php`          |

---

## Product Object (Updated Schema)

All product-returning endpoints return the following **base product object**. New fields are marked 🆕.

```json
{
  "id": 12,
  "name": "Fresh Tomatoes",
  "short_name": "Ripe red tomatoes",
  "description": "Farm-fresh tomatoes, handpicked daily.",
  "weight": "500",
  "unit": "g",
  "gst": 0.0,
  "original_price": 60.0,
  "selling_price": 60.0,
  "discount": 0,
  "stock": 9999,
  "image": "https://yourdomain.com/storage/products/tomato.jpg",
  "is_featured": false,
  "category_id": 3,
  "subcategory_id": 7,
  "barcode": "VEG001",
  "is_wishlisted": false,
  "is_weight_based": true,       🆕
  "weight_unit": "kg",           🆕  Possible values: "g" | "kg" | "ml" | "L" | null
  "price_per_unit": 60.0,        🆕  Price per 1 unit of weight_unit. null if not weight-based.
  "deal": null,
  "features": []
}
```

### Pricing Logic for Flutter

```
if (is_weight_based == true):
    display_price = price_per_unit   // e.g. ₹60 / kg
    user enters a weight quantity    // e.g. 1.5
    total = price_per_unit × quantity  // ₹90.00

else if (variants present and a variant is selected):
    display_price = variant.sale_price ?? variant.price
    user enters integer quantity
    total = display_price × quantity

else:
    display_price = selling_price
    user enters integer quantity
    total = display_price × quantity
```

---

## Variant Object Schema

```json
{
    "id": 5,
    "product_id": 12,
    "sku": "TEE-RED-L",
    "price": 499.0,
    "sale_price": 449.0, // null if no sale price
    "stock": 20,
    "image": null, // null or full URL if variant has its own image
    "status": 1, // 1 = active, 0 = inactive
    "attribute_values": [
        {
            "id": 3,
            "value": "Red",
            "color_code": "#FF0000", // non-null only when attribute type = "color"
            "attribute": {
                "id": 1,
                "name": "Color",
                "type": "color" // "select" | "color" | "text"
            }
        },
        {
            "id": 8,
            "value": "L",
            "color_code": null,
            "attribute": {
                "id": 2,
                "name": "Size",
                "type": "select"
            }
        }
    ]
}
```

---

## Endpoints

---

### 1. List Products

**[Public]**

```
GET /api/products
```

**Query Parameters**

| Param            | Type    | Required | Description                                    |
| ---------------- | ------- | -------- | ---------------------------------------------- |
| `search`         | string  | No       | Full-text search on name/short_name            |
| `category_id`    | integer | No       | Filter by category                             |
| `subcategory_id` | integer | No       | Filter by subcategory                          |
| `limit`          | integer | No       | Default: 20                                    |
| `page`           | integer | No       | Default: 1                                     |
| `sort`           | string  | No       | `price_asc`, `price_desc`, `newest`, `popular` |

**Status Codes**

| Code | Meaning      |
| ---- | ------------ |
| 200  | Success      |
| 500  | Server error |

**Response `200`**

```json
{
    "success": true,
    "data": {
        "products": [
            {
                "id": 12,
                "name": "Fresh Tomatoes",
                "is_weight_based": true,
                "weight_unit": "kg",
                "price_per_unit": 60.0,
                "selling_price": 60.0,
                "original_price": 60.0,
                "discount": 0,
                "stock": 9999,
                "image": "https://yourdomain.com/storage/products/tomato.jpg",
                "is_wishlisted": false
                // ... full product object
            },
            {
                "id": 7,
                "name": "Men's Polo T-Shirt",
                "is_weight_based": false,
                "weight_unit": null,
                "price_per_unit": null,
                "selling_price": 449.0,
                "original_price": 499.0,
                "discount": 10,
                "stock": 45,
                "image": "https://yourdomain.com/storage/products/polo.jpg",
                "is_wishlisted": true
                // ... full product object
            }
        ],
        "total": 2
    }
}
```

> **Flutter note:** `variants` are NOT included in list responses. Fetch them via `GET /api/products/{id}` when the user opens a product detail screen.

---

### 2. Get Product Details (with Variants)

**[Public]**

```
GET /api/products/{id}
```

**Path Parameters**

| Param | Type    | Required | Description |
| ----- | ------- | -------- | ----------- |
| `id`  | integer | Yes      | Product ID  |

**Status Codes**

| Code | Meaning                       |
| ---- | ----------------------------- |
| 200  | Success                       |
| 404  | Product not found or inactive |
| 500  | Server error                  |

**Response `200` — Standard Product (with variants)**

```json
{
    "success": true,
    "data": {
        "product": {
            "id": 7,
            "name": "Men's Polo T-Shirt",
            "short_name": "Classic polo tee",
            "description": "Premium cotton polo shirt...",
            "weight": "250",
            "unit": "g",
            "gst": 5.0,
            "original_price": 499.0,
            "selling_price": 499.0,
            "discount": 0,
            "stock": 0,
            "image": "https://yourdomain.com/storage/products/polo.jpg",
            "is_featured": true,
            "category_id": 1,
            "subcategory_id": 2,
            "barcode": "CLO007",
            "is_wishlisted": true,
            "is_weight_based": false,
            "weight_unit": null,
            "price_per_unit": null,
            "deal": null,
            "features": [
                { "id": 1, "name": "Material", "value": "100% Cotton" },
                { "id": 2, "name": "Fit", "value": "Regular Fit" }
            ]
        },
        "variants": [
            {
                "id": 5,
                "product_id": 7,
                "sku": "POLO-RED-S",
                "price": 499.0,
                "sale_price": 449.0,
                "stock": 8,
                "image": null,
                "status": 1,
                "attribute_values": [
                    {
                        "id": 3,
                        "value": "Red",
                        "color_code": "#FF0000",
                        "attribute": {
                            "id": 1,
                            "name": "Color",
                            "type": "color"
                        }
                    },
                    {
                        "id": 6,
                        "value": "S",
                        "color_code": null,
                        "attribute": {
                            "id": 2,
                            "name": "Size",
                            "type": "select"
                        }
                    }
                ]
            },
            {
                "id": 6,
                "product_id": 7,
                "sku": "POLO-RED-L",
                "price": 499.0,
                "sale_price": 449.0,
                "stock": 12,
                "image": null,
                "status": 1,
                "attribute_values": [
                    {
                        "id": 3,
                        "value": "Red",
                        "color_code": "#FF0000",
                        "attribute": {
                            "id": 1,
                            "name": "Color",
                            "type": "color"
                        }
                    },
                    {
                        "id": 8,
                        "value": "L",
                        "color_code": null,
                        "attribute": {
                            "id": 2,
                            "name": "Size",
                            "type": "select"
                        }
                    }
                ]
            }
        ],
        "gallery_images": [
            {
                "id": 1,
                "image": "https://yourdomain.com/storage/products/polo-front.jpg",
                "sort_order": 1
            },
            {
                "id": 2,
                "image": "https://yourdomain.com/storage/products/polo-back.jpg",
                "sort_order": 2
            }
        ],
        "features": [{ "id": 1, "name": "Material", "value": "100% Cotton" }],
        "category": { "id": 1, "name": "Clothing" },
        "subcategory": { "id": 2, "name": "Men's T-Shirts" },
        "related_products": [
            /* array of base product objects */
        ]
    }
}
```

**Response `200` — Weight-Based Product (no variants)**

```json
{
    "success": true,
    "data": {
        "product": {
            "id": 12,
            "name": "Fresh Tomatoes",
            "is_weight_based": true,
            "weight_unit": "kg",
            "price_per_unit": 60.0,
            "selling_price": 60.0,
            "original_price": 60.0,
            "stock": 9999
            // ... rest of product fields
        },
        "variants": [],
        "gallery_images": [],
        "features": [],
        "category": { "id": 3, "name": "Vegetables" },
        "subcategory": { "id": 7, "name": "Fresh Vegetables" },
        "related_products": []
    }
}
```

**Response `404`**

```json
{
    "success": false,
    "message": "Product not found"
}
```

---

### 3. Add to Cart

**[Auth Required]**

```
POST /api/cart/add
```

**Headers**

| Header          | Value              |
| --------------- | ------------------ |
| `Authorization` | `Bearer <token>`   |
| `Content-Type`  | `application/json` |

**Request Body**

| Field        | Type    | Required | Description                                                                         |
| ------------ | ------- | -------- | ----------------------------------------------------------------------------------- |
| `product_id` | integer | Yes      | Product ID                                                                          |
| `quantity`   | number  | Yes      | Integer for standard products; float for weight-based (e.g. `1.5` for 1.5 kg)       |
| `variant_id` | integer | No       | Required when the product has variants and user has selected one. `null` otherwise. |

**Standard product — no variant**

```json
{
    "product_id": 7,
    "quantity": 2,
    "variant_id": null
}
```

**Standard product — with variant selected**

```json
{
    "product_id": 7,
    "quantity": 1,
    "variant_id": 5
}
```

**Weight-based product**

```json
{
    "product_id": 12,
    "quantity": 1.5,
    "variant_id": null
}
```

**Status Codes**

| Code | Meaning              |
| ---- | -------------------- |
| 200  | Item added / updated |
| 400  | Insufficient stock   |
| 401  | Unauthenticated      |
| 422  | Validation error     |

**Response `200`**

```json
{
    "success": true,
    "message": "Item added to cart successfully",
    "cart_item": {
        "product_id": 7,
        "variant_id": 5,
        "quantity": 1,
        "price": 449.0
    }
}
```

**Response `400` — Out of stock**

```json
{
    "success": false,
    "message": "Only 8 items available"
}
```

**Response `422` — Validation**

```json
{
    "success": false,
    "errors": {
        "product_id": ["The product_id field is required."],
        "variant_id": ["The selected variant_id is invalid."]
    }
}
```

---

### 4. Update Cart Item Quantity

**[Auth Required]**

```
PUT /api/cart/{id}
```

**Path Parameters**

| Param | Type    | Description  |
| ----- | ------- | ------------ |
| `id`  | integer | Cart item ID |

**Request Body**

| Field      | Type   | Required | Description                                                                          |
| ---------- | ------ | -------- | ------------------------------------------------------------------------------------ |
| `quantity` | number | Yes      | New quantity. Float for weight-based, integer for standard. Pass `0` to remove item. |

```json
{ "quantity": 2.5 }
```

**Status Codes**

| Code | Meaning             |
| ---- | ------------------- |
| 200  | Updated             |
| 401  | Unauthenticated     |
| 404  | Cart item not found |
| 422  | Validation error    |

**Response `200`**

```json
{
    "success": true,
    "message": "Cart updated successfully",
    "cart_item": {
        "id": 3,
        "quantity": 2.5
    }
}
```

---

## Flutter Implementation Notes

### Variant Selector UI

1. Fetch all variants from `GET /api/products/{id}` → `data.variants`
2. Group attribute values by `attribute.id` to build selection rows:
    - `attribute.type == "color"` → render color swatches using `color_code`
    - `attribute.type == "select"` or `"text"` → render chip/button selectors
3. When user taps a combination, find the matching variant by comparing `attribute_values[].id` sets
4. If a matching variant exists and `variant.status == 1`:
    - Use `variant.sale_price ?? variant.price` as the display price
    - Use `variant.stock` for stock availability
    - Pass `variant.id` as `variant_id` in add-to-cart request
5. If `variants` array is empty → no variant selection needed

### Weight-Based Product UI

1. Check `product.is_weight_based == true`
2. Replace quantity stepper with a numeric text input
3. Display price as `₹{price_per_unit} / {weight_unit}` (e.g. "₹60 / kg")
4. Show live total: `₹{price_per_unit × entered_quantity}`
5. Allow decimal values (minimum `0.1`)
6. Send `quantity` as float in add-to-cart request (e.g. `1.5`)
7. `variant_id` should always be `null` for weight-based products (they cannot have variants)

### Cart Key Handling

Each cart entry is uniquely identified by the combination of `(product_id, variant_id)`.

| Scenario                     | Cart Key Format               |
| ---------------------------- | ----------------------------- |
| Standard product, no variant | `"12"`                        |
| Product with variant         | `"7:5"` (productId:variantId) |
| Weight-based product         | `"12"`                        |

---

## Error Response Format

All error responses follow this shape:

```json
{
    "success": false,
    "message": "Human-readable error description",
    "error": "Technical detail (server errors only, may be absent in production)"
}
```

---

## Enumeration Reference

### `weight_unit`

| Value  | Description                |
| ------ | -------------------------- |
| `"g"`  | Grams                      |
| `"kg"` | Kilograms                  |
| `"ml"` | Millilitres                |
| `"L"`  | Litres                     |
| `null` | Not a weight-based product |

### `attribute.type`

| Value      | UI Hint                                   |
| ---------- | ----------------------------------------- |
| `"color"`  | Use `color_code` hex for swatch rendering |
| `"select"` | Chips / dropdown                          |
| `"text"`   | Text label chips                          |

---

## Pending Backend Tasks (for Developer)

> These changes must be made before Flutter can use the updated fields.

- [ ] **`formatProduct()` in `Api/ProductController.php`** — add the following fields:

    ```php
    'is_weight_based' => (bool) $product->is_weight_based,
    'weight_unit'     => $product->weight_unit,
    'price_per_unit'  => $product->price_per_unit ? (float) $product->price_per_unit : null,
    ```

- [ ] **`show()` in `Api/ProductController.php`** — add variants to the response:

    ```php
    use App\Models\ProductVariant;

    $variants = ProductVariant::with('attributeValues.attribute')
        ->where('product_id', $id)
        ->where('status', 1)
        ->orderBy('id')
        ->get();

    // Inside return response()->json(['data' => [...]])
    'variants' => $variants,
    ```

- [ ] **`Api/CartController.php`** — the current cart controller is a stub. It should be replaced with a fully working implementation that handles `variant_id` and float `quantity` for weight-based products (matching the session-based `CartController.php` logic).
