<?php

namespace App\Http\Controllers;

use App\Services\AiSearchService;
use App\Services\ProductViewTracker;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Session;
use Inertia\Inertia;

use App\Concerns\ResolvesActiveLayout;

class ProductController extends Controller
{
    use ResolvesActiveLayout;
    public function __construct(private readonly AiSearchService $aiSearch) {}

    public function index(Request $request)
    {
        $query = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('status', 1);

        // AI-powered search filter
        if ($request->filled('search')) {
            $search = trim($request->search);
            $aiIds  = $this->aiSearch->resolveIds($search);

            if (! empty($aiIds)) {
                // Preserve AI relevance order via FIELD()
                $placeholders = implode(',', $aiIds);
                $query->whereIn('id', $aiIds)
                      ->orderByRaw("FIELD(id, {$placeholders})");
            } else {
                // Nothing matched — return empty set
                $query->whereRaw('0 = 1');
            }
        }

        // Category filter
        if ($request->filled('category')) {
            $query->where('cid', $request->category);
        }

        // Subcategory filter
        if ($request->filled('subcategory')) {
            $query->where('sid', $request->subcategory);
        }

        // Price range filter
        if ($request->filled('min_price')) {
            $query->where('sprice', '>=', $request->min_price);
        }
        if ($request->filled('max_price')) {
            $query->where('sprice', '<=', $request->max_price);
        }

        // Sorting — skip default when search is active (AI relevance order takes precedence)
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
                if (! $request->filled('search')) {
                    $query->orderBy('id', 'desc');
                }
        }

        $products = $query->paginate(20);

        // Fetch categories and subcategories for filters
        $categories = DB::table('category')
            ->where('store_id', $this->storeId())
            ->orderBy('catname')
            ->get();

        $subcategories = DB::table('subcategory')
            ->where('store_id', $this->storeId())
            ->orderBy('name')
            ->get();

        $wishlistIds = Auth::check()
            ? DB::table('wishlists')->where('user_id', Auth::id())->pluck('product_id')->toArray()
            : [];

        return Inertia::render("layouts/{$this->activeLayout()}/Products/Index", [
            'products' => $products,
            'categories' => $categories,
            'subcategories' => $subcategories,
            'wishlistIds' => $wishlistIds,
            'filters' => [
                'search' => $request->search,
                'category' => $request->category,
                'subcategory' => $request->subcategory,
                'sort' => $request->sort,
                'min_price' => $request->min_price,
                'max_price' => $request->max_price,
            ],
            'cartCount' => count(Session::get('cart', [])),
        ]);
    }

    public function show(Request $request, $id)
    {
        // Fetch product details
        $product = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('id', $id)
            ->where('status', 1)
            ->first();

        if (!$product) {
            abort(404, 'Product not found');
        }

        // Track product view
        ProductViewTracker::track($id, $request);

        // Fetch gallery images
        $galleryImages = DB::table('product_images')
            ->where('product_id', $id)
            ->orderBy('sort_order')
            ->get();

        // Fetch product features
        $productFeatures = DB::table('product_features')
            ->where('product_id', $id)
            ->orderBy('sort_order')
            ->get();

        // Fetch product variants with attribute values and images
        $variants = \App\Models\ProductVariant::with(['attributeValues.attribute', 'images'])
            ->where('product_id', $id)
            ->where('status', 1)
            ->orderBy('id')
            ->get();

        // Fetch category name
        $category = DB::table('category')
            ->where('id', $product->cid)
            ->first();

        // Fetch subcategory name
        $subcategory = DB::table('subcategory')
            ->where('id', $product->sid)
            ->first();

        // Fetch related products (same subcategory)
        $relatedProducts = DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('status', 1)
            ->where('sid', $product->sid)
            ->where('id', '!=', $id)
            ->limit(4)
            ->get();

        $isWishlisted = Auth::check()
            ? DB::table('wishlists')
                ->where('user_id', Auth::id())
                ->where('product_id', $product->id)
                ->exists()
            : false;

        // Load approved reviews
        $reviews = DB::table('product_reviews')
            ->join('users', 'product_reviews.user_id', '=', 'users.id')
            ->where('product_reviews.product_id', $id)
            ->where('product_reviews.status', 'approved')
            ->select(
                'product_reviews.id',
                'product_reviews.rating',
                'product_reviews.review',
                'product_reviews.verified_purchase',
                'product_reviews.created_at',
                'users.name as user_name'
            )
            ->orderByDesc('product_reviews.created_at')
            ->limit(20)
            ->get();

        $reviewSummary = DB::table('product_reviews')
            ->where('product_id', $id)
            ->where('status', 'approved')
            ->selectRaw('COUNT(*) as total, AVG(rating) as avg_rating')
            ->first();

        $userReviewed = Auth::check()
            ? DB::table('product_reviews')
                ->where('product_id', $id)
                ->where('user_id', Auth::id())
                ->exists()
            : false;

        return Inertia::render("layouts/{$this->activeLayout()}/Product/Show", [
            'product'        => $product,
            'category'       => $category,
            'subcategory'    => $subcategory,
            'relatedProducts' => $relatedProducts,
            'galleryImages'  => $galleryImages,
            'productFeatures' => $productFeatures,
            'variants'       => $variants,
            'isWishlisted'   => $isWishlisted,
            'cartCount'      => count(Session::get('cart', [])),
            'reviews'        => $reviews,
            'reviewSummary'  => [
                'total'      => (int) ($reviewSummary->total ?? 0),
                'avg_rating' => round((float) ($reviewSummary->avg_rating ?? 0), 1),
            ],
            'userReviewed'   => $userReviewed,
        ]);
    }
}
