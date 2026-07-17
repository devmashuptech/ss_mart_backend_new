<?php

namespace App\Http\Controllers\Myapi;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    /**
     * GET /myapi/get-product?uid={id}
     *
     * Returns the base product row plus all its ED variants with
     * color/size resolved from the normalised attribute tables.
     * uid = RD variant_id = ED product.id (the product group key).
     */
    public function getProduct(Request $request): JsonResponse
    {
        $uid = $request->query('uid', '');

        if (empty($uid)) {
            return response()->json([
                'success' => false,
                'records' => [],
                'message' => 'Product ID is required',
            ]);
        }

        $product = DB::table('product')->where('id', $uid)->first();

        if (! $product) {
            return response()->json([
                'success' => false,
                'records' => [],
                'message' => 'Invalid Product Id or Product Not Exist',
            ]);
        }

        $record = $this->formatProduct($product, $this->fetchVariantsForProducts([$uid]));

        // Fetch all RD flat-row ids that belong to this product group.
        // Lets RD reconcile its sequential local ids after a sync round-trip.
        $variantMap = DB::table('rd_product_map')
            ->where('rd_variant_id', $uid)
            ->orderBy('rd_row_id')
            ->get(['rd_row_id', 'rd_variant_id', 'ed_product_id', 'ed_variant_id'])
            ->map(fn ($r) => [
                'rd_row_id'    => intval($r->rd_row_id),
                'rd_variant_id' => intval($r->rd_variant_id),
                'ed_product_id' => intval($r->ed_product_id),
                'ed_variant_id' => $r->ed_variant_id !== null ? intval($r->ed_variant_id) : null,
            ])->values()->all();

        $record['variant_map'] = $variantMap;

        return response()->json([
            'success' => true,
            'records' => [$record],
            'message' => 'Valid Request',
        ]);
    }

    /**
     * GET /myapi/ins-product?...
     *
     * Insert / Update / Delete with RD→ED variant translation.
     *
     * Key mapping:
     *   RD variant_id  → ED product.id          (product group key)
     *   RD id          → ED product_variants.sku (per-variant row key)
     *
     * mode=i  Upsert product row + create/update variant + attributes
     * mode=u  Update product row + update variant + attributes
     * mode=d  Delete only the specific variant (product row kept)
     */
    public function insProduct(Request $request): JsonResponse
    {
        try {
            $id         = $request->query('id', '');
            $pname      = $request->query('pname', '');
            $sname      = $request->query('sname', '');
            $cid        = $request->query('cid', '');
            $sid        = $request->query('sid', '');
            $psdesc     = $request->query('psdesc', '');
            $pgms       = $request->query('pgms', '');
            $pprice     = $request->query('pprice', '');
            $sprice     = $request->query('sprice', '');
            $status     = $request->query('status', '1');
            $stock      = $request->query('stock', '0');
            $pimg       = $request->query('pimg', '');
            $prel       = $request->query('prel', '');
            $dtt        = $request->query('dtt', now()->toDateTimeString());
            $discount   = $request->query('discount', '0');
            $popular    = $request->query('popular', '0');
            $barcode    = $request->query('barcode', '');
            $mode       = $request->query('mode', '');
            $variant_id = $request->query('variant_id', '');
            $color      = $request->query('color', '');
            $size       = $request->query('size', '');

            if (empty($mode)) {
                throw new \Exception('Mode parameter is required (i, u, or d)');
            }

            if ($mode === 'i') {
                // Upsert the base product row keyed by variant_id.
                // ON DUPLICATE KEY deliberately excludes color/size so the
                // values on the first (base) row are never overwritten.
                // ED schema note:
                //   - 'featured' is the original 'popular' column (renamed March 2026)
                //   - variant_id / color / size do NOT exist on the product table;
                //     they go into product_variants + attribute pivot tables
                DB::statement(
                    'INSERT INTO product
                        (id, pname, sname, cid, sid, psdesc, pgms, pprice, sprice,
                         status, stock, pimg, prel, date, discount, featured, Barcode)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                     ON DUPLICATE KEY UPDATE
                        pname=VALUES(pname), sname=VALUES(sname), cid=VALUES(cid),
                        sid=VALUES(sid), psdesc=VALUES(psdesc), pgms=VALUES(pgms),
                        pprice=VALUES(pprice), sprice=VALUES(sprice), status=VALUES(status),
                        pimg=VALUES(pimg), prel=VALUES(prel), date=VALUES(date),
                        discount=VALUES(discount), featured=VALUES(featured), Barcode=VALUES(Barcode)',
                    [
                        $variant_id, $pname, $sname, $cid, $sid, $psdesc, $pgms, $pprice, $sprice,
                        $status, $stock, $pimg, $prel, $dtt, $discount, $popular, $barcode,
                    ]
                );

                $variantEdId = null;
                if (! empty($color) || ! empty($size)) {
                    $variantEdId = $this->upsertProductVariant($id, $variant_id, $pprice, $sprice, $stock, $pimg);
                    $this->syncVariantAttributes($variantEdId, $color, $size);
                }

                // Step 3: Upsert RD↔ED mapping row.
                // Records every RD flat-row id (including variant rows) against its
                // ED product.id + product_variants.id for bidirectional ID translation.
                DB::statement(
                    'INSERT INTO rd_product_map
                        (rd_row_id, rd_variant_id, ed_product_id, ed_variant_id, created_at, updated_at)
                     VALUES (?,?,?,?,NOW(),NOW())
                     ON DUPLICATE KEY UPDATE
                        rd_variant_id = VALUES(rd_variant_id),
                        ed_product_id = VALUES(ed_product_id),
                        ed_variant_id = VALUES(ed_variant_id),
                        updated_at    = NOW()',
                    [$id, $variant_id, $variant_id, $variantEdId]
                );

            } elseif ($mode === 'u') {
                DB::table('product')
                    ->where('id', $variant_id)
                    ->update([
                        'pname'    => $pname,
                        'sname'    => $sname,
                        'cid'      => $cid,
                        'sid'      => $sid,
                        'psdesc'   => $psdesc,
                        'pgms'     => $pgms,
                        'pprice'   => $pprice,
                        'sprice'   => $sprice,
                        'status'   => $status,
                        'stock'    => $stock,
                        'pimg'     => $pimg,
                        'prel'     => $prel,
                        'date'     => $dtt,
                        'discount' => $discount,
                        'featured' => $popular,
                        'Barcode'  => $barcode,
                    ]);

                $variantEdId = null;
                if (! empty($color) || ! empty($size)) {
                    $variantEdId = $this->upsertProductVariant($id, $variant_id, $pprice, $sprice, $stock, $pimg);
                    $this->syncVariantAttributes($variantEdId, $color, $size);
                }

                // Update RD↔ED mapping
                DB::statement(
                    'INSERT INTO rd_product_map
                        (rd_row_id, rd_variant_id, ed_product_id, ed_variant_id, created_at, updated_at)
                     VALUES (?,?,?,?,NOW(),NOW())
                     ON DUPLICATE KEY UPDATE
                        rd_variant_id = VALUES(rd_variant_id),
                        ed_product_id = VALUES(ed_product_id),
                        ed_variant_id = VALUES(ed_variant_id),
                        updated_at    = NOW()',
                    [$id, $variant_id, $variant_id, $variantEdId]
                );

            } elseif ($mode === 'd') {
                // Delete only this specific variant; cascade cleans the pivot.
                // Base product and other variants are unaffected.
                DB::table('product_variants')->where('sku', $id)->delete();

                // Remove mapping so outward sync no longer sees this RD row
                DB::table('rd_product_map')->where('rd_row_id', $id)->delete();

            } else {
                throw new \Exception('Invalid mode. Use i, u, or d');
            }

            return response()->json([[
                'success'        => true,
                'message'        => 'api successfully executed',
                'rd_row_id'      => $mode !== 'd' ? intval($id) : null,
                'rd_variant_id'  => $mode !== 'd' ? intval($variant_id) : null,
                'ed_product_id'  => $mode !== 'd' ? intval($variant_id) : null,
                'ed_variant_id'  => isset($variantEdId) ? $variantEdId : null,
            ]]);

        } catch (\Exception $e) {
            return response()->json([['success' => false, 'message' => $e->getMessage()]]);
        }
    }

    /**
     * GET /myapi/get-all-products
     *
     * Returns the 50 most recent products each with a `variants` array.
     * Uses 2 queries (no N+1): one for products, one IN query for all variants.
     */
    public function getAllProducts(Request $request): JsonResponse
    {
        try {
            $products = DB::table('product as p')
                ->leftJoin('category as c', 'p.cid', '=', 'c.id')
                ->leftJoin('subcategory as s', 'p.sid', '=', 's.id')
                ->select('p.*', 'c.catname as category_name', 's.name as subcategory_name')
                ->orderByDesc('p.id')
                ->limit(50)
                ->get();

            if ($products->isEmpty()) {
                return response()->json(['success' => true, 'records' => [], 'total' => 0]);
            }

            $productIds        = $products->pluck('id')->toArray();
            $variantsByProduct = $this->fetchVariantsForProducts($productIds);

            $records = $products->map(function ($row) use ($variantsByProduct) {
                $base          = $this->formatProduct($row, $variantsByProduct);
                $base['Cname'] = $row->category_name ?? '';
                $base['Sname'] = $row->subcategory_name ?? '';
                return $base;
            })->values()->all();

            return response()->json(['success' => true, 'records' => $records, 'total' => count($records)]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    /**
     * GET /myapi/get-all-products1?cid=&sid=&barcode=&search=
     *
     * Filtered product listing with category/subcategory name joins.
     */
    public function getAllProducts1(Request $request): JsonResponse
    {
        try {
            $cid     = $request->query('cid', '');
            $sid     = $request->query('sid', '');
            $barcode = $request->query('barcode', '');
            $search  = $request->query('search', '');

            $query = DB::table('product as p')
                ->leftJoin('category as c', 'p.cid', '=', 'c.id')
                ->leftJoin('subcategory as s', 'p.sid', '=', 's.id')
                ->select('p.*', 'c.catname as category_name', 's.name as subcategory_name');

            if (! empty($cid)) {
                $query->where('c.catname', 'like', '%'.$cid.'%');
            }
            if (! empty($sid)) {
                $query->where('s.name', 'like', '%'.$sid.'%');
            }
            if (! empty($barcode)) {
                $query->where('p.Barcode', $barcode);
            }
            if (! empty($search)) {
                $query->where(function ($q) use ($search) {
                    $q->where('p.pname', 'like', '%'.$search.'%')
                      ->orWhere('p.Barcode', 'like', '%'.$search.'%');
                });
            }

            $products = $query->orderByDesc('p.id')->limit(50)->get();

            if ($products->isEmpty()) {
                return response()->json(['success' => true, 'records' => [], 'total' => 0]);
            }

            $productIds        = $products->pluck('id')->toArray();
            $variantsByProduct = $this->fetchVariantsForProducts($productIds);

            $records = $products->map(function ($row) use ($variantsByProduct) {
                $base          = $this->formatProduct($row, $variantsByProduct);
                $base['Cname'] = $row->category_name ?? '';
                $base['Sname'] = $row->subcategory_name ?? '';
                return $base;
            })->values()->all();

            return response()->json([
                'success' => true,
                'records' => $records,
                'total'   => count($records),
                'filters' => [
                    'category_name'    => $cid ?: null,
                    'subcategory_name' => $sid ?: null,
                    'barcode'          => $barcode ?: null,
                    'search'           => $search ?: null,
                ],
            ]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    /**
     * GET /myapi/get-products-by-category?cid={id}
     */
    public function getProductsByCategory(Request $request): JsonResponse
    {
        try {
            $cid = $request->query('cid', '');

            if (empty($cid)) {
                throw new \Exception('Category ID is required');
            }

            $products = DB::table('product')->where('cid', $cid)->orderByDesc('id')->get();

            $productIds        = $products->pluck('id')->toArray();
            $variantsByProduct = $this->fetchVariantsForProducts($productIds);

            $records = $products->map(fn ($row) => $this->formatProduct($row, $variantsByProduct))->values()->all();

            return response()->json(['success' => true, 'records' => $records]);

        } catch (\Exception $e) {
            return response()->json(['success' => false, 'message' => $e->getMessage()]);
        }
    }

    // ─────────────────────────────────────────────────────────────────
    // Private helpers
    // ─────────────────────────────────────────────────────────────────

    /**
     * Fetch all variants for a list of product IDs in a single query,
     * keyed by product_id. Returns [ product_id => [variant, ...] ].
     */
    private function fetchVariantsForProducts(array $productIds): array
    {
        if (empty($productIds)) {
            return [];
        }

        $placeholders = implode(',', array_fill(0, count($productIds), '?'));

        $rows = DB::select(
            "SELECT
                pv.product_id,
                pv.sku       AS rd_row_id,
                pv.price,
                pv.sale_price,
                pv.stock,
                pv.image,
                pv.status    AS variant_status,
                GROUP_CONCAT(
                    CONCAT(pa.name, ':', pav.value)
                    ORDER BY pa.name SEPARATOR ','
                ) AS attributes
            FROM product_variants pv
            LEFT JOIN product_variant_attributes pva ON pv.id = pva.variant_id
            LEFT JOIN product_attribute_values   pav ON pva.attribute_value_id = pav.id
            LEFT JOIN product_attributes         pa  ON pav.attribute_id = pa.id
            WHERE pv.product_id IN ($placeholders)
            GROUP BY pv.id",
            $productIds
        );

        $grouped = [];
        foreach ($rows as $vrow) {
            $color = '';
            $size  = '';
            if (! empty($vrow->attributes)) {
                foreach (explode(',', $vrow->attributes) as $pair) {
                    $parts = explode(':', $pair, 2);
                    if (count($parts) === 2) {
                        if (strtolower($parts[0]) === 'color') {
                            $color = $parts[1];
                        }
                        if (strtolower($parts[0]) === 'size') {
                            $size = $parts[1];
                        }
                    }
                }
            }
            $grouped[$vrow->product_id][] = [
                'rd_row_id'      => $vrow->rd_row_id,
                'price'          => $vrow->price,
                'sale_price'     => $vrow->sale_price,
                'stock'          => $vrow->stock,
                'image'          => $vrow->image,
                'variant_status' => intval($vrow->variant_status),
                'color'          => $color,
                'size'           => $size,
            ];
        }

        return $grouped;
    }

    /**
     * Format a product row into the standard API shape.
     */
    private function formatProduct(object $row, array $variantsByProduct): array
    {
        $pid = $row->id;

        return [
            'id'       => intval($pid),
            'pname'    => $row->pname ?? '',
            'sname'    => $row->sname ?? '',
            'cid'      => intval($row->cid ?? 0),
            'sid'      => intval($row->sid ?? 0),
            'psdesc'   => $row->psdesc ?? '',
            'pgms'     => $row->pgms ?? '',
            'pprice'   => $row->pprice ?? '',
            'sprice'   => $row->sprice ?? '',
            'status'   => intval($row->status ?? 0),
            'stock'    => $row->stock ?? '',
            'pimg'     => $row->pimg ?? '',
            'prel'     => $row->prel ?? '',
            'date'     => $row->date ?? '',
            'discount' => intval($row->discount ?? 0),
            'popular'  => intval($row->featured ?? 0),  // 'popular' was renamed to 'featured' in ED schema
            'barcode'  => $row->Barcode ?? $row->barcode ?? '',
            'variants' => $variantsByProduct[$pid] ?? [],
        ];
    }

    /** Find or create a product_attributes row. Returns its id. */
    private function findOrCreateAttribute(string $name, string $type): int
    {
        $row = DB::table('product_attributes')->where('name', $name)->first();
        if ($row) {
            return (int) $row->id;
        }

        return DB::table('product_attributes')->insertGetId([
            'name'       => $name,
            'type'       => $type,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /** Find or create a product_attribute_values row. Returns its id. */
    private function findOrCreateAttributeValue(int $attrId, string $value): int
    {
        $row = DB::table('product_attribute_values')
            ->where('attribute_id', $attrId)
            ->where('value', $value)
            ->first();

        if ($row) {
            return (int) $row->id;
        }

        return DB::table('product_attribute_values')->insertGetId([
            'attribute_id' => $attrId,
            'value'        => $value,
        ]);
    }

    /**
     * Upsert a product_variants row keyed by sku (= RD row id).
     * Returns the ED variant id.
     */
    private function upsertProductVariant(
        string $rdRowId,
        string $productId,
        string $pprice,
        string $sprice,
        string $stock,
        string $pimg
    ): int {
        $existing = DB::table('product_variants')->where('sku', $rdRowId)->first();

        if ($existing) {
            DB::table('product_variants')->where('id', $existing->id)->update([
                'product_id' => $productId,
                'price'      => $pprice,
                'sale_price' => $sprice,
                'stock'      => $stock,
                'image'      => $pimg,
                'updated_at' => now(),
            ]);

            return (int) $existing->id;
        }

        return DB::table('product_variants')->insertGetId([
            'product_id' => $productId,
            'sku'        => $rdRowId,
            'price'      => $pprice,
            'sale_price' => $sprice,
            'stock'      => $stock,
            'image'      => $pimg,
            'status'     => 1,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    /**
     * Replace all attribute-value pivot rows for a variant,
     * then re-insert for the given color and/or size.
     */
    private function syncVariantAttributes(int $variantEdId, string $color, string $size): void
    {
        DB::table('product_variant_attributes')->where('variant_id', $variantEdId)->delete();

        if (! empty($color)) {
            $colorAttrId = $this->findOrCreateAttribute('Color', 'color');
            $colorValId  = $this->findOrCreateAttributeValue($colorAttrId, $color);
            DB::table('product_variant_attributes')->insertOrIgnore([
                'variant_id'         => $variantEdId,
                'attribute_value_id' => $colorValId,
            ]);
        }

        if (! empty($size)) {
            $sizeAttrId = $this->findOrCreateAttribute('Size', 'select');
            $sizeValId  = $this->findOrCreateAttributeValue($sizeAttrId, $size);
            DB::table('product_variant_attributes')->insertOrIgnore([
                'variant_id'         => $variantEdId,
                'attribute_value_id' => $sizeValId,
            ]);
        }
    }
}
