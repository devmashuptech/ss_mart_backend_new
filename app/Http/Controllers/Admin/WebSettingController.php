<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\WebSetting;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use OpenAI\Laravel\Facades\OpenAI;

class WebSettingController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $pages = WebSetting::where('store_id', $this->storeId())->orderBy('sort_order')->get();

        return Inertia::render('Admin/WebSettings/Index', [
            'pages' => $pages,
        ]);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        return Inertia::render('Admin/WebSettings/Create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'key' => 'required|string|max:255|unique:web_settings,key',
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'slug' => 'nullable|string|max:255|unique:web_settings,slug',
            'is_active' => 'boolean',
            'sort_order' => 'nullable|integer',
            'show_in_header' => 'boolean',
            'show_in_footer' => 'boolean',
        ]);

        // Generate slug if not provided
        if (empty($validated['slug'])) {
            $validated['slug'] = Str::slug($validated['title']);
        }

        $validated['store_id'] = $this->storeId();
        WebSetting::create($validated);

        return redirect()->route('admin.web-settings.index')
            ->with('success', 'Web setting created successfully.');
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(WebSetting $webSetting)
    {
        abort_if($webSetting->store_id !== $this->storeId(), 403);

        return Inertia::render('Admin/WebSettings/Edit', [
            'setting' => $webSetting,
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, WebSetting $webSetting)
    {
        abort_if($webSetting->store_id !== $this->storeId(), 403);
        $validated = $request->validate([
            'key' => 'required|string|max:255|unique:web_settings,key,'.$webSetting->id,
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'slug' => 'nullable|string|max:255|unique:web_settings,slug,'.$webSetting->id,
            'is_active' => 'boolean',
            'sort_order' => 'nullable|integer',
            'show_in_header' => 'boolean',
            'show_in_footer' => 'boolean',
        ]);

        // Generate slug if not provided
        if (empty($validated['slug'])) {
            $validated['slug'] = Str::slug($validated['title']);
        }

        $webSetting->update($validated);

        return redirect()->route('admin.web-settings.index')
            ->with('success', 'Web setting updated successfully.');
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(WebSetting $webSetting)
    {
        abort_if($webSetting->store_id !== $this->storeId(), 403);
        $webSetting->delete();

        return back()->with('success', 'Web setting deleted successfully.');
    }

    /**
     * Toggle setting active status
     */
    public function toggleStatus(WebSetting $webSetting)
    {
        abort_if($webSetting->store_id !== $this->storeId(), 403);
        $webSetting->update([
            'is_active' => ! $webSetting->is_active,
        ]);

        return back()->with('success', 'Setting status updated successfully.');
    }

    /**
     * Generate content using AI
     */
    public function generateContent(Request $request)
    {
        $validated = $request->validate([
            'page_type' => 'required|string',
            'business_name' => 'nullable|string',
            'business_type' => 'nullable|string',
            'additional_info' => 'nullable|string',
        ]);

        try {
            $prompt = $this->buildPrompt($validated);

            $result = OpenAI::chat()->create([
                'model' => 'gpt-3.5-turbo',
                'messages' => [
                    ['role' => 'system', 'content' => 'You are a professional content writer specializing in creating web page content for e-commerce businesses. Generate well-structured HTML content.'],
                    ['role' => 'user', 'content' => $prompt],
                ],
                'temperature' => 0.7,
                'max_tokens' => 1500,
            ]);

            $content = $result->choices[0]->message->content;

            return response()->json([
                'success' => true,
                'content' => $content,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'error' => 'Failed to generate content: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Build AI prompt based on user input
     */
    private function buildPrompt(array $data): string
    {
        $pageType = $data['page_type'];
        $businessName = $data['business_name'] ?? 'our business';
        $businessType = $data['business_type'] ?? 'e-commerce store';
        $additionalInfo = $data['additional_info'] ?? '';

        $prompts = [
            'about_us' => "Create an 'About Us' page for {$businessName}, a {$businessType}. {$additionalInfo}. Include sections about company history, mission, values, and team. Format in HTML with proper headings and paragraphs.",

            'privacy_policy' => "Generate a comprehensive Privacy Policy for {$businessName}, a {$businessType}. {$additionalInfo}. Include sections on data collection, usage, cookies, third-party services, user rights, and contact information. Use proper HTML formatting with headings.",

            'terms_conditions' => "Create detailed Terms and Conditions for {$businessName}, a {$businessType}. {$additionalInfo}. Cover account terms, user obligations, intellectual property, limitations of liability, and governing law. Format in HTML.",

            'refund_policy' => "Write a clear Refund Policy for {$businessName}, a {$businessType}. {$additionalInfo}. Include refund eligibility, timeframe, process, exceptions, and contact details. Use HTML formatting.",

            'cancellation_policy' => "Generate a Cancellation Policy for {$businessName}, a {$businessType}. {$additionalInfo}. Explain how customers can cancel orders, timeframes, refund implications, and exceptions. Format in HTML.",

            'contact_us' => "Create a Contact Us page for {$businessName}, a {$businessType}. {$additionalInfo}. Include company contact information, support hours, and a welcoming message. Use HTML formatting.",
        ];

        return $prompts[$pageType] ?? "Create a professional web page content for '{$pageType}' for {$businessName}. {$additionalInfo}";
    }
}
