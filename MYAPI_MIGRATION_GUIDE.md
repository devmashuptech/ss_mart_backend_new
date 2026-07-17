# MyAPI Migration: Public Folder → Laravel Routes

## The Problem: Plain-PHP in `public/myapi/`

The original Retail Daddy (RD) sync API lived entirely inside `public/myapi/` as standalone PHP files — `ProductController.php`, `OrderController.php`, `CategoryController.php` — each with their own router at the bottom, raw `$_GET` input, and a direct PDO connection bootstrapped from a local config file.

---

## 1. Security Issues

### Direct Public Exposure

Every file in `public/` is directly accessible by URL. The plain-PHP files were reachable at:

```
https://yourdomain.com/myapi/ProductController.php
https://yourdomain.com/myapi/OrderController.php
```

Anyone who knew (or guessed) the path could call any method — including `ins-product?mode=d` (delete) or `orderStatus` — with no authentication, rate limiting, or middleware protection at all.

### No CSRF / Request Validation

Laravel's middleware stack (CSRF, throttling, input sanitisation) is completely bypassed when PHP files are called directly. The plain-PHP files only had `$_GET` with no sanitisation layer beyond PDO parameter binding.

### Mixed Connection Libraries

`getOrder` and `insCategory` used raw `mysqli` with `real_escape_string()` while other methods used PDO. This inconsistency left `getOrder` vulnerable: if `real_escape_string()` was ever called before a connection was established it would silently return an empty string, letting unsanitised input reach the query.

### Config Exposure Risk

`config/config.php` (database credentials) sat inside the `public/myapi/config/` directory. A misconfigured web server (missing `.htaccess`, wrong directory permissions) would serve the credentials as plain text.

---

## 2. Variant & ID Issues

### Flat vs. Normalised ID Mismatch

RD uses a **flat, sequential** auto-increment ID for every row — base product and each variant get their own ID:

| RD id | RD variant_id | Description       |
| ----- | ------------- | ----------------- |
| 1     | 1             | T-Shirt (base)    |
| 2     | 1             | T-Shirt / Red / S |
| 3     | 1             | T-Shirt / Red / M |
| 4     | 2             | Jeans (base)      |

ED normalises into `product` (one row per group) + `product_variants` (one row per variant). After syncing the above, ED assigns:

- `product.id = 1` for T-Shirt
- `product_variants.id = 1, 2, 3` for the three rows

So when RD next asks `get-ordernew`, the `pid` returned was ED's `product.id` (e.g. `1`) but RD expected its own flat `id` (e.g. `1`, `2`, or `3` depending on which variant was ordered). For orders with multiple items the IDs were completely mismatched.

### Non-Existent Columns Referenced

The original plain-PHP `getAllProducts` SELECT queried columns that do not exist in the ED schema:

```sql
-- These columns do NOT exist on the ED product table:
variant_id, color, size
```

Every call to `get-all-products` threw a MySQL error that was silently swallowed by the catch block and returned `success: false`.

### Hardcoded Variant Attributes — No Dynamic Variants Possible

The plain-PHP `ins-product` wrote `color` and `size` directly as columns on the `product` table. This works only for clothing. The moment a different product category is introduced, the entire model breaks down:

| Category     | Attributes needed                 |
| ------------ | --------------------------------- |
| Clothing     | Color, Size                       |
| Mobile Phone | RAM, Storage, Screen Size, Colour |
| Laptop       | RAM, Storage, Processor, Display  |
| Footwear     | Size, Colour, Material            |
| Grocery      | Weight, Pack Size                 |

With a fixed `color` and `size` column on the `product` table:

- There is **no way to store RAM or Storage** for a mobile — those columns simply don't exist
- Adding a new attribute (e.g. "Screen Size") would require an `ALTER TABLE` migration and a code change just to support one new category
- Two products in different categories end up sharing the same two columns, forcing unrelated data into `color` (e.g. storing "128GB" in the `color` field as a hack)
- Filtering or searching by attribute (e.g. "all 8GB RAM phones") becomes impossible because the data has no consistent structure

ED's normalised schema solves this with three tables:

```
product_attributes        → defines attribute types (RAM, Color, Size, Storage…)
product_attribute_values  → defines valid values (8GB, Red, XL, 256GB…)
product_variant_attributes → pivot: links a variant to its specific attribute values
```

Any number of attributes can be attached to any variant without ever changing the database schema. A mobile product can have four attributes; a t-shirt can have two; a grocery item can have one — all handled by the same tables. The `ins-product` endpoint now uses `upsertProductVariant()` + `syncVariantAttributes()` to write into this normalised structure, translating RD's flat `color`/`size` params into the correct pivot rows.

---

### `popular` vs `featured` Column

The `popular` column was renamed to `featured` in the ED schema (March 2026 migration). The plain-PHP files still wrote to and read from `popular`, meaning:

- Inserts failed silently (unknown column)
- All products appeared with `popular: 0` regardless of their actual value

---

## 3. Changes Made

### 3a. `rd_product_map` Table (Migration)

Created `database/migrations/2026_04_04_000001_create_rd_product_map_table.php`:

```php
Schema::create('rd_product_map', function (Blueprint $table) {
    $table->id();
    $table->unsignedBigInteger('rd_row_id')->unique();   // RD's flat sequential id
    $table->unsignedBigInteger('rd_variant_id');         // RD's variant_id (group key)
    $table->unsignedBigInteger('ed_product_id');         // ED product.id
    $table->unsignedBigInteger('ed_variant_id')->nullable(); // ED product_variants.id
    $table->timestamps();
});
```

This table is the bridge that lets every endpoint translate back from ED IDs to RD IDs.

### 3b. Column Mapping Fixes (both controllers)

| Was                                           | Now                   | Reason                                 |
| --------------------------------------------- | --------------------- | -------------------------------------- |
| `INSERT ... popular`                          | `INSERT ... featured` | Column was renamed                     |
| `SELECT variant_id, color, size FROM product` | Removed               | These columns don't exist on `product` |
| `WHERE cid = $cid` on subcategory             | `WHERE cat_id = $cid` | FK column is `cat_id`                  |
| `CategoryController ?cid=` param              | `?id=`                | RD sends `id`, not `cid`               |

### 3c. `ins-product` — Variant Translation

Replaced the flat single-table insert with a three-step normalised write:

1. Upsert `product` using `variant_id` as the product group key (preserving RD's ID)
2. Upsert `product_variants` using `id` (RD's flat row id) as the `sku`
3. Upsert `rd_product_map` to record the full RD→ED ID mapping

### 3d. `get-ordernew` and `get-order1` — `pid` Fix

Added `LEFT JOIN rd_product_map rpm` to both order queries:

```sql
LEFT JOIN rd_product_map rpm ON (
    (oi.variant_id IS NOT NULL AND rpm.ed_variant_id = oi.variant_id)
    OR
    (oi.variant_id IS NULL     AND rpm.ed_product_id = oi.product_id AND rpm.ed_variant_id IS NULL)
)
```

Changed `oi.product_id AS pid` → `COALESCE(rpm.rd_row_id, oi.product_id) AS pid` so RD always receives its own flat-row ID back.

### 3e. Laravel Route File (`routes/myapi.php`)

All endpoints registered under the `/myapi` prefix through Laravel's router, pointing to the Laravel controller classes in `app/Http/Controllers/Myapi/`.

---

## 4. Advantages of the Laravel Route Approach

### Security

- All requests pass through Laravel's middleware stack — CORS, request lifecycle, logging
- Rate limiting and throttling can be applied per-route with a single `->middleware('throttle:60,1')`
- Credentials stay in `.env` / `config/database.php`, never in a publicly accessible directory
- Input comes through `$request->query()` which Laravel normalises; raw `$_GET` is gone

### Correctness

- Uses `DB::` facade / query builder — consistent PDO-backed parameterised queries everywhere, no `mysqli` / PDO mixing
- Column names are consistent with the ED schema (`featured`, `cat_id`, etc.)
- `rd_product_map` ensures `pid` in every order response is always RD's own ID

### Maintainability

- Single source of truth: route file clearly lists every endpoint and its controller method
- No duplicated router code at the bottom of each PHP file
- Errors surface as proper Laravel exceptions with stack traces in logs, not silent JSON `success: false`
- Logic shared between endpoints (variant upsert, attribute sync) extracted into private helper methods on the controller class

### Extensibility

- Adding authentication (`->middleware('auth:sanctum')`) to any route is a one-line change
- Response format is standardised through `response()->json()` — easy to wrap with API versioning
- Unit-testable: Laravel controllers can be tested with `$this->getJson('/myapi/get-product?uid=1')` without a live server
