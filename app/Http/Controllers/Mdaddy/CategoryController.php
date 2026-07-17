<?php

namespace App\Http\Controllers\Mdaddy;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class CategoryController extends BaseController
{
    // ─── Categories ───────────────────────────────────────────────────────────

    /**
     * POST /mdaddy/v1/inventory/categories
     *
     * Create a new category. Image upload is optional — use the dedicated
     * image endpoint (POST /inventory/categories/{id}/image) to attach one.
     */
    public function storeCategory(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name' => 'required|string|max:255',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        }

        $id = DB::table('category')->insertGetId([
            'store_id' => $this->storeId(),
            'catname'  => $validated['name'],
            'catimg'   => '',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Category created',
            'data'    => [
                'id'    => $id,
                'name'  => $validated['name'],
                'image' => null,
            ],
        ], 201);
    }

    /**
     * PUT /mdaddy/v1/inventory/categories/{id}
     *
     * Update a category name.
     */
    public function updateCategory(Request $request, int $id): JsonResponse
    {
        $category = DB::table('category')->where('id', $id)->first();
        if (! $category) {
            return response()->json(['success' => false, 'message' => 'Category not found'], 404);
        }

        try {
            $validated = $request->validate([
                'name' => 'required|string|max:255',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        }

        DB::table('category')->where('id', $id)->update([
            'catname' => $validated['name'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Category updated',
            'data'    => [
                'id'    => $id,
                'name'  => $validated['name'],
                'image' => $category->catimg ? url($category->catimg) : null,
            ],
        ]);
    }

    /**
     * DELETE /mdaddy/v1/inventory/categories/{id}
     *
     * Delete a category. Will fail if subcategories still reference it.
     */
    public function destroyCategory(int $id): JsonResponse
    {
        $category = DB::table('category')->where('id', $id)->first();
        if (! $category) {
            return response()->json(['success' => false, 'message' => 'Category not found'], 404);
        }

        $hasSubcategories = DB::table('subcategory')->where('cat_id', $id)->exists();
        if ($hasSubcategories) {
            return response()->json([
                'success' => false,
                'message' => 'Cannot delete category with existing subcategories. Remove subcategories first.',
            ], 422);
        }

        if ($category->catimg) {
            $this->deleteImage($category->catimg);
        }

        DB::table('category')->where('id', $id)->delete();

        return response()->json(['success' => true, 'message' => 'Category deleted']);
    }

    /**
     * POST /mdaddy/v1/inventory/categories/{id}/image
     *
     * Upload or replace the category image. Send as multipart/form-data.
     */
    public function uploadCategoryImage(Request $request, int $id): JsonResponse
    {
        $category = DB::table('category')->where('id', $id)->first();
        if (! $category) {
            return response()->json(['success' => false, 'message' => 'Category not found'], 404);
        }

        try {
            $request->validate([
                'image' => 'required|image|mimes:jpg,jpeg,png,webp|max:2048',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        }

        if ($category->catimg) {
            $this->deleteImage($category->catimg);
        }

        $path = $request->file('image')->store('categories', 's3');
        Storage::disk('s3')->setVisibility($path, 'public');
        $url = rtrim(env('CLOUDFRONT_URL'), '/') . '/' . ltrim($path, '/');

        DB::table('category')->where('id', $id)->update(['catimg' => $url]);

        return response()->json([
            'success' => true,
            'message' => 'Category image uploaded',
            'data'    => ['url' => $url],
        ]);
    }

    // ─── Subcategories ────────────────────────────────────────────────────────

    /**
     * GET /mdaddy/v1/inventory/subcategories
     *
     * List all subcategories, optionally filtered by category.
     */
    public function indexSubcategories(Request $request): JsonResponse
    {
        $query = DB::table('subcategory')
            ->join('category', 'subcategory.cat_id', '=', 'category.id')
            ->select(
                'subcategory.id',
                'subcategory.name',
                'subcategory.img',
                'subcategory.cat_id as category_id',
                'category.catname as category_name'
            )
            ->orderBy('category.catname')
            ->orderBy('subcategory.name');

        if ($categoryId = $request->input('category_id')) {
            $query->where('subcategory.cat_id', $categoryId);
        }

        $rows = $query->get()->map(fn ($s) => [
            'id'            => $s->id,
            'name'          => $s->name,
            'image'         => $s->img ? url($s->img) : null,
            'category_id'   => $s->category_id,
            'category_name' => $s->category_name,
        ]);

        return response()->json([
            'success' => true,
            'data'    => $rows,
            'meta'    => ['total' => $rows->count()],
        ]);
    }

    /**
     * POST /mdaddy/v1/inventory/subcategories
     *
     * Create a new subcategory under an existing category.
     */
    public function storeSubcategory(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name'        => 'required|string|max:255',
                'category_id' => 'required|integer|exists:category,id',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        }

        $id = DB::table('subcategory')->insertGetId([
            'store_id' => $this->storeId(),
            'cat_id'   => $validated['category_id'],
            'name'     => $validated['name'],
            'img'      => '',
        ]);

        $categoryName = DB::table('category')->where('id', $validated['category_id'])->value('catname');

        return response()->json([
            'success' => true,
            'message' => 'Subcategory created',
            'data'    => [
                'id'            => $id,
                'name'          => $validated['name'],
                'image'         => null,
                'category_id'   => $validated['category_id'],
                'category_name' => $categoryName,
            ],
        ], 201);
    }

    /**
     * PUT /mdaddy/v1/inventory/subcategories/{id}
     *
     * Update a subcategory name and/or parent category.
     */
    public function updateSubcategory(Request $request, int $id): JsonResponse
    {
        $subcategory = DB::table('subcategory')->where('id', $id)->first();
        if (! $subcategory) {
            return response()->json(['success' => false, 'message' => 'Subcategory not found'], 404);
        }

        try {
            $validated = $request->validate([
                'name'        => 'sometimes|string|max:255',
                'category_id' => 'sometimes|integer|exists:category,id',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        }

        $update = [];
        if (isset($validated['name'])) {
            $update['name'] = $validated['name'];
        }
        if (isset($validated['category_id'])) {
            $update['cat_id'] = $validated['category_id'];
        }

        if (! empty($update)) {
            DB::table('subcategory')->where('id', $id)->update($update);
        }

        $fresh = DB::table('subcategory')
            ->join('category', 'subcategory.cat_id', '=', 'category.id')
            ->where('subcategory.id', $id)
            ->select('subcategory.*', 'category.catname as category_name')
            ->first();

        return response()->json([
            'success' => true,
            'message' => 'Subcategory updated',
            'data'    => [
                'id'            => $fresh->id,
                'name'          => $fresh->name,
                'image'         => $fresh->img ? url($fresh->img) : null,
                'category_id'   => $fresh->cat_id,
                'category_name' => $fresh->category_name,
            ],
        ]);
    }

    /**
     * DELETE /mdaddy/v1/inventory/subcategories/{id}
     *
     * Delete a subcategory.
     */
    public function destroySubcategory(int $id): JsonResponse
    {
        $subcategory = DB::table('subcategory')->where('id', $id)->first();
        if (! $subcategory) {
            return response()->json(['success' => false, 'message' => 'Subcategory not found'], 404);
        }

        if ($subcategory->img) {
            $this->deleteImage($subcategory->img);
        }

        DB::table('subcategory')->where('id', $id)->delete();

        return response()->json(['success' => true, 'message' => 'Subcategory deleted']);
    }

    /**
     * POST /mdaddy/v1/inventory/subcategories/{id}/image
     *
     * Upload or replace the subcategory image. Send as multipart/form-data.
     */
    public function uploadSubcategoryImage(Request $request, int $id): JsonResponse
    {
        $subcategory = DB::table('subcategory')->where('id', $id)->first();
        if (! $subcategory) {
            return response()->json(['success' => false, 'message' => 'Subcategory not found'], 404);
        }

        try {
            $request->validate([
                'image' => 'required|image|mimes:jpg,jpeg,png,webp|max:2048',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        }

        if ($subcategory->img) {
            $this->deleteImage($subcategory->img);
        }

        $path = $request->file('image')->store('subcategories', 's3');
        Storage::disk('s3')->setVisibility($path, 'public');
        $url = rtrim(env('CLOUDFRONT_URL'), '/') . '/' . ltrim($path, '/');

        DB::table('subcategory')->where('id', $id)->update(['img' => $url]);

        return response()->json([
            'success' => true,
            'message' => 'Subcategory image uploaded',
            'data'    => ['url' => $url],
        ]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private function deleteImage(?string $imageUrl): void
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
}
