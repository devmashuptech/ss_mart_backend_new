<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DealService;
use Illuminate\Support\Facades\DB;

class HomeController extends Controller
{
    /**
     * Get home page data for mobile app
     */
    public function index()
    {
        try {
            $storeId = $this->storeId();

            // Fetch active banners
            $banners = DB::table('banners')
                ->where('store_id', $storeId)
                ->where('status', 1)
                ->orderBy('id', 'desc')
                ->limit(5)
                ->get()
                ->map(function ($banner) {
                    return [
                        'id' => $banner->id,
                        'image' => url($banner->image),
                        'title' => $banner->title,
                        'link' => $banner->link,
                    ];
                });

            // Fetch active categories
            $categories = DB::table('category')
                ->where('store_id', $storeId)
                ->orderBy('catname')
                ->get()
                ->map(function ($category) {
                    return [
                        'id' => $category->id,
                        'name' => $category->catname,
                        'image' => url($category->catimg),
                    ];
                });

            // Fetch featured products (manually marked as featured)
            $featuredRaw = DB::table('product')
                ->where('store_id', $storeId)
                ->where('status', 1)
                ->where('featured', 1)
                ->orderBy('id', 'desc')
                ->limit(10)
                ->get();
            $featuredVariantsMap = $this->getVariantsMap($featuredRaw->pluck('id')->all());
            $featuredProducts = $featuredRaw->map(fn ($p) => $this->formatProduct($p, $featuredVariantsMap));

            // Fetch popular products (by popularity score)
            $popularRaw = DB::table('product')
                ->where('store_id', $storeId)
                ->where('status', 1)
                ->where('popularity_score', '>', 0)
                ->orderBy('popularity_score', 'desc')
                ->orderBy('id', 'desc')
                ->limit(10)
                ->get();
            $popularVariantsMap = $this->getVariantsMap($popularRaw->pluck('id')->all());
            $popularProducts = $popularRaw->map(fn ($p) => $this->formatProduct($p, $popularVariantsMap));

            // Fetch active deals (with product previews)
            $deals = DealService::getActiveDeals()->values();

            return response()->json([
                'success' => true,
                'data' => [
                    'banners' => $banners,
                    'categories' => $categories,
                    'featured_products' => $featuredProducts,
                    'popular_products' => $popularProducts,
                    'deals' => $deals,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch home page data',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Format product data for API response
     */
    private function formatProduct($product, array $variantsMap = [])
    {
        return [
            'id' => $product->id,
            'name' => $product->pname,
            'short_name' => $product->sname,
            'description' => $product->psdesc,
            'weight' => $product->pgms,
            'unit' => $product->unit,
            'gst' => (float) $product->tax_percentage,
            'original_price' => (float) $product->pprice,
            'selling_price' => (float) $product->sprice,
            'discount' => (int) $product->discount,
            'stock' => (int) $product->stock,
            'image' => url($product->pimg),
            'is_featured' => (bool) $product->featured,
            'is_weight_based' => (bool) $product->is_weight_based,
            'weight_unit' => $product->weight_unit,
            'price_per_unit' => $product->price_per_unit !== null ? (float) $product->price_per_unit : null,
            'category_id' => $product->cid,
            'subcategory_id' => $product->sid,
            'barcode' => $product->Barcode,
            'variants' => $variantsMap[$product->id] ?? [],
        ];
    }

    /**
     * Bulk-load variants (with attribute values) for a set of product IDs.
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
}
