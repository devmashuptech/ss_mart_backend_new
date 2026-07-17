# Legacy Core PHP API - Database Schema Audit Report

## Executive Summary

The legacy core PHP API in `/public/myapi/` has **multiple critical database schema mismatches** that will cause runtime failures. The main source is incompatibility with the new Laravel-based variant system and table consolidation.

---

## 🔴 CRITICAL ISSUES

### **1. ProductController::insProduct() - Non-Existent Columns**

**File**: `ProductController.php` (Lines 115-160)

**Problem**: The INSERT and UPDATE statements reference columns that don't exist in the `product` table:

```php
// Line 130-132: These columns don't exist
INSERT INTO product(..., variant_id, color, size) VALUES (?, ?, ?, ?, ..., ?, ?, ?)
// And UPDATE at lines 142-144
UPDATE product SET ... variant_id = ?, color = ?, size = ? ...
```

**Actual Product Table Schema** (from migration 2025_01_26_000004):

```sql
id, pname, sname, cid, sid, psdesc, pgms, pprice, sprice, status,
stock, pimg, prel, date, discount, popular, Barcode, sku
```

**Missing Columns**:

- ❌ `variant_id`
- ❌ `color`
- ❌ `size`

**Root Cause**: Laravel introduced a proper variant system with `product_variants` and `product_variant_attributes` tables (migration 2026_02_26_000003). Variants now have:

- Own SKU, price, stock
- Attributes stored in pivot table (`product_variant_attributes`)
- Color/Size defined as `product_attributes`

**Impact**: `insProduct()` endpoint will crash with SQL error: `Unknown column 'variant_id' in 'field list'`

**Fix Required**: Remove these three columns from the INSERT/UPDATE statements. Store variant data using the Laravel variant API instead.

---

### **2. Table Consolidation Issue - Orders Mismatch**

**File**: `OrderController.php` (Multiple methods)

**Problem**: Two different order tables with different schemas:

| Method                  | Table           | Structure                                                          |
| ----------------------- | --------------- | ------------------------------------------------------------------ |
| `orderStatus()` Line 39 | `online_orders` | NEW (Laravel) - id, order*no, user_id, payment_status, razorpay*\* |
| `getOrder()` Line 60    | `orders`        | LEGACY - oid, uid, pname, pid, pprice, status                      |
| `getOrdernew()` Line 85 | `online_orders` | NEW (Laravel) - Correct structure                                  |
| `getOrder1()` Line 161  | `online_orders` | NEW (Laravel) - Correct structure                                  |

**The Conflict**:

- `getOrder()` queries the legacy `orders` table which was created for backward compatibility
- `orderStatus()` updates the NEW `online_orders` table
- This creates a split where data written to `online_orders` won't be readable via `getOrder()`

**Root Cause**:

- `orders` table (migration 2025_01_26_000008) was kept as legacy storage
- New orders go to `online_orders` (migration 2025_01_26_000006) + `online_order_items` table
- The core PHP API wasn't updated to consolidate

**Relationships**:

```
New Structure:
online_orders (id, order_no, user_id, status, ...)
  └─> online_order_items (online_order_id, product_id, quantity, price)

Legacy Structure:
orders (oid, uid, pname, pid, pprice, status, qty, total)
```

**Impact**: Orders created via `orderStatus()` won't be retrievable via `getOrder()`. Data consistency breaks.

**Fix Required**: Consolidate `getOrder()` to query `online_orders + online_order_items` instead of legacy `orders` table, OR use only the legacy table consistently (not recommended).

---

### **3. Column Name Case Mismatch - Category ID**

**File**: `CategoryController.php` (Line 44)

**Problem**:

```php
'id' => $row['ID'] ?? $row['id'] ?? ''  // Line 44 - trying uppercase first
```

**Actual Database Schema** (from migration 2025_01_26_000002):

```sql
CREATE TABLE category (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,  -- lowercase 'id'
    catname TEXT,
    catimg TEXT
)
```

**Issue**: Defensive fallback checking for `'ID'` (uppercase) which doesn't exist. The column is always `'id'` (lowercase) in MySQL result set.

**Impact**: Works (fallback to `'id'` succeeds) but indicates schema confusion. Minor performance waste on failed array key lookup.

**Fix**: Remove the `'ID'` fallback:

```php
'id' => $row['id'] ?? ''
```

---

### **4. Mixed Database Drivers - Inconsistent Pattern**

**File**: Multiple controllers

**Pattern Inconsistency**:

| Controller         | Method        | Driver                              | Issue                          |
| ------------------ | ------------- | ----------------------------------- | ------------------------------ |
| ProductController  | getProduct()  | **mysqli** + `real_escape_string()` | Deprecated function (PHP 7.4+) |
| ProductController  | insProduct()  | **mysqli** `bind_param()`           | Good - parameterized           |
| OrderController    | orderStatus() | **PDO** prepared                    | Good ✓                         |
| OrderController    | getOrder()    | **mysqli** `real_escape_string()`   | SQL injection risk ❌          |
| OrderController    | getOrdernew() | **PDO** prepared                    | Good ✓                         |
| CategoryController | getCategory() | **PDO** prepared                    | Good ✓                         |
| CategoryController | insCategory() | **mysqli** `bind_param()`           | Inconsistent                   |

**Root Cause**: Database.php uses PDO singleton (correct), but individual controllers create new mysqli connections (wrong).

**Impact**:

- Security inconsistency (some queries vulnerable to SQL injection)
- Maintenance complexity
- Multiple database connections consuming resources

**Fix**: Use `$this->connection` (PDO) from Database singleton in all methods.

---

## 📊 Schema Comparison Table

### Product Table

| Column     | Type    | Status         | Note                                |
| ---------- | ------- | -------------- | ----------------------------------- |
| id         | BIGINT  | ✓ Exists       | Primary key                         |
| pname      | TEXT    | ✓ Exists       | Product name                        |
| pprice     | TEXT    | ✓ Exists       | Should be DECIMAL                   |
| sprice     | TEXT    | ✓ Exists       | Should be DECIMAL                   |
| Barcode    | VARCHAR | ✓ Exists       | Capital B in DB                     |
| sku        | VARCHAR | ✓ Exists       | Added by migration                  |
| variant_id | -       | ❌ **MISSING** | Store in product_variants           |
| color      | -       | ❌ **MISSING** | Store in product_variant_attributes |
| size       | -       | ❌ **MISSING** | Store in product_variant_attributes |

### Online Orders Table

| Column              | Type        | Status                      |
| ------------------- | ----------- | --------------------------- |
| id                  | BIGINT      | ✓ Exists                    |
| order_no            | VARCHAR     | ✓ Exists                    |
| user_id             | BIGINT (FK) | ✓ Exists                    |
| status              | VARCHAR     | ✓ Exists                    |
| payment_status      | VARCHAR     | ✓ Exists (added 2026_01_30) |
| razorpay_payment_id | VARCHAR     | ✓ Exists (added 2026_01_30) |
| razorpay_order_id   | VARCHAR     | ✓ Exists (added 2026_01_30) |
| created_at          | TIMESTAMP   | ✓ Exists                    |
| total_amount        | DECIMAL     | ✓ Exists                    |

### Orders Table (LEGACY - Should sunset)

| Column | Type | Purpose                                       |
| ------ | ---- | --------------------------------------------- |
| oid    | TEXT | Order number (should map to order_no)         |
| uid    | INT  | User ID (should map to user_id)               |
| status | TEXT | Order status                                  |
| pname  | TEXT | Product name (denormalized - should use JOIN) |

---

## 🔧 Recommended Fix Priority

### Priority 1: CRITICAL (Breaking)

```
1. Remove variant_id, color, size from ProductController.insProduct()
   - Will cause INSERT/UPDATE to fail immediately

2. Fix OrderController.getOrder() to use online_orders table
   - Will cause data consistency issues
```

### Priority 2: HIGH (Security/Maintainability)

```
3. Standardize all queries to use PDO (already initialized in Database.php)
   - Replace mysqli real_escape_string() with PDO prepared statements
   - Consolidate to use $this->connection instead of new mysqli()

4. Remove 'ID' fallback in CategoryController
   - Always query 'id' (lowercase) as per actual schema
```

### Priority 3: MEDIUM (Data Type)

```
5. Change pprice, sprice from TEXT to DECIMAL in product table
   - Required for proper decimal quantity calculations
   - Add migration: ALTER TABLE product MODIFY pprice DECIMAL(10,2), ...
```

---

## Code Changes Required

### Fix 1: ProductController.php - Remove Non-existent Columns

**Lines 125-132 (INSERT)**:

```php
// BEFORE (BROKEN):
$sql = "INSERT INTO product(id, pname, sname, cid, sid, psdesc, pgms, pprice,
        sprice, status, stock, pimg, prel, date, discount, popular, Barcode, variant_id, color, size)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

// AFTER (FIXED):
$sql = "INSERT INTO product(id, pname, sname, cid, sid, psdesc, pgms, pprice,
        sprice, status, stock, pimg, prel, date, discount, popular, Barcode)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
```

**Update bind_param accordingly** (remove 3 parameters):

```php
// BEFORE: 20 parameters
$stmt->bind_param("sssiissssissssiisiss", ...)

// AFTER: 17 parameters
$stmt->bind_param("sssiissssissssii s",
    $id, $pname, $sname, $cid, $sid, $psdesc, $pgms, $pprice,
    $sprice, $status, $stock, $pimg, $prel, $dtt, $discount, $popular, $barcode);
```

**Lines 138-145 (UPDATE)**:

```php
// BEFORE (BROKEN):
$sql = "UPDATE product SET
        pname = ?, sname = ?, cid = ?, sid = ?, psdesc = ?,
        pgms = ?, pprice = ?, sprice = ?, status = ?, stock = ?,
        pimg = ?, prel = ?, date = ?, discount = ?, popular = ?, Barcode = ?, variant_id = ?, color = ?, size = ?
        WHERE id = ?";

// AFTER (FIXED):
$sql = "UPDATE product SET
        pname = ?, sname = ?, cid = ?, sid = ?, psdesc = ?,
        pgms = ?, pprice = ?, sprice = ?, status = ?, stock = ?,
        pimg = ?, prel = ?, date = ?, discount = ?, popular = ?, Barcode = ?
        WHERE id = ?";
```

---

### Fix 2: OrderController.php - Consolidate to one Orders table

**Lines 60-80 (getOrder method)**:

```php
// BEFORE (Uses legacy 'orders' table):
public function getOrder() {
    $type = $_GET['type'] ?? '';
    $sql = "SELECT * FROM orders WHERE status = '$type'";  // BROKEN - SQL injection + wrong table
    $result = $mysqli->query($sql);
    // ... maps to old schema
}

// AFTER (Uses new 'online_orders' table):
public function getOrder() {
    $type = $_GET['type'] ?? '';
    $sql = "SELECT
        oo.id,
        oo.order_no AS oid,
        oo.user_id AS uid,
        p.pname,
        oi.product_id AS pid,
        oi.quantity AS qty,
        oi.price AS pprice,
        oo.status,
        oo.created_at AS order_date,
        oo.total_amount AS total
    FROM online_orders oo
    LEFT JOIN online_order_items oi ON oo.id = oi.online_order_id
    LEFT JOIN product p ON oi.product_id = p.id
    WHERE oo.status = :type
    ORDER BY oo.id DESC";

    $stmt = $this->connection->prepare($sql);
    $stmt->execute([':type' => $type]);
    // ... map response
}
```

---

### Fix 3: CategoryController.php - Remove Defensive 'ID' Fallback

**Line 44**:

```php
// BEFORE:
'id' => $row['ID'] ?? $row['id'] ?? '',

// AFTER:
'id' => $row['id'] ?? '',
```

---

### Fix 4: Standardize to PDO Across All Controllers

**Example - ProductController.getProduct()**:

```php
// BEFORE (mysqli):
$mysqli = new mysqli(...);
$sql = "SELECT * FROM product WHERE id = '$uid'";
$result = $mysqli->query($sql);

// AFTER (PDO):
$sql = "SELECT * FROM product WHERE id = :id";
$stmt = $this->connection->prepare($sql);
$stmt->execute([':id' => $uid]);
$result = $stmt->fetchAll(PDO::FETCH_ASSOC);
```

---

## Testing Checklist

- [ ] Run `ProductController::insProduct()` with test data - verify no "Unknown column" error
- [ ] Run `OrderController::getOrder()` - verify returns data from `online_orders`
- [ ] Verify order data written by `orderStatus()` is readable by `getOrder()`
- [ ] Test `CategoryController::getCategory()` - verify ID field maps correctly
- [ ] Scan all API endpoints for SQL injection vulnerabilities
- [ ] Verify decimal quantities work correctly with DECIMAL data types
- [ ] Test variant retrieval through product_variants relationship

---

## Long-term Recommendations

1. **Deprecate Core PHP API**: Migrate all clients to Laravel-based REST API endpoints
2. **Document Migration Path**: For any POS/Flutter clients still using `/public/myapi/`, provide upgrade guide
3. **Establish Schema Management**: Use Laravel migrations exclusively, not raw SQL
4. **Implement API Versioning**: Version the core PHP API if backward compatibility is needed
5. **Add Integration Tests**: Ensure database changes don't break API contracts

---

## Summary Table: Issues by Severity

| Issue                    | Severity    | File                   | Lines   | Impact                  |
| ------------------------ | ----------- | ---------------------- | ------- | ----------------------- |
| Missing variant columns  | 🔴 CRITICAL | ProductController.php  | 125-160 | INSERT/UPDATE will fail |
| Orders table mismatch    | 🔴 CRITICAL | OrderController.php    | 60-80   | Data inconsistency      |
| Mixed DB drivers         | 🟠 HIGH     | Multiple               | Various | Security + maintenance  |
| Case mismatch (ID vs id) | 🟡 MEDIUM   | CategoryController.php | 44      | Works but wasteful      |
| Text instead of DECIMAL  | 🟡 MEDIUM   | Product table          | -       | Calculation precision   |
