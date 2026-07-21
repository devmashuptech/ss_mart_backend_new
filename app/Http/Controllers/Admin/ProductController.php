<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    public function create(): Response
    {
        $storeId = $this->storeId();
        $categories = DB::table('category')->where('store_id', $storeId)->orderBy('catname')->get();
        $subcategories = DB::table('subcategory')->where('store_id', $storeId)->orderBy('name')->get();
        $brands = DB::table('brands')->where('store_id', $storeId)->where('status', 1)->orderBy('name')->get();
        $gstRates = DB::table('gst_rates')->where('is_active', true)->orderBy('rate')->get(['id', 'name', 'rate', 'cgst', 'sgst', 'igst']);

        return Inertia::render('Admin/Products/Create', compact('categories', 'subcategories', 'brands', 'gstRates'));
    }

    public function index(): Response
    {
        $storeId = $this->storeId();

        $query = DB::table('product')
            ->leftJoin('category', 'product.cid', '=', 'category.id')
            ->leftJoin('subcategory', 'product.sid', '=', 'subcategory.id')
            ->leftJoin('brands', 'product.brand_id', '=', 'brands.id')
            ->where('product.store_id', $storeId)
            ->select(
                'product.*',
                'category.catname as category_name',
                'subcategory.name as subcategory_name',
                'brands.name as brand_name'
            );

        if (request('search')) {
            $search = request('search');
            $query->where(function ($q) use ($search) {
                $q->where('product.pname', 'like', '%'.$search.'%')
                    ->orWhere('product.sname', 'like', '%'.$search.'%')
                    ->orWhere('product.Barcode', 'like', '%'.$search.'%')
                    ->orWhere('category.catname', 'like', '%'.$search.'%');
            });
        }

        $sortColumn = request('sort', 'product.id');
        $sortOrder = request('order', 'desc');
        $query->orderBy($sortColumn, $sortOrder);

        $products = $query->paginate(request('per_page', 10));
        $categories = DB::table('category')->where('store_id', $storeId)->orderBy('catname')->get();
        $subcategories = DB::table('subcategory')->where('store_id', $storeId)->orderBy('name')->get();
        $brands = DB::table('brands')->where('store_id', $storeId)->where('status', 1)->orderBy('name')->get();

        $stats = [
            'total' => DB::table('product')->where('store_id', $storeId)->count(),
            'active' => DB::table('product')->where('store_id', $storeId)->where('status', 1)->count(),
            'inactive' => DB::table('product')->where('store_id', $storeId)->where('status', 0)->count(),
            'out_of_stock' => DB::table('product')->where('store_id', $storeId)->where('stock', '0')->count(),
        ];

        $gstRates = DB::table('gst_rates')
            ->where('is_active', true)
            ->orderBy('rate')
            ->get(['id', 'name', 'rate', 'cgst', 'sgst', 'igst']);

        return Inertia::render('Admin/Products/Index', compact('products', 'categories', 'subcategories', 'brands', 'stats', 'gstRates'));
    }

    public function store(Request $request): JsonResponse
    {
        $request->merge([
            'min_order_qty' => $request->input('min_order_qty') === '' || $request->input('min_order_qty') === null
                ? null : $request->input('min_order_qty'),
            'max_order_qty' => $request->input('max_order_qty') === '' || $request->input('max_order_qty') === null
                ? null : $request->input('max_order_qty'),
        ]);

        $validated = $request->validate([
            'pname' => 'required|string|max:500',
            'sname' => 'required|string|max:500',
            'cid' => 'required|integer|exists:category,id',
            'sid' => 'required|integer|exists:subcategory,id',
            'psdesc' => 'required|string',
            'pgms' => 'nullable|integer|min:0',
            'unit' => 'nullable|string|max:20',
            'pprice' => 'nullable|numeric|min:0',
            'sprice' => 'nullable|numeric|min:0',
            'stock' => 'nullable|integer|min:0',
            'min_order_qty' => 'nullable|integer|min:1',
            'max_order_qty' => 'nullable|integer|min:1',
            'discount' => 'nullable|integer|min:0|max:100',
            'tax_percentage' => 'nullable|numeric|min:0|max:100',
            'hsn_code' => 'nullable|string|max:20',
            'featured' => 'boolean',
            'status' => 'required|in:0,1',
            'Barcode' => 'nullable|string|max:255|unique:product,Barcode',
            'sku' => 'nullable|string|max:100|unique:product,sku',
            'pimg' => 'nullable|image|max:2048',
            'ai_image_url' => 'nullable|url',
            'images' => 'nullable|array',
            'images.*' => 'image|max:2048',
            'features' => 'nullable|json',
            'brand_id' => 'nullable|integer|exists:brands,id',
            'is_weight_based' => 'boolean',
            'weight_unit' => 'nullable|in:g,kg,ml,L',
            'price_per_unit' => 'nullable|numeric|min:0',
            'shipping_weight_grams' => 'nullable|integer|min:0',
        ]);

        $isWeightBased = $request->boolean('is_weight_based');
        if ($isWeightBased) {
            $ppu = floatval($request->input('price_per_unit', 0));
            $validated['pgms'] = $validated['pgms'] ?? 1;
            $validated['unit'] = $validated['unit'] ?? 'kg';
            $validated['stock'] = $validated['stock'] ?? 9999;
            $validated['pprice'] = $validated['pprice'] ?? $ppu;
            $validated['sprice'] = $validated['sprice'] ?? $ppu;
        } else {
            $validated['pgms'] = $validated['pgms'] ?? 0;
            $validated['unit'] = $validated['unit'] ?? 'g';
            $validated['stock'] = $validated['stock'] ?? 0;
            $validated['pprice'] = $validated['pprice'] ?? 0;
            $validated['sprice'] = $validated['sprice'] ?? 0;
        }

        if ($request->hasFile('pimg')) {
            $imagePath = $request->file('pimg')->store('products', 's3');
            Storage::disk('s3')->setVisibility($imagePath, 'public');
            $validated['pimg'] = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($imagePath, '/');
        } elseif ($request->input('ai_image_url')) {
            $validated['pimg'] = $request->input('ai_image_url');
        } else {
            return response()->json(['type' => 'error', 'message' => 'Product image is required'], 422);
        }

        if (empty($validated['Barcode'])) {
            $validated['Barcode'] = 'WB-'.strtoupper(substr(md5(uniqid(rand(), true)), 0, 10));
        }

        $validated['date'] = now();
        $validated['store_id'] = $this->storeId();
        $validated['featured'] = $request->input('featured', 0);
        // Auto-calculate discount from MRP (pprice) and selling price (sprice)
        $pprice = floatval($validated['pprice'] ?? 0);
        $sprice = floatval($validated['sprice'] ?? 0);
        $validated['discount'] = ($pprice > 0 && $sprice >= 0 && $sprice < $pprice)
            ? (int) round((($pprice - $sprice) / $pprice) * 100)
            : 0;
        $validated['tax_percentage'] = floatval($request->input('tax_percentage', 0));
        $validated['hsn_code'] = $request->input('hsn_code') ?: null;
        $validated['prel'] = $request->input('prel', '');
        $validated['brand_id'] = $request->input('brand_id') ?: null;
        $validated['is_weight_based'] = $isWeightBased ? 1 : 0;
        $validated['weight_unit'] = $isWeightBased ? $request->input('weight_unit') : null;
        $validated['price_per_unit'] = $isWeightBased ? floatval($request->input('price_per_unit', 0)) : null;
        $validated['min_order_qty'] = ! empty($validated['min_order_qty']) ? (int) $validated['min_order_qty'] : null;
        $validated['max_order_qty'] = ! empty($validated['max_order_qty']) ? (int) $validated['max_order_qty'] : null;
        if ($validated['min_order_qty'] && $validated['max_order_qty'] && $validated['max_order_qty'] < $validated['min_order_qty']) {
            return response()->json([
                'type' => 'error',
                'message' => 'Max order qty must be greater than or equal to min order qty.',
            ], 422);
        }

        unset($validated['images'], $validated['ai_image_url'], $validated['features']);

        $productId = DB::table('product')->insertGetId($validated);

        $this->saveGalleryFiles($request, $productId, 0);
        $this->saveGalleryUrls($request, $productId, $request->hasFile('images') ? count($request->file('images')) : 0);
        $this->saveFeatures($request, $productId);

        return response()->json([
            'type' => 'success',
            'message' => 'Product created successfully!',
            'data' => DB::table('product')->where('id', $productId)->first(),
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $product = DB::table('product')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $product) {
            return response()->json(['type' => 'error', 'message' => 'Product not found'], 404);
        }

        $request->merge([
            'min_order_qty' => $request->input('min_order_qty') === '' || $request->input('min_order_qty') === null
                ? null : $request->input('min_order_qty'),
            'max_order_qty' => $request->input('max_order_qty') === '' || $request->input('max_order_qty') === null
                ? null : $request->input('max_order_qty'),
        ]);

        $validated = $request->validate([
            'pname' => 'required|string|max:500',
            'sname' => 'required|string|max:500',
            'cid' => 'required|integer|exists:category,id',
            'sid' => 'required|integer|exists:subcategory,id',
            'psdesc' => 'required|string',
            'pgms' => 'nullable|integer|min:0',
            'unit' => 'nullable|string|max:20',
            'pprice' => 'nullable|numeric|min:0',
            'sprice' => 'nullable|numeric|min:0',
            'stock' => 'nullable|integer|min:0',
            'min_order_qty' => 'nullable|integer|min:1',
            'max_order_qty' => 'nullable|integer|min:1',
            'discount' => 'nullable|integer|min:0|max:100',
            'tax_percentage' => 'nullable|numeric|min:0|max:100',
            'hsn_code' => 'nullable|string|max:20',
            'featured' => 'boolean',
            'status' => 'required|in:0,1',
            'Barcode' => 'nullable|string|max:255|unique:product,Barcode,'.$id,
            'sku' => 'nullable|string|max:100|unique:product,sku,'.$id,
            'pimg' => 'nullable|image|max:2048',
            'ai_image_url' => 'nullable|url',
            'images' => 'nullable|array',
            'images.*' => 'image|max:2048',
            'deleted_images' => 'nullable|array',
            'deleted_images.*' => 'integer',
            'features' => 'nullable|json',
            'brand_id' => 'nullable|integer|exists:brands,id',
            'is_weight_based' => 'boolean',
            'weight_unit' => 'nullable|in:g,kg,ml,L',
            'price_per_unit' => 'nullable|numeric|min:0',
            'shipping_weight_grams' => 'nullable|integer|min:0',
        ]);

        $isWeightBased = $request->boolean('is_weight_based');
        if ($isWeightBased) {
            $ppu = floatval($request->input('price_per_unit', 0));
            $validated['pgms'] = $validated['pgms'] ?? 1;
            $validated['unit'] = $validated['unit'] ?? 'kg';
            $validated['stock'] = $validated['stock'] ?? 9999;
            $validated['pprice'] = $validated['pprice'] ?? $ppu;
            $validated['sprice'] = $validated['sprice'] ?? $ppu;
        } else {
            $validated['pgms'] = $validated['pgms'] ?? 0;
            $validated['unit'] = $validated['unit'] ?? 'g';
            $validated['stock'] = $validated['stock'] ?? 0;
            $validated['pprice'] = $validated['pprice'] ?? 0;
            $validated['sprice'] = $validated['sprice'] ?? 0;
        }

        if ($request->hasFile('pimg')) {
            $imagePath = $request->file('pimg')->store('products', 's3');
            Storage::disk('s3')->setVisibility($imagePath, 'public');
            $validated['pimg'] = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($imagePath, '/');
        } elseif ($request->input('ai_image_url')) {
            $validated['pimg'] = $request->input('ai_image_url');
        }

        $maxSort = DB::table('product_images')->where('product_id', $id)->max('sort_order') ?? -1;
        $this->saveGalleryFiles($request, $id, $maxSort + 1);
        $maxSort = DB::table('product_images')->where('product_id', $id)->max('sort_order') ?? -1;
        $this->saveGalleryUrls($request, $id, $maxSort + 1);

        if ($request->input('deleted_images')) {
            DB::table('product_images')
                ->whereIn('id', $request->input('deleted_images'))
                ->where('product_id', $id)
                ->delete();
        }

        if ($request->input('features') !== null) {
            DB::table('product_features')->where('product_id', $id)->delete();
            $this->saveFeatures($request, $id);
        }

        if (empty($validated['Barcode'])) {
            $validated['Barcode'] = $product->Barcode ?: 'WB-'.strtoupper(substr(md5(uniqid(rand(), true)), 0, 10));
        }

        $validated['featured'] = $request->input('featured', 0);
        // Auto-calculate discount from MRP (pprice) and selling price (sprice)
        $pprice = floatval($validated['pprice'] ?? 0);
        $sprice = floatval($validated['sprice'] ?? 0);
        $validated['discount'] = ($pprice > 0 && $sprice >= 0 && $sprice < $pprice)
            ? (int) round((($pprice - $sprice) / $pprice) * 100)
            : 0;
        $validated['tax_percentage'] = floatval($request->input('tax_percentage', 0));
        $validated['hsn_code'] = $request->input('hsn_code') ?: null;
        $validated['prel'] = $request->input('prel', '');
        $validated['brand_id'] = $request->input('brand_id') ?: null;
        $validated['is_weight_based'] = $isWeightBased ? 1 : 0;
        $validated['weight_unit'] = $isWeightBased ? $request->input('weight_unit') : null;
        $validated['price_per_unit'] = $isWeightBased ? floatval($request->input('price_per_unit', 0)) : null;
        $validated['min_order_qty'] = array_key_exists('min_order_qty', $validated) && ! empty($validated['min_order_qty'])
            ? (int) $validated['min_order_qty'] : null;
        $validated['max_order_qty'] = array_key_exists('max_order_qty', $validated) && ! empty($validated['max_order_qty'])
            ? (int) $validated['max_order_qty'] : null;
        if ($validated['min_order_qty'] && $validated['max_order_qty'] && $validated['max_order_qty'] < $validated['min_order_qty']) {
            return response()->json([
                'type' => 'error',
                'message' => 'Max order qty must be greater than or equal to min order qty.',
            ], 422);
        }

        unset($validated['images'], $validated['deleted_images'], $validated['ai_image_url'], $validated['features']);

        DB::table('product')->where('store_id', $this->storeId())->where('id', $id)->update($validated);

        return response()->json([
            'type' => 'success',
            'message' => 'Product updated successfully!',
            'data' => DB::table('product')->where('id', $id)->first(),
        ]);
    }

    public function destroy(int $id): JsonResponse
    {
        if (! DB::table('product')->where('store_id', $this->storeId())->where('id', $id)->exists()) {
            return response()->json(['type' => 'error', 'message' => 'Product not found'], 404);
        }

        DB::table('product_images')->where('product_id', $id)->delete();
        DB::table('product')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return response()->json(['type' => 'success', 'message' => 'Product deleted successfully!']);
    }

    public function images(int $id): JsonResponse
    {
        $images = DB::table('product_images')
            ->where('product_id', $id)
            ->orderBy('sort_order')
            ->get();

        return response()->json($images);
    }

    public function features(int $id): JsonResponse
    {
        $features = DB::table('product_features')
            ->where('product_id', $id)
            ->orderBy('sort_order')
            ->get();

        return response()->json($features);
    }

    // ── Private helpers ────────────────────────────────────────────────────────

    private function saveGalleryFiles(Request $request, int $productId, int $startIndex): void
    {
        if (! $request->hasFile('images')) {
            return;
        }

        foreach ($request->file('images') as $i => $image) {
            $path = $image->store('products', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $url = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($path, '/');

            DB::table('product_images')->insert([
                'product_id' => $productId,
                'image_path' => $url,
                'sort_order' => $startIndex + $i,
                'is_primary' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    private function saveGalleryUrls(Request $request, int $productId, int $startIndex): void
    {
        $raw = $request->input('gallery_image_urls');
        if (! $raw) {
            return;
        }

        $urls = json_decode($raw, true);
        if (! is_array($urls)) {
            return;
        }

        foreach ($urls as $i => $url) {
            DB::table('product_images')->insert([
                'product_id' => $productId,
                'image_path' => $url,
                'sort_order' => $startIndex + $i,
                'is_primary' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    private function saveFeatures(Request $request, int $productId): void
    {
        $raw = $request->input('features');
        if (! $raw) {
            return;
        }

        $features = json_decode($raw, true);
        if (! is_array($features)) {
            return;
        }

        foreach ($features as $feature) {
            if (! empty($feature['feature_name']) && ! empty($feature['feature_value'])) {
                DB::table('product_features')->insert([
                    'product_id'    => $productId,
                    'section'       => $feature['section'] ?? null,
                    'feature_name'  => $feature['feature_name'],
                    'feature_value' => $feature['feature_value'],
                    'sort_order'    => $feature['sort_order'] ?? 0,
                    'created_at'    => now(),
                    'updated_at'    => now(),
                ]);
            }
        }
    }

    /**
     * Lightweight product search used by the purchase form autocomplete.
     */
    public function searchForPurchase(Request $request): JsonResponse
    {
        $q = trim($request->query('q', ''));

        if (strlen($q) < 2) {
            return response()->json([]);
        }

        $products = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->where(function ($query) use ($q) {
                $query->where('pname', 'like', "%{$q}%")
                    ->orWhere('Barcode', 'like', "%{$q}%");
            })
            ->select(
                'id', 'pname as name', 'Barcode as barcode', 'unit', 'sprice', 'stock',
                'is_weight_based', 'weight_unit', 'price_per_unit',
                DB::raw('EXISTS(SELECT 1 FROM product_variants WHERE product_variants.product_id = product.id AND product_variants.status = 1) AS has_variants')
            )
            ->orderBy('pname')
            ->limit(15)
            ->get();

        return response()->json($products);
    }

    public function variantsForPurchase(int $id): JsonResponse
    {
        $rows = DB::table('product_variants as pv')
            ->leftJoin('product_variant_attributes as pva', 'pv.id', '=', 'pva.variant_id')
            ->leftJoin('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
            ->leftJoin('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
            ->where('pv.product_id', $id)
            ->where('pv.status', 1)
            ->orderBy('pv.id')
            ->get(['pv.id', 'pv.sku', 'pv.price', 'pv.sale_price', 'pv.stock', 'pav.value as attr_val', 'pa.name as attr_name']);

        $map = [];
        foreach ($rows as $row) {
            $vid = $row->id;
            if (! isset($map[$vid])) {
                $map[$vid] = [
                    'id' => $vid,
                    'sku' => $row->sku,
                    'price' => (float) $row->price,
                    'sale_price' => $row->sale_price !== null ? (float) $row->sale_price : null,
                    'stock' => (int) $row->stock,
                    'attrs' => [],
                ];
            }
            if ($row->attr_name && $row->attr_val) {
                $map[$vid]['attrs'][] = "{$row->attr_name}: {$row->attr_val}";
            }
        }

        $result = array_values(array_map(function ($v) {
            $v['label'] = implode(' / ', $v['attrs']) ?: 'Default';
            unset($v['attrs']);

            return $v;
        }, $map));

        return response()->json($result);
    }

    public function storeQuick(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pname' => 'required|string|max:500',
            'Barcode' => 'nullable|string|max:255|unique:product,Barcode',
            'unit' => 'nullable|string|max:20',
            'cid' => 'nullable|integer',
            'pprice' => 'nullable|numeric|min:0',
            'sprice' => 'nullable|numeric|min:0',
            'stock' => 'nullable|integer|min:0',
            'tax_percentage' => 'nullable|numeric|min:0|max:100',
        ]);

        if (empty($data['Barcode'])) {
            $data['Barcode'] = 'WB-'.strtoupper(substr(md5(uniqid(rand(), true)), 0, 10));
        }

        $productId = DB::table('product')->insertGetId([
            'store_id' => $this->storeId(),
            'pname' => $data['pname'],
            'sname' => $data['pname'],
            'cid' => $data['cid'] ?? 0,
            'sid' => 0,
            'psdesc' => '',
            'pgms' => 0,
            'unit' => $data['unit'] ?? 'pcs',
            'pprice' => $data['pprice'] ?? 0,
            'sprice' => $data['sprice'] ?? 0,
            'stock' => $data['stock'] ?? 0,
            'pimg' => '',
            'status' => 1,
            'discount' => 0,
            'tax_percentage' => $data['tax_percentage'] ?? 0,
            'Barcode' => $data['Barcode'],
            'date' => now(),
        ]);

        $product = DB::table('product')->where('id', $productId)->first();

        return response()->json([
            'id' => $product->id,
            'name' => $product->pname,
            'barcode' => $product->Barcode,
            'unit' => $product->unit,
            'sprice' => $product->sprice,
            'stock' => $product->stock,
            'is_weight_based' => 0,
            'weight_unit' => null,
            'price_per_unit' => null,
        ], 201);
    }

    /**
     * Show the bulk-add spreadsheet page.
     */
    public function bulkAdd(): Response
    {
        $categories = DB::table('category')->orderBy('catname')->get();
        $subcategories = DB::table('subcategory')->orderBy('name')->get();
        $gstRates = DB::table('gst_rates')->where('is_active', true)->orderBy('rate')->get(['id', 'name', 'rate']);

        return Inertia::render('Admin/Products/BulkAdd', compact('categories', 'subcategories', 'gstRates'));
    }

    /**
     * Process bulk product creation (no images — text fields only).
     */
    public function bulkStore(Request $request): JsonResponse
    {
        $request->validate([
            'rows' => 'required|array|min:1|max:200',
            'rows.*.pname' => 'required|string|max:500',
            'rows.*.sname' => 'nullable|string|max:500',
            'rows.*.cid' => 'required|integer|exists:category,id',
            'rows.*.sid' => 'nullable|integer|exists:subcategory,id',
            'rows.*.psdesc' => 'nullable|string',
            'rows.*.pprice' => 'nullable|numeric|min:0',
            'rows.*.sprice' => 'nullable|numeric|min:0',
            'rows.*.stock' => 'nullable|integer|min:0',
            'rows.*.unit' => 'nullable|string|max:20',
            'rows.*.pgms' => 'nullable|integer|min:0',
            'rows.*.discount' => 'nullable|integer|min:0|max:100',
            'rows.*.tax_percentage' => 'nullable|numeric|min:0|max:100',
            'rows.*.Barcode' => 'nullable|string|max:255',
            'rows.*.sku' => 'nullable|string|max:100',
            'rows.*.status' => 'nullable|in:0,1',
        ]);

        $inserted = 0;
        $failed = [];
        $insertedProducts = [];

        foreach ($request->input('rows') as $index => $row) {
            try {
                $barcode = ! empty($row['Barcode'])
                    ? $row['Barcode']
                    : 'WB-'.strtoupper(substr(md5(uniqid(rand(), true)), 0, 10));

                // Skip if barcode already exists
                if (DB::table('product')->where('Barcode', $barcode)->exists()) {
                    $failed[] = ['row' => $index + 1, 'reason' => "Barcode '{$barcode}' already exists"];

                    continue;
                }

                if (! empty($row['sku']) && DB::table('product')->where('sku', $row['sku'])->exists()) {
                    $failed[] = ['row' => $index + 1, 'reason' => "SKU '{$row['sku']}' already exists"];

                    continue;
                }

                $productId = DB::table('product')->insertGetId([
                    'pname' => $row['pname'],
                    'sname' => $row['sname'] ?? $row['pname'],
                    'cid' => $row['cid'],
                    'sid' => $row['sid'] ?? 0,
                    'psdesc' => $row['psdesc'] ?? '',
                    'pprice' => floatval($row['pprice'] ?? 0),
                    'sprice' => floatval($row['sprice'] ?? 0),
                    'stock' => intval($row['stock'] ?? 0),
                    'unit' => $row['unit'] ?? 'pcs',
                    'pgms' => intval($row['pgms'] ?? 0),
                    'discount' => intval($row['discount'] ?? 0),
                    'tax_percentage' => floatval($row['tax_percentage'] ?? 0),
                    'Barcode' => $barcode,
                    'sku' => $row['sku'] ?? null,
                    'status' => intval($row['status'] ?? 1),
                    'pimg' => '',
                    'prel' => '',
                    'featured' => 0,
                    'date' => now(),
                ]);

                $insertedProducts[] = ['id' => $productId, 'pname' => $row['pname']];
                $inserted++;
            } catch (\Exception $e) {
                $failed[] = ['row' => $index + 1, 'reason' => $e->getMessage()];
            }
        }

        return response()->json([
            'type' => $inserted > 0 ? 'success' : 'error',
            'message' => "{$inserted} product(s) added successfully.".(count($failed) ? ' '.count($failed).' row(s) failed.' : ''),
            'inserted' => $inserted,
            'failed' => $failed,
            'inserted_products' => $insertedProducts,
        ]);
    }
}
