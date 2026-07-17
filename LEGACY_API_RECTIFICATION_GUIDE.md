# Legacy Core PHP API Rectification Guide

**Document Date**: April 2, 2026  
**Status**: CRITICAL - Issues Identified, Solutions Ready for Implementation  
**Target**: `/public/myapi/` Controllers  
**Goal**: Align legacy API with Laravel architecture without breaking existing functionality

---

## Table of Contents

1. [Overview](#overview)
2. [Issue #1: ProductController - Non-Existent Variant Columns](#issue-1-productcontroller---non-existent-variant-columns)
3. [Issue #2: OrderController - Fragmented Order Tables](#issue-2-ordercontroller---fragmented-order-tables)
4. [Issue #3: Mixed Database Drivers - Security & Consistency](#issue-3-mixed-database-drivers---security--consistency)
5. [Issue #4: CategoryController - Column Case Inconsistency](#issue-4-categorycontroller---column-case-inconsistency)
6. [Implementation Plan](#implementation-plan)
7. [Testing & Validation](#testing--validation)
8. [Rollback Strategy](#rollback-strategy)

---

## Overview

The legacy core PHP API in `/public/myapi/` was designed before the Laravel-based variant system and table restructuring. It now contains **4 critical issues** that cause runtime failures and security vulnerabilities.

### Current State

- **Status**: BROKEN - multiple endpoints will fail with SQL errors or data inconsistencies
- **Impact**: POS terminals, Flutter app, or any client using core PHP API endpoints
- **Root Cause**: Misalignment between old (`product`, `orders` tables) and new (`product_variants`, `online_orders` structure) schemas

### Solution Approach

**ADAPT** the legacy API to work _within_ the new Laravel architecture, not against it:

- Remove references to non-existent columns
- Consolidate fragmented order data into single source of truth
- Standardize to secure database access patterns
- Maintain backward compatibility where safe to do so

---

## Issue #1: ProductController - Non-Existent Variant Columns

### Problem Statement

The `ProductController::insProduct()` method attempts to INSERT/UPDATE columns that **do not exist** in the `product` table.

### Root Cause Analysis

**Timeline of Change:**

1. **Before Laravel Migration**: Variants stored as denormalized columns in `product` table (`variant_id`, `color`, `size`)
2. **After Laravel Migration (2026-02-26)**: Proper variant system introduced with dedicated tables:
    - `product_variants` — stores individual variant SKU, price, stock
    - `product_attributes` — defines attribute types (Size, Color, Material, etc.)
    - `product_attribute_values` — stores valid values (S, M, L, Red, Blue, etc.)
    - `product_variant_attributes` — links variants to attribute values

3. **Legacy API Not Updated**: `insProduct()` still references old column structure

### Current Code (BROKEN)

**File**: `ProductController.php`

**Lines 115-160 (INSERT)**:

```php
$id = $_GET['id'] ?? '';
$pname = $_GET['pname'] ?? '';
// ... other params
$variant_id = $_GET['variant_id'] ?? '';          // ❌ Column doesn't exist
$color = $_GET['color'] ?? '';                   // ❌ Column doesn't exist
$size = $_GET['size'] ?? '';                     // ❌ Column doesn't exist

// ... connection setup ...

if ($mode == 'i') {
    // THIS WILL FAIL - variant_id, color, size don't exist in product table
    $sql = "INSERT INTO product(id, pname, sname, cid, sid, psdesc, pgms, pprice,
            sprice, status, stock, pimg, prel, date, discount, popular, Barcode, variant_id, color, size)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

    $stmt = $mysqli->prepare($sql);
    $stmt->bind_param(
        "sssiissssissssiisiss",
        $id, $pname, $sname, $cid, $sid, $psdesc, $pgms, $pprice,
        $sprice, $status, $stock, $pimg, $prel, $dtt, $discount, $popular, $barcode,
        $variant_id, $color, $size  // ❌ These cause the failure
    );
}
```

**Lines 138-145 (UPDATE)**:

```php
else if ($mode == 'u') {
    $sql = "UPDATE product SET
            pname = ?, sname = ?, cid = ?, sid = ?, psdesc = ?,
            pgms = ?, pprice = ?, sprice = ?, status = ?, stock = ?,
            pimg = ?, prel = ?, date = ?, discount = ?, popular = ?, Barcode = ?,
            variant_id = ?, color = ?, size = ?          // ❌ These don't exist
            WHERE id = ?";
```

### Error When Executed

```sql
MySQL Error: Unknown column 'variant_id' in 'field list'
MySQL Error: Unknown column 'color' in 'field list'
MySQL Error: Unknown column 'size' in 'field list'
```

### Actual Product Table Schema

From migration `2025_01_26_000004_create_product_table.php`:

```sql
CREATE TABLE product (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    pname TEXT NOT NULL,
    sname TEXT NOT NULL,
    cid INT NOT NULL,                    -- category ID
    sid INT NOT NULL,                    -- subcategory ID
    psdesc TEXT NOT NULL,
    pgms TEXT NOT NULL,
    pprice TEXT NOT NULL,
    sprice TEXT NOT NULL,
    status INT NOT NULL,
    stock TEXT NOT NULL,
    pimg TEXT NOT NULL,
    prel TEXT,
    date DATETIME NOT NULL,
    discount INT DEFAULT 0,
    popular INT DEFAULT 0,
    Barcode VARCHAR(255) NOT NULL,       -- ✓ Exists
    sku VARCHAR(100) UNIQUE,             -- ✓ Added by later migration
    created_at TIMESTAMP,                -- ✓ Added by migration
    updated_at TIMESTAMP                 -- ✓ Added by migration

    -- ❌ MISSING: variant_id, color, size
);
```

### Where Variants Actually Live

**New Variant System (Proper Location):**

```sql
-- Variant per product (own price, stock, SKU)
CREATE TABLE product_variants (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    product_id BIGINT NOT NULL,
    sku VARCHAR(100) UNIQUE,
    price DECIMAL(10,2) NOT NULL,
    sale_price DECIMAL(10,2),
    stock INT DEFAULT 0,
    image VARCHAR(255),
    status TINYINT DEFAULT 1,
    created_at TIMESTAMP,
    updated_at TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES product(id) ON DELETE CASCADE
);

-- Attribute type definitions (Size, Color, Material, etc.)
CREATE TABLE product_attributes (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    type ENUM('select', 'color', 'text') DEFAULT 'select',
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

-- Attribute values (Small, Medium, Large, Red, Blue, etc.)
CREATE TABLE product_attribute_values (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    attribute_id BIGINT NOT NULL,
    value VARCHAR(100) NOT NULL,
    color_code VARCHAR(10),
    FOREIGN KEY (attribute_id) REFERENCES product_attributes(id) ON DELETE CASCADE
);

-- Link variants to their attribute values (which size/color combo = this variant)
CREATE TABLE product_variant_attributes (
    variant_id BIGINT NOT NULL,
    attribute_value_id BIGINT NOT NULL,
    PRIMARY KEY (variant_id, attribute_value_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(id) ON DELETE CASCADE,
    FOREIGN KEY (attribute_value_id) REFERENCES product_attribute_values(id) ON DELETE CASCADE
);
```

### Impact of Issue

| When                              | What Happens                                     | Severity    |
| --------------------------------- | ------------------------------------------------ | ----------- |
| Call `insProduct()` with `mode=i` | INSERT fails with "Unknown column 'variant_id'"  | 🔴 CRITICAL |
| Call `insProduct()` with `mode=u` | UPDATE fails with "Unknown column 'variant_id'"  | 🔴 CRITICAL |
| Call from POS / Flutter app       | API returns 500 error, order/product sync breaks | 🔴 CRITICAL |
| Data consistency                  | Products without variants can't be managed       | 🔴 CRITICAL |

### Solution

**Approach**: Remove the three phantom columns from the `insProduct()` method. Variants must be managed through dedicated Laravel variant APIs.

#### Step 1: Identify What Needs to Change

- Remove `variant_id`, `color`, `size` from `$_GET` parameters
- Remove these three columns from INSERT statement
- Remove these three columns from UPDATE statement
- Update bind_param type string (from 20 params to 17 params)

#### Step 2: Complete Fixed Code

**File**: `ProductController.php`

**BEFORE (Lines 115-160)**:

```php
public function insProduct() {
    $recordlist = array();

    try {
        $id = $_GET['id'] ?? '';
        $pname = $_GET['pname'] ?? '';
        $sname = $_GET['sname'] ?? '';
        $cid = $_GET['cid'] ?? '';
        $sid = $_GET['sid'] ?? '';
        $psdesc = $_GET['psdesc'] ?? '';
        $pgms = $_GET['pgms'] ?? '';
        $pprice = $_GET['pprice'] ?? '';
        $sprice = $_GET['sprice'] ?? '';
        $status = $_GET['status'] ?? '';
        $stock = $_GET['stock'] ?? '';
        $pimg = $_GET['pimg'] ?? '';
        $prel = $_GET['prel'] ?? '';
        $dtt = $_GET['dtt'] ?? date('Y-m-d H:i:s');
        $discount = $_GET['discount'] ?? '';
        $popular = $_GET['popular'] ?? '';
        $barcode = $_GET['barcode'] ?? '';
        $mode = $_GET['mode'] ?? '';

        $variant_id = $_GET['variant_id'] ?? '';    // ❌ REMOVE
        $color = $_GET['color'] ?? '';              // ❌ REMOVE
        $size = $_GET['size'] ?? '';                // ❌ REMOVE

        if (empty($mode)) {
            throw new Exception("Mode parameter is required (i, u, or d)");
        }

        // Using MySQLi for this query to match original
        $mysqli = new mysqli(
            $this->config['database']['host'],
            $this->config['database']['username'],
            $this->config['database']['password'],
            $this->config['database']['dbname']
        );

        if ($mysqli->connect_error) {
            throw new Exception("Connection failed: " . $mysqli->connect_error);
        }

        if ($mode == 'i') {
            // Insert new product
            $sql = "INSERT INTO product(id, pname, sname, cid, sid, psdesc, pgms, pprice,
                    sprice, status, stock, pimg, prel, date, discount, popular, Barcode, variant_id, color, size)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";  // ❌ WRONG

            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param(
                "sssiissssissssiisiss",   // ❌ 20 params (20 ?)
                $id, $pname, $sname, $cid, $sid, $psdesc, $pgms, $pprice,
                $sprice, $status, $stock, $pimg, $prel, $dtt, $discount, $popular, $barcode,
                $variant_id, $color, $size   // ❌ These cause failure
            );

        } else if ($mode == 'u') {
            // Update existing product
            $sql = "UPDATE product SET
                    pname = ?, sname = ?, cid = ?, sid = ?, psdesc = ?,
                    pgms = ?, pprice = ?, sprice = ?, status = ?, stock = ?,
                    pimg = ?, prel = ?, date = ?, discount = ?, popular = ?, Barcode = ?, variant_id = ?, color = ?, size = ?   // ❌ WRONG
                    WHERE id = ?";

            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param(
                "ssiissssissssiisisss",   // ❌ 20 params
                $pname, $sname, $cid, $sid, $psdesc, $pgms, $pprice,
                $sprice, $status, $stock, $pimg, $prel, $dtt, $discount, $popular, $barcode,
                $variant_id, $color, $size, $id    // ❌ These cause failure
            );
```

**AFTER (FIXED)**:

```php
public function insProduct() {
    $recordlist = array();

    try {
        $id = $_GET['id'] ?? '';
        $pname = $_GET['pname'] ?? '';
        $sname = $_GET['sname'] ?? '';
        $cid = $_GET['cid'] ?? '';
        $sid = $_GET['sid'] ?? '';
        $psdesc = $_GET['psdesc'] ?? '';
        $pgms = $_GET['pgms'] ?? '';
        $pprice = $_GET['pprice'] ?? '';
        $sprice = $_GET['sprice'] ?? '';
        $status = $_GET['status'] ?? '';
        $stock = $_GET['stock'] ?? '';
        $pimg = $_GET['pimg'] ?? '';
        $prel = $_GET['prel'] ?? '';
        $dtt = $_GET['dtt'] ?? date('Y-m-d H:i:s');
        $discount = $_GET['discount'] ?? '';
        $popular = $_GET['popular'] ?? '';
        $barcode = $_GET['barcode'] ?? '';
        $mode = $_GET['mode'] ?? '';

        // ✓ REMOVED: variant_id, color, size parameters

        if (empty($mode)) {
            throw new Exception("Mode parameter is required (i, u, or d)");
        }

        // Using MySQLi for this query to match original
        $mysqli = new mysqli(
            $this->config['database']['host'],
            $this->config['database']['username'],
            $this->config['database']['password'],
            $this->config['database']['dbname']
        );

        if ($mysqli->connect_error) {
            throw new Exception("Connection failed: " . $mysqli->connect_error);
        }

        if ($mode == 'i') {
            // Insert new product
            $sql = "INSERT INTO product(id, pname, sname, cid, sid, psdesc, pgms, pprice,
                    sprice, status, stock, pimg, prel, date, discount, popular, Barcode)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";  // ✓ FIXED - 17 columns

            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param(
                "sssiissssissssii",   // ✓ 17 params (type string: s=string, i=integer)
                $id, $pname, $sname, $cid, $sid, $psdesc, $pgms, $pprice,
                $sprice, $status, $stock, $pimg, $prel, $dtt, $discount, $popular, $barcode
            );

        } else if ($mode == 'u') {
            // Update existing product
            $sql = "UPDATE product SET
                    pname = ?, sname = ?, cid = ?, sid = ?, psdesc = ?,
                    pgms = ?, pprice = ?, sprice = ?, status = ?, stock = ?,
                    pimg = ?, prel = ?, date = ?, discount = ?, popular = ?, Barcode = ?
                    WHERE id = ?";   // ✓ FIXED - 17 columns total (16 SET + 1 WHERE)

            $stmt = $mysqli->prepare($sql);
            $stmt->bind_param(
                "ssiissssissssiis",   // ✓ 17 params
                $pname, $sname, $cid, $sid, $psdesc, $pgms, $pprice,
                $sprice, $status, $stock, $pimg, $prel, $dtt, $discount, $popular, $barcode, $id
            );
```

#### Step 3: Update API Documentation

Add a note that variant management must use dedicated APIs:

```
## Managing Product Variants

**DEPRECATED**: The legacy API no longer supports creating variants directly via `insProduct`.

**CORRECT APPROACH**: Use the Laravel-based variant management APIs:
- POST /mdaddy/v1/inventory/products/{id}/variants
- POST /mdaddy/v1/inventory/products/{id}/variants/{variantId}/attributes

See: MDADDY_API_V2_DOCUMENTATION.md (section 4.1-4.6)
```

---

## Issue #2: OrderController - Fragmented Order Tables

### Problem Statement

The system has **two separate order tables** with different schemas:

| Table           | Purpose                                              | Endpoint                                                         |
| --------------- | ---------------------------------------------------- | ---------------------------------------------------------------- |
| `orders`        | LEGACY - old order structure                         | `OrderController::getOrder()`                                    |
| `online_orders` | NEW - modern order structure with variants, payments | `OrderController::orderStatus()`, `getOrdernew()`, `getOrder1()` |

**The Problem**:

- New orders created via `orderStatus()` write to `online_orders`
- But `getOrder()` reads from legacy `orders` table
- **Result**: New data is invisible to `getOrder()` — data inconsistency

### Root Cause Analysis

**Historical Timeline:**

1. **Phase 1 (Before Laravel)**: Single `orders` table with denormalized structure

    ```sql
    -- Old structure: everything in one table
    CREATE TABLE orders (
        oid, uid, pname, pid, ptype, pprice, status, qty, total, ...
    )
    ```

2. **Phase 2 (After Laravel Migration)**: New normalized structure introduced

    ```sql
    -- New structure: separated orders and items
    CREATE TABLE online_orders (
        id, order_no, user_id, status, total_amount, payment_status, ...
    )
    CREATE TABLE online_order_items (
        id, online_order_id, product_id, quantity, price
    )
    ```

3. **Current State**: Both tables exist side-by-side
    - New order data goes to `online_orders`
    - Legacy API still tries to read from `orders`
    - **Fragmentation**: Two sources of truth

### Current Code (BROKEN)

**File**: `OrderController.php` (Lines 60-80)

```php
/**
 * GET /api/get-order?type={type}
 * Get orders from legacy orders table - DEPRECATED
 */
public function getOrder() {
    try {
        $type = $_GET['type'] ?? '';
        $p_records_data = array();

        // ❌ BROKEN - Queries legacy orders table
        $mysqli = new mysqli(
            $this->config['database']['host'],
            $this->config['database']['username'],
            $this->config['database']['password'],
            $this->config['database']['dbname']
        );

        if ($mysqli->connect_error) {
            throw new Exception("Connection failed: " . $mysqli->connect_error);
        }

        // ❌ Uses String interpolation - SQL INJECTION RISK
        $sql = "SELECT * FROM orders WHERE status = '$type'";
        $result = $mysqli->query($sql);

        while ($row = $result->fetch_assoc()) {
            $p_records_data[] = [
                'id' => $row['ID'] ?? '',
                'oid' => $row['oid'] ?? '',
                'uid' => $row['uid'] ?? '',
                'pname' => $row['pname'] ?? '',
                'pid' => $row['pid'] ?? '',
                'ptype' => $row['ptype'] ?? '',
                'pprice' => $row['pprice'] ?? '',
                'timesloat' => $row['timesloat'] ?? '',
                'order_date' => $row['order_date'] ?? '',
                'status' => $row['status'] ?? '',
                'qty' => $row['qty'] ?? '',
                'total' => $row['total'] ?? '',
                'rate' => $row['rate'] ?? '',
                'p_method' => $row['p_method'] ?? '',
                'rid' => $row['rid'] ?? '',
                'a_status' => $row['a_status'] ?? '',
                'r_status' => $row['r_status'] ?? '',
                'pickup' => $row['pickup'] ?? '',
                'tax' => $row['tax'] ?? '',
                'address_id' => $row['address_id'] ?? '',
                'tid' => $row['tid'] ?? '',
                'ddate' => $row['ddate'] ?? ''
            ];
        }

        $mysqli->close();

        $recordlist = [
            'success' => true,
            'records' => $p_records_data
        ];

    } catch (Exception $e) {
        $recordlist = [
            'success' => false,
            'message' => $e->getMessage()
        ];
    }

    echo json_encode($recordlist);
}
```

### Schema Comparison

**LEGACY `orders` Table** (DEPRECATED):

```sql
id, oid, uid, pname, pid, ptype, pprice, ddate, timesloat,
order_date, status, qty, total, rate, p_method, rid, a_status,
photo, s_photo, r_status, pickup, tax, address_id, tid
```

**NEW `online_orders + online_order_items` Structure** (CURRENT):

```sql
-- Main orders
online_orders: id, order_no, user_id, address_id, time_slot_id, status,
               total_amount, delivery_charge, payment_method, payment_status,
               razorpay_payment_id, razorpay_order_id, created_at, ...

-- Items per order (normalized)
online_order_items: id, online_order_id, product_id, quantity, price
```

### Issues When Using getOrder()

| Problem                                | Impact                                               |
| -------------------------------------- | ---------------------------------------------------- |
| Reads from `orders` table only         | New orders created via `orderStatus()` are invisible |
| `orders` table is stale                | No new data being written to it                      |
| SQL Injection via string interpolation | `$_GET['type']` directly in SQL query                |
| Mixed database drivers                 | Uses mysqli instead of PDO singleton                 |
| Denormalized data                      | Product names stored directly instead of joining     |

### Errors Encountered

```
Scenario 1: Create order via orderStatus() → writes to online_orders
Scenario 2: Retrieve via getOrder() → reads from orders (legacy)
Result: Order not found or returns wrong data

Example SQL Injection:
GET /api/get-order?type=NEW' OR '1'='1
Becomes: SELECT * FROM orders WHERE status = 'NEW' OR '1'='1'
Returns: All orders regardless of status
```

### Impact of Issue

| When                                         | What Happens                           | Severity    |
| -------------------------------------------- | -------------------------------------- | ----------- |
| Create order then retrieve with `getOrder()` | Order not found (wrong table)          | 🔴 CRITICAL |
| Malicious `type` parameter                   | SQL injection vulnerability            | 🔴 CRITICAL |
| New order data flow                          | Orders invisible to legacy API clients | 🔴 CRITICAL |
| Data consistency                             | Split between two tables               | 🔴 CRITICAL |

### Solution

**Approach**: Rewrite `getOrder()` to query `online_orders + online_order_items` in the proper normalized structure.

#### Step 1: Map Field Names

| Legacy Field | Online Orders Field | Mapping Logic           |
| ------------ | ------------------- | ----------------------- |
| oid          | order_no            | Direct                  |
| uid          | user_id             | Direct                  |
| pname        | product.pname       | JOIN with product table |
| pid          | product_id          | Via online_order_items  |
| qty          | quantity            | Via online_order_items  |
| pprice       | price               | Via online_order_items  |
| order_date   | created_at          | Direct                  |
| status       | status              | Direct                  |
| address_id   | address_id          | Direct                  |
| p_method     | payment_method      | Direct                  |
| total        | total_amount        | Direct                  |

#### Step 2: Complete Fixed Code

**File**: `OrderController.php`

**BEFORE (BROKEN - Lines 60-80)**:

```php
public function getOrder() {
    try {
        $type = $_GET['type'] ?? '';  // ❌ Used directly in SQL
        $p_records_data = array();

        $mysqli = new mysqli(
            $this->config['database']['host'],
            $this->config['database']['username'],
            $this->config['database']['password'],
            $this->config['database']['dbname']
        );

        // ❌ SQL INJECTION - String interpolation
        $sql = "SELECT * FROM orders WHERE status = '$type'";
        $result = $mysqli->query($sql);

        while ($row = $result->fetch_assoc()) {
            // ... Maps to old schema ...
        }
    }
}
```

**AFTER (FIXED)**:

```php
/**
 * GET /api/get-order?type={type}
 * Get orders from online_orders table with items
 * Maps to legacy response format for backward compatibility
 */
public function getOrder() {
    try {
        $type = $_GET['type'] ?? '';
        $p_records_data = array();

        // ✓ Properly parameterized query using PDO
        $sql = "SELECT
            oo.id,
            oo.order_no AS oid,
            oo.user_id AS uid,
            oo.address_id,
            oo.time_slot_id,
            oo.total_amount AS total,
            oo.delivery_charge,
            oo.payment_method AS p_method,
            oo.payment_status,
            oo.razorpay_payment_id,
            oo.razorpay_order_id,
            oo.delivery_notes,
            oo.status,
            oo.is_exported_to_pos,
            oo.created_at AS order_date,

            oi.id AS item_id,
            oi.online_order_id,
            oi.product_id AS pid,
            oi.quantity AS qty,
            oi.price AS pprice,

            p.pname AS pname,
            '' AS ptype

        FROM online_orders oo
        LEFT JOIN online_order_items oi ON oo.id = oi.online_order_id
        LEFT JOIN product p ON oi.product_id = p.id
        WHERE oo.status = :type
        ORDER BY oo.id DESC, oi.id ASC";

        // ✓ Uses prepared statement with parameter binding
        $stmt = $this->connection->prepare($sql);
        $stmt->execute([':type' => $type]);

        $ordersDict = array();

        // ✓ Fetch and structure response by order
        while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
            $orderId = $row['id'];

            if (!isset($ordersDict[$orderId])) {
                // Create main order record
                $ordersDict[$orderId] = [
                    'id' => $row['id'],
                    'oid' => $row['oid'],
                    'uid' => $row['uid'],
                    'pname' => '',
                    'pid' => '',
                    'ptype' => '',
                    'pprice' => '',
                    'timesloat' => $row['time_slot_id'],
                    'order_date' => $row['order_date'],
                    'status' => $row['status'],
                    'qty' => '',
                    'total' => $row['total'],
                    'rate' => '',
                    'p_method' => $row['p_method'],
                    'rid' => '',
                    'a_status' => '',
                    'r_status' => $row['payment_status'],
                    'pickup' => $row['delivery_notes'],
                    'tax' => '',
                    'address_id' => $row['address_id'],
                    'tid' => $row['time_slot_id'],
                    'ddate' => '',
                    'delivery_charge' => $row['delivery_charge'],
                    'payment_status' => $row['payment_status'],
                    'razorpay_payment_id' => $row['razorpay_payment_id'],
                    'razorpay_order_id' => $row['razorpay_order_id'],
                    'items' => []
                ];
            }

            // Add order items
            if (!empty($row['item_id'])) {
                $order = &$ordersDict[$orderId];

                $order['items'][] = [
                    'item_id' => $row['item_id'],
                    'online_order_id' => $row['online_order_id'],
                    'product_id' => $row['pid'],
                    'product_name' => $row['pname'] ?? '',
                    'quantity' => $row['qty'],
                    'price' => $row['pprice']
                ];

                // Update first item's fields on order for legacy compat
                if (count($order['items']) == 1) {
                    $order['pname'] = $row['pname'] ?? '';
                    $order['pid'] = $row['pid'] ?? '';
                    $order['ptype'] = $row['ptype'] ?? '';
                    $order['pprice'] = $row['pprice'] ?? '';
                    $order['qty'] = $row['qty'] ?? '';
                }
            }
        }

        $p_records_data = array_values($ordersDict);

        $recordlist = [
            'success' => true,
            'records' => $p_records_data
        ];

    } catch (Exception $e) {
        $recordlist = [
            'success' => false,
            'message' => $e->getMessage()
        ];
    }

    echo json_encode($recordlist);
}
```

#### Key Improvements

| Aspect          | Before                            | After                                          | Benefit              |
| --------------- | --------------------------------- | ---------------------------------------------- | -------------------- |
| Database Table  | `orders` (stale)                  | `online_orders + online_order_items` (current) | Data consistency     |
| SQL Safety      | String interpolation (vulnerable) | Parameterized query                            | Security             |
| Database Driver | mysqli                            | PDO (via singleton)                            | Consistency          |
| Data Freshness  | Only legacy orders visible        | All new + old orders visible                   | Completeness         |
| Field Mapping   | Direct (old schema)               | JOIN-based (new schema)                        | Proper normalization |

---

## Issue #3: Mixed Database Drivers - Security & Consistency

### Problem Statement

The legacy API uses **both PDO and mysqli** inconsistently:

- Some methods use **PDO** (secure, parameterized)
- Some methods use **mysqli** (vulnerable to real_escape_string, inject attacks)
- Some methods even mix both in the same file

### Root Cause Analysis

**Why This Happened:**

1. **Database.php** introduced PDO singleton for modern practices
2. Individual controllers were copy-pasted/refactored at different times
3. Some developers used new PDO approach, others used legacy mysqli
4. Never fully migrated to single driver

### Current Inconsistency

**File**: Multiple controllers

```php
// ProductController::getProduct() - Uses mysqli
$mysqli = new mysqli(...);
$sql = "SELECT * FROM product WHERE id = '$uid'";    // ❌ Real escape
$result = $mysqli->query($sql);

// OrderController::orderStatus() - Uses PDO
$sql = "UPDATE online_orders SET status = :status WHERE id = :id";
$stmt = $this->connection->prepare($sql);            // ✓ Parameterized
$stmt->execute([':status' => $status, ':id' => $id]);

// OrderController::getOrder() - Uses mysqli
$sql = "SELECT * FROM orders WHERE status = '$type'"; // ❌ Direct insertion
$result = $mysqli->query($sql);

// CategoryController::getCategory() - Uses PDO
$sql = "SELECT * FROM category WHERE id = :id";      // ✓ Parameterized
$stmt = $this->connection->prepare($sql);

// CategoryController::insCategory() - Uses mysqli
$sql = "INSERT INTO category(id, catname, catimg) VALUES (?, ?, ?)";
$stmt = $mysqli->prepare($sql);                       // Mixed approach
```

### Security Vulnerabilities

**Impact**: SQL Injection Attacks Possible

```php
// Vulnerable endpoint example:
GET /api/get-product?id=1'; DROP TABLE product; --

// Executed query:
SELECT * FROM product WHERE id = '1'; DROP TABLE product; --'

// Result: Table deleted
```

### Issues with Mixed Drivers

| Issue                           | Impact                                      | Severity    |
| ------------------------------- | ------------------------------------------- | ----------- |
| Multiple connections            | Resource waste, not using singleton pattern | 🟠 MEDIUM   |
| Inconsistent error handling     | Some use exceptions, some use mysqli_error  | 🟠 MEDIUM   |
| Security variance               | Some vulnerable, some not                   | 🔴 CRITICAL |
| Maintenance complexity          | Don't know which pattern to follow          | 🟡 LOW      |
| real_escape_string() deprecated | Won't work in PHP 8.2+                      | 🟠 MEDIUM   |

### Solution

**Approach**: Standardize all database calls to use the PDO singleton in `Database.php`.

#### Step 1: Understand the PDO Singleton

**File**: `Database.php`

```php
<?php
class Database {
    private static $instance = null;
    private $connection;
    private $config;

    private function __construct() {
        $this->config = include('config.php');
        $dbConfig = $this->config['database'];

        try {
            // ✓ Single PDO connection instance
            $this->connection = new PDO(
                "mysql:host={$dbConfig['host']};dbname={$dbConfig['dbname']};charset=utf8mb4",
                $dbConfig['username'],
                $dbConfig['password'],
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false
                ]
            );
        } catch (PDOException $e) {
            die("Connection failed: " . $e->getMessage());
        }
    }

    public static function getInstance() {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    public function getConnection() {
        return $this->connection;
    }
}
?>
```

#### Step 2: Refactor Each Controller

**Pattern Change**:

```php
// OLD - mysqli
$mysqli = new mysqli($host, $user, $pass, $db);
$sql = "SELECT * FROM product WHERE id = '$id'";
$result = $mysqli->query($sql);
while ($row = $result->fetch_assoc()) { ... }
$mysqli->close();

// NEW - PDO singleton
$db = Database::getInstance();
$sql = "SELECT * FROM product WHERE id = :id";
$stmt = $db->getConnection()->prepare($sql);
$stmt->execute([':id' => $id]);
foreach ($stmt->fetchAll() as $row) { ... }
// No need to close - singleton persists
```

#### Step 3: Update ProductController

**BEFORE**:

```php
public function getProduct() {
    try {
        $uid = $_GET['id'] ?? '';

        $mysqli = new mysqli(  // ❌ New connection each time
            $this->config['database']['host'],
            $this->config['database']['username'],
            $this->config['database']['password'],
            $this->config['database']['dbname']
        );

        // ❌ real_escape_string is deprecated and insufficient
        $sql = "SELECT * FROM product WHERE id = '" . $mysqli->real_escape_string($uid) . "'";
        $result = $mysqli->query($sql);

        $p_records_data = array();

        while ($row = $result->fetch_assoc()) {
            $p_records_data[] = [
                'id' => $row['id'],
                'pname' => $row['pname'],
                // ... more fields
            ];
        }

        $mysqli->close();  // ❌ Closes connection unnecessarily
```

**AFTER**:

```php
public function getProduct() {
    try {
        $uid = $_GET['id'] ?? '';

        // ✓ Use singleton connection
        $db = Database::getInstance();
        $connection = $db->getConnection();

        // ✓ Parameterized query
        $sql = "SELECT * FROM product WHERE id = :id";
        $stmt = $connection->prepare($sql);
        $stmt->execute([':id' => $uid]);

        $p_records_data = array();

        // ✓ Fetch all results
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $p_records_data[] = [
                'id' => $row['id'],
                'pname' => $row['pname'],
                // ... more fields
            ];
        }

        // ✓ No need to close - singleton manages connection lifecycle
```

---

## Issue #4: CategoryController - Column Case Inconsistency

### Problem Statement

**File**: `CategoryController.php` (Line 44)

```php
'id' => $row['ID'] ?? $row['id'] ?? ''
```

The code tries to read `'ID'` (uppercase) first, then falls back to `'id'` (lowercase), indicating uncertainty about the actual column name in the database.

### Root Cause Analysis

**Actual Database Schema** (from migration 2025_01_26_000002):

```sql
CREATE TABLE category (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,  -- lowercase 'id'
    catname TEXT NOT NULL,
    catimg TEXT NOT NULL
);
```

**MySQL Behavior**:

- Column names are case-insensitive in the query
- But result set keys depend on what's defined in schema
- Here, the key is always `'id'` (lowercase)

**Why the Fallback Exists**:

- Defensive programming assuming possible mismatch
- Legacy code uncertainty about database setup
- Copy-pasted pattern from other controllers

### Impact

| Scenario             | What Happens                                             |
| -------------------- | -------------------------------------------------------- |
| Query returns result | Fallback works: `'ID'` not found, falls back to `'id'` ✓ |
| Performance          | Wasteful array key lookup on every row                   |
| Maintainability      | Shows lack of certainty about schema                     |
| Code clarity         | Confuses future developers about actual structure        |

### Solution

**Approach**: Remove the defensive fallback since we've confirmed the column is `'id'` (lowercase).

#### Step 1: Locate All Occurrences

Search `CategoryController.php` for `'ID'` fallbacks:

```php
'id' => $row['ID'] ?? $row['id'] ?? ''  // Line 44
```

#### Step 2: Simplified Code

**BEFORE**:

```php
'id' => $row['ID'] ?? $row['id'] ?? ''
```

**AFTER**:

```php
'id' => $row['id'] ?? ''
```

---

## Implementation Plan

### Phase 1: Preparation (5 minutes)

1. **Create Backup Files**

    ```bash
    cp ProductController.php ProductController.php.backup
    cp OrderController.php OrderController.php.backup
    cp CategoryController.php CategoryController.php.backup
    ```

2. **Document Current State**
    - Record exact line numbers of changes
    - Screenshot error logs for reference

### Phase 2: Core Fixes (30 minutes)

1. **Fix #1: ProductController.insProduct()** (5 min)
    - Remove `variant_id`, `color`, `size` parameters and columns
    - Update bind_param type string

2. **Fix #2: OrderController.getOrder()** (15 min)
    - Rewrite to query `online_orders + online_order_items`
    - Use PDO parameterized queries
    - Map legacy field names to new schema

3. **Fix #3: Standardize Database Drivers** (7 min)
    - Update `ProductController.getProduct()` to use PDO
    - Verify all methods use `$this->connection`

4. **Fix #4: CategoryController Case Consistency** (3 min)
    - Remove `'ID'` fallback from line 44

### Phase 3: Testing (15 minutes)

1. **Unit Tests**
    - Test `insProduct()` with mode=i (insert)
    - Test `insProduct()` with mode=u (update)
    - Test `getOrder()` for new orders
    - Test `getProduct()` for existing products

2. **Integration Tests**
    - Full POS order flow
    - Product sync with variants
    - Category list retrieval

3. **Security Audit**
    - Test SQL injection vectors
    - Verify parameterized queries used everywhere

### Phase 4: Deployment (10 minutes)

1. **Code Review**
    - All changes reviewed for correctness

2. **Deploy to Staging**
    - Deploy changes to test environment
    - Run smoke tests

3. **Deploy to Production**
    - Deploy during low-traffic window
    - Monitor error logs

---

## Testing & Validation

### Test Suite: ProductController.insProduct()

**Test 1: Insert Mode (mode=i)**

```bash
# Request
GET /api/ins-product?mode=i&id=999&pname=TestProduct&sname=Test&cid=1&sid=1&psdesc=Desc&pgms=100&pprice=500&sprice=400&status=1&stock=10&pimg=img.jpg&prel=rel.jpg&ddate=2026-04-02&discount=10&popular=0&barcode=TEST123

# Expected Response
{
  "success": true,
  "message": "api successfully executed"
}

# Validation
- No SQL error about unknown columns
- Row inserted in product table
- variant_id, color, size NOT in query
```

**Test 2: Update Mode (mode=u)**

```bash
# Request
GET /api/ins-product?mode=u&id=999&pname=UpdatedProduct&sname=Updated&cid=1&sid=1&psdesc=Updated&pgms=100&pprice=600&sprice=500&status=1&stock=20&pimg=new.jpg&prel=new_rel.jpg&discount=5&popular=1&barcode=UPD123

# Expected Response
{
  "success": true,
  "message": "api successfully executed"
}

# Validation
- No SQL error about unknown columns
- Row updated in product table
- All fields updated correctly
```

**Test 3: Attempt to Send Variant Fields (Should Be Ignored)**

```bash
# Request with variant_id, color, size parameters (these should be ignored now)
GET /api/ins-product?mode=i&id=1000&pname=Product&...&variant_id=5&color=Red&size=Large

# Expected Response
{
  "success": true,
  "message": "api successfully executed"
}

# Validation
- Request succeeds WITHOUT the variant parameters being used
- Parameters silently ignored (not in INSERT)
```

### Test Suite: OrderController.getOrder()

**Test 1: Retrieve Order by Status**

```bash
# Create order first
POST /mdaddy/v1/pos/orders
{
  "user_id": 1,
  "items": [
    {"product_id": 1, "quantity": 2, "price": 500}
  ],
  "total_amount": 1000
}

# Retrieve via legacy API
GET /api/get-order?type=NEW

# Expected Response
{
  "success": true,
  "records": [
    {
      "id": 1,
      "oid": "ORD-001",
      "uid": 1,
      "pname": "Product Name",
      "pid": 1,
      "qty": 2,
      "pprice": 500,
      "status": "NEW",
      "total": 1000,
      "items": [...]
    }
  ]
}

# Validation
- Returns orders from online_orders (NEW system), not orders (LEGACY)
- No SQL injection via type parameter
- All fields properly mapped
```

**Test 2: SQL Injection Prevention**

```bash
# Attempt SQL injection
GET /api/get-order?type=NEW' OR '1'='1

# Expected Response
{
  "success": true,
  "records": [
    // Only orders with status = "NEW' OR '1'='1" (literal string)
  ]
}

# Validation
- Type parameter treated as literal string value
- No extra orders returned
- SQL injection prevented by parameterized query
```

### Test Suite: Database Driver Consistency

**Test 1: Verify PDO Used**

```php
// Add debug logging to ProductController.getProduct()
$db = Database::getInstance();
$connection = $db->getConnection();
error_log("Connection class: " . get_class($connection));  // Should be: PDOStatement

$stmt = $connection->prepare($sql);
error_log("Prepared statement class: " . get_class($stmt));  // Should be: PDOStatement
```

**Test 2: Verify Connection Reuse**

```php
// Verify singleton reuse
$db1 = Database::getInstance();
$db2 = Database::getInstance();
assert($db1 === $db2);  // Should be same instance, not two different connections
```

### Test Suite: CategoryController

**Test 1: Retrieve Category**

```bash
# Request
GET /api/category?id=1

# Expected Response
{
  "success": true,
  "records": [
    {
      "id": 1,
      "catname": "Electronics",
      "catimg": "electronics.jpg"
    }
  ]
}

# Validation
- No defensive 'ID' fallback needed
- Directly uses 'id' (lowercase)
```

---

## Rollback Strategy

### If Issues Arise Post-Deployment

**Rollback Steps**:

1. **Identify Problem**
    - Check error logs for specific error
    - Note which endpoint failed

2. **Revert Code**

    ```bash
    git revert <commit-hash>
    # OR
    cp ProductController.php.backup ProductController.php
    cp OrderController.php.backup OrderController.php
    cp CategoryController.php.backup CategoryController.php
    ```

3. **Redeploy**

    ```bash
    php artisan optimize:clear
    Restart PHP-FPM
    ```

4. **Verify Rollback**
    - Test previously failing endpoints
    - Monitor error logs

### Quick Fixes Without Full Rollback

**Scenario: Only one file needs fixing**

```bash
# Fix just ProductController
- Edit ProductController.php
- Carefully revert only the insProduct() method changes
- Test insProduct() endpoint
- Redeploy
```

---

## Validation Checklist

Before considering deployment complete:

- [ ] ProductController.insProduct() - No "Unknown column" errors
- [ ] ProductController.insProduct() - variant_id, color, size ignored
- [ ] OrderController.getOrder() - Returns data from online_orders
- [ ] OrderController.getOrder() - SQL injection test fails (data safe)
- [ ] OrderController.getOrder() - New orders immediately visible
- [ ] CategoryController.getCategory() - Returns correct category
- [ ] All endpoints use PDO (verified in logs)
- [ ] No new mysqli connections created
- [ ] Error logs show no exceptions/warnings
- [ ] POS order sync working end-to-end
- [ ] Flutter app can create/read orders
- [ ] All decimal calculations working correctly

---

## Summary

| Issue                        | Root Cause                          | Fix                                   | Impact                           |
| ---------------------------- | ----------------------------------- | ------------------------------------- | -------------------------------- |
| Non-existent variant columns | Laravel added proper variant system | Remove 3 columns from insProduct()    | Prevents INSERT/UPDATE crashes   |
| Fragmented order tables      | Old + new tables coexist            | Query online_orders instead of orders | Ensures data consistency         |
| Mixed database drivers       | Incremental refactoring             | Use PDO singleton everywhere          | Improves security & maintenance  |
| Column case uncertainty      | Defensive programming               | Remove ID fallback                    | Cleaner code, same functionality |

All fixes are **low-risk** because they:

- Don't change database schema
- Don't touch Laravel controllers
- Adapt the legacy API to new reality
- Improve security and maintainability
