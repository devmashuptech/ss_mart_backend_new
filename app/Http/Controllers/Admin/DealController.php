<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class DealController extends Controller
{
    public function index()
    {
        $storeId = $this->storeId();
        $deals = DB::table('deals')
            ->where('store_id', $storeId)
            ->orderByDesc('priority')
            ->orderByDesc('created_at')
            ->paginate(20);

        // Attach product/category counts
        foreach ($deals as $deal) {
            $deal->product_count = DB::table('deal_products')->where('deal_id', $deal->id)->count();
            $deal->category_count = DB::table('deal_categories')->where('deal_id', $deal->id)->count();
            $deal->image_url = $deal->image ?: null;
        }

        $stats = [
            'total' => DB::table('deals')->where('store_id', $storeId)->count(),
            'active' => DB::table('deals')->where('store_id', $storeId)->where('is_active', true)
                ->where(function ($q) {
                    $q->whereNull('ends_at')->orWhere('ends_at', '>', now());
                })->count(),
            'expired' => DB::table('deals')->where('store_id', $storeId)
                ->where('ends_at', '<=', now())
                ->count(),
        ];

        return Inertia::render('Admin/Deals/Index', compact('deals', 'stats'));
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'badge_label' => 'nullable|string|max:50',
            'bg_color' => 'nullable|string|max:20',
            'type' => 'required|in:percentage,fixed,flat_price,buy_x_get_y',
            'value' => 'required|numeric|min:0',
            'buy_qty' => 'nullable|integer|min:1',
            'get_qty' => 'nullable|integer|min:1',
            'scope' => 'required|in:product,category,bundle',
            'priority' => 'nullable|integer|min:0',
            'is_active' => 'boolean',
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date|after_or_equal:starts_at',
            'product_ids' => 'nullable|array',
            'product_ids.*' => 'integer|exists:product,id',
            'category_ids' => 'nullable|array',
            'category_ids.*' => 'integer',
            'image' => 'nullable|image|max:2048',
        ]);

        $imagePath = null;
        if ($request->hasFile('image')) {
            $s3Path = $request->file('image')->store('deals', 's3');
            Storage::disk('s3')->setVisibility($s3Path, 'public');
            $imagePath = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($s3Path, '/');
        }

        $dealId = DB::table('deals')->insertGetId([
            'store_id' => $this->storeId(),
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'badge_label' => $validated['badge_label'] ?? null,
            'bg_color' => $validated['bg_color'] ?? '#FF5733',
            'type' => $validated['type'],
            'value' => $validated['value'],
            'buy_qty' => $validated['buy_qty'] ?? 1,
            'get_qty' => $validated['get_qty'] ?? 1,
            'scope' => $validated['scope'],
            'priority' => $validated['priority'] ?? 0,
            'is_active' => $validated['is_active'] ?? true,
            'starts_at' => $validated['starts_at'] ?? null,
            'ends_at' => $validated['ends_at'] ?? null,
            'image' => $imagePath,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        // Attach products
        if (! empty($validated['product_ids'])) {
            foreach ($validated['product_ids'] as $productId) {
                DB::table('deal_products')->insertOrIgnore([
                    'deal_id' => $dealId,
                    'product_id' => $productId,
                ]);
            }
        }

        // Attach categories
        if (! empty($validated['category_ids'])) {
            foreach ($validated['category_ids'] as $catId) {
                DB::table('deal_categories')->insertOrIgnore([
                    'deal_id' => $dealId,
                    'category_id' => $catId,
                ]);
            }
        }

        $deal = DB::table('deals')->where('id', $dealId)->first();
        $deal->product_count = count($validated['product_ids'] ?? []);
        $deal->category_count = count($validated['category_ids'] ?? []);
        $deal->image_url = $imagePath ?: null;
        $deal->product_ids = $validated['product_ids'] ?? [];
        $deal->category_ids = $validated['category_ids'] ?? [];

        return response()->json(['type' => 'success', 'message' => 'Deal created successfully', 'data' => $deal]);
    }

    public function show($id)
    {
        $deal = DB::table('deals')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $deal) {
            return response()->json(['type' => 'error', 'message' => 'Deal not found'], 404);
        }

        $deal->image_url = $deal->image ?: null;
        $deal->product_ids = DB::table('deal_products')->where('deal_id', $id)->pluck('product_id');
        $deal->category_ids = DB::table('deal_categories')->where('deal_id', $id)->pluck('category_id');

        return response()->json(['type' => 'success', 'data' => $deal]);
    }

    public function update(Request $request, $id)
    {
        $deal = DB::table('deals')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $deal) {
            return response()->json(['type' => 'error', 'message' => 'Deal not found'], 404);
        }

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'badge_label' => 'nullable|string|max:50',
            'bg_color' => 'nullable|string|max:20',
            'type' => 'required|in:percentage,fixed,flat_price,buy_x_get_y',
            'value' => 'required|numeric|min:0',
            'buy_qty' => 'nullable|integer|min:1',
            'get_qty' => 'nullable|integer|min:1',
            'scope' => 'required|in:product,category,bundle',
            'priority' => 'nullable|integer|min:0',
            'is_active' => 'boolean',
            'starts_at' => 'nullable|date',
            'ends_at' => 'nullable|date|after_or_equal:starts_at',
            'product_ids' => 'nullable|array',
            'product_ids.*' => 'integer|exists:product,id',
            'category_ids' => 'nullable|array',
            'category_ids.*' => 'integer',
            'image' => 'nullable|image|max:2048',
            'remove_image' => 'boolean',
        ]);

        $imagePath = $deal->image;

        if ($request->boolean('remove_image') && $imagePath) {
            $this->deleteS3Image($imagePath);
            $imagePath = null;
        }

        if ($request->hasFile('image')) {
            if ($imagePath) {
                $this->deleteS3Image($imagePath);
            }
            $s3Path = $request->file('image')->store('deals', 's3');
            Storage::disk('s3')->setVisibility($s3Path, 'public');
            $imagePath = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($s3Path, '/');
        }

        DB::table('deals')->where('store_id', $this->storeId())->where('id', $id)->update([
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'badge_label' => $validated['badge_label'] ?? null,
            'bg_color' => $validated['bg_color'] ?? '#FF5733',
            'type' => $validated['type'],
            'value' => $validated['value'],
            'buy_qty' => $validated['buy_qty'] ?? 1,
            'get_qty' => $validated['get_qty'] ?? 1,
            'scope' => $validated['scope'],
            'priority' => $validated['priority'] ?? 0,
            'is_active' => $validated['is_active'] ?? true,
            'starts_at' => $validated['starts_at'] ?? null,
            'ends_at' => $validated['ends_at'] ?? null,
            'image' => $imagePath,
            'updated_at' => now(),
        ]);

        // Sync products
        DB::table('deal_products')->where('deal_id', $id)->delete();
        if (! empty($validated['product_ids'])) {
            foreach ($validated['product_ids'] as $productId) {
                DB::table('deal_products')->insertOrIgnore([
                    'deal_id' => $id, 'product_id' => $productId,
                ]);
            }
        }

        // Sync categories
        DB::table('deal_categories')->where('deal_id', $id)->delete();
        if (! empty($validated['category_ids'])) {
            foreach ($validated['category_ids'] as $catId) {
                DB::table('deal_categories')->insertOrIgnore([
                    'deal_id' => $id, 'category_id' => $catId,
                ]);
            }
        }

        $updated = DB::table('deals')->where('store_id', $this->storeId())->where('id', $id)->first();
        $updated->image_url = $imagePath ?: null;
        $updated->product_ids = $validated['product_ids'] ?? [];
        $updated->category_ids = $validated['category_ids'] ?? [];
        $updated->product_count = count($validated['product_ids'] ?? []);
        $updated->category_count = count($validated['category_ids'] ?? []);

        return response()->json(['type' => 'success', 'message' => 'Deal updated successfully', 'data' => $updated]);
    }

    public function destroy($id)
    {
        $deal = DB::table('deals')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $deal) {
            return response()->json(['type' => 'error', 'message' => 'Deal not found'], 404);
        }

        if ($deal->image) {
            $this->deleteS3Image($deal->image);
        }

        DB::table('deals')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return response()->json(['type' => 'success', 'message' => 'Deal deleted successfully']);
    }

    private function deleteS3Image(string $imageUrl): void
    {
        $cloudFrontBase = rtrim(env('CLOUDFRONT_URL'), '/');
        if ($cloudFrontBase && str_starts_with($imageUrl, $cloudFrontBase)) {
            $s3Path = ltrim(str_replace($cloudFrontBase, '', $imageUrl), '/');
            Storage::disk('s3')->delete($s3Path);
        }
    }

    public function toggleStatus($id)
    {
        $deal = DB::table('deals')->where('store_id', $this->storeId())->where('id', $id)->first();
        if (! $deal) {
            return response()->json(['type' => 'error', 'message' => 'Deal not found'], 404);
        }

        DB::table('deals')->where('store_id', $this->storeId())->where('id', $id)->update([
            'is_active' => ! $deal->is_active,
            'updated_at' => now(),
        ]);

        return response()->json([
            'type' => 'success',
            'message' => $deal->is_active ? 'Deal deactivated' : 'Deal activated',
            'is_active' => ! $deal->is_active,
        ]);
    }
}
