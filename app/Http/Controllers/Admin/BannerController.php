<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class BannerController extends Controller
{
    public function index(): Response
    {
        $storeId  = $this->storeId();
        $total    = DB::table('banners')->where('store_id', $storeId)->count();
        $active   = DB::table('banners')->where('store_id', $storeId)->where('status', 1)->count();
        $inactive = DB::table('banners')->where('store_id', $storeId)->where('status', 0)->count();
        $banners  = DB::table('banners')->where('store_id', $storeId)->orderBy('id', 'desc')->paginate(15)
            ->through(fn ($b) => (object) array_merge((array) $b, ['status' => (int) $b->status]));

        return Inertia::render('Admin/Banners/Index', [
            'banners'  => $banners,
            'stats'    => ['total' => $total, 'active' => $active, 'inactive' => $inactive],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title'  => 'nullable|string|max:255',
            'image'  => 'required|file|mimes:jpeg,png,jpg,gif,webp|max:5120',
            'link'   => 'nullable|url',
            'status' => 'required|in:0,1',
        ]);

        $imageUrl = null;
        if ($request->hasFile('image')) {
            $file     = $request->file('image');
            $filename = 'gallery/'.time().'_'.uniqid().'.'.$file->getClientOriginalExtension();
            Storage::disk('s3')->put($filename, file_get_contents($file->getRealPath()));
            Storage::disk('s3')->setVisibility($filename, 'public');
            $imageUrl = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($filename, '/');
        }

        $id     = DB::table('banners')->insertGetId([
            'store_id'   => $this->storeId(),
            'title'      => $validated['title'] ?? null,
            'image'      => $imageUrl,
            'link'       => $validated['link'] ?? null,
            'status'     => (int) $validated['status'],
            'created_at' => now(),
        ]);
        $banner = DB::table('banners')->where('store_id', $this->storeId())->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Banner created successfully', 'data' => $banner]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'title'  => 'nullable|string|max:255',
            'image'  => 'nullable|file|mimes:jpeg,png,jpg,gif,webp|max:5120',
            'link'   => 'nullable|url',
            'status' => 'required|in:0,1',
        ]);

        $data = ['title' => $validated['title'] ?? null, 'link' => $validated['link'] ?? null, 'status' => (int) $validated['status']];

        if ($request->hasFile('image')) {
            $file     = $request->file('image');
            $filename = 'gallery/'.time().'_'.uniqid().'.'.$file->getClientOriginalExtension();
            Storage::disk('s3')->put($filename, file_get_contents($file->getRealPath()));
            Storage::disk('s3')->setVisibility($filename, 'public');
            $data['image'] = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($filename, '/');
        }

        $storeId = $this->storeId();
        DB::table('banners')->where('store_id', $storeId)->where('id', $id)->update($data);
        $banner = DB::table('banners')->where('store_id', $storeId)->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Banner updated successfully', 'data' => $banner]);
    }

    public function destroy(int $id): JsonResponse
    {
        DB::table('banners')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return response()->json(['type' => 'success', 'message' => 'Banner deleted successfully', 'data' => null]);
    }
}
