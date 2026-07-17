# Requirements Specification

**Project:** ecom_ai_raintech  
**Date:** 2026-02-26  
**Status:** Approved for Implementation

---

## Overview

This document captures 8 new feature requirements discussed and clarified before implementation. Each requirement includes its scope, design decisions, affected components, and database/UI impact.

---

## REQ-01 — CSV Product Import / Export

### Description

Allow admins to bulk-upload products via a CSV file. Support both import and export, and provide a downloadable sample template.

### Scope

- **Import fields:** `name`, `short_name`, `description`, `category_id`, `subcategory_id`, `price`, `sale_price`, `stock`, `discount`, `barcode`, `tax_percentage`, `status`, `image_url`, `brand_id`, `is_weight_based`, `weight_unit`, `price_per_unit`
- **Variant import:** Variant rows linked to parent product by barcode or name
- **Export:** Export all existing products (with the same columns) as a downloadable CSV
- **Sample template:** Admins can download a pre-filled sample CSV with column headers and one example row
- **Validation:** Row-level validation with error reporting (e.g., "Row 5: category not found")
- **Duplicates:** Skip or update existing products matched by Barcode

### Affected Components

| Layer      | File / Location                                                |
| ---------- | -------------------------------------------------------------- |
| Controller | `app/Http/Controllers/Admin/ProductImportController.php` (new) |
| Service    | `app/Services/ProductImportService.php` (new)                  |
| Route      | `routes/admin.php`                                             |
| View       | `resources/js/Pages/Admin/Products/Import.tsx` (new)           |

### Implementation Notes

- Use Laravel's built-in file upload + `fgetcsv()` or a package like `league/csv`
- Process imports in background job for large files
- Return a report: rows imported, rows skipped, rows failed

---

## REQ-02 — Brand Management

### Description

Add a `brands` system so products can be associated with a brand. Brands are managed by the admin.

### Scope

- **Brand fields:** `name`, `logo` (image upload), `description`, `slug`, `status` (active/inactive)
- **Product relation:** Each product optionally belongs to a brand (`brand_id` nullable FK on `product` table)
- **Admin CRUD:** Create, Read, Update, Delete brands
- **Customer-facing:** Brand name shown on product detail page; filter products by brand on listing pages

### Database Changes

```sql
-- New table
CREATE TABLE brands (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT NULL,
    logo VARCHAR(255) NULL,
    status TINYINT DEFAULT 1,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

-- Alter product table
ALTER TABLE product ADD COLUMN brand_id BIGINT UNSIGNED NULL REFERENCES brands(id);
```

### Affected Components

| Layer      | File / Location                                                   |
| ---------- | ----------------------------------------------------------------- |
| Migration  | `database/migrations/..._create_brands_table.php` (new)           |
| Migration  | `database/migrations/..._add_brand_id_to_product_table.php` (new) |
| Model      | `app/Models/Brand.php` (new)                                      |
| Controller | `app/Http/Controllers/Admin/BrandController.php` (new)            |
| Route      | `routes/admin.php`                                                |
| View       | `resources/js/Pages/Admin/Brands/` (new)                          |

---

## REQ-03 — Wishlist Login Guard (Modal Redirect)

### Description

When a guest (unauthenticated) user clicks the wishlist button on any product, show a modal prompting them to log in, then redirect to the login page.

### Scope

- Triggers on wishlist icon click for unauthenticated users
- Modal content: "Please log in to save items to your wishlist" + **Login** button + **Cancel** button
- Clicking **Login** redirects to the login page (with `intended` redirect back after auth)
- No wishlist item is saved for guests

### Affected Components

| Layer      | File / Location                                                       |
| ---------- | --------------------------------------------------------------------- |
| Component  | `resources/js/Components/WishlistButton.tsx` (new or modify existing) |
| Component  | `resources/js/Components/LoginPromptModal.tsx` (new)                  |
| Auth Guard | Frontend check: `usePage().props.auth.user`                           |

### Implementation Notes

- Use Inertia `usePage` to check auth state on the frontend
- Pass `intended` URL via Inertia visit: `router.visit('/login', { data: { intended: currentUrl } })`

---

## REQ-04 — Product Variants

### Description

Products can have multiple variants, each with its own SKU, price, stock, and combination of attribute values (e.g., Size: M, Color: Red).

### Scope

- **Admin can define custom attributes** (e.g., Size, Color, Material, Weight)
- **Built-in attribute types included:** Size, Color, Material, Weight
- **Each variant has:** `SKU`, `price`, `sale_price`, `stock`, `image` (optional)
- **Variant combination:** A variant is defined by a unique combination of attribute values (e.g., Size=M + Color=Red)
- **Customer-facing:** Dropdowns/swatches to select variant; price and stock update dynamically

### Database Changes

```sql
-- Attribute types (e.g., Size, Color)
CREATE TABLE product_attributes (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,   -- e.g. "Size"
    type ENUM('select','color','text') DEFAULT 'select',
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

-- Attribute values (e.g., Small, Medium, Red, Blue)
CREATE TABLE product_attribute_values (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    attribute_id BIGINT UNSIGNED NOT NULL,
    value VARCHAR(100) NOT NULL,  -- e.g. "Medium"
    color_code VARCHAR(10) NULL,  -- for color type
    FOREIGN KEY (attribute_id) REFERENCES product_attributes(id)
);

-- Variant per product
CREATE TABLE product_variants (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id BIGINT UNSIGNED NOT NULL,
    sku VARCHAR(100) UNIQUE NULL,
    price DECIMAL(10,2) NOT NULL,
    sale_price DECIMAL(10,2) NULL,
    stock INT DEFAULT 0,
    image VARCHAR(255) NULL,
    status TINYINT DEFAULT 1,
    created_at TIMESTAMP,
    updated_at TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES product(id)
);

-- Pivot: which attribute values make up this variant
CREATE TABLE product_variant_attributes (
    variant_id BIGINT UNSIGNED NOT NULL,
    attribute_value_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (variant_id, attribute_value_id)
);
```

### Affected Components

| Layer           | File / Location                                                     |
| --------------- | ------------------------------------------------------------------- |
| Migrations      | 4 new migration files                                               |
| Models          | `ProductAttribute`, `ProductAttributeValue`, `ProductVariant` (new) |
| Controller      | `app/Http/Controllers/Admin/ProductVariantController.php` (new)     |
| View (Admin)    | Variant builder tab inside product create/edit page                 |
| View (Frontend) | Variant selector on product detail page                             |

---

## REQ-05 — Stock Display Setting

### Description

Add a global admin setting to toggle whether customers see the remaining stock quantity for products.

### Scope

- **Setting key:** `show_stock_quantity` (boolean, default: `true`)
- **Location:** Admin → Settings → Store Display
- **When ON:** Product pages show "12 items remaining" (or similar)
- **When OFF:** Only "In Stock" / "Out of Stock" label is shown to customers
- No per-product override (global toggle only)

### Affected Components

| Layer                     | File / Location                                              |
| ------------------------- | ------------------------------------------------------------ |
| Settings seeder/migration | Add row to `settings` table                                  |
| Controller                | `app/Http/Controllers/Admin/SettingsController.php` (modify) |
| View (Admin)              | Settings page — new toggle field                             |
| View (Frontend)           | Product card and product detail — conditional stock display  |

### Implementation Notes

- Store in existing `settings` table with `key = 'show_stock_quantity'`, `value = '1'` or `'0'`
- Pass setting to frontend via Inertia shared props or page props

---

## REQ-06 — Font Size Setting (Admin Sitewide)

### Description

Admin can set the base font size for the entire customer-facing website from the settings panel.

### Scope

- **Setting key:** `font_size` (string, e.g., `"16px"` or `"base"`)
- **Options available:** Small (14px), Default (16px), Large (18px), Extra Large (20px)
- **Applied to:** Customer-facing pages only (not admin panel)
- **Implementation:** Inject CSS variable `--base-font-size` into the root HTML element or global stylesheet

### Affected Components

| Layer        | File / Location                                                |
| ------------ | -------------------------------------------------------------- |
| Settings     | `settings` table, key: `font_size`                             |
| View (Admin) | Settings page — dropdown selector                              |
| Layout       | `resources/js/Layouts/CustomerLayout.tsx` — apply CSS variable |
| CSS          | `resources/css/app.css` — use `var(--base-font-size)`          |

---

## REQ-07 — Weight-Based Product Pricing

### Description

Some products (e.g., vegetables, meat) are sold by weight. Admins set a price per unit of weight; customers enter the desired quantity and the total is auto-calculated.

### Scope

- **Per product toggle:** `is_weight_based` (boolean on `product` table)
- **Admin fields:** `weight_unit` (enum: `g`, `kg`, `ml`, `L`), `price_per_unit` (decimal — price per 1 unit)
- **Customer-facing:** Input field replaces the standard quantity selector; shows unit label (e.g., "kg")
- **Cart calculation:** `total = price_per_unit × entered_quantity`
- **Minimum/maximum weight:** Not in scope for this iteration

### Database Changes

```sql
ALTER TABLE product
    ADD COLUMN is_weight_based TINYINT(1) DEFAULT 0,
    ADD COLUMN weight_unit ENUM('g','kg','ml','L') NULL,
    ADD COLUMN price_per_unit DECIMAL(10,4) NULL;
```

### Affected Components

| Layer           | File / Location                                                        |
| --------------- | ---------------------------------------------------------------------- |
| Migration       | `database/migrations/..._add_weight_fields_to_product_table.php` (new) |
| Model           | `app/Models/Product.php` — add fillable fields                         |
| Controller      | `app/Http/Controllers/Admin/ProductController.php` — add fields        |
| View (Admin)    | Product create/edit form — weight toggle + fields                      |
| View (Frontend) | Product detail page — weight input + live price calculation            |
| Cart logic      | Cart controller / service — handle weight quantity                     |

---

## REQ-08 — Custom Font Upload (Admin Sitewide)

### Description

Admin can upload a custom font file (`.ttf`, `.woff`, `.woff2`) and choose to apply it as the sitewide font for customer-facing pages.

### Scope

- **Admin upload:** Upload font file via settings panel; stored in `storage/app/public/fonts/`
- **Setting keys:** `custom_font_name` (string), `custom_font_file` (path), `use_custom_font` (boolean)
- **Applied to:** Customer-facing pages via `@font-face` CSS injected at runtime
- **Fallback:** If no custom font is set, system default or Tailwind font stack is used
- **Admin panel unaffected**

### Affected Components

| Layer        | File / Location                                                                |
| ------------ | ------------------------------------------------------------------------------ |
| Settings     | `settings` table — 3 new keys                                                  |
| Controller   | `app/Http/Controllers/Admin/SettingsController.php` — file upload handling     |
| Storage      | `storage/app/public/fonts/` directory                                          |
| View (Admin) | Settings page — font upload section                                            |
| Layout       | `resources/js/Layouts/CustomerLayout.tsx` — inject `<style>` with `@font-face` |

### Implementation Notes

- Use `Storage::disk('public')` to store uploaded fonts
- Generate public URL via `Storage::url()`
- Inject `@font-face` block dynamically in the `<head>` only when `use_custom_font = true`

---

## Implementation Priority & Order

| #      | Requirement           | Priority | Complexity | Suggested Order |
| ------ | --------------------- | -------- | ---------- | --------------- |
| REQ-02 | Brand Management      | High     | Medium     | 1               |
| REQ-04 | Product Variants      | High     | High       | 2               |
| REQ-07 | Weight-Based Pricing  | High     | Medium     | 3               |
| REQ-01 | CSV Import/Export     | Medium   | High       | 4               |
| REQ-05 | Stock Display Setting | Medium   | Low        | 5               |
| REQ-06 | Font Size Setting     | Low      | Low        | 6               |
| REQ-08 | Custom Font Upload    | Low      | Low        | 7               |
| REQ-03 | Wishlist Login Guard  | Medium   | Low        | 8               |

> REQ-05, REQ-06, and REQ-08 are all settings-panel features and can be grouped into a single implementation sprint.

---

## Database Summary (New Tables & Columns)

### New Tables

| Table                        | Purpose                                        |
| ---------------------------- | ---------------------------------------------- |
| `brands`                     | Brand records (name, logo, description)        |
| `product_attributes`         | Attribute type definitions (Size, Color, etc.) |
| `product_attribute_values`   | Attribute options (Small, Red, etc.)           |
| `product_variants`           | Per-product variant with own SKU/price/stock   |
| `product_variant_attributes` | Pivot: variant ↔ attribute values              |

### Altered Tables

| Table      | New Columns                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| `product`  | `brand_id`, `is_weight_based`, `weight_unit`, `price_per_unit`                                          |
| `settings` | New rows: `show_stock_quantity`, `font_size`, `custom_font_name`, `custom_font_file`, `use_custom_font` |

---

## Open Questions / Out of Scope

- **Variant images per combination:** Deferred to future iteration
- **Brand SEO (meta title/description):** Not in scope
- **Per-product stock display override:** Not in scope (global toggle only)
- **Weight-based minimums/maximums:** Deferred
- **CSV scheduling / auto-import from FTP:** Not in scope

---

_Document prepared by: GitHub Copilot | Review & approve before beginning implementation._
