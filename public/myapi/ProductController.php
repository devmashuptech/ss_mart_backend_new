<?php

header('Content-Type: application/json; charset=UTF-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'config/Database.php';

class ProductController
{
    private $db;

    private $config;

    private $connection;

    public function __construct()
    {
        $this->config = include 'config/config.php';
        $this->db = Database::getInstance();
        $this->connection = $this->db->getConnection();
    }

    /**
     * GET /api/get-product?uid={id}
     * Get product by ID (variant_id / ED product.id), returns all variants with color/size.
     */
    public function getProduct()
    {
        try {
            $uid = $_GET['uid'] ?? '';

            if (empty($uid)) {
                throw new Exception('Product ID is required');
            }

            $sql = 'SELECT
                        p.*,
                        COALESCE(rpm.rd_variant_id, 0) AS rd_variant_id,
                        (SELECT pav2.value
                         FROM product_variant_attributes pva2
                         JOIN product_attribute_values   pav2 ON pva2.attribute_value_id = pav2.id
                         JOIN product_attributes         pa2  ON pav2.attribute_id = pa2.id
                         WHERE pva2.variant_id = rpm.ed_variant_id AND LOWER(pa2.name) = \'color\'
                         LIMIT 1) AS color,
                        (SELECT pav3.value
                         FROM product_variant_attributes pva3
                         JOIN product_attribute_values   pav3 ON pva3.attribute_value_id = pav3.id
                         JOIN product_attributes         pa3  ON pav3.attribute_id = pa3.id
                         WHERE pva3.variant_id = rpm.ed_variant_id AND LOWER(pa3.name) = \'size\'
                         LIMIT 1) AS size
                    FROM product p
                    LEFT JOIN rd_product_map rpm ON rpm.rd_row_id = p.id
                    WHERE p.id = ? AND p.store_id = 1
                    LIMIT 1';

            $stmt = $this->connection->prepare($sql);
            $stmt->execute([$uid]);
            $productRow = $stmt->fetch(PDO::FETCH_ASSOC);

            if (! $productRow) {
                echo json_encode([
                    'success' => false,
                    'records' => [],
                    'message' => 'Invalid Product Id or Product Not Exist',
                ]);

                return;
            }

            $record = [
                'id' => intval($productRow['id'] ?? 0),
                'pname' => $productRow['pname'] ?? '',
                'sname' => $productRow['sname'] ?? '',
                'cid' => intval($productRow['cid'] ?? 0),
                'sid' => intval($productRow['sid'] ?? 0),
                'psdesc' => $productRow['psdesc'] ?? '',
                'pgms' => $productRow['pgms'] ?? '',
                'pprice' => $productRow['pprice'] ?? '',
                'sprice' => $productRow['sprice'] ?? '',
                'status' => intval($productRow['status'] ?? 0),
                'stock' => $productRow['stock'] ?? '',
                'pimg' => $productRow['pimg'] ?? '',
                'prel' => $productRow['prel'] ?? '',
                'date' => $productRow['date'] ?? '',
                'discount' => intval($productRow['discount'] ?? 0),
                'popular' => intval($productRow['featured'] ?? 0),
                'barcode' => $productRow['Barcode'] ?? $productRow['barcode'] ?? '',
                'variant_id' => intval($productRow['rd_variant_id'] ?? 0),
                'color' => $productRow['color'] ?? '',
                'size' => $productRow['size'] ?? '',
            ];

            echo json_encode([
                'success' => true,
                'records' => [$record],
                'message' => 'Valid Request',
            ]);

        } catch (Exception $e) {
            echo json_encode([
                'success' => false,
                'message' => $e->getMessage(),
            ]);
        }
    }

    /**
     * GET /api/ins-product
     * Insert/Update/Delete product with RD→ED variant translation.
     *
     * RD sends one row per variant (flat: variant_id, color, size).
     * ED stores a normalised structure: product_variants + product_attributes pivot.
     *
     * Key mapping:
     *   RD variant_id  → ED product.id  (the product group key; the first row's id)
     *   RD id          → ED product_variants.sku  (uniquely identifies each flat row)
     *
     * Parameters: id, pname, sname, cid, sid, psdesc, pgms, pprice, sprice, status,
     *             stock, pimg, prel, dtt, discount, popular, barcode, mode,
     *             variant_id, color, size
     */
    public function insProduct()
    {
        $recordlist = [];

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
            $status = $_GET['status'] ?? '1';
            $stock = $_GET['stock'] ?? '0';
            $pimg = $_GET['pimg'] ?? '';
            $prel = $_GET['prel'] ?? '';
            $dtt = $_GET['dtt'] ?? date('Y-m-d H:i:s');
            $discount = $_GET['discount'] ?? '0';
            $popular = $_GET['popular'] ?? '0';
            $barcode = $_GET['barcode'] ?? '';
            $mode = $_GET['mode'] ?? '';
            $variant_id = $_GET['variant_id'] ?? '';
            $color = $_GET['color'] ?? '';
            $size = $_GET['size'] ?? '';

            if (empty($mode)) {
                throw new Exception('Mode parameter is required (i, u, or d)');
            }

            $mysqli = new mysqli(
                $this->config['database']['host'],
                $this->config['database']['username'],
                $this->config['database']['password'],
                $this->config['database']['dbname']
            );

            if ($mysqli->connect_error) {
                throw new Exception('Connection failed: '.$mysqli->connect_error);
            }

            if ($mode === 'i') {
                // ── Resolve the ED product id: prefer variant_id, fall back to id ──
                // When RD sends a product with no variants, variant_id may be empty/0;
                // in that case the row's own id is the product identifier.
                if (empty($variant_id) || intval($variant_id) === 0) {
                    $variant_id = $id;
                }
                if (empty($variant_id) || intval($variant_id) === 0) {
                    throw new Exception('Both id and variant_id are empty — cannot determine product ID');
                }

                // ── Step 1: Upsert the base product row using variant_id as the product id ──
                // ON DUPLICATE KEY UPDATE deliberately excludes color/size so the values
                // set by the first (base) row are never overwritten by secondary variants.
                // ED schema note:
                //   - 'featured' is the original 'popular' column (renamed March 2026)
                //   - variant_id / color / size do NOT exist on the product table;
                //     color & size go into product_variants + attribute pivot tables
                $sql = 'INSERT INTO product
                            (id, store_id, pname, sname, cid, sid, psdesc, pgms, pprice, sprice,
                             status, stock, pimg, prel, date, discount, featured, Barcode)
                        VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        ON DUPLICATE KEY UPDATE
                            pname=VALUES(pname), sname=VALUES(sname), cid=VALUES(cid),
                            sid=VALUES(sid), psdesc=VALUES(psdesc), pgms=VALUES(pgms),
                            pprice=VALUES(pprice), sprice=VALUES(sprice), status=VALUES(status),
                            pimg=VALUES(pimg), prel=VALUES(prel), date=VALUES(date),
                            discount=VALUES(discount), featured=VALUES(featured), Barcode=VALUES(Barcode)';

                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param(
                    'sssiissssissssiis',
                    $variant_id, $pname, $sname, $cid, $sid, $psdesc, $pgms, $pprice, $sprice,
                    $status, $stock, $pimg, $prel, $dtt, $discount, $popular, $barcode
                );
                if (! $stmt->execute()) {
                    throw new Exception('Product upsert failed: '.$stmt->error);
                }
                $stmt->close();

                // ── Verify the product row now exists before inserting FK-dependent rows ──
                $chk = $mysqli->prepare('SELECT id FROM product WHERE id = ? LIMIT 1');
                $chk->bind_param('s', $variant_id);
                $chk->execute();
                if (! $chk->get_result()->fetch_assoc()) {
                    throw new Exception("Product id={$variant_id} not found after upsert — cannot insert mapping");
                }
                $chk->close();

                // ── Step 2: Upsert the normalised variant + attributes ──
                $variantEdId = null;
                if (! empty($color) || ! empty($size)) {
                    $variantEdId = $this->upsertProductVariant(
                        $mysqli, $id, $variant_id, $pprice, $sprice, $stock, $pimg
                    );
                    $this->syncVariantAttributes($mysqli, $variantEdId, $color, $size);
                }

                // ── Step 3: Upsert RD↔ED mapping row ──
                // Tracks every RD flat-row id (including variant rows) against its
                // corresponding ED product.id + product_variants.id so bidirectional
                // sync always has the correct ID available.
                $mapStmt = $mysqli->prepare(
                    'INSERT INTO rd_product_map
                        (rd_row_id, rd_variant_id, ed_product_id, ed_variant_id, created_at, updated_at)
                     VALUES (?, ?, ?, ?, NOW(), NOW())
                     ON DUPLICATE KEY UPDATE
                        rd_variant_id = VALUES(rd_variant_id),
                        ed_product_id = VALUES(ed_product_id),
                        ed_variant_id = VALUES(ed_variant_id),
                        updated_at    = NOW()'
                );
                $mapStmt->bind_param('ssss', $id, $variant_id, $variant_id, $variantEdId);
                if (! $mapStmt->execute()) {
                    throw new Exception('Mapping upsert failed: '.$mapStmt->error);
                }
                $mapStmt->close();

            } elseif ($mode === 'u') {
                // ── Update base product row (keyed by variant_id = product id) ──
                $sql = 'UPDATE product SET
                            pname=?, sname=?, cid=?, sid=?, psdesc=?, pgms=?,
                            pprice=?, sprice=?, status=?, stock=?, pimg=?, prel=?,
                            date=?, discount=?, featured=?, Barcode=?
                        WHERE id=? AND store_id=1';

                $stmt = $mysqli->prepare($sql);
                $stmt->bind_param(
                    'ssiissssissssiiss',
                    $pname, $sname, $cid, $sid, $psdesc, $pgms,
                    $pprice, $sprice, $status, $stock, $pimg, $prel,
                    $dtt, $discount, $popular, $barcode,
                    $variant_id
                );
                if (! $stmt->execute()) {
                    throw new Exception('Product update failed: '.$stmt->error);
                }
                $stmt->close();

                // ── Re-sync variant and attributes ──
                $variantEdId = null;
                if (! empty($color) || ! empty($size)) {
                    $variantEdId = $this->upsertProductVariant(
                        $mysqli, $id, $variant_id, $pprice, $sprice, $stock, $pimg
                    );
                    $this->syncVariantAttributes($mysqli, $variantEdId, $color, $size);
                }

                // ── Update RD↔ED mapping ──
                $mapStmt = $mysqli->prepare(
                    'INSERT INTO rd_product_map
                        (rd_row_id, rd_variant_id, ed_product_id, ed_variant_id, created_at, updated_at)
                     VALUES (?, ?, ?, ?, NOW(), NOW())
                     ON DUPLICATE KEY UPDATE
                        rd_variant_id = VALUES(rd_variant_id),
                        ed_product_id = VALUES(ed_product_id),
                        ed_variant_id = VALUES(ed_variant_id),
                        updated_at    = NOW()'
                );
                $mapStmt->bind_param('ssss', $id, $variant_id, $variant_id, $variantEdId);
                if (! $mapStmt->execute()) {
                    throw new Exception('Mapping upsert failed: '.$mapStmt->error);
                }
                $mapStmt->close();

            } elseif ($mode === 'd') {
                // ── Delete only this specific variant (cascade cleans pivot) ──
                // Base product is kept; other variants are unaffected.
                $stmt = $mysqli->prepare('DELETE FROM product_variants WHERE sku = ?');
                $stmt->bind_param('s', $id);
                if (! $stmt->execute()) {
                    throw new Exception('Variant delete failed: '.$stmt->error);
                }
                $stmt->close();

                // Remove mapping row so outward sync no longer sees this RD row
                $delMap = $mysqli->prepare('DELETE FROM rd_product_map WHERE rd_row_id = ?');
                $delMap->bind_param('s', $id);
                $delMap->execute();
                $delMap->close();

            } else {
                throw new Exception('Invalid mode. Use i, u, or d');
            }

            $mysqli->close();

            $recordlist[] = [
                'success' => true,
                'message' => 'api successfully executed',
                'rd_row_id' => $mode !== 'd' ? intval($id) : null,
                'rd_variant_id' => $mode !== 'd' ? intval($variant_id) : null,
                'ed_product_id' => $mode !== 'd' ? intval($variant_id) : null,
                'ed_variant_id' => isset($variantEdId) ? $variantEdId : null,
            ];

        } catch (Exception $e) {
            $recordlist[] = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    // ─────────────────────────────────────────────────────────────────
    // Private helpers for RD→ED variant translation
    // ─────────────────────────────────────────────────────────────────

    /**
     * Find or create a product_attributes row (e.g. "Color", "Size").
     * Returns the attribute's ED id.
     */
    private function findOrCreateAttribute(mysqli $mysqli, string $name, string $type): int
    {
        $stmt = $mysqli->prepare(
            'SELECT id FROM product_attributes WHERE name = ? LIMIT 1'
        );
        $stmt->bind_param('s', $name);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if ($row) {
            return (int) $row['id'];
        }

        $stmt = $mysqli->prepare(
            'INSERT INTO product_attributes (name, type, created_at, updated_at)
             VALUES (?, ?, NOW(), NOW())'
        );
        $stmt->bind_param('ss', $name, $type);
        $stmt->execute();
        $id = $mysqli->insert_id;
        $stmt->close();

        return $id;
    }

    /**
     * Find or create a product_attribute_values row (e.g. "Red", "XL").
     * Returns the attribute value's ED id.
     */
    private function findOrCreateAttributeValue(mysqli $mysqli, int $attrId, string $value): int
    {
        $stmt = $mysqli->prepare(
            'SELECT id FROM product_attribute_values WHERE attribute_id = ? AND value = ? LIMIT 1'
        );
        $stmt->bind_param('is', $attrId, $value);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if ($row) {
            return (int) $row['id'];
        }

        $stmt = $mysqli->prepare(
            'INSERT INTO product_attribute_values (attribute_id, value) VALUES (?, ?)'
        );
        $stmt->bind_param('is', $attrId, $value);
        $stmt->execute();
        $id = $mysqli->insert_id;
        $stmt->close();

        return $id;
    }

    /**
     * Upsert a product_variants row keyed by sku (= RD row id).
     * Returns the ED variant id.
     */
    private function upsertProductVariant(
        mysqli $mysqli,
        string $rdRowId,
        string $productId,
        string $pprice,
        string $sprice,
        string $stock,
        string $pimg
    ): int {
        $stmt = $mysqli->prepare(
            'SELECT id FROM product_variants WHERE sku = ? LIMIT 1'
        );
        $stmt->bind_param('s', $rdRowId);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if ($row) {
            $variantEdId = (int) $row['id'];
            $stmt = $mysqli->prepare(
                'UPDATE product_variants
                 SET product_id=?, price=?, sale_price=?, stock=?, image=?, updated_at=NOW()
                 WHERE id=?'
            );
            $stmt->bind_param('sssssi', $productId, $pprice, $sprice, $stock, $pimg, $variantEdId);
            $stmt->execute();
            $stmt->close();

            return $variantEdId;
        }

        $stmt = $mysqli->prepare(
            'INSERT INTO product_variants
                 (product_id, sku, price, sale_price, stock, image, status, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, NOW(), NOW())'
        );
        $stmt->bind_param('ssssss', $productId, $rdRowId, $pprice, $sprice, $stock, $pimg);
        $stmt->execute();
        $id = $mysqli->insert_id;
        $stmt->close();

        return $id;
    }

    /**
     * Replace all attribute-value links for a variant.
     * Deletes existing pivot rows then re-inserts for color and/or size.
     */
    private function syncVariantAttributes(
        mysqli $mysqli,
        int $variantEdId,
        string $color,
        string $size
    ): void {
        $stmt = $mysqli->prepare(
            'DELETE FROM product_variant_attributes WHERE variant_id = ?'
        );
        $stmt->bind_param('i', $variantEdId);
        $stmt->execute();
        $stmt->close();

        $attrValueIds = [];

        if (! empty($color)) {
            $colorAttrId = $this->findOrCreateAttribute($mysqli, 'Color', 'color');
            $attrValueIds[] = $this->findOrCreateAttributeValue($mysqli, $colorAttrId, $color);
        }

        if (! empty($size)) {
            $sizeAttrId = $this->findOrCreateAttribute($mysqli, 'Size', 'select');
            $attrValueIds[] = $this->findOrCreateAttributeValue($mysqli, $sizeAttrId, $size);
        }

        foreach ($attrValueIds as $attrValId) {
            $stmt = $mysqli->prepare(
                'INSERT IGNORE INTO product_variant_attributes (variant_id, attribute_value_id)
                 VALUES (?, ?)'
            );
            $stmt->bind_param('ii', $variantEdId, $attrValId);
            $stmt->execute();
            $stmt->close();
        }
    }

    /**
     * GET /api/get-all-products
     * Returns up to 50 products, each with a normalised `variants` array
     * containing color/size resolved from the ED attribute tables.
     * Uses 2 queries total (no N+1): one for products, one for all their variants.
     */
    public function getAllProducts()
    {
        try {
            if (! $this->connection) {
                throw new Exception('Database connection not available');
            }

            $p_records_data = [];

            $sql = 'SELECT 
                        p.*,
                        c.catname as category_name,
                        s.name as subcategory_name,
                        COALESCE(rpm.rd_variant_id, 0) AS rd_variant_id,
                        (SELECT pav2.value
                         FROM product_variant_attributes pva2
                         JOIN product_attribute_values   pav2 ON pva2.attribute_value_id = pav2.id
                         JOIN product_attributes         pa2  ON pav2.attribute_id = pa2.id
                         WHERE pva2.variant_id = rpm.ed_variant_id AND LOWER(pa2.name) = \'color\'
                         LIMIT 1) AS color,
                        (SELECT pav3.value
                         FROM product_variant_attributes pva3
                         JOIN product_attribute_values   pav3 ON pva3.attribute_value_id = pav3.id
                         JOIN product_attributes         pa3  ON pav3.attribute_id = pa3.id
                         WHERE pva3.variant_id = rpm.ed_variant_id AND LOWER(pa3.name) = \'size\'
                         LIMIT 1) AS size
                    FROM product p
                    LEFT JOIN category c ON p.cid = c.id
                    LEFT JOIN subcategory s ON p.sid = s.id
                    LEFT JOIN rd_product_map rpm ON rpm.rd_row_id = p.id
                    WHERE p.store_id = 1
                    ORDER BY p.id DESC LIMIT 50';

            $stmt = $this->connection->prepare($sql);
            $stmt->execute();

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $p_records_data[] = [
                    'id' => intval($row['id'] ?? 0),
                    'pname' => $row['pname'] ?? '',
                    'sname' => $row['sname'] ?? '',
                    'cid' => intval($row['cid'] ?? 0),
                    'sid' => intval($row['sid'] ?? 0),
                    'Cname' => $row['category_name'] ?? '',
                    'Sname' => $row['subcategory_name'] ?? '',
                    'psdesc' => $row['psdesc'] ?? '',
                    'pgms' => $row['pgms'] ?? '',
                    'pprice' => $row['pprice'] ?? '',
                    'sprice' => $row['sprice'] ?? '',
                    'status' => intval($row['status'] ?? 0),
                    'stock' => $row['stock'] ?? '',
                    'pimg' => $row['pimg'] ?? '',
                    'prel' => $row['prel'] ?? '',
                    'date' => $row['date'] ?? '',
                    'discount' => intval($row['discount'] ?? 0),
                    'popular' => intval($row['featured'] ?? 0),
                    'barcode' => $row['Barcode'] ?? $row['barcode'] ?? '',
                    'variant_id' => intval($row['rd_variant_id'] ?? 0),
                    'color' => $row['color'] ?? '',
                    'size' => $row['size'] ?? '',
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $p_records_data,
                'total' => count($p_records_data),
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    public function getAllProducts1()
    {
        try {
            $p_records_data = [];

            $cid = $_GET['cid'] ?? '';        // This is actually category name
            $sid = $_GET['sid'] ?? '';        // This is actually subcategory name
            $barcode = $_GET['barcode'] ?? '';
            $search = $_GET['search'] ?? '';

            $sql = 'SELECT 
                        p.*,
                        c.catname as category_name,
                        s.name as subcategory_name,
                        COALESCE(rpm.rd_variant_id, 0) AS rd_variant_id,
                        (SELECT pav2.value
                         FROM product_variant_attributes pva2
                         JOIN product_attribute_values   pav2 ON pva2.attribute_value_id = pav2.id
                         JOIN product_attributes         pa2  ON pav2.attribute_id = pa2.id
                         WHERE pva2.variant_id = rpm.ed_variant_id AND LOWER(pa2.name) = \'color\'
                         LIMIT 1) AS color,
                        (SELECT pav3.value
                         FROM product_variant_attributes pva3
                         JOIN product_attribute_values   pav3 ON pva3.attribute_value_id = pav3.id
                         JOIN product_attributes         pa3  ON pav3.attribute_id = pa3.id
                         WHERE pva3.variant_id = rpm.ed_variant_id AND LOWER(pa3.name) = \'size\'
                         LIMIT 1) AS size
                    FROM product p
                    LEFT JOIN category c ON p.cid = c.id
                    LEFT JOIN subcategory s ON p.sid = s.id
                    LEFT JOIN rd_product_map rpm ON rpm.rd_row_id = p.id
                    WHERE p.store_id = 1';

            $conditions = [];
            $params = [];

            // Filter by category name (using LIKE for partial matches)
            if (! empty($cid)) {
                $conditions[] = 'c.catname LIKE ?';
                $params[] = '%'.$cid.'%';
            }

            // Filter by subcategory name (using LIKE for partial matches)
            if (! empty($sid)) {
                $conditions[] = 's.name LIKE ?';
                $params[] = '%'.$sid.'%';
            }

            // Filter by exact barcode
            if (! empty($barcode)) {
                $conditions[] = '(p.Barcode = ? OR p.barcode = ?)';
                $params[] = $barcode;
                $params[] = $barcode;
            }

            // Search in product name or barcode
            if (! empty($search)) {
                $conditions[] = '(p.pname LIKE ? OR p.Barcode LIKE ? OR p.barcode LIKE ?)';
                $params[] = '%'.$search.'%';
                $params[] = '%'.$search.'%';
                $params[] = '%'.$search.'%';
            }

            if (count($conditions) > 0) {
                $sql .= ' AND '.implode(' AND ', $conditions);
            }

            $sql .= ' ORDER BY p.id DESC LIMIT 50';

            $stmt = $this->connection->prepare($sql);
            $stmt->execute($params);

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $p_records_data[] = [
                    'id' => intval($row['id'] ?? 0),
                    'pname' => $row['pname'] ?? '',
                    'sname' => $row['sname'] ?? '',
                    'cid' => intval($row['cid'] ?? 0),
                    'sid' => intval($row['sid'] ?? 0),
                    'Cname' => $row['category_name'] ?? '',
                    'Sname' => $row['subcategory_name'] ?? '',
                    'psdesc' => $row['psdesc'] ?? '',
                    'pgms' => $row['pgms'] ?? '',
                    'pprice' => $row['pprice'] ?? '',
                    'sprice' => $row['sprice'] ?? '',
                    'status' => intval($row['status'] ?? 0),
                    'stock' => $row['stock'] ?? '',
                    'pimg' => $row['pimg'] ?? '',
                    'prel' => $row['prel'] ?? '',
                    'date' => $row['date'] ?? '',
                    'discount' => intval($row['discount'] ?? 0),
                    'popular' => intval($row['featured'] ?? 0),
                    'barcode' => $row['Barcode'] ?? $row['barcode'] ?? '',
                    'variant_id' => intval($row['rd_variant_id'] ?? 0),
                    'color' => $row['color'] ?? '',
                    'size' => $row['size'] ?? '',
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $p_records_data,
                'total' => count($p_records_data),
                'filters' => [
                    'category_name' => ! empty($cid) ? $cid : null,
                    'subcategory_name' => ! empty($sid) ? $sid : null,
                    'barcode' => ! empty($barcode) ? $barcode : null,
                    'search' => ! empty($search) ? $search : null,
                ],
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }

    /**
     * Get products by category
     */
    public function getProductsByCategory()
    {
        try {
            $cid = $_GET['cid'] ?? '';

            if (empty($cid)) {
                throw new Exception('Category ID is required');
            }

            $p_records_data = [];

            $sql = 'SELECT * FROM product WHERE cid = :cid AND store_id = 1 ORDER BY id DESC';
            $stmt = $this->connection->prepare($sql);
            $stmt->execute([':cid' => $cid]);

            while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
                $p_records_data[] = [
                    'id' => intval($row['id'] ?? 0),
                    'pname' => $row['pname'] ?? '',
                    'sname' => $row['sname'] ?? '',
                    'cid' => intval($row['cid'] ?? 0),
                    'sid' => intval($row['sid'] ?? 0),
                    'pprice' => $row['pprice'] ?? '',
                    'sprice' => $row['sprice'] ?? '',
                    'status' => intval($row['status'] ?? 0),
                    'stock' => $row['stock'] ?? '',
                    'pimg' => $row['pimg'] ?? '',
                    'discount' => intval($row['discount'] ?? 0),
                    'popular' => intval($row['featured'] ?? 0),  // featured is the renamed popular column
                    'barcode' => $row['Barcode'] ?? $row['barcode'] ?? '',
                ];
            }

            $recordlist = [
                'success' => true,
                'records' => $p_records_data,
            ];

        } catch (Exception $e) {
            $recordlist = [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }

        echo json_encode($recordlist);
    }
}

// Router
$controller = new ProductController;
$request_uri = $_SERVER['REQUEST_URI'];
$path = parse_url($request_uri, PHP_URL_PATH);
$path_parts = explode('/', trim($path, '/'));
$endpoint = end($path_parts);
$endpoint = strtok($endpoint, '?');

// Route to appropriate method
switch ($endpoint) {
    case 'get-product':
        $controller->getProduct();
        break;

    case 'ins-product':
        $controller->insProduct();
        break;

        // Additional useful endpoints (not in original but can be added)
    case 'get-all-products':
        $controller->getAllProducts();
        break;

    case 'get-all-products1':
        $controller->getAllProducts1();
        break;

    case 'get-products-by-category':
        $controller->getProductsByCategory();
        break;

    default:
        http_response_code(404);
        echo json_encode([
            'success' => false,
            'message' => 'Endpoint not found',
            'available_endpoints' => [
                '/get-product?uid={id}',
                '/ins-product?id={id}&pname={pname}&sname={sname}&cid={cid}&sid={sid}&psdesc={psdesc}&pgms={pgms}&pprice={pprice}&sprice={sprice}&status={status}&stock={stock}&pimg={pimg}&prel={prel}&dtt={date}&discount={discount}&popular={popular}&barcode={barcode}&mode={i/u/d}',
                '/get-all-products',
                '/get-all-products1',
                '/get-products-by-category?cid={category_id}',
            ],
        ]);
        break;
}
