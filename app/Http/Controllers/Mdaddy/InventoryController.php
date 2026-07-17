<?php

namespace App\Http\Controllers\Mdaddy;

use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class InventoryController extends BaseController
{
    public function __construct(private InventoryService $inventory) {}

    // ─── Products ──────────────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/inventory/products/all
     *
     * Full unpaginated product list. Use for dropdowns, offline sync, or
     * small catalogues. Same filters as the paginated endpoint apply.
     */
    public function allProducts(Request $request): JsonResponse
    {
        $query = $this->buildProductQuery($request);
        $rows = $query->orderBy('product.pname')->get();
        $items = $this->mapProducts($rows);

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => ['total' => $items->count()],
        ]);
    }

    /**
     * GET /mdaddy/v1/inventory/products
     *
     * Paginated product list with optional search, category, status filters.
     * Includes per-product variant summary (total variants, total stock across variants).
     */
    public function products(Request $request): JsonResponse
    {
        $paginator = $this->buildProductQuery($request)
            ->orderBy('product.id', 'desc')
            ->paginate(20);

        $items = $this->mapProducts(collect($paginator->items()));

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * GET /mdaddy/v1/inventory/products/{id}
     *
     * Full product detail including variants with attribute values.
     */
    public function showProduct(int $id): JsonResponse
    {
        $product = DB::table('product')
            ->leftJoin('category', 'product.cid', '=', 'category.id')
            ->leftJoin('subcategory', 'product.sid', '=', 'subcategory.id')
            ->leftJoin('brands', 'product.brand_id', '=', 'brands.id')
            ->where('product.id', $id)
            ->select(
                'product.*',
                'category.catname as category_name',
                'subcategory.name as subcategory_name',
                'brands.name as brand_name'
            )
            ->first();

        if (! $product) {
            return response()->json(['success' => false, 'message' => 'Product not found'], 404);
        }

        $variants = DB::table('product_variants')
            ->where('product_id', $id)
            ->get()
            ->map(function ($v) {
                $attrValues = DB::table('product_variant_attributes')
                    ->join('product_attribute_values', 'product_variant_attributes.attribute_value_id', '=', 'product_attribute_values.id')
                    ->join('product_attributes', 'product_attribute_values.attribute_id', '=', 'product_attributes.id')
                    ->where('product_variant_attributes.variant_id', $v->id)
                    ->select(
                        'product_attribute_values.id',
                        'product_attribute_values.value',
                        'product_attribute_values.color_code',
                        'product_attributes.id as attribute_id',
                        'product_attributes.name as attribute_name',
                        'product_attributes.type as attribute_type'
                    )
                    ->get()
                    ->map(fn ($av) => [
                        'id' => $av->id,
                        'value' => $av->value,
                        'color_code' => $av->color_code,
                        'attribute' => [
                            'id' => $av->attribute_id,
                            'name' => $av->attribute_name,
                            'type' => $av->attribute_type,
                        ],
                    ]);

                $images = DB::table('product_variant_images')
                    ->where('variant_id', $v->id)
                    ->orderBy('sort_order')
                    ->get(['id', 'url', 'sort_order'])
                    ->map(fn ($img) => [
                        'id' => $img->id,
                        'url' => $img->url,
                        'sort_order' => $img->sort_order,
                    ]);

                return [
                    'id' => $v->id,
                    'sku' => $v->sku,
                    'price' => (float) $v->price,
                    'sale_price' => $v->sale_price ? (float) $v->sale_price : null,
                    'stock' => (int) $v->stock,
                    'status' => (int) $v->status,
                    'attribute_values' => $attrValues,
                    'images' => $images,
                ];
            });

        // Gallery images
        $gallery = DB::table('product_images')
            ->where('product_id', $id)
            ->orderBy('sort_order')
            ->get(['id', 'image_path', 'sort_order'])
            ->map(fn ($img) => [
                'id' => $img->id,
                'url' => url($img->image_path),
                'sort_order' => $img->sort_order,
            ]);

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $product->id,
                'name' => $product->pname,
                'short_name' => $product->sname,
                'description' => $product->psdesc,
                'barcode' => $product->Barcode,
                'original_price' => (float) $product->pprice,
                'selling_price' => (float) $product->sprice,
                'discount' => (int) $product->discount,
                'tax_percentage' => (float) $product->tax_percentage,
                'stock' => (int) $product->stock,
                'weight' => $product->pgms,
                'unit' => $product->unit,
                'image' => $product->pimg ? url($product->pimg) : null,
                'status' => (int) $product->status,
                'is_featured' => (bool) $product->featured,
                'is_weight_based' => (bool) $product->is_weight_based,
                'weight_unit' => $product->weight_unit,
                'price_per_unit' => $product->price_per_unit ? (float) $product->price_per_unit : null,
                'brand_id' => $product->brand_id,
                'brand_name' => $product->brand_name,
                'category_id' => $product->cid,
                'category_name' => $product->category_name,
                'subcategory_id' => $product->sid,
                'subcategory_name' => $product->subcategory_name,
                'variants' => $variants,
                'gallery' => $gallery,
                'created_at' => $product->created_at,
                'updated_at' => $product->updated_at,
            ],
        ]);
    }

    /**
     * POST /mdaddy/v1/inventory/products
     *
     * Create a new product. Accepts JSON body (no file upload via this endpoint).
     * For image upload use the admin panel or a separate upload endpoint.
     */
    public function storeProduct(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name' => 'required|string|max:500',
                'short_name' => 'nullable|string|max:500',
                'description' => 'nullable|string',
                'category_id' => 'required|integer|exists:category,id',
                'subcategory_id' => 'nullable|integer|exists:subcategory,id',
                'brand_id' => 'nullable|integer|exists:brands,id',
                'barcode' => 'nullable|string|max:255|unique:product,Barcode',
                'original_price' => 'nullable|numeric|min:0',
                'selling_price' => 'nullable|numeric|min:0',
                'stock' => 'nullable|integer|min:0',
                'discount' => 'nullable|integer|min:0|max:100',
                'tax_percentage' => ['nullable', 'numeric', 'min:0', 'max:100',
                    Rule::in(
                        DB::table('gst_rates')->where('is_active', true)->pluck('rate')->map(fn ($r) => (string) floatval($r))->all()
                    ),
                ],
                'weight' => 'nullable|integer|min:0',
                'unit' => 'nullable|string|max:20',
                'status' => 'required|in:0,1',
                'is_featured' => 'boolean',
                'is_weight_based' => 'boolean',
                'weight_unit' => 'nullable|in:g,kg,ml,L',
                'price_per_unit' => 'nullable|numeric|min:0',
                'pimg' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:5120',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->implode(' '),
            ], 422);
        }

        // Handle optional image upload
        $imageUrl = 'https://dokcxi4egyjqg.cloudfront.net/web-uploads/1776879315_69e906d35da16.webp';
        if ($request->hasFile('pimg')) {
            $path = $request->file('pimg')->store('products', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $imageUrl = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($path, '/');
        }

        // Auto-generate a unique 13-digit barcode if none was provided
        $barcode = $validated['barcode'] ?? null;
        if (! $barcode) {
            do {
                $barcode = (string) mt_rand(1000000000000, 9999999999999);
            } while (DB::table('product')->where('Barcode', $barcode)->exists());
        }

        $id = DB::table('product')->insertGetId([
            'store_id' => $this->storeId(),
            'pname' => $validated['name'],
            'sname' => $validated['short_name'] ?? null,
            'psdesc' => $validated['description'] ?? null,
            'cid' => $validated['category_id'],
            'sid' => $validated['subcategory_id'] ?? null,
            'brand_id' => $validated['brand_id'] ?? null,
            'Barcode' => $barcode,
            'pprice' => $validated['original_price'] ?? 0,
            'sprice' => $validated['selling_price'] ?? 0,
            'stock' => $validated['stock'] ?? 0,
            'discount' => $validated['discount'] ?? 0,
            'tax_percentage' => $validated['tax_percentage'] ?? 0,
            'pgms' => $validated['weight'] ?? 0,
            'unit' => $validated['unit'] ?? 'g',
            'status' => $validated['status'],
            'featured' => $request->boolean('is_featured') ? 1 : 0,
            'is_weight_based' => $request->boolean('is_weight_based') ? 1 : 0,
            'weight_unit' => $validated['weight_unit'] ?? null,
            'price_per_unit' => $validated['price_per_unit'] ?? null,
            'pimg' => $imageUrl,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $product = DB::table('product')->where('id', $id)->first();

        return response()->json([
            'success' => true,
            'message' => 'Product created',
            'data' => ['id' => $id, 'name' => $product->pname, 'barcode' => $product->Barcode, 'image' => $imageUrl],
        ], 201);
    }

    /**
     * POST /mdaddy/v1/inventory/products/bulk-upload
     *
     * Bulk-create products from a CSV file.
     *
     * CSV columns (first row = header):
     *   name, short_name, category_id, barcode, original_price, selling_price,
     *   stock, tax_percentage, unit, weight, discount, status
     */
    public function bulkUpload(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'file' => 'required|file|mimes:csv,txt|max:5120',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->implode(' '),
            ], 422);
        }

        $handle = fopen($request->file('file')->getRealPath(), 'r');
        if (! $handle) {
            return response()->json(['success' => false, 'message' => 'Unable to read file.'], 422);
        }

        // Read header row
        $header = fgetcsv($handle);
        if (! $header) {
            fclose($handle);

            return response()->json(['success' => false, 'message' => 'CSV file is empty.'], 422);
        }
        $header = array_map(fn ($h) => strtolower(trim($h)), $header);

        $requiredColumns = ['name', 'category_id', 'selling_price'];
        $missing = array_diff($requiredColumns, $header);
        if (! empty($missing)) {
            fclose($handle);

            return response()->json([
                'success' => false,
                'message' => 'Missing required columns: '.implode(', ', $missing),
            ], 422);
        }

        $storeId = null; // unused - no multi-tenancy
        $defaultImage = 'https://dokcxi4egyjqg.cloudfront.net/web-uploads/1776879315_69e906d35da16.webp';
        $created = 0;
        $errors = [];
        $row = 1;

        while (($data = fgetcsv($handle)) !== false) {
            $row++;

            // Skip empty rows
            if (count($data) === 1 && trim($data[0]) === '') {
                continue;
            }

            $record = array_combine($header, array_pad($data, count($header), ''));
            if (! $record) {
                $errors[] = "Row {$row}: column count mismatch.";

                continue;
            }

            $name = trim($record['name'] ?? '');
            $categoryId = (int) ($record['category_id'] ?? 0);
            $sellingPrice = (float) ($record['selling_price'] ?? 0);

            if (! $name || ! $categoryId) {
                $errors[] = "Row {$row}: name and category_id are required.";

                continue;
            }

            // Validate category exists
            if (! DB::table('category')->where('id', $categoryId)->exists()) {
                $errors[] = "Row {$row}: category_id {$categoryId} not found.";

                continue;
            }

            // Barcode — use provided or auto-generate
            $barcode = trim($record['barcode'] ?? '');
            if ($barcode) {
                if (DB::table('product')->where('Barcode', $barcode)->exists()) {
                    $errors[] = "Row {$row}: barcode '{$barcode}' already exists.";

                    continue;
                }
            } else {
                do {
                    $barcode = (string) mt_rand(1000000000000, 9999999999999);
                } while (DB::table('product')->where('Barcode', $barcode)->exists());
            }

            DB::table('product')->insert([
                'pname' => $name,
                'cid' => $categoryId,
                'Barcode' => $barcode,
                'pprice' => (float) ($record['original_price'] ?? 0),
                'sprice' => $sellingPrice,
                'stock' => (int) ($record['stock'] ?? 0),
                'discount' => 0,
                'tax_percentage' => (float) ($record['tax_percentage'] ?? 0),
                'pgms' => (int) ($record['weight'] ?? 0),
                'unit' => 'pcs',
                'status' => 1,
                'featured' => 0,
                'pimg' => $defaultImage,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $created++;
        }

        fclose($handle);

        return response()->json([
            'success' => true,
            'message' => "{$created} product(s) created successfully.",
            'errors' => $errors,
        ], $created > 0 ? 201 : 422);
    }

    /**
     * PUT /mdaddy/v1/inventory/products/{id}
     *
     * Update an existing product.
     */
    public function updateProduct(Request $request, int $id): JsonResponse
    {
        $exists = DB::table('product')->where('id', $id)->exists();
        if (! $exists) {
            return response()->json(['success' => false, 'message' => 'Product not found'], 404);
        }

        try {
            $validated = $request->validate([
                'name' => 'sometimes|string|max:500',
                'short_name' => 'nullable|string|max:500',
                'description' => 'nullable|string',
                'category_id' => 'sometimes|integer|exists:category,id',
                'subcategory_id' => 'nullable|integer|exists:subcategory,id',
                'brand_id' => 'nullable|integer|exists:brands,id',
                'barcode' => 'nullable|string|max:255|unique:product,Barcode,'.$id,
                'original_price' => 'nullable|numeric|min:0',
                'selling_price' => 'nullable|numeric|min:0',
                'stock' => 'nullable|integer|min:0',
                'discount' => 'nullable|integer|min:0|max:100',
                'tax_percentage' => ['nullable', 'numeric', 'min:0', 'max:100',
                    Rule::in(
                        DB::table('gst_rates')->where('is_active', true)->pluck('rate')->map(fn ($r) => (string) floatval($r))->all()
                    ),
                ],
                'weight' => 'nullable|integer|min:0',
                'unit' => 'nullable|string|max:20',
                'status' => 'sometimes|in:0,1',
                'is_featured' => 'boolean',
                'is_weight_based' => 'boolean',
                'weight_unit' => 'nullable|in:g,kg,ml,L',
                'price_per_unit' => 'nullable|numeric|min:0',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }
        // Auto-generate a unique 13-digit barcode if none was provided
        $barcode = $validated['barcode'] ?? null;
        if (! $barcode) {
            do {
                $barcode = (string) mt_rand(1000000000000, 9999999999999);
            } while (DB::table('product')->where('Barcode', $barcode)->exists());
        }

        $update = array_filter([
            'pname' => $validated['name'] ?? null,
            'sname' => $validated['short_name'] ?? null,
            'psdesc' => $validated['description'] ?? null,
            'cid' => $validated['category_id'] ?? null,
            'sid' => $validated['subcategory_id'] ?? null,
            'brand_id' => $validated['brand_id'] ?? null,
            'Barcode' => $validated['barcode'] ?? null,
            'pprice' => $validated['original_price'] ?? null,
            'sprice' => $validated['selling_price'] ?? null,
            'stock' => $validated['stock'] ?? null,
            'discount' => $validated['discount'] ?? null,
            'tax_percentage' => $validated['tax_percentage'] ?? null,
            'pgms' => $validated['weight'] ?? null,
            'unit' => $validated['unit'] ?? null,
            'status' => $validated['status'] ?? null,
            'is_weight_based' => isset($validated['is_weight_based']) ? ($validated['is_weight_based'] ? 1 : 0) : null,
            'weight_unit' => $validated['weight_unit'] ?? null,
            'price_per_unit' => $validated['price_per_unit'] ?? null,
        ], fn ($v) => $v !== null);

        if ($request->has('is_featured')) {
            $update['featured'] = $request->boolean('is_featured') ? 1 : 0;
        }

        $update['updated_at'] = now();

        DB::table('product')->where('id', $id)->update($update);

        return response()->json(['success' => true, 'message' => 'Product updated']);
    }

    /**
     * DELETE /mdaddy/v1/inventory/products/{id}
     *
     * Delete a product and its related variants.
     */
    public function destroyProduct(int $id): JsonResponse
    {
        $exists = DB::table('product')->where('id', $id)->exists();
        if (! $exists) {
            return response()->json(['success' => false, 'message' => 'Product not found'], 404);
        }

        // Remove variant images from S3
        $variantIds = DB::table('product_variants')->where('product_id', $id)->pluck('id');
        if ($variantIds->isNotEmpty()) {
            $imagePaths = DB::table('product_variant_images')
                ->whereIn('variant_id', $variantIds)
                ->pluck('url');

            foreach ($imagePaths as $path) {
                $this->deleteFromS3($path);
            }
        }

        DB::table('product')->where('id', $id)->delete();

        return response()->json(['success' => true, 'message' => 'Product deleted']);
    }

    /**
     * PATCH /mdaddy/v1/inventory/products/{id}/toggle-status
     *
     * Toggle the active/inactive status of a product (status 1 → 0 or 0 → 1).
     */
    public function toggleProductStatus(int $id): JsonResponse
    {
        $product = DB::table('product')
            ->where('id', $id)
            ->first(['id', 'status']);

        if (! $product) {
            return response()->json(['success' => false, 'message' => 'Product not found'], 404);
        }

        $newStatus = $product->status ? 0 : 1;

        DB::table('product')->where('id', $id)->update(['status' => $newStatus]);

        return response()->json([
            'success' => true,
            'message' => $newStatus ? 'Product activated' : 'Product deactivated',
            'status' => $newStatus,
        ]);
    }

    // ─── Stock Adjustment ──────────────────────────────────────────────────────

    /**
     * POST /mdaddy/v1/inventory/adjustment
     *
     * Adjust stock for a product or variant.
     *
     * Body: { product_id, variant_id?, type, quantity, notes? }
     * type: adjustment_add | adjustment_remove
     */
    public function adjust(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'product_id' => 'required|integer|exists:product,id',
                'variant_id' => 'nullable|integer|exists:product_variants,id',
                'type' => 'required|in:adjustment_add,adjustment_remove',
                'quantity' => 'required|numeric|min:1',
                'notes' => 'nullable|string|max:500',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->implode(' '),
            ], 422);
        }

        $this->inventory->record(
            productId: $request->integer('product_id'),
            variantId: $request->filled('variant_id') ? $request->integer('variant_id') : null,
            type: $request->input('type'),
            quantity: (float) $request->input('quantity'),
            referenceType: 'adjustment',
            referenceId: null,
            notes: $request->input('notes'),
            createdBy: null,
        );

        return response()->json(['success' => true, 'message' => 'Stock adjusted']);
    }

    // ─── Stock Movements ──────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/inventory/movements
     *
     * Recent stock movements. Filter by product_id, type, date range.
     */
    public function movements(Request $request): JsonResponse
    {
        $query = DB::table('stock_movements')
            ->leftJoin('product', 'stock_movements.product_id', '=', 'product.id')
            ->leftJoin('product_variants', 'stock_movements.variant_id', '=', 'product_variants.id')
            ->select(
                'stock_movements.*',
                'product.pname as product_name',
                'product_variants.sku as variant_sku'
            );

        if ($productId = $request->input('product_id')) {
            $query->where('stock_movements.product_id', $productId);
        }

        if ($type = $request->input('type')) {
            $query->where('stock_movements.type', $type);
        }

        if ($from = $request->input('from')) {
            $query->whereDate('stock_movements.created_at', '>=', $from);
        }

        if ($to = $request->input('to')) {
            $query->whereDate('stock_movements.created_at', '<=', $to);
        }

        $query->orderBy('stock_movements.id', 'desc');
        $paginator = $query->paginate(20);

        $items = collect($paginator->items())->map(fn ($m) => [
            'id' => $m->id,
            'product_id' => $m->product_id,
            'product_name' => $m->product_name,
            'variant_id' => $m->variant_id,
            'variant_sku' => $m->variant_sku,
            'type' => $m->type,
            'quantity' => (float) $m->quantity,
            'before_stock' => (float) $m->before_stock,
            'after_stock' => (float) $m->after_stock,
            'reference_type' => $m->reference_type,
            'reference_id' => $m->reference_id,
            'notes' => $m->notes,
            'created_at' => $m->created_at,
        ]);

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    // ─── Helper: dropdown lists ────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/inventory/categories
     *
     * All active categories + subcategories for product dropdowns.
     */
    public function categories(): JsonResponse
    {
        $categories = DB::table('category')
            ->orderBy('catname')
            ->get(['id', 'catname as name', 'catimg as image'])
            ->map(fn ($c) => [
                'id' => $c->id,
                'name' => $c->name,
                'image' => $c->image ? url($c->image) : null,
            ]);

        $subcategories = DB::table('subcategory')
            ->orderBy('name')
            ->get(['id', 'name', 'cat_id as category_id'])
            ->map(fn ($s) => [
                'id' => $s->id,
                'name' => $s->name,
                'category_id' => $s->category_id,
            ]);

        return response()->json([
            'success' => true,
            'data' => compact('categories', 'subcategories'),
        ]);
    }

    // ─── Product Search ────────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/inventory/products/search?q=
     *
     * Dedicated fast search across product name, short name, barcode, and
     * variant SKUs. Returns up to 30 results, no pagination.
     * Requires at least 2 characters in ?q=
     */
    public function searchProducts(Request $request): JsonResponse
    {
        try {
            $request->validate([
                'q' => 'required|string|min:2|max:100',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->implode(' '),
            ], 422);
        }

        $q = trim($request->input('q'));

        // Find product IDs that have a matching variant SKU
        $variantProductIds = DB::table('product_variants')
            ->where('sku', 'like', "%{$q}%")
            ->pluck('product_id')
            ->unique()
            ->values();

        $rows = DB::table('product')
            ->leftJoin('category', 'product.cid', '=', 'category.id')
            ->leftJoin('subcategory', 'product.sid', '=', 'subcategory.id')
            ->leftJoin('brands', 'product.brand_id', '=', 'brands.id')
            ->where(function ($query) use ($q, $variantProductIds) {
                $query->where('product.pname', 'like', "%{$q}%")
                    ->orWhere('product.sname', 'like', "%{$q}%")
                    ->orWhere('product.Barcode', 'like', "%{$q}%");
                if ($variantProductIds->isNotEmpty()) {
                    $query->orWhereIn('product.id', $variantProductIds);
                }
            })
            ->select(
                'product.id',
                'product.pname as name',
                'product.sname as short_name',
                'product.Barcode as barcode',
                'product.pprice as original_price',
                'product.sprice as selling_price',
                'product.discount as discount',
                'product.stock',
                'product.pimg as image',
                'product.status',
                'product.tax_percentage',
                'product.is_weight_based',
                'product.weight_unit',
                'product.price_per_unit',
                'product.brand_id',
                'product.cid as category_id',
                'product.sid as subcategory_id',
                'category.catname as category_name',
                'subcategory.name as subcategory_name',
                'brands.name as brand_name',
                'product.created_at',
                'product.updated_at'
            )
            ->orderBy('product.pname')
            ->limit(30)
            ->get();

        $items = $this->mapProducts($rows);

        return response()->json([
            'success' => true,
            'query' => $q,
            'data' => $items,
            'meta' => ['total' => $items->count()],
        ]);
    }

    // ─── Variant CRUD ──────────────────────────────────────────────────────────

    /**
     * POST /mdaddy/v1/inventory/products/{id}/variants
     *
     * Add a new variant to an existing product.
     */
    public function storeVariant(Request $request, int $id): JsonResponse
    {
        $exists = DB::table('product')->where('id', $id)->exists();
        if (! $exists) {
            return response()->json(['success' => false, 'message' => 'Product not found'], 404);
        }

        try {
            $validated = $request->validate([
                'sku' => 'required|string|max:255|unique:product_variants,sku',
                'price' => 'required|numeric|min:0',
                'sale_price' => 'nullable|numeric|min:0',
                'stock' => 'nullable|integer|min:0',
                'status' => 'nullable|in:0,1',
                // Option A: flat array of IDs  [1, 2, 3]
                'attribute_value_ids' => 'nullable|array',
                'attribute_value_ids.*' => 'integer|exists:product_attribute_values,id',
                // Option B: array of objects   [{attribute_value_id:1}, ...]
                'attribute_values' => 'nullable|array',
                'attribute_values.*.attribute_value_id' => 'integer|exists:product_attribute_values,id',
                // Option C: inline name/value pairs (find-or-create)
                'attributes' => 'nullable|array',
                'attributes.*.attribute_name' => 'required_with:attributes|string|max:100',
                'attributes.*.value' => 'required_with:attributes|string|max:100',
                'attributes.*.color_code' => 'nullable|string|max:10',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->implode(' '),
            ], 422);
        }

        DB::beginTransaction();
        try {
            $variantId = DB::table('product_variants')->insertGetId([
                'product_id' => $id,
                'sku' => $validated['sku'],
                'price' => $validated['price'],
                'sale_price' => $validated['sale_price'] ?? null,
                'stock' => $validated['stock'] ?? 0,
                'status' => $validated['status'] ?? 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            // Collect IDs from all three supported formats
            $attrValueIds = $validated['attribute_value_ids'] ?? [];
            foreach ($validated['attribute_values'] ?? [] as $obj) {
                if (! empty($obj['attribute_value_id'])) {
                    $attrValueIds[] = (int) $obj['attribute_value_id'];
                }
            }

            // Resolve inline attributes to attribute_value IDs
            foreach ($validated['attributes'] ?? [] as $attr) {
                $attrRow = DB::table('product_attributes')->where('name', $attr['attribute_name'])->first();
                if ($attrRow) {
                    $attrId = $attrRow->id;
                } else {
                    $attrId = DB::table('product_attributes')->insertGetId([
                        'name' => $attr['attribute_name'],
                        'type' => 'select',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                $valRow = DB::table('product_attribute_values')
                    ->where('attribute_id', $attrId)
                    ->where('value', $attr['value'])
                    ->first();
                if ($valRow) {
                    $attrValueIds[] = $valRow->id;
                } else {
                    $attrValueIds[] = DB::table('product_attribute_values')->insertGetId([
                        'attribute_id' => $attrId,
                        'value' => $attr['value'],
                        'color_code' => $attr['color_code'] ?? null,
                    ]);
                }
            }

            if (! empty($attrValueIds)) {
                $pivots = array_map(fn ($avId) => [
                    'variant_id' => $variantId,
                    'attribute_value_id' => $avId,
                ], array_unique($attrValueIds));
                DB::table('product_variant_attributes')->insertOrIgnore($pivots);
            }

            DB::commit();
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json(['success' => false, 'message' => 'Failed to create variant: '.$e->getMessage()], 500);
        }

        return response()->json([
            'success' => true,
            'message' => 'Variant created',
            'data' => ['id' => $variantId],
        ], 201);
    }

    /**
     * PUT /mdaddy/v1/inventory/products/{id}/variants/{variantId}
     *
     * Update variant price, sale price, stock, SKU or status.
     */
    public function updateVariant(Request $request, int $id, int $variantId): JsonResponse
    {
        $variant = DB::table('product_variants')
            ->where('id', $variantId)
            ->where('product_id', $id)
            ->first();

        if (! $variant) {
            return response()->json(['success' => false, 'message' => 'Variant not found'], 404);
        }

        try {
            $request->validate([
                'sku' => 'sometimes|string|max:255|unique:product_variants,sku,'.$variantId,
                'price' => 'sometimes|numeric|min:0',
                'sale_price' => 'nullable|numeric|min:0',
                'stock' => 'sometimes|integer|min:0',
                'status' => 'sometimes|in:0,1',
                // Option A: flat array of IDs  [1, 2, 3]
                'attribute_value_ids' => 'sometimes|nullable|array',
                'attribute_value_ids.*' => 'integer|exists:product_attribute_values,id',
                // Option B: array of objects   [{attribute_value_id:1}, ...]
                'attribute_values' => 'sometimes|nullable|array',
                'attribute_values.*.attribute_value_id' => 'integer|exists:product_attribute_values,id',
                // Option C: inline name/value pairs (find-or-create)
                'attributes' => 'sometimes|nullable|array',
                'attributes.*.attribute_name' => 'required_with:attributes|string|max:100',
                'attributes.*.value' => 'required_with:attributes|string|max:100',
                'attributes.*.color_code' => 'nullable|string|max:10',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->implode(' '),
            ], 422);
        }

        $update = [];
        if ($request->has('sku')) {
            $update['sku'] = $request->input('sku');
        }
        if ($request->has('price')) {
            $update['price'] = $request->input('price');
        }
        if ($request->has('sale_price')) {
            $update['sale_price'] = $request->input('sale_price');
        } // allow null
        if ($request->has('stock')) {
            $update['stock'] = $request->input('stock');
        }
        if ($request->has('status')) {
            $update['status'] = $request->input('status');
        }
        $update['updated_at'] = now();

        DB::beginTransaction();
        try {
            DB::table('product_variants')->where('id', $variantId)->update($update);

            $hasAttrIds = $request->has('attribute_value_ids');
            $hasAttrValues = $request->has('attribute_values');
            $hasAttributes = $request->has('attributes');

            if ($hasAttrIds || $hasAttrValues || $hasAttributes) {
                DB::table('product_variant_attributes')->where('variant_id', $variantId)->delete();

                // Collect IDs from all three supported formats
                $attrValueIds = $request->input('attribute_value_ids') ?? [];
                foreach ($request->input('attribute_values') ?? [] as $obj) {
                    if (! empty($obj['attribute_value_id'])) {
                        $attrValueIds[] = (int) $obj['attribute_value_id'];
                    }
                }

                // Resolve inline attributes to attribute_value IDs
                foreach ($request->input('attributes') ?? [] as $attr) {
                    $attrRow = DB::table('product_attributes')->where('name', $attr['attribute_name'])->first();
                    if ($attrRow) {
                        $attrId = $attrRow->id;
                    } else {
                        $attrId = DB::table('product_attributes')->insertGetId([
                            'name' => $attr['attribute_name'],
                            'type' => 'select',
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]);
                    }

                    $valRow = DB::table('product_attribute_values')
                        ->where('attribute_id', $attrId)
                        ->where('value', $attr['value'])
                        ->first();
                    if ($valRow) {
                        $attrValueIds[] = $valRow->id;
                    } else {
                        $attrValueIds[] = DB::table('product_attribute_values')->insertGetId([
                            'attribute_id' => $attrId,
                            'value' => $attr['value'],
                            'color_code' => $attr['color_code'] ?? null,
                        ]);
                    }
                }

                if (! empty($attrValueIds)) {
                    $pivots = array_map(fn ($avId) => [
                        'variant_id' => $variantId,
                        'attribute_value_id' => $avId,
                    ], array_unique($attrValueIds));
                    DB::table('product_variant_attributes')->insertOrIgnore($pivots);
                }
            }

            DB::commit();
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json(['success' => false, 'message' => 'Failed to update variant: '.$e->getMessage()], 500);
        }

        return response()->json(['success' => true, 'message' => 'Variant updated']);
    }

    /**
     * DELETE /mdaddy/v1/inventory/products/{id}/variants/{variantId}
     *
     * Delete a variant and its associated images.
     */
    public function destroyVariant(int $id, int $variantId): JsonResponse
    {
        $variant = DB::table('product_variants')
            ->where('id', $variantId)
            ->where('product_id', $id)
            ->first();

        if (! $variant) {
            return response()->json(['success' => false, 'message' => 'Variant not found'], 404);
        }

        $imagePaths = DB::table('product_variant_images')
            ->where('variant_id', $variantId)
            ->pluck('url');

        foreach ($imagePaths as $path) {
            $this->deleteFromS3($path);
        }

        DB::table('product_variant_images')->where('variant_id', $variantId)->delete();
        DB::table('product_variant_attributes')->where('variant_id', $variantId)->delete();
        DB::table('product_variants')->where('id', $variantId)->delete();

        return response()->json(['success' => true, 'message' => 'Variant deleted']);
    }

    // ─── Image Upload ──────────────────────────────────────────────────────────

    /**
     * POST /mdaddy/v1/inventory/products/{id}/image
     *
     * Upload or replace the main product thumbnail.
     * Multipart/form-data, field name: image (jpg|jpeg|png|webp, max 2 MB).
     */
    public function uploadProductImage(Request $request, int $id): JsonResponse
    {
        $exists = DB::table('product')->where('id', $id)->exists();
        if (! $exists) {
            return response()->json(['success' => false, 'message' => 'Product not found'], 404);
        }

        try {
            $request->validate([
                'pimg' => 'required|image|mimes:jpg,jpeg,png,webp|max:2048',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => collect($e->errors())->flatten()->implode(' '),
            ], 422);
        }

        // Delete old image if one exists
        $oldPath = DB::table('product')->where('id', $id)->value('pimg');
        if ($oldPath) {
            $this->deleteFromS3($oldPath);
        }

        $path = $request->file('pimg')->store('products', 's3');
        Storage::disk('s3')->setVisibility($path, 'public');
        $url = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($path, '/');

        DB::table('product')->where('id', $id)->update([
            'pimg' => $url,
            'updated_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Image uploaded',
            'data' => ['url' => $url],
        ]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private function buildProductQuery(Request $request)
    {
        $query = DB::table('product')
            ->leftJoin('category', 'product.cid', '=', 'category.id')
            ->leftJoin('subcategory', 'product.sid', '=', 'subcategory.id')
            ->leftJoin('brands', 'product.brand_id', '=', 'brands.id')
            ->select(
                'product.id',
                'product.pname as name',
                'product.sname as short_name',
                'product.Barcode as barcode',
                'product.pprice as original_price',
                'product.sprice as selling_price',
                'product.stock',
                'product.pimg as image',
                'product.status',
                'product.is_weight_based',
                'product.weight_unit',
                'product.tax_percentage',
                'product.price_per_unit',
                'product.brand_id',
                'product.cid as category_id',
                'product.sid as subcategory_id',
                'category.catname as category_name',
                'subcategory.name as subcategory_name',
                'brands.name as brand_name',
                'product.created_at',
                'product.updated_at'
            );

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('product.pname', 'like', "%{$search}%")
                    ->orWhere('product.sname', 'like', "%{$search}%")
                    ->orWhere('product.Barcode', 'like', "%{$search}%");
            });
        }

        if ($categoryId = $request->input('category_id')) {
            $query->where('product.cid', $categoryId);
        }

        if ($request->has('status')) {
            $query->where('product.status', $request->input('status'));
        }

        return $query;
    }

    private function deleteFromS3(?string $imageUrl): void
    {
        if (! $imageUrl) {
            return;
        }
        $cloudfrontBase = rtrim(env('CLOUDFRONT_URL', ''), '/');
        if ($cloudfrontBase && str_starts_with($imageUrl, $cloudfrontBase)) {
            $s3Path = ltrim(substr($imageUrl, strlen($cloudfrontBase)), '/');
            Storage::disk('s3')->delete($s3Path);
        }
    }

    private function mapProducts(Collection $rows): Collection
    {
        return $rows->map(function ($p) {
            $variantCount = DB::table('product_variants')->where('product_id', $p->id)->count();
            $variantStock = DB::table('product_variants')->where('product_id', $p->id)->sum('stock');

            return [
                'id' => $p->id,
                'name' => $p->name,
                'short_name' => $p->short_name,
                'barcode' => $p->barcode,
                'original_price' => (float) $p->original_price,
                'selling_price' => (float) $p->selling_price,
                'stock' => (int) $p->stock,
                'image' => $p->image ? url($p->image) : null,
                'status' => (int) $p->status,
                'discount' => (int) ($p->discount ?? 0),
                'tax_rate' => (float) ($p->tax_percentage ?? 0.0),
                'is_weight_based' => (bool) $p->is_weight_based,
                'weight_unit' => $p->weight_unit,
                'price_per_unit' => $p->price_per_unit ? (float) $p->price_per_unit : null,
                'brand_id' => $p->brand_id,
                'brand_name' => $p->brand_name,
                'category_id' => $p->category_id,
                'category_name' => $p->category_name,
                'subcategory_id' => $p->subcategory_id,
                'subcategory_name' => $p->subcategory_name,
                'variant_count' => $variantCount,
                'variant_stock' => (int) $variantStock,
                'created_at' => $p->created_at,
                'updated_at' => $p->updated_at,
            ];
        });
    }
}
