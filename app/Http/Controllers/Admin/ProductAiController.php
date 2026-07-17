<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\CreditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class ProductAiController extends Controller
{
    /**
     * Extract a human-readable error message from an OpenAI API error response.
     */
    private function openAiErrorMessage(\Illuminate\Http\Client\Response $response, string $fallback): string
    {
        $error = $response->json('error') ?? [];
        $code = $error['code'] ?? '';

        if (in_array($code, ['billing_hard_limit_reached', 'insufficient_quota'])) {
            return 'OpenAI billing limit reached. Please add credits at platform.openai.com/settings/organization/billing.';
        }

        return ! empty($error['message']) ? $error['message'] : $fallback;
    }

    public function generateDescription(Request $request, CreditService $creditService): JsonResponse
    {
        if (! $creditService->hasSufficientCredits(4)) {
            return response()->json(['success' => false, 'message' => 'Insufficient credits. You need 4 credits to generate a description. Please top-up.'], 402);
        }

        $validated = $request->validate([
            'pname' => 'required|string',
            'sname' => 'nullable|string',
            'category_id' => 'nullable|integer',
            'subcategory_id' => 'nullable|integer',
            'pgms' => 'nullable|string',
            'unit' => 'nullable|string|max:20',
        ]);

        $categoryName = $validated['category_id'] ? DB::table('category')->where('store_id', $this->storeId())->where('id', $validated['category_id'])->value('catname') : null;
        $subcategoryName = $validated['subcategory_id'] ? DB::table('subcategory')->where('store_id', $this->storeId())->where('id', $validated['subcategory_id'])->value('name') : null;

        $prompt = "Generate a compelling and informative product description for an e-commerce website.\n\n";
        $prompt .= "Product Name: {$validated['pname']}\n";
        if ($validated['sname']) {
            $prompt .= "Short Name: {$validated['sname']}\n";
        }
        if ($categoryName) {
            $prompt .= "Category: {$categoryName}\n";
        }
        if ($subcategoryName) {
            $prompt .= "Subcategory: {$subcategoryName}\n";
        }
        if ($validated['pgms']) {
            $unitSuffix = ! empty($validated['unit']) ? ' '.$validated['unit'] : '';
            $prompt .= "Size/Weight: {$validated['pgms']}{$unitSuffix}\n";
        }
        $prompt .= "\nWrite a concise, engaging product description (2-3 sentences) highlighting key features and benefits. Focus on what makes this product valuable to customers.";

        try {
            $response = Http::withHeaders(['Authorization' => 'Bearer '.env('OPENAI_API_KEY'), 'Content-Type' => 'application/json'])
                ->timeout(30)
                ->post('https://api.openai.com/v1/chat/completions', [
                    'model' => 'gpt-3.5-turbo',
                    'messages' => [
                        ['role' => 'system', 'content' => 'You are a professional e-commerce copywriter. Write clear, persuasive product descriptions.'],
                        ['role' => 'user',   'content' => $prompt],
                    ],
                    'temperature' => 0.7,
                    'max_tokens' => 150,
                ]);

            if ($response->successful()) {
                $description = $response->json()['choices'][0]['message']['content'] ?? '';
                $creditService->deductCredits(4, 'ai_image', "AI description generated for product: {$validated['pname']}", ['product_name' => $validated['pname']]);

                return response()->json(['success' => true, 'description' => trim($description)]);
            }

            Log::error('OpenAI description error', ['status' => $response->status(), 'body' => $response->body()]);

            return response()->json(['success' => false, 'message' => $this->openAiErrorMessage($response, 'Failed to generate description. Please try again.')], 500);
        } catch (\Exception $e) {
            Log::error('OpenAI API Error: '.$e->getMessage());

            return response()->json(['success' => false, 'message' => 'Failed to generate description. Please check your API configuration.'], 500);
        }
    }

    public function generateFeatures(Request $request, CreditService $creditService): JsonResponse
    {
        if (! $creditService->hasSufficientCredits(4)) {
            return response()->json(['success' => false, 'message' => 'Insufficient credits. You need 4 credits to generate features. Please top-up.'], 402);
        }

        set_time_limit(60);

        $validated = $request->validate([
            'pname' => 'required|string',
            'sname' => 'nullable|string',
            'category_id' => 'nullable|integer',
            'subcategory_id' => 'nullable|integer',
            'pgms' => 'nullable|string',
            'unit' => 'nullable|string|max:20',
        ]);

        $categoryName = $validated['category_id'] ? DB::table('category')->where('store_id', $this->storeId())->where('id', $validated['category_id'])->value('catname') : null;
        $subcategoryName = $validated['subcategory_id'] ? DB::table('subcategory')->where('store_id', $this->storeId())->where('id', $validated['subcategory_id'])->value('name') : null;

        $prompt = "Generate detailed technical specifications for this product:\n";
        $prompt .= "Product: {$validated['pname']}";
        if ($validated['sname']) {
            $prompt .= " ({$validated['sname']})";
        }
        if ($categoryName) {
            $prompt .= "\nCategory: {$categoryName}";
        }
        if ($subcategoryName) {
            $prompt .= "\nSubcategory: {$subcategoryName}";
        }
        if ($validated['pgms']) {
            $unitSuffix = ! empty($validated['unit']) ? ' '.$validated['unit'] : '';
            $prompt .= "\nSize/Weight: {$validated['pgms']}{$unitSuffix}";
        }
        $prompt .= "\n\nReturn a JSON array of specification sections. Choose section names that are most relevant for THIS specific product type.";
        $prompt .= "\nFor example: electronics → Display, Camera, Battery, Connectivity, Performance; food → Nutrition, Ingredients, Storage; clothing → Material, Fit, Care Instructions.";
        $prompt .= "\nUse 4–6 sections with 3–5 specific features each.";
        $prompt .= "\n\nExact JSON format:\n[{\"section\": \"Section Name\", \"features\": [{\"name\": \"Spec Name\", \"value\": \"Spec Value\"}]}]";

        try {
            $response = Http::withHeaders(['Authorization' => 'Bearer '.env('OPENAI_API_KEY'), 'Content-Type' => 'application/json'])
                ->timeout(45)
                ->post('https://api.openai.com/v1/chat/completions', [
                    'model' => 'gpt-4o-mini',
                    'messages' => [
                        ['role' => 'system', 'content' => 'You are a product specification expert. Generate realistic, structured product specifications grouped by relevant sections based on the product type. Return only valid JSON — no markdown fences, no extra text.'],
                        ['role' => 'user',   'content' => $prompt],
                    ],
                    'temperature' => 0.7,
                    'max_tokens' => 1000,
                ]);

            if ($response->successful()) {
                $content = trim($response->json()['choices'][0]['message']['content'] ?? '');
                $content = preg_replace('/^```json\s*/i', '', $content);
                $content = preg_replace('/\s*```$/', '', $content);
                $sections = json_decode($content, true);

                if (is_array($sections)) {
                    // Flatten sections into {feature_name, feature_value, section} rows
                    $flat = [];
                    foreach ($sections as $sec) {
                        $sectionName = $sec['section'] ?? 'General';
                        foreach ($sec['features'] ?? [] as $f) {
                            if (! empty($f['name']) && isset($f['value'])) {
                                $flat[] = [
                                    'feature_name' => $f['name'],
                                    'feature_value' => $f['value'],
                                    'section' => $sectionName,
                                ];
                            }
                        }
                    }
                    $creditService->deductCredits(4, 'ai_image', "AI features generated for product: {$validated['pname']}", ['product_name' => $validated['pname']]);

                    return response()->json(['success' => true, 'features' => $flat]);
                }

                return response()->json(['success' => false, 'message' => 'Failed to parse generated features.'], 500);
            }

            Log::error('OpenAI features error', ['status' => $response->status(), 'body' => $response->body()]);

            return response()->json(['success' => false, 'message' => $this->openAiErrorMessage($response, 'Failed to generate features. Please try again.')], 500);
        } catch (\Exception $e) {
            Log::error('Features generation error: '.$e->getMessage());

            return response()->json(['success' => false, 'message' => 'Failed to generate features. Please check your API configuration.'], 500);
        }
    }

    public function generateImage(Request $request, CreditService $creditService): JsonResponse
    {
        if (! $creditService->hasSufficientCredits(8)) {
            return response()->json(['success' => false, 'message' => 'Insufficient credits. You need 8 credits to generate an AI image. Please top-up.'], 402);
        }

        set_time_limit(120);

        $validated = $request->validate([
            'pname' => 'required|string',
            'sname' => 'nullable|string',
            'category_id' => 'nullable|integer',
            'subcategory_id' => 'nullable|integer',
        ]);

        $categoryName = $validated['category_id'] ? DB::table('category')->where('store_id', $this->storeId())->where('id', $validated['category_id'])->value('catname') : null;
        $subcategoryName = $validated['subcategory_id'] ? DB::table('subcategory')->where('store_id', $this->storeId())->where('id', $validated['subcategory_id'])->value('name') : null;

        $prompt = "Product photography of {$validated['pname']}";
        if ($validated['sname']) {
            $prompt .= " ({$validated['sname']})";
        }
        if ($categoryName || $subcategoryName) {
            $prompt .= ', a';
            if ($categoryName) {
                $prompt .= " {$categoryName}";
            }
            if ($subcategoryName) {
                $prompt .= " {$subcategoryName}";
            }
            $prompt .= ' product';
        }
        $prompt .= '. Professional product photography, white background, centered, high quality, commercial use, studio lighting, detailed.';

        try {
            $response = Http::withHeaders(['Authorization' => 'Bearer '.env('OPENAI_API_KEY'), 'Content-Type' => 'application/json'])
                ->timeout(60)
                ->post('https://api.openai.com/v1/images/generations', [
                    'model' => 'dall-e-3',
                    'prompt' => $prompt,
                    'n' => 1,
                    'size' => '1024x1024',
                    'quality' => 'standard',
                ]);

            if ($response->successful()) {
                $imageUrl = $response->json()['data'][0]['url'] ?? null;
                if (! $imageUrl) {
                    return response()->json(['success' => false, 'message' => 'No image URL returned from API'], 500);
                }

                $dlResponse = Http::timeout(30)->get($imageUrl);
                if (! $dlResponse->successful()) {
                    return response()->json(['success' => false, 'message' => 'Failed to download generated image from OpenAI'], 500);
                }

                $filename = 'ai-generated/'.time().'_'.uniqid().'.png';
                Storage::disk('s3')->put($filename, $dlResponse->body());
                Storage::disk('s3')->setVisibility($filename, 'public');
                $cloudFrontUrl = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($filename, '/');

                $creditService->deductCredits(8, 'ai_image', "AI image generated for product: {$validated['pname']}", ['product_name' => $validated['pname'], 'image_url' => $cloudFrontUrl]);

                return response()->json(['success' => true, 'image_url' => $cloudFrontUrl, 'prompt' => $prompt]);
            }

            Log::error('DALL-E API Error', ['status' => $response->status(), 'body' => $response->body()]);

            return response()->json(['success' => false, 'message' => $this->openAiErrorMessage($response, 'Failed to generate image. Please try again.')], 500);
        } catch (\Exception $e) {
            Log::error('Image Generation Error: '.$e->getMessage());

            return response()->json(['success' => false, 'message' => 'Failed to generate image. Please check your API configuration.'], 500);
        }
    }

    public function generateGalleryImages(Request $request): JsonResponse
    {
        set_time_limit(300);

        try {
            $request->validate([
                'pname' => 'required|string',
                'sname' => 'nullable|string',
                'category_id' => 'nullable|integer',
                'subcategory_id' => 'nullable|integer',
                'count' => 'required|integer|min:1|max:4',
            ]);

            $productName = $request->input('pname');
            $count = $request->input('count');
            $categoryName = $request->input('category_id') ? optional(DB::table('category')->where('store_id', $this->storeId())->where('id', $request->input('category_id'))->first())->catname ?? '' : '';
            $subcategoryName = $request->input('subcategory_id') ? optional(DB::table('subcategory')->where('store_id', $this->storeId())->where('id', $request->input('subcategory_id'))->first())->name ?? '' : '';

            $prompts = [
                "Product photography of {$productName}".($categoryName ? ", {$categoryName}" : '').', professional, white background, studio lighting, detailed, front view',
                "Product photography of {$productName}".($categoryName ? ", {$categoryName}" : '').', professional, white background, studio lighting, detailed, angle view',
                "Product photography of {$productName}".($categoryName ? ", {$categoryName}" : '').', professional, white background, studio lighting, detailed, side view',
                "Product photography of {$productName}".($categoryName ? ", {$categoryName}" : '').', professional, white background, studio lighting, detailed, close-up view',
            ];

            $imageUrls = [];
            for ($i = 0; $i < $count; $i++) {
                $response = Http::withHeaders(['Authorization' => 'Bearer '.env('OPENAI_API_KEY'), 'Content-Type' => 'application/json'])
                    ->timeout(60)
                    ->post('https://api.openai.com/v1/images/generations', [
                        'model' => 'dall-e-3',
                        'prompt' => $prompts[$i],
                        'n' => 1,
                        'size' => '1024x1024',
                        'quality' => 'standard',
                    ]);

                if ($response->successful()) {
                    $imageUrl = $response->json()['data'][0]['url'] ?? null;
                    if ($imageUrl) {
                        $dl = Http::timeout(30)->get($imageUrl);
                        if ($dl->successful()) {
                            $filename = 'ai-generated/'.time().'_'.uniqid().'_'.$i.'.png';
                            Storage::disk('s3')->put($filename, $dl->body());
                            Storage::disk('s3')->setVisibility($filename, 'public');
                            $imageUrls[] = rtrim(env('CLOUDFRONT_URL'), '/').'/'.ltrim($filename, '/');
                        }
                    }
                }
                if ($i < $count - 1) {
                    sleep(1);
                }
            }

            if (empty($imageUrls)) {
                return response()->json(['success' => false, 'message' => 'Failed to generate gallery images'], 500);
            }

            return response()->json(['success' => true, 'image_urls' => $imageUrls]);
        } catch (\Exception $e) {
            Log::error('Gallery images generation error: '.$e->getMessage());

            return response()->json(['success' => false, 'message' => 'Failed to generate gallery images. Please check your API configuration.'], 500);
        }
    }
}
