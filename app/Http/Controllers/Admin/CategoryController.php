<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class CategoryController extends Controller
{
    public function index(): Response
    {
        $storeId = $this->storeId();
        $query = DB::table('category')->where('store_id', $storeId);

        if (request('search')) {
            $query->where('catname', 'like', '%'.request('search').'%');
        }

        $query->orderBy(request('sort', 'id'), request('order', 'desc'));
        $categories = $query->paginate(10);

        return Inertia::render('Admin/Categories/Index', [
            'categories' => $categories,
            'stats' => ['total' => DB::table('category')->where('store_id', $storeId)->count()],
        ]);
    }

    public function subcategories(int $id): Response
    {
        $storeId = $this->storeId();
        $category = DB::table('category')->where('store_id', $storeId)->where('id', $id)->first();
        if (! $category) {
            abort(404);
        }

        $query = DB::table('subcategory')->where('store_id', $storeId)->where('cat_id', $id);

        if (request('search')) {
            $query->where('name', 'like', '%'.request('search').'%');
        }

        $query->orderBy(request('sort', 'id'), request('order', 'desc'));
        $subcategories = $query->paginate(request('per_page', 10));

        return Inertia::render('Admin/Categories/Subcategories/Index', [
            'category' => $category,
            'subcategories' => $subcategories,
            'stats' => ['total' => DB::table('subcategory')->where('store_id', $storeId)->where('cat_id', $id)->count()],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'catname' => 'required|string|max:255',
            'catimg' => 'required|string',
        ]);

        if (! filter_var($validated['catimg'], FILTER_VALIDATE_URL)) {
            return response()->json(['type' => 'error', 'message' => 'The category image must be a valid URL', 'errors' => ['catimg' => ['The category image must be a valid URL']]], 422);
        }

        $id = DB::table('category')->insertGetId(['store_id' => $this->storeId(), 'catname' => $validated['catname'], 'catimg' => $validated['catimg']]);
        $category = DB::table('category')->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Category created successfully', 'data' => $category]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'catname' => 'required|string|max:255',
            'catimg' => 'required|string',
        ]);

        if (! filter_var($validated['catimg'], FILTER_VALIDATE_URL)) {
            return response()->json(['type' => 'error', 'message' => 'The category image must be a valid URL', 'errors' => ['catimg' => ['The category image must be a valid URL']]], 422);
        }

        DB::table('category')->where('store_id', $this->storeId())->where('id', $id)->update(['catname' => $validated['catname'], 'catimg' => $validated['catimg']]);
        $category = DB::table('category')->where('store_id', $this->storeId())->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Category updated successfully', 'data' => $category]);
    }

    public function destroy(int $id): JsonResponse
    {
        DB::table('category')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return response()->json(['type' => 'success', 'message' => 'Category deleted successfully', 'data' => null]);
    }

    public function generateImage(Request $request): JsonResponse
    {
        set_time_limit(120);

        $validated = $request->validate(['catname' => 'required|string']);
        $prompt = "Professional category icon or banner for '{$validated['catname']}' product category. Modern, clean design, commercial use, high quality, simple background.";

        try {
            $response = Http::withHeaders(['Authorization' => 'Bearer '.env('OPENAI_API_KEY'), 'Content-Type' => 'application/json'])
                ->timeout(60)
                ->post('https://api.openai.com/v1/images/generations', [
                    'model' => 'dall-e-3', 'prompt' => $prompt, 'n' => 1, 'size' => '1024x1024', 'quality' => 'standard',
                ]);

            if ($response->successful()) {
                $imageUrl = $response->json()['data'][0]['url'] ?? null;
                if (! $imageUrl) {
                    return response()->json(['success' => false, 'message' => 'No image URL returned'], 500);
                }

                $dl = Http::timeout(30)->get($imageUrl);
                if (! $dl->successful()) {
                    return response()->json(['success' => false, 'message' => 'Failed to download generated image'], 500);
                }

                $filename = 'categories/'.time().'_'.uniqid().'.png';
                Storage::disk('s3')->put($filename, $dl->body());
                Storage::disk('s3')->setVisibility($filename, 'public');

                return response()->json(['success' => true, 'image_url' => rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($filename, '/')]);
            }

            return response()->json(['success' => false, 'message' => 'Failed to generate image'], 500);
        } catch (\Exception $e) {
            Log::error('Category image generation failed', ['error' => $e->getMessage()]);

            return response()->json(['success' => false, 'message' => 'Failed to generate image'], 500);
        }
    }
}
