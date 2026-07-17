<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ProductReview;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class ReviewController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $this->storeId();

        $query = DB::table('product_reviews')
            ->join('users', 'product_reviews.user_id', '=', 'users.id')
            ->join('product', 'product_reviews.product_id', '=', 'product.id')
            ->select(
                'product_reviews.*',
                'users.name as user_name',
                'users.phone as user_phone',
                'product.pname as product_name',
                'product.pimg as product_image',
            )
            ->where('product.store_id', $storeId)
            ->when($request->filled('status'), fn ($q) => $q->where('product_reviews.status', $request->status))
            ->when($request->filled('rating'), fn ($q) => $q->where('product_reviews.rating', $request->rating))
            ->when($request->filled('search'), function ($q) use ($request) {
                $s = $request->search;
                $q->where(function ($q2) use ($s) {
                    $q2->where('product.pname', 'like', "%{$s}%")
                       ->orWhere('users.name', 'like', "%{$s}%");
                });
            })
            ->orderByDesc('product_reviews.created_at');

        $reviews = $query->paginate(20);

        $stats = [
            'total'    => DB::table('product_reviews')->join('product', 'product_reviews.product_id', '=', 'product.id')->where('product.store_id', $storeId)->count(),
            'pending'  => DB::table('product_reviews')->join('product', 'product_reviews.product_id', '=', 'product.id')->where('product.store_id', $storeId)->where('product_reviews.status', 'pending')->count(),
            'approved' => DB::table('product_reviews')->join('product', 'product_reviews.product_id', '=', 'product.id')->where('product.store_id', $storeId)->where('product_reviews.status', 'approved')->count(),
            'rejected' => DB::table('product_reviews')->join('product', 'product_reviews.product_id', '=', 'product.id')->where('product.store_id', $storeId)->where('product_reviews.status', 'rejected')->count(),
            'avg_rating' => round((float) DB::table('product_reviews')->join('product', 'product_reviews.product_id', '=', 'product.id')->where('product.store_id', $storeId)->where('product_reviews.status', 'approved')->avg('product_reviews.rating'), 1),
        ];

        return Inertia::render('Admin/Reviews/Index', [
            'reviews' => $reviews,
            'stats'   => $stats,
            'filters' => $request->only(['status', 'rating', 'search']),
        ]);
    }

    public function approve(ProductReview $review)
    {
        $review->update(['status' => 'approved']);
        return response()->json(['type' => 'success', 'message' => 'Review approved.']);
    }

    public function reject(Request $request, ProductReview $review)
    {
        $request->validate(['admin_note' => 'nullable|string|max:500']);
        $review->update(['status' => 'rejected', 'admin_note' => $request->admin_note]);
        return response()->json(['type' => 'success', 'message' => 'Review rejected.']);
    }

    public function destroy(ProductReview $review)
    {
        $review->delete();
        return response()->json(['type' => 'success', 'message' => 'Review deleted.']);
    }
}
