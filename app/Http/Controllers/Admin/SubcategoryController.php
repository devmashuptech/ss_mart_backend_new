<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class SubcategoryController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'cat_id' => 'required|integer|exists:category,id',
            'name'   => 'required|string|max:255',
            'img'    => 'required|string',
        ]);

        if (! filter_var($validated['img'], FILTER_VALIDATE_URL)) {
            return response()->json(['type' => 'error', 'message' => 'The image must be a valid URL', 'errors' => ['img' => ['The image must be a valid URL']]], 422);
        }

        $id          = DB::table('subcategory')->insertGetId(['store_id' => $this->storeId(), 'cat_id' => $validated['cat_id'], 'name' => $validated['name'], 'img' => $validated['img']]);
        $subcategory = DB::table('subcategory')->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Subcategory created successfully', 'data' => $subcategory]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'img'  => 'required|string',
        ]);

        if (! filter_var($validated['img'], FILTER_VALIDATE_URL)) {
            return response()->json(['type' => 'error', 'message' => 'The image must be a valid URL', 'errors' => ['img' => ['The image must be a valid URL']]], 422);
        }

        DB::table('subcategory')->where('store_id', $this->storeId())->where('id', $id)->update(['name' => $validated['name'], 'img' => $validated['img']]);
        $subcategory = DB::table('subcategory')->where('store_id', $this->storeId())->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Subcategory updated successfully', 'data' => $subcategory]);
    }

    public function destroy(int $id): JsonResponse
    {
        DB::table('subcategory')->where('store_id', $this->storeId())->where('id', $id)->delete();

        return response()->json(['type' => 'success', 'message' => 'Subcategory deleted successfully', 'data' => null]);
    }

    public function generateImage(Request $request): JsonResponse
    {
        set_time_limit(120);

        $validated = $request->validate([
            'name'          => 'required|string',
            'category_name' => 'nullable|string',
        ]);

        $categoryContext = $validated['category_name'] ? " in {$validated['category_name']} category" : '';
        $prompt          = "Professional subcategory icon or banner for '{$validated['name']}'{$categoryContext}. Modern, clean design, commercial use, high quality, simple background.";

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

                $filename = 'subcategories/'.time().'_'.uniqid().'.png';
                Storage::disk('s3')->put($filename, $dl->body());
                Storage::disk('s3')->setVisibility($filename, 'public');

                return response()->json(['success' => true, 'image_url' => rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($filename, '/')]);
            }

            return response()->json(['success' => false, 'message' => 'Failed to generate image'], 500);
        } catch (\Exception $e) {
            Log::error('Subcategory image generation failed', ['error' => $e->getMessage()]);
            return response()->json(['success' => false, 'message' => 'Failed to generate image'], 500);
        }
    }
}
