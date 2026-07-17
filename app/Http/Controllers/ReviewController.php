<?php

namespace App\Http\Controllers;

use App\Models\ProductReview;
use App\Services\LoyaltyService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    /**
     * Submit a product review (web, authenticated users only).
     */
    public function store(Request $request, int $productId)
    {
        if (! Auth::check()) {
            return response()->json(['type' => 'error', 'message' => 'Please log in to submit a review.'], 401);
        }

        $validated = $request->validate([
            'rating' => 'required|integer|min:1|max:5',
            'review' => 'nullable|string|max:1000',
        ]);

        // One review per user per product
        $exists = ProductReview::where('product_id', $productId)
            ->where('user_id', Auth::id())
            ->exists();

        if ($exists) {
            return response()->json(['type' => 'error', 'message' => 'You have already reviewed this product.'], 422);
        }

        // Check if it's a verified purchase
        $verifiedPurchase = DB::table('online_order_items')
            ->join('online_orders', 'online_order_items.online_order_id', '=', 'online_orders.id')
            ->where('online_orders.store_id', $this->storeId())
            ->where('online_orders.user_id', Auth::id())
            ->where('online_order_items.product_id', $productId)
            ->whereIn('online_orders.status', ['DELIVERED', 'COMPLETED'])
            ->exists();

        $review = ProductReview::create([
            'product_id'        => $productId,
            'user_id'           => Auth::id(),
            'rating'            => $validated['rating'],
            'review'            => $validated['review'] ?? null,
            'status'            => 'pending',
            'verified_purchase' => $verifiedPurchase,
        ]);

        // Bonus loyalty points for submitting a review
        try {
            $bonusPoints = (int) (DB::table('loyalty_rules')
                ->where('store_id', $this->storeId())
                ->where('type', 'review_earn')
                ->value('points_value') ?? 0);
            if ($bonusPoints > 0) {
                app(LoyaltyService::class)->earn(
                    userId: Auth::id(),
                    points: $bonusPoints,
                    referenceType: 'product_review',
                    referenceId: $review->id,
                    event: 'review',
                    notes: 'Bonus points for writing a product review'
                );
            }
        } catch (\Exception $e) { /* non-blocking */ }

        return response()->json([
            'type'    => 'success',
            'message' => 'Thank you! Your review has been submitted and will appear after approval.',
        ]);
    }

    /**
     * List approved reviews for a product (paginated).
     */
    public function index(int $productId)
    {
        $reviews = DB::table('product_reviews')
            ->join('users', 'product_reviews.user_id', '=', 'users.id')
            ->where('product_reviews.product_id', $productId)
            ->where('product_reviews.status', 'approved')
            ->select(
                'product_reviews.id',
                'product_reviews.rating',
                'product_reviews.review',
                'product_reviews.verified_purchase',
                'product_reviews.created_at',
                'users.name as user_name',
            )
            ->orderByDesc('product_reviews.created_at')
            ->paginate(10);

        $summary = DB::table('product_reviews')
            ->where('product_id', $productId)
            ->where('status', 'approved')
            ->selectRaw('COUNT(*) as total, AVG(rating) as avg_rating,
                SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as five_star,
                SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) as four_star,
                SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as three_star,
                SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) as two_star,
                SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) as one_star')
            ->first();

        return response()->json([
            'reviews' => $reviews,
            'summary' => [
                'total'      => (int) ($summary->total ?? 0),
                'avg_rating' => round((float) ($summary->avg_rating ?? 0), 1),
                'five_star'  => (int) ($summary->five_star ?? 0),
                'four_star'  => (int) ($summary->four_star ?? 0),
                'three_star' => (int) ($summary->three_star ?? 0),
                'two_star'   => (int) ($summary->two_star ?? 0),
                'one_star'   => (int) ($summary->one_star ?? 0),
            ],
            'user_reviewed' => Auth::check()
                ? ProductReview::where('product_id', $productId)->where('user_id', Auth::id())->exists()
                : false,
        ]);
    }
}
