<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ProductController extends Controller
{
    /**
     * POST /products
     * Quick-create a product from POS (minimal fields).
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'           => 'required|string|max:255',
            'price'          => 'required|numeric|min:0',
            'stock'          => 'required|integer|min:0',
            'category_id'    => 'nullable|integer|exists:category,id',
            'tax_percentage' => 'nullable|numeric|min:0|max:100',
            'hsn_code'       => 'nullable|string|max:20',
            'barcode'        => 'nullable|string|max:100',
            'unit'           => 'nullable|string|max:20',
        ]);

        try {
            $id = DB::table('product')->insertGetId([
                'pname'          => $data['name'],
                'sname'          => '',
                'sprice'         => $data['price'],
                'pprice'         => $data['price'],
                'stock'          => $data['stock'],
                'cid'            => $data['category_id'] ?? null,
                'sid'            => null,
                'status'         => 1,
                'tax_percentage' => $data['tax_percentage'] ?? 0,
                'hsn_code'       => $data['hsn_code'] ?? null,
                'pgms'           => 0,
                'unit'           => $data['unit'] ?? 'pcs',
                'Barcode'        => $data['barcode'] ?? '',
                'sku'            => '',
                'pimg'           => null,
                'featured'       => 0,
                'is_weight_based'=> 0,
                'created_at'     => now(),
                'updated_at'     => now(),
            ]);

            $category_name = null;
            if (!empty($data['category_id'])) {
                $category_name = DB::table('category')->where('id', $data['category_id'])->value('catname');
            }

            $product = [
                'id'             => $id,
                'name'           => $data['name'],
                'short_name'     => '',
                'original_price' => (float) $data['price'],
                'selling_price'  => (float) $data['price'],
                'stock'          => (int) $data['stock'],
                'image'          => null,
                'barcode'        => $data['barcode'] ?? '',
                'unit'           => $data['unit'] ?? 'pcs',
                'category_id'    => $data['category_id'] ?? null,
                'category_name'  => $category_name,
                'tax_percentage' => (float) ($data['tax_percentage'] ?? 0),
                'hsn_code'       => $data['hsn_code'] ?? null,
                'is_weight_based'=> false,
            ];

            return response()->json(['success' => true, 'data' => $product, 'message' => 'Product created successfully.']);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to create product.'], 500);
        }
    }

    /**
     * POST /products/bulk
     * Bulk-create up to 100 products in a single transaction.
     * Accepts: { "products": [ { pname, sname, sprice, pprice, stock, cid, sid, unit, Barcode, hsn_code, tax_percentage }, ... ] }
     */
    public function bulkStore(Request $request): JsonResponse
    {
        $request->validate([
            'products'                    => 'required|array|min:1|max:100',
            'products.*.pname'            => 'required|string|max:255',
            'products.*.sname'            => 'nullable|string|max:255',
            'products.*.sprice'           => 'required|numeric|min:0',
            'products.*.pprice'           => 'nullable|numeric|min:0',
            'products.*.stock'            => 'required|integer|min:0',
            'products.*.cid'              => 'nullable|integer|exists:category,id',
            'products.*.sid'              => 'nullable|integer|exists:subcategory,id',
            'products.*.unit'             => 'nullable|string|max:20',
            'products.*.brand_id'          => 'nullable|integer|exists:brands,id',
            'products.*.sku'               => 'nullable|string|max:100',
            'products.*.Barcode'           => 'nullable|string|max:255',
            'products.*.hsn_code'         => 'nullable|string|max:20',
            'products.*.tax_percentage'   => 'nullable|numeric|min:0|max:100',
        ]);

        $rows    = $request->input('products');
        $created = 0;
        $now     = now();

        DB::beginTransaction();
        try {
            foreach ($rows as $p) {
                $sp = (float) $p['sprice'];
                DB::table('product')->insert([
                    'pname'          => $p['pname'],
                    'sname'          => $p['sname'] ?? '',
                    'sprice'         => $sp,
                    'pprice'         => isset($p['pprice']) ? (float) $p['pprice'] : $sp,
                    'stock'          => (int) $p['stock'],
                    'cid'            => $p['cid'] ?? null,
                    'sid'            => $p['sid'] ?? null,
                    'status'         => 1,
                    'tax_percentage' => isset($p['tax_percentage']) ? (float) $p['tax_percentage'] : 0,
                    'hsn_code'       => !empty($p['hsn_code']) ? $p['hsn_code'] : null,
                    'pgms'           => 0,
                    'unit'           => $p['unit'] ?? 'pcs',
                    'brand_id'       => $p['brand_id'] ?? null,
                    'Barcode'        => $p['Barcode'] ?? '',
                    'sku'            => !empty($p['sku']) ? $p['sku'] : '',
                    'pimg'           => null,
                    'featured'       => 0,
                    'is_weight_based'=> 0,
                    'created_at'     => $now,
                    'updated_at'     => $now,
                ]);
                $created++;
            }
            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json(['success' => false, 'message' => 'Bulk import failed.'], 500);
        }

        return response()->json([
            'success' => true,
            'data'    => ['created' => $created],
            'message' => "$created product(s) created successfully.",
        ]);
    }

    /**
     * PUT /products/{id}
     * Update product details including HSN code and tax percentage.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $product = DB::table('product')->where('id', $id)->first();
        if (!$product) {
            return response()->json(['success' => false, 'message' => 'Product not found.'], 404);
        }

        $data = $request->validate([
            'name'           => 'sometimes|string|max:255',
            'price'          => 'sometimes|numeric|min:0',
            'stock'          => 'sometimes|integer|min:0',
            'category_id'    => 'nullable|integer|exists:category,id',
            'tax_percentage' => 'nullable|numeric|min:0|max:100',
            'hsn_code'       => 'nullable|string|max:20',
            'status'         => 'sometimes|boolean',
            'barcode'        => 'nullable|string|max:100',
            'sku'            => 'nullable|string|max:100',
            'unit'           => 'nullable|string|max:20',
        ]);

        try {
            $update = ['updated_at' => now()];

            if (isset($data['name']))           $update['pname']           = $data['name'];
            if (isset($data['price']))          { $update['sprice'] = $data['price']; $update['pprice'] = $data['price']; }
            if (isset($data['stock']))          $update['stock']           = $data['stock'];
            if (array_key_exists('category_id', $data)) $update['cid']   = $data['category_id'];
            if (array_key_exists('tax_percentage', $data)) $update['tax_percentage'] = $data['tax_percentage'] ?? 0;
            if (array_key_exists('hsn_code', $data))       $update['hsn_code']       = $data['hsn_code'];
            if (isset($data['status']))         $update['status']          = (int) $data['status'];
            if (array_key_exists('barcode', $data)) $update['Barcode']     = $data['barcode'] ?? '';
            if (array_key_exists('sku', $data))     $update['sku']         = $data['sku'] ?? '';
            if (array_key_exists('unit', $data))    $update['unit']        = $data['unit'] ?? 'pcs';

            DB::table('product')->where('id', $id)->update($update);

            $updated = DB::table('product')
                ->leftJoin('category', 'product.cid', '=', 'category.id')
                ->where('product.id', $id)
                ->select(
                    'product.id',
                    'product.pname as name',
                    'product.sname as short_name',
                    'product.pprice as original_price',
                    'product.sprice as selling_price',
                    'product.stock',
                    'product.pimg as image',
                    'product.Barcode as barcode',
                    'product.sku',
                    'product.unit',
                    'product.status',
                    'product.tax_percentage',
                    'product.hsn_code',
                    'product.cid as category_id',
                    'category.catname as category_name',
                    'product.is_weight_based',
                )
                ->first();

            return response()->json(['success' => true, 'data' => $updated, 'message' => 'Product updated successfully.']);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to update product.'], 500);
        }
    }

    /**
     * GET /products
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = DB::table('product')
                ->leftJoin('category', 'product.cid', '=', 'category.id')
                ->leftJoin('subcategory', 'product.sid', '=', 'subcategory.id')
                ->leftJoin('brands', 'product.brand_id', '=', 'brands.id')
                ->select(
                    'product.id',
                    'product.pname',
                    'product.sname',
                    'product.pprice',
                    'product.sprice',
                    'product.stock',
                    'product.pimg',
                    'product.pgms',
                    'product.unit',
                    'product.tax_percentage',
                    'product.hsn_code',
                    'product.Barcode',
                    'product.sku',
                    'product.status',
                    'product.featured',
                    'product.is_weight_based',
                    'product.cid as category_id',
                    'product.sid as subcategory_id',
                    'product.brand_id',
                    'category.catname as category_name',
                    'subcategory.name as subcategory_name',
                    'brands.name as brand_name',
                    'product.price_per_unit',
                    'product.shipping_weight_grams',
                );

            if ($request->filled('search')) {
                $s = $request->search;
                $query->where(function ($q) use ($s) {
                    $q->where('product.pname', 'like', "%{$s}%")
                        ->orWhere('product.sname', 'like', "%{$s}%")
                        ->orWhere('product.Barcode', 'like', "%{$s}%")
                        ->orWhere('category.catname', 'like', "%{$s}%");
                });
            }

            if ($request->filled('category_id')) {
                $query->where('product.cid', $request->category_id);
            }

            if ($request->filled('status')) {
                $query->where('product.status', $request->status);
            }

            if ($request->filled('stock_filter')) {
                match ($request->stock_filter) {
                    'out' => $query->where('product.stock', '<=', 0),
                    'low' => $query->where('product.stock', '>', 0)->where('product.stock', '<=', 10),
                    'ok'  => $query->where('product.stock', '>', 10),
                    default => null,
                };
            }

            $sortMap = ['pname' => 'product.pname', 'sprice' => 'product.sprice', 'stock' => 'product.stock'];
            $sortBy  = $sortMap[$request->get('sort', '')] ?? 'product.id';
            $query->orderBy($sortBy, $request->get('order', 'desc') === 'asc' ? 'asc' : 'desc');

            $perPage  = min((int) $request->get('per_page', 20), 100);
            $products = $query->paginate($perPage);

            $stats = [
                'total'        => DB::table('product')->count(),
                'active'       => DB::table('product')->where('status', 1)->count(),
                'inactive'     => DB::table('product')->where('status', 0)->count(),
                'out_of_stock' => DB::table('product')->where('stock', '0')->count(),
            ];

            return response()->json(['success' => true, 'data' => ['products' => $products, 'stats' => $stats]]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load products.'], 500);
        }
    }

    /**
     * GET /products/meta
     * Form data for the product edit screen: categories, subcategories, brands, GST rates.
     */
    public function meta(): JsonResponse
    {
        try {
            $categories    = DB::table('category')->orderBy('catname')->get(['id', 'catname as name']);
            $subcategories = DB::table('subcategory')->orderBy('name')->get(['id', 'name', 'cat_id as cid']);
            $brands        = DB::table('brands')->where('status', 1)->orderBy('name')->get(['id', 'name']);
            $gstRates      = DB::table('gst_rates')->where('is_active', true)->orderBy('rate')->get(['id', 'name', 'rate']);

            return response()->json([
                'success' => true,
                'data'    => compact('categories', 'subcategories', 'brands', 'gstRates'),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load form data.'], 500);
        }
    }

    /**
     * GET /products/{id}
     * Single product with all columns, plus gallery images and features.
     */
    public function show(int $id): JsonResponse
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
            return response()->json(['success' => false, 'message' => 'Product not found.'], 404);
        }

        $gallery  = DB::table('product_images')->where('product_id', $id)->orderBy('sort_order')->get();
        $features = DB::table('product_features')->where('product_id', $id)->orderBy('sort_order')->get();

        return response()->json([
            'success' => true,
            'data'    => [
                'product'  => $product,
                'gallery'  => $gallery,
                'features' => $features,
            ],
        ]);
    }

    /**
     * POST /products/{id}/update
     * Full product update with multipart support (main image + gallery images).
     */
    public function fullUpdate(Request $request, int $id): JsonResponse
    {
        $product = DB::table('product')->where('id', $id)->first();
        if (! $product) {
            return response()->json(['success' => false, 'message' => 'Product not found.'], 404);
        }

        $validated = $request->validate([
            'pname'                  => 'required|string|max:500',
            'sname'                  => 'required|string|max:500',
            'cid'                    => 'required|integer|exists:category,id',
            'sid'                    => 'nullable|integer|exists:subcategory,id',
            'psdesc'                 => 'required|string',
            'pgms'                   => 'nullable|integer|min:0',
            'unit'                   => 'nullable|string|max:20',
            'pprice'                 => 'nullable|numeric|min:0',
            'sprice'                 => 'nullable|numeric|min:0',
            'stock'                  => 'nullable|integer|min:0',
            'discount'               => 'nullable|integer|min:0|max:100',
            'tax_percentage'         => 'nullable|numeric|min:0|max:100',
            'hsn_code'               => 'nullable|string|max:20',
            'featured'               => 'nullable|in:0,1',
            'status'                 => 'required|in:0,1',
            'Barcode'                => 'nullable|string|max:255|unique:product,Barcode,'.$id,
            'sku'                    => 'nullable|string|max:100|unique:product,sku,'.$id,
            'pimg'                   => 'nullable|image|max:4096',
            'images'                 => 'nullable|array',
            'images.*'               => 'image|max:4096',
            'deleted_images'         => 'nullable|string',
            'features'               => 'nullable|string',
            'brand_id'               => 'nullable|integer|exists:brands,id',
            'is_weight_based'        => 'nullable|in:0,1',
            'weight_unit'            => 'nullable|in:g,kg,ml,L',
            'price_per_unit'         => 'nullable|numeric|min:0',
            'shipping_weight_grams'  => 'nullable|integer|min:0',
        ]);

        $isWeightBased = (int) $request->input('is_weight_based', 0) === 1;

        // Main image upload
        if ($request->hasFile('pimg')) {
            $path = $request->file('pimg')->store('products', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $validated['pimg'] = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($path, '/');
        } else {
            unset($validated['pimg']); // keep existing
        }

        // Gallery additions
        if ($request->hasFile('images')) {
            $maxSort = DB::table('product_images')->where('product_id', $id)->max('sort_order') ?? -1;
            foreach ($request->file('images') as $i => $image) {
                $path = $image->store('products', 's3');
                Storage::disk('s3')->setVisibility($path, 'public');
                DB::table('product_images')->insert([
                    'product_id' => $id,
                    'image_path' => rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($path, '/'),
                    'sort_order' => $maxSort + 1 + $i,
                    'is_primary' => false,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }

        // Gallery deletions
        $deletedRaw = $request->input('deleted_images');
        if ($deletedRaw) {
            $deletedIds = json_decode($deletedRaw, true);
            if (is_array($deletedIds) && count($deletedIds)) {
                DB::table('product_images')
                    ->whereIn('id', $deletedIds)
                    ->where('product_id', $id)
                    ->delete();
            }
        }

        // Features replacement
        $featuresRaw = $request->input('features');
        if ($featuresRaw !== null) {
            $features = json_decode($featuresRaw, true);
            if (is_array($features)) {
                DB::table('product_features')->where('product_id', $id)->delete();
                foreach ($features as $idx => $feat) {
                    if (! empty($feat['feature_name']) && ! empty($feat['feature_value'])) {
                        DB::table('product_features')->insert([
                            'product_id'    => $id,
                            'feature_name'  => $feat['feature_name'],
                            'feature_value' => $feat['feature_value'],
                            'sort_order'    => $idx,
                            'created_at'    => now(),
                            'updated_at'    => now(),
                        ]);
                    }
                }
            }
        }

        if (empty($validated['Barcode'])) {
            $validated['Barcode'] = $product->Barcode ?: 'WB-'.strtoupper(substr(md5(uniqid(rand(), true)), 0, 10));
        }

        $validated['sid']                   = $request->input('sid') ?: null;
        $validated['featured']              = (int) $request->input('featured', 0);
        $validated['discount']              = (int) $request->input('discount', 0);
        $validated['tax_percentage']        = (float) $request->input('tax_percentage', 0);
        $validated['hsn_code']              = $request->input('hsn_code') ?: null;
        $validated['brand_id']              = $request->input('brand_id') ?: null;
        $validated['is_weight_based']       = $isWeightBased ? 1 : 0;
        $validated['weight_unit']           = $isWeightBased ? $request->input('weight_unit') : null;
        $validated['price_per_unit']        = $isWeightBased ? (float) $request->input('price_per_unit', 0) : null;
        $validated['updated_at']            = now();

        unset($validated['images'], $validated['deleted_images'], $validated['features']);

        DB::table('product')->where('id', $id)->update($validated);

        $updated = DB::table('product')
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

        return response()->json([
            'success' => true,
            'message' => 'Product updated successfully.',
            'data'    => $updated,
        ]);
    }
}
