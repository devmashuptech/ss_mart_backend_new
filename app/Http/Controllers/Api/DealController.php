<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\DealService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DealController extends Controller
{
    /**
     * Get all active deals with their products (for the app's deals page & home section).
     */
    public function index(Request $request)
    {
        try {
            $deals = DealService::getActiveDeals();

            return response()->json([
                'success' => true,
                'data' => $deals->values(),
                'total' => $deals->count(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch deals',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get a single deal with its full product list.
     */
    public function show(Request $request, $id)
    {
        try {
            $now = now();

            $deal = DB::table('deals')
                ->where('id', $id)
                ->where('is_active', true)
                ->where(function ($q) use ($now) {
                    $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now);
                })
                ->where(function ($q) use ($now) {
                    $q->whereNull('ends_at')->orWhere('ends_at', '>', $now);
                })
                ->first();

            if (! $deal) {
                return response()->json(['success' => false, 'message' => 'Deal not found'], 404);
            }

            $deal->image_url = $deal->image;

            // Attach product IDs & category IDs
            $deal->product_ids = DB::table('deal_products')->where('deal_id', $id)->pluck('product_id');
            $deal->category_ids = DB::table('deal_categories')->where('deal_id', $id)->pluck('category_id');

            // Collect all products that belong to this deal
            $productsQuery = DB::table('product')->where('status', 1);

            if ($deal->scope === 'product' || $deal->scope === 'bundle') {
                $productsQuery->whereIn('id', $deal->product_ids);
            } elseif ($deal->scope === 'category') {
                $productsQuery->whereIn('cid', $deal->category_ids);
            }

            $products = $productsQuery->paginate($request->get('per_page', 20));

            // Bulk-load variants for all products in this deal page
            $productIds = $products->pluck('id')->all();
            $variantsMap = [];
            if (! empty($productIds)) {
                $vRows = DB::table('product_variants as pv')
                    ->leftJoin('product_variant_attributes as pva', 'pv.id', '=', 'pva.variant_id')
                    ->leftJoin('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
                    ->leftJoin('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
                    ->whereIn('pv.product_id', $productIds)
                    ->where('pv.status', 1)
                    ->orderBy('pv.product_id')->orderBy('pv.id')
                    ->get([
                        'pv.id as variant_id', 'pv.product_id', 'pv.sku', 'pv.price', 'pv.sale_price',
                        'pv.stock', 'pv.image', 'pv.status',
                        'pav.id as av_id', 'pav.value as av_value', 'pav.color_code',
                        'pa.id as attr_id', 'pa.name as attr_name', 'pa.type as attr_type',
                    ]);
                foreach ($vRows as $vr) {
                    if (! isset($variantsMap[$vr->product_id][$vr->variant_id])) {
                        $variantsMap[$vr->product_id][$vr->variant_id] = [
                            'id' => $vr->variant_id, 'product_id' => $vr->product_id,
                            'sku' => $vr->sku, 'price' => (float) $vr->price,
                            'sale_price' => $vr->sale_price !== null ? (float) $vr->sale_price : null,
                            'stock' => (int) $vr->stock,
                            'image' => $vr->image ? url($vr->image) : null,
                            'status' => (int) $vr->status,
                            'attribute_values' => [],
                        ];
                    }
                    if ($vr->av_id !== null) {
                        $variantsMap[$vr->product_id][$vr->variant_id]['attribute_values'][] = [
                            'id' => $vr->av_id, 'value' => $vr->av_value, 'color_code' => $vr->color_code,
                            'attribute' => ['id' => $vr->attr_id, 'name' => $vr->attr_name, 'type' => $vr->attr_type],
                        ];
                    }
                }
                $variantsMap = array_map(fn ($v) => array_values($v), $variantsMap);
            }

            $deal->products = $products->map(function ($p) use ($deal, $variantsMap) {
                $augmented = DealService::augmentDeal($deal, floatval($p->sprice));

                return [
                    'id'              => $p->id,
                    'name'            => $p->pname,
                    'short_name'      => $p->sname,
                    'weight'          => $p->pgms,
                    'unit'            => $p->unit,
                    'image'           => url($p->pimg),
                    'selling_price'   => (float) $p->sprice,
                    'original_price'  => (float) $p->pprice,
                    'discount'        => (int) $p->discount,
                    'stock'           => (int) $p->stock,
                    'is_weight_based' => (bool) $p->is_weight_based,
                    'weight_unit'     => $p->weight_unit,
                    'price_per_unit'  => $p->price_per_unit !== null ? (float) $p->price_per_unit : null,
                    'deal_price'      => (float) $augmented->deal_price,
                    'variants'        => $variantsMap[$p->id] ?? [],
                ];
            });

            $deal->pagination = [
                'current_page' => $products->currentPage(),
                'last_page' => $products->lastPage(),
                'total' => $products->total(),
                'per_page' => $products->perPage(),
            ];

            return response()->json(['success' => true, 'data' => $deal]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch deal',
                'error' => $e->getMessage(),
            ], 500);
        }
    }
}
