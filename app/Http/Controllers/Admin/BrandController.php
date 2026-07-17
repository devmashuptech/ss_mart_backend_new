<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Brand;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;

class BrandController extends Controller
{
    public function index()
    {
        $storeId = $this->storeId();
        $brands = Brand::where('store_id', $storeId)
            ->orderBy('name')
            ->paginate(request('per_page', 15));

        $stats = [
            'total'    => Brand::where('store_id', $storeId)->count(),
            'active'   => Brand::where('store_id', $storeId)->where('status', 1)->count(),
            'inactive' => Brand::where('store_id', $storeId)->where('status', 0)->count(),
        ];

        return Inertia::render('Admin/Brands/Index', [
            'brands' => $brands,
            'stats'  => $stats,
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name'        => 'required|string|max:255',
            'slug'        => 'nullable|string|max:255|unique:brands,slug',
            'description' => 'nullable|string',
            'logo'        => 'nullable|image|mimes:jpeg,png,jpg,gif,webp,svg|max:2048',
            'status'      => 'required|in:0,1',
        ]);

        $data['slug'] = $data['slug'] ?? Str::slug($data['name']);
        $data['store_id'] = $this->storeId();

        if ($request->hasFile('logo')) {
            $path = $request->file('logo')->store('brands', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $data['logo'] = rtrim(env('CLOUDFRONT_URL'), '/') . '/' . ltrim($path, '/');
        }

        $brand = Brand::create($data);

        return response()->json([
            'type'    => 'success',
            'message' => 'Brand created successfully.',
            'data'    => $brand,
        ]);
    }

    public function update(Request $request, Brand $brand)
    {
        abort_if($brand->store_id !== $this->storeId(), 403);
        $data = $request->validate([
            'name'        => 'required|string|max:255',
            'slug'        => 'nullable|string|max:255|unique:brands,slug,' . $brand->id,
            'description' => 'nullable|string',
            'logo'        => 'nullable|image|mimes:jpeg,png,jpg,gif,webp,svg|max:2048',
            'status'      => 'required|in:0,1',
        ]);

        $data['slug'] = $data['slug'] ?? Str::slug($data['name']);

        if ($request->hasFile('logo')) {
            // Delete old logo from S3
            if ($brand->logo && str_contains($brand->logo, env('CLOUDFRONT_URL', ''))) {
                $oldPath = str_replace(rtrim(env('CLOUDFRONT_URL'), '/') . '/', '', $brand->logo);
                if (Storage::disk('s3')->exists($oldPath)) {
                    Storage::disk('s3')->delete($oldPath);
                }
            }

            $path = $request->file('logo')->store('brands', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $data['logo'] = rtrim(env('CLOUDFRONT_URL'), '/') . '/' . ltrim($path, '/');
        }

        $brand->update($data);

        return response()->json([
            'type'    => 'success',
            'message' => 'Brand updated successfully.',
            'data'    => $brand->fresh(),
        ]);
    }

    public function destroy(Brand $brand)
    {
        abort_if($brand->store_id !== $this->storeId(), 403);
        // Nullify brand_id on products before deleting
        \Illuminate\Support\Facades\DB::table('product')
            ->where('store_id', $this->storeId())
            ->where('brand_id', $brand->id)
            ->update(['brand_id' => null]);

        // Delete logo from S3
        if ($brand->logo && str_contains($brand->logo, env('CLOUDFRONT_URL', ''))) {
            $oldPath = str_replace(rtrim(env('CLOUDFRONT_URL'), '/') . '/', '', $brand->logo);
            if (Storage::disk('s3')->exists($oldPath)) {
                Storage::disk('s3')->delete($oldPath);
            }
        }

        $brand->delete();

        return response()->json([
            'type'    => 'success',
            'message' => 'Brand deleted.',
        ]);
    }

    public function toggleStatus(Brand $brand)
    {
        abort_if($brand->store_id !== $this->storeId(), 403);
        $brand->update(['status' => $brand->status === 1 ? 0 : 1]);

        return response()->json([
            'type'    => 'success',
            'message' => 'Brand status updated.',
            'data'    => $brand->fresh(),
        ]);
    }
}
