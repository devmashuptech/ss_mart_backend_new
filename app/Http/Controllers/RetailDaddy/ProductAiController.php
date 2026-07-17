<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Services\CreditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ProductAiController extends Controller
{
    /**
     * POST /products/ai/description
     * Generate a product description using AI. Costs 4 credits.
     */
    public function generateDescription(Request $request, CreditService $creditService): JsonResponse
    {
        if (! $creditService->hasSufficientCredits(4)) {
            return response()->json([
                'success' => false,
                'message' => 'Insufficient credits. You need 4 credits to generate a description.',
            ], 402);
        }

        $validated = $request->validate([
            'pname'          => 'required|string',
            'sname'          => 'nullable|string',
            'category_id'    => 'nullable|integer',
            'subcategory_id' => 'nullable|integer',
            'pgms'           => 'nullable|string',
            'unit'           => 'nullable|string|max:20',
        ]);

        $categoryName    = isset($validated['category_id'])
            ? DB::table('category')->where('id', $validated['category_id'])->value('catname')
            : null;
        $subcategoryName = isset($validated['subcategory_id'])
            ? DB::table('subcategory')->where('id', $validated['subcategory_id'])->value('name')
            : null;

        $prompt  = "Generate a compelling and informative product description for an e-commerce website.\n\n";
        $prompt .= "Product Name: {$validated['pname']}\n";
        if (! empty($validated['sname']))  { $prompt .= "Short Name: {$validated['sname']}\n"; }
        if ($categoryName)                 { $prompt .= "Category: {$categoryName}\n"; }
        if ($subcategoryName)              { $prompt .= "Subcategory: {$subcategoryName}\n"; }
        if (! empty($validated['pgms']))   {
            $unitSuffix = ! empty($validated['unit']) ? ' '.$validated['unit'] : '';
            $prompt .= "Size/Weight: {$validated['pgms']}{$unitSuffix}\n";
        }
        $prompt .= "\nWrite a concise, engaging product description (2-3 sentences) highlighting key features and benefits. Focus on what makes this product valuable to customers.";

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer '.env('OPENAI_API_KEY'),
                'Content-Type'  => 'application/json',
            ])->timeout(30)->post('https://api.openai.com/v1/chat/completions', [
                'model'       => 'gpt-3.5-turbo',
                'messages'    => [
                    ['role' => 'system', 'content' => 'You are a professional e-commerce copywriter. Write clear, persuasive product descriptions.'],
                    ['role' => 'user',   'content' => $prompt],
                ],
                'temperature' => 0.7,
                'max_tokens'  => 150,
            ]);

            if ($response->successful()) {
                $description = $response->json()['choices'][0]['message']['content'] ?? '';
                $creditService->deductCredits(4, 'ai_image', "AI description for: {$validated['pname']}", ['product_name' => $validated['pname']]);
                return response()->json(['success' => true, 'description' => trim($description)]);
            }

            return response()->json(['success' => false, 'message' => 'AI generation failed. Please try again.'], 500);
        } catch (\Exception $e) {
            Log::error('RD AI Description Error: '.$e->getMessage());
            return response()->json(['success' => false, 'message' => 'AI generation failed.'], 500);
        }
    }

    /**
     * POST /products/ai/features
     * Generate product features/specifications using AI. Costs 4 credits.
     */
    public function generateFeatures(Request $request, CreditService $creditService): JsonResponse
    {
        if (! $creditService->hasSufficientCredits(4)) {
            return response()->json([
                'success' => false,
                'message' => 'Insufficient credits. You need 4 credits to generate features.',
            ], 402);
        }

        set_time_limit(60);

        $validated = $request->validate([
            'pname'          => 'required|string',
            'sname'          => 'nullable|string',
            'category_id'    => 'nullable|integer',
            'subcategory_id' => 'nullable|integer',
            'pgms'           => 'nullable|string',
            'unit'           => 'nullable|string|max:20',
        ]);

        $categoryName    = isset($validated['category_id'])
            ? DB::table('category')->where('id', $validated['category_id'])->value('catname')
            : null;
        $subcategoryName = isset($validated['subcategory_id'])
            ? DB::table('subcategory')->where('id', $validated['subcategory_id'])->value('name')
            : null;

        $prompt  = "Generate detailed technical specifications for this product:\n";
        $prompt .= "Product: {$validated['pname']}";
        if (! empty($validated['sname'])) { $prompt .= " ({$validated['sname']})"; }
        if ($categoryName)                { $prompt .= "\nCategory: {$categoryName}"; }
        if ($subcategoryName)             { $prompt .= "\nSubcategory: {$subcategoryName}"; }
        if (! empty($validated['pgms']))  {
            $unitSuffix = ! empty($validated['unit']) ? ' '.$validated['unit'] : '';
            $prompt .= "\nSize/Weight: {$validated['pgms']}{$unitSuffix}";
        }
        $prompt .= "\n\nReturn a JSON array of specification sections. Choose section names that are most relevant for THIS specific product type.";
        $prompt .= "\nFor example: electronics → Display, Camera, Battery, Connectivity, Performance; food → Nutrition, Ingredients, Storage; clothing → Material, Fit, Care Instructions.";
        $prompt .= "\nUse 4–6 sections with 3–5 specific features each.";
        $prompt .= "\n\nExact JSON format:\n[{\"section\": \"Section Name\", \"features\": [{\"name\": \"Spec Name\", \"value\": \"Spec Value\"}]}]";

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer '.env('OPENAI_API_KEY'),
                'Content-Type'  => 'application/json',
            ])->timeout(45)->post('https://api.openai.com/v1/chat/completions', [
                'model'       => 'gpt-4o-mini',
                'messages'    => [
                    ['role' => 'system', 'content' => 'You are a product specification expert. Generate realistic, structured product specifications grouped by relevant sections based on the product type. Return only valid JSON — no markdown fences, no extra text.'],
                    ['role' => 'user',   'content' => $prompt],
                ],
                'temperature' => 0.7,
                'max_tokens'  => 1000,
            ]);

            if ($response->successful()) {
                $content  = trim($response->json()['choices'][0]['message']['content'] ?? '');
                $content  = preg_replace('/^```json\s*/i', '', $content);
                $content  = preg_replace('/\s*```$/', '', $content);
                $sections = json_decode($content, true);

                if (is_array($sections)) {
                    // Flatten sections into {feature_name, feature_value, section} rows
                    $flat = [];
                    foreach ($sections as $sec) {
                        $sectionName = $sec['section'] ?? 'General';
                        foreach ($sec['features'] ?? [] as $f) {
                            if (! empty($f['name']) && isset($f['value'])) {
                                $flat[] = [
                                    'feature_name'  => $f['name'],
                                    'feature_value' => $f['value'],
                                    'section'       => $sectionName,
                                ];
                            }
                        }
                    }
                    $creditService->deductCredits(4, 'ai_image', "AI features for: {$validated['pname']}", ['product_name' => $validated['pname']]);
                    return response()->json(['success' => true, 'features' => $flat]);
                }

                return response()->json(['success' => false, 'message' => 'Failed to parse AI response.'], 500);
            }

            return response()->json(['success' => false, 'message' => 'AI generation failed. Please try again.'], 500);
        } catch (\Exception $e) {
            Log::error('RD AI Features Error: '.$e->getMessage());
            return response()->json(['success' => false, 'message' => 'AI generation failed.'], 500);
        }
    }
}
