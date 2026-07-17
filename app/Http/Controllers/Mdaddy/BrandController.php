<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\Brand;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class BrandController extends BaseController
{
    /**
     * GET /mdaddy/v1/brands
     *
     * Paginated brand list. Optional ?search= and ?status= filters.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Brand::query();

        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        if ($request->has('status')) {
            $query->where('status', $request->input('status'));
        }

        $query->orderBy('name');
        $paginator = $query->paginate(20);

        $items = collect($paginator->items())->map(fn (Brand $b) => [
            'id' => $b->id,
            'name' => $b->name,
            'slug' => $b->slug,
            'description' => $b->description,
            'logo' => $b->logo ? url($b->logo) : null,
            'status' => $b->status,
            'created_at' => $b->created_at,
            'updated_at' => $b->updated_at,
        ]);

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ]);
    }

    /**
     * GET /mdaddy/v1/brands/{id}
     */
    public function show(int $id): JsonResponse
    {
        $brand = Brand::find($id);
        if (! $brand) {
            return response()->json(['success' => false, 'message' => 'Brand not found'], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $brand->id,
                'name' => $brand->name,
                'slug' => $brand->slug,
                'description' => $brand->description,
                'logo' => $brand->logo ? url($brand->logo) : null,
                'status' => $brand->status,
                'created_at' => $brand->created_at,
                'updated_at' => $brand->updated_at,
            ],
        ]);
    }

    /**
     * POST /mdaddy/v1/brands
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name' => 'required|string|max:255|unique:brands,name',
                'slug' => 'nullable|string|max:255|unique:brands,slug',
                'description' => 'nullable|string',
                'status' => 'required|in:0,1',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $brand = Brand::create([
            'store_id' => $this->storeId(),
            'name' => $validated['name'],
            'slug' => $validated['slug'] ?? Str::slug($validated['name']),
            'description' => $validated['description'] ?? null,
            'status' => $validated['status'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Brand created',
            'data' => ['id' => $brand->id, 'name' => $brand->name],
        ], 201);
    }

    /**
     * PUT /mdaddy/v1/brands/{id}
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $brand = Brand::find($id);
        if (! $brand) {
            return response()->json(['success' => false, 'message' => 'Brand not found'], 404);
        }

        try {
            $validated = $request->validate([
                'name' => 'sometimes|string|max:255|unique:brands,name,'.$id,
                'slug' => 'nullable|string|max:255|unique:brands,slug,'.$id,
                'description' => 'nullable|string',
                'status' => 'sometimes|in:0,1',
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $e->errors(),
            ], 422);
        }

        $brand->fill($validated)->save();

        return response()->json(['success' => true, 'message' => 'Brand updated']);
    }

    /**
     * DELETE /mdaddy/v1/brands/{id}
     */
    public function destroy(int $id): JsonResponse
    {
        $brand = Brand::find($id);
        if (! $brand) {
            return response()->json(['success' => false, 'message' => 'Brand not found'], 404);
        }

        $brand->delete();

        return response()->json(['success' => true, 'message' => 'Brand deleted']);
    }
}
