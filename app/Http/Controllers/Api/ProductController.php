<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DealService;
use App\Services\OrderLimitService;
use App\Services\ProductViewTracker;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    /**
     * Get all products with filters
     */
    public function index(Request $request)
    {
        try {
            $query = DB::table('product')
                ->where('status', 1);

            // Search filter
            if ($request->filled('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('pname', 'like', "%{$search}%")
                        ->orWhere('sname', 'like', "%{$search}%");
                });
            }

            // Category filter
            if ($request->filled('category_id')) {
                $query->where('cid', $request->category_id);
            }

            // Subcategory filter
            if ($request->filled('subcategory_id')) {
                $query->where('sid', $request->subcategory_id);
            }

            // Price range filter
            if ($request->filled('min_price')) {
                $query->where('sprice', '>=', $request->min_price);
            }
            if ($request->filled('max_price')) {
                $query->where('sprice', '<=', $request->max_price);
            }

            // Sorting
            switch ($request->get('sort')) {
                case 'price_low':
                    $query->orderBy('sprice', 'asc');
                    break;
                case 'price_high':
                    $query->orderBy('sprice', 'desc');
                    break;
                case 'name_asc':
                    $query->orderBy('pname', 'asc');
                    break;
                case 'name_desc':
                    $query->orderBy('pname', 'desc');
                    break;
                case 'popular':
                    $query->orderBy('popularity_score', 'desc');
                    break;
                case 'discount':
                    $query->orderByRaw('(pprice - sprice) desc');
                    break;
                default:
                    $query->orderBy('id', 'desc');
            }

            $perPage = $request->get('per_page', 20);
            $products = $query->paginate($perPage);
            $productIds = $products->getCollection()->pluck('id')->all();
            $wishlistMap = $this->getWishlistMap($productIds);
            $dealMap = DealService::getDealMapForProducts($products->getCollection()->all());
            $variantsMap = $this->getVariantsMap($productIds);

            return response()->json([
                'success' => true,
                'data' => [
                    'products' => $products->map(function ($product) use ($wishlistMap, $dealMap, $variantsMap) {
                        return $this->formatProduct($product, false, $wishlistMap[$product->id] ?? false, $dealMap[$product->id] ?? null, $variantsMap);
                    }),
                    'pagination' => [
                        'current_page' => $products->currentPage(),
                        'last_page' => $products->lastPage(),
                        'per_page' => $products->perPage(),
                        'total' => $products->total(),
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch products',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get single product details
     */
    public function show(Request $request, $id)
    {
        try {
            $product = DB::table('product')
                ->where('id', $id)
                ->where('status', 1)
                ->first();

            if (! $product) {
                return response()->json([
                    'success' => false,
                    'message' => 'Product not found',
                ], 404);
            }

            // Track product view
            ProductViewTracker::track($id, $request);

            // Fetch gallery images
            $galleryImages = DB::table('product_images')
                ->where('product_id', $id)
                ->orderBy('sort_order')
                ->get()
                ->map(function ($image) {
                    return [
                        'id' => $image->id,
                        'image' => url($image->image_path),
                        'sort_order' => $image->sort_order,
                    ];
                });

            // Fetch product features
            $productFeatures = DB::table('product_features')
                ->where('product_id', $id)
                ->orderBy('sort_order')
                ->get()
                ->map(function ($feature) {
                    return [
                        'id' => $feature->id,
                        'name' => $feature->feature_name,
                        'value' => $feature->feature_value,
                    ];
                });

            // Fetch category
            $category = DB::table('category')
                ->where('id', $product->cid)
                ->first();

            // Fetch subcategory
            $subcategory = DB::table('subcategory')
                ->where('id', $product->sid)
                ->first();

            $wishlistMap = $this->getWishlistMap(array_merge([$product->id], DB::table('product')
                ->where('status', 1)
                ->where('sid', $product->sid)
                ->where('id', '!=', $id)
                ->limit(4)
                ->pluck('id')
                ->all()));

            // Fetch related products (same subcategory)
            $relatedProducts = DB::table('product')
                ->where('status', 1)
                ->where('sid', $product->sid)
                ->where('id', '!=', $id)
                ->limit(4)
                ->get()
                ->map(function ($product) use ($wishlistMap) {
                    return $this->formatProduct($product, false, $wishlistMap[$product->id] ?? false);
                });

            $isWishlisted = $wishlistMap[$product->id] ?? false;
            $deal = DealService::getDealForProduct($product);

            // Fetch variants with their attribute values
            $variants = DB::table('product_variants')
                ->where('product_id', $id)
                ->where('status', 1)
                ->orderBy('id')
                ->get()
                ->map(function ($variant) {
                    $attributeValues = DB::table('product_variant_attributes as pva')
                        ->join('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
                        ->join('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
                        ->where('pva.variant_id', $variant->id)
                        ->select('pav.id', 'pav.value', 'pav.color_code', 'pa.id as attribute_id', 'pa.name as attribute_name', 'pa.type as attribute_type')
                        ->get()
                        ->map(function ($av) {
                            return [
                                'id' => $av->id,
                                'value' => $av->value,
                                'color_code' => $av->color_code,
                                'attribute' => [
                                    'id' => $av->attribute_id,
                                    'name' => $av->attribute_name,
                                    'type' => $av->attribute_type,
                                ],
                            ];
                        });

                    return [
                        'id' => $variant->id,
                        'product_id' => $variant->product_id,
                        'sku' => $variant->sku,
                        'price' => (float) $variant->price,
                        'sale_price' => $variant->sale_price !== null ? (float) $variant->sale_price : null,
                        'stock' => (int) $variant->stock,
                        'image' => $variant->image ? url($variant->image) : null,
                        'status' => (int) $variant->status,
                        'attribute_values' => $attributeValues,
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => [
                    'product' => $this->formatProduct($product, false, $isWishlisted, $deal),
                    'variants' => $variants,
                    'gallery_images' => $galleryImages,
                    'features' => $productFeatures,
                    'category' => $category ? [
                        'id' => $category->id,
                        'name' => $category->catname,
                    ] : null,
                    'subcategory' => $subcategory ? [
                        'id' => $subcategory->id,
                        'name' => $subcategory->name,
                    ] : null,
                    'related_products' => $relatedProducts,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch product details',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Format product data for API response
     */
    private function formatProduct($product, $includeFeatures = false, $isWishlisted = false, $deal = null, array $variantsMap = [])
    {
        $formattedProduct = [
            'id' => $product->id,
            'name' => $product->pname,
            'short_name' => $product->sname,
            'description' => $product->psdesc,
            'weight' => $product->pgms,
            'unit' => $product->unit,
            'gst' => (float) $product->tax_percentage,
            'gst_amount' => $product->tax_percentage > 0
                ? round((float) $product->sprice * (float) $product->tax_percentage / (100 + (float) $product->tax_percentage), 2)
                : 0.0,
            'original_price' => (float) $product->pprice,
            'selling_price' => (float) $product->sprice,
            'discount' => (int) $product->discount,
            'stock' => (int) $product->stock,
            'min_order_qty' => OrderLimitService::effectiveMinQty($product),
            'max_order_qty' => OrderLimitService::effectiveMaxQty($product),
            'image' => url($product->pimg),
            'is_featured' => (bool) $product->featured,
            'is_weight_based' => (bool) $product->is_weight_based,
            'weight_unit' => $product->weight_unit,
            'price_per_unit' => $product->price_per_unit !== null ? (float) $product->price_per_unit : null,
            'category_id' => $product->cid,
            'subcategory_id' => $product->sid,
            'barcode' => $product->Barcode,
            'is_wishlisted' => (bool) $isWishlisted,
            'deal' => $deal ? [
                'id' => $deal->id,
                'title' => $deal->title,
                'badge_label' => $deal->badge_label,
                'bg_color' => $deal->bg_color,
                'type' => $deal->type,
                'value' => (float) $deal->value,
                'buy_qty' => (int) $deal->buy_qty,
                'get_qty' => (int) $deal->get_qty,
                'deal_price' => (float) $deal->deal_price,
                'original_price' => (float) $deal->original_price,
                'image_url' => $deal->image_url,
                'ends_at' => $deal->ends_at,
            ] : null,
        ];

        $formattedProduct['variants'] = $variantsMap[$product->id] ?? [];

        // Include features if requested
        if ($includeFeatures) {
            $features = DB::table('product_features')
                ->where('product_id', $product->id)
                ->orderBy('sort_order')
                ->get()
                ->map(function ($feature) {
                    return [
                        'id' => $feature->id,
                        'name' => $feature->feature_name,
                        'value' => $feature->feature_value,
                    ];
                });
            $formattedProduct['features'] = $features->isEmpty() ? [] : $features;
        } else {
            $formattedProduct['features'] = [];
        }

        return $formattedProduct;
    }

    private function getWishlistMap(array $productIds)
    {
        $userId = Auth::guard('sanctum')->id();
        if (! $userId || empty($productIds)) {
            return [];
        }

        return DB::table('wishlists')
            ->where('user_id', $userId)
            ->whereIn('product_id', $productIds)
            ->pluck('product_id')
            ->flip()
            ->all();
    }

    /**
     * Bulk-load variants (with attribute values) for a set of product IDs.
     * Returns an array keyed by product_id, each value is an array of variant objects.
     */
    private function getVariantsMap(array $productIds): array
    {
        if (empty($productIds)) {
            return [];
        }

        $rows = DB::table('product_variants as pv')
            ->leftJoin('product_variant_attributes as pva', 'pv.id', '=', 'pva.variant_id')
            ->leftJoin('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
            ->leftJoin('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
            ->whereIn('pv.product_id', $productIds)
            ->where('pv.status', 1)
            ->orderBy('pv.product_id')
            ->orderBy('pv.id')
            ->get([
                'pv.id as variant_id', 'pv.product_id', 'pv.sku', 'pv.price', 'pv.sale_price',
                'pv.stock', 'pv.image', 'pv.status',
                'pav.id as av_id', 'pav.value as av_value', 'pav.color_code',
                'pa.id as attr_id', 'pa.name as attr_name', 'pa.type as attr_type',
            ]);

        $map = [];
        foreach ($rows as $row) {
            $pid = $row->product_id;
            $vid = $row->variant_id;
            if (! isset($map[$pid][$vid])) {
                $map[$pid][$vid] = [
                    'id' => $vid,
                    'product_id' => $pid,
                    'sku' => $row->sku,
                    'price' => (float) $row->price,
                    'sale_price' => $row->sale_price !== null ? (float) $row->sale_price : null,
                    'stock' => (int) $row->stock,
                    'image' => $row->image ? url($row->image) : null,
                    'status' => (int) $row->status,
                    'attribute_values' => [],
                ];
            }
            if ($row->av_id !== null) {
                $map[$pid][$vid]['attribute_values'][] = [
                    'id' => $row->av_id,
                    'value' => $row->av_value,
                    'color_code' => $row->color_code,
                    'attribute' => [
                        'id' => $row->attr_id,
                        'name' => $row->attr_name,
                        'type' => $row->attr_type,
                    ],
                ];
            }
        }

        return array_map(fn ($variants) => array_values($variants), $map);
    }

    /**
     * Get featured products (products with discounts)
     */
    public function featured(Request $request)
    {
        try {
            $perPage = $request->get('per_page', 10);

            $paginator = DB::table('product')
                ->where('status', 1)
                ->where('featured', 1)
                ->orderBy('id', 'desc')
                ->paginate($perPage);

            $productIds = $paginator->getCollection()->pluck('id')->all();
            $wishlistMap = $this->getWishlistMap($productIds);
            $dealMap = DealService::getDealMapForProducts($paginator->getCollection()->all());
            $variantsMap = $this->getVariantsMap($productIds);

            return response()->json([
                'success' => true,
                'data' => [
                    'products' => $paginator->map(function ($product) use ($wishlistMap, $dealMap, $variantsMap) {
                        return $this->formatProduct($product, false, $wishlistMap[$product->id] ?? false, $dealMap[$product->id] ?? null, $variantsMap);
                    }),
                    'pagination' => [
                        'current_page' => $paginator->currentPage(),
                        'last_page' => $paginator->lastPage(),
                        'per_page' => $paginator->perPage(),
                        'total' => $paginator->total(),
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch featured products',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get popular products (by popularity score)
     */
    public function popular(Request $request)
    {
        try {
            $perPage = $request->get('per_page', 10);

            $paginator = DB::table('product')
                ->where('status', 1)
                ->where('popularity_score', '>', 0)
                ->orderBy('popularity_score', 'desc')
                ->orderBy('id', 'desc')
                ->paginate($perPage);

            $productIds = $paginator->getCollection()->pluck('id')->all();
            $wishlistMap = $this->getWishlistMap($productIds);
            $dealMap = DealService::getDealMapForProducts($paginator->getCollection()->all());
            $variantsMap = $this->getVariantsMap($productIds);

            return response()->json([
                'success' => true,
                'data' => [
                    'products' => $paginator->map(function ($product) use ($wishlistMap, $dealMap, $variantsMap) {
                        return $this->formatProduct($product, false, $wishlistMap[$product->id] ?? false, $dealMap[$product->id] ?? null, $variantsMap);
                    }),
                    'pagination' => [
                        'current_page' => $paginator->currentPage(),
                        'last_page' => $paginator->lastPage(),
                        'per_page' => $paginator->perPage(),
                        'total' => $paginator->total(),
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch popular products',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get all products for POS (no pagination)
     */
    /**
     * Get all products with pagination, filters, and sorting (general-purpose catalog endpoint)
     */
    public function allProducts(Request $request)
    {
        try {
            $query = DB::table('product')
                ->where('status', 1);

            // Search filter
            if ($request->filled('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('pname', 'like', "%{$search}%")
                        ->orWhere('sname', 'like', "%{$search}%")
                        ->orWhere('Barcode', 'like', "%{$search}%");
                });
            }

            // Category filter
            if ($request->filled('category_id')) {
                $query->where('cid', $request->category_id);
            }

            // Subcategory filter
            if ($request->filled('subcategory_id')) {
                $query->where('sid', $request->subcategory_id);
            }

            // Price range filter
            if ($request->filled('min_price')) {
                $query->where('sprice', '>=', $request->min_price);
            }
            if ($request->filled('max_price')) {
                $query->where('sprice', '<=', $request->max_price);
            }

            // In stock filter
            if ($request->filled('in_stock') && $request->in_stock == 'true') {
                $query->where('stock', '>', 0);
            }

            // Featured filter
            if ($request->filled('featured')) {
                $query->where('featured', (int) $request->featured);
            }

            // Sorting
            switch ($request->get('sort')) {
                case 'price_low':
                    $query->orderBy('sprice', 'asc');
                    break;
                case 'price_high':
                    $query->orderBy('sprice', 'desc');
                    break;
                case 'name_asc':
                    $query->orderBy('pname', 'asc');
                    break;
                case 'name_desc':
                    $query->orderBy('pname', 'desc');
                    break;
                case 'popular':
                    $query->orderBy('popularity_score', 'desc');
                    break;
                case 'discount':
                    $query->orderByRaw('(pprice - sprice) desc');
                    break;
                case 'featured':
                    $query->orderBy('featured', 'desc')->orderBy('id', 'desc');
                    break;
                default:
                    $query->orderBy('id', 'desc');
            }

            $perPage = $request->get('per_page', 20);
            $products = $query->paginate($perPage);

            $productIds = $products->getCollection()->pluck('id')->all();
            $wishlistMap = $this->getWishlistMap($productIds);
            $dealMap = DealService::getDealMapForProducts($products->getCollection()->all());
            $variantsMap = $this->getVariantsMap($productIds);

            return response()->json([
                'success' => true,
                'data' => [
                    'products' => $products->map(function ($product) use ($wishlistMap, $dealMap, $variantsMap) {
                        return $this->formatProduct($product, false, $wishlistMap[$product->id] ?? false, $dealMap[$product->id] ?? null, $variantsMap);
                    }),
                    'pagination' => [
                        'current_page' => $products->currentPage(),
                        'last_page'    => $products->lastPage(),
                        'per_page'     => $products->perPage(),
                        'total'        => $products->total(),
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch products',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    public function getAllForPOS(Request $request)
    {
        try {
            $query = DB::table('product')
                ->where('status', 1);

            // Search filter
            if ($request->filled('search')) {
                $search = $request->search;
                $query->where(function ($q) use ($search) {
                    $q->where('pname', 'like', "%{$search}%")
                        ->orWhere('sname', 'like', "%{$search}%")
                        ->orWhere('Barcode', 'like', "%{$search}%");
                });
            }

            // Category filter
            if ($request->filled('category_id')) {
                $query->where('cid', $request->category_id);
            }

            // Subcategory filter
            if ($request->filled('subcategory_id')) {
                $query->where('sid', $request->subcategory_id);
            }

            // In stock filter
            if ($request->filled('in_stock') && $request->in_stock == 'true') {
                $query->where('stock', '>', 0);
            }

            // Sorting
            $query->orderBy('pname', 'asc');

            $products = $query->get();
            $productIds = $products->pluck('id')->all();
            $wishlistMap = $this->getWishlistMap($productIds);
            $variantsMap = $this->getVariantsMap($productIds);
            $products = $products->map(function ($product) use ($wishlistMap, $variantsMap) {
                return $this->formatProduct($product, false, $wishlistMap[$product->id] ?? false, null, $variantsMap);
            });

            return response()->json([
                'success' => true,
                'data' => [
                    'products' => $products,
                    'total' => $products->count(),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch products',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Search products (dedicated search endpoint for mobile app)
     */
    public function search(Request $request)
    {
        try {
            $search = $request->get('q', '');

            if (empty($search)) {
                return response()->json([
                    'success' => true,
                    'data' => [
                        'products' => [],
                        'total' => 0,
                    ],
                    'message' => 'Please provide a search query',
                ]);
            }

            $query = DB::table('product')
                ->where('status', 1)
                ->where(function ($q) use ($search) {
                    $q->where('pname', 'like', "%{$search}%")
                        ->orWhere('sname', 'like', "%{$search}%")
                        ->orWhere('psdesc', 'like', "%{$search}%")
                        ->orWhere('Barcode', 'like', "%{$search}%");
                });

            // Category filter (optional)
            if ($request->filled('category_id')) {
                $query->where('cid', $request->category_id);
            }

            // Limit results
            $limit = $request->get('limit', 50);

            // Sort by relevance (exact matches first, then partial matches)
            $products = $query
                ->orderByRaw('CASE 
                    WHEN pname = ? THEN 1
                    WHEN sname = ? THEN 2
                    WHEN pname LIKE ? THEN 3
                    WHEN sname LIKE ? THEN 4
                    ELSE 5
                END', [$search, $search, "{$search}%", "{$search}%"])
                ->limit($limit)
                ->get();

            $productIds = $products->pluck('id')->all();
            $wishlistMap = $this->getWishlistMap($productIds);
            $dealMap = DealService::getDealMapForProducts($products->all());
            $variantsMap = $this->getVariantsMap($productIds);
            $products = $products->map(function ($product) use ($wishlistMap, $dealMap, $variantsMap) {
                return $this->formatProduct($product, false, $wishlistMap[$product->id] ?? false, $dealMap[$product->id] ?? null, $variantsMap);
            });

            return response()->json([
                'success' => true,
                'data' => [
                    'products' => $products,
                    'total' => $products->count(),
                    'query' => $search,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Search failed',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}
