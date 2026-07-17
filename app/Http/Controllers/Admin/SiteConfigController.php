<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class SiteConfigController extends Controller
{
    public static array $defaults = [
        // Footer
        'footer_text' => '',
        'footer_custom_html' => '',

        // Marquee
        'marquee_enabled' => '0',
        'marquee_messages' => 'Free delivery on orders above ₹500|New arrivals every week|Special offers just for you',
        'marquee_bg_color' => '#1a1a1a',
        'marquee_text_color' => '#ffffff',
        'marquee_transition' => 'scroll',
        'marquee_speed' => 'medium',

        // Redirect Popup
        'popup_enabled' => '0',
        'popup_trigger' => 'delay',
        'popup_delay' => '3',
        'popup_title' => '',
        'popup_body' => '',
        'popup_btn_label' => 'Shop Now',
        'popup_btn_url' => '/products',
        'popup_once_per_session' => '1',
        'popup_image' => '',
        'site_features' => '[{"icon":"TrendingUp","title":"Best Prices","subtitle":"Competitive pricing"},{"icon":"Clock","title":"Fast Delivery","subtitle":"Same day delivery"},{"icon":"Shield","title":"Quality Products","subtitle":"Fresh & verified"},{"icon":"ShoppingCart","title":"Easy Shopping","subtitle":"Simple checkout"}]',

        // AI Chatbot
        'chatbot_enabled' => '0',
        'chatbot_name' => 'Assistant',
        'chatbot_placeholder' => 'Ask me anything…',
        'chatbot_context' => '',
        'chatbot_qa' => '{}',
        'chatbot_context_extra' => '',
        'chatbot_bg_color' => '',
        'chatbot_text_color' => '',

        // Cookie Consent
        'cookie_enabled' => '0',
        'cookie_text' => 'We use cookies to improve your experience. By continuing to use our site, you agree to our cookie policy.',
        'cookie_btn_text' => 'Accept',
        'cookie_policy_url' => '/privacy-policy',

        // Social Proof Bar
        'social_proof_enabled' => '0',
        'social_proof_text' => '⭐ 4.8 rated  •  10,000+ happy customers  •  Free delivery available',

        // Social Media Links
        'social_facebook' => '',
        'social_instagram' => '',
        'social_youtube' => '',

        // App Download Banner
        'app_download_enabled' => '1',

        // Custom Buttons / Links
        'custom_buttons' => '[]',

        // Social Links Location
        'social_links_location' => 'footer',

        // Header Layout & Branding
        'search_separate_row' => '0',
        'app_caption' => '',

        // Home Page Section Order
        'home_sections_order' => '[{"key":"banner","enabled":true},{"key":"features","enabled":true},{"key":"app_download","enabled":true},{"key":"categories","enabled":true},{"key":"featured_products","enabled":true},{"key":"hot_deals","enabled":true},{"key":"popular_products","enabled":true},{"key":"cta","enabled":true}]',

        // POS Layout
        'pos_layout' => 'general',
        'pos_cols' => '4',

        // Page Loader
        'loader_enabled' => '0',
        'loader_type' => 'spinner',
        'loader_bg_color' => '#ffffff',
        'loader_accent_color' => '#000000',
        'loader_show_logo' => '0',
        'loader_text' => '',
        'loader_min_duration' => '500',
        'loader_fade_duration' => '400',

        // Firebase Web Config
        'firebase_api_key' => '',
        'firebase_auth_domain' => '',
        'firebase_project_id' => '',
        'firebase_storage_bucket' => '',
        'firebase_messaging_sender_id' => '',
        'firebase_app_id' => '',
        'firebase_measurement_id' => '',
        'firebase_vapid_key' => '',
    ];

    public function index()
    {
        $all = Setting::allSettings();
        $config = [];

        foreach (self::$defaults as $key => $default) {
            $config[$key] = $all[$key] ?? $default;
        }

        return Inertia::render('Admin/SiteConfig/Index', ['config' => $config]);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'footer_text' => 'nullable|string',
            'footer_custom_html' => 'nullable|string',
            'marquee_enabled' => 'required|in:0,1',
            'marquee_messages' => 'nullable|string',
            'marquee_bg_color' => 'required|string|max:20',
            'marquee_text_color' => 'required|string|max:20',
            'marquee_transition' => 'required|in:scroll,fade,slide-up,flip',
            'marquee_speed' => 'required|in:slow,medium,fast',
            'popup_enabled' => 'required|in:0,1',
            'popup_trigger' => 'required|in:load,delay,exit',
            'popup_delay' => 'required|integer|min:0|max:60',
            'popup_title' => 'nullable|string|max:200',
            'popup_body' => 'nullable|string',
            'popup_btn_label' => 'nullable|string|max:100',
            'popup_btn_url' => 'nullable|string|max:500',
            'popup_once_per_session' => 'required|in:0,1',
            'popup_image' => 'nullable|string|max:1000',
            'site_features' => 'nullable|string',
            'chatbot_enabled' => 'required|in:0,1',
            'chatbot_name' => 'nullable|string|max:100',
            'chatbot_placeholder' => 'nullable|string|max:200',
            'chatbot_context' => 'nullable|string',
            'chatbot_qa' => 'nullable|string',
            'chatbot_context_extra' => 'nullable|string',
            'chatbot_bg_color' => 'nullable|string|max:30',
            'chatbot_text_color' => 'nullable|string|max:30',
            'cookie_enabled' => 'required|in:0,1',
            'cookie_text' => 'nullable|string',
            'cookie_btn_text' => 'nullable|string|max:100',
            'cookie_policy_url' => 'nullable|string|max:500',
            'social_proof_enabled' => 'required|in:0,1',
            'social_proof_text' => 'nullable|string',
            'social_facebook' => 'nullable|string|max:500',
            'social_instagram' => 'nullable|string|max:500',
            'social_youtube' => 'nullable|string|max:500',
            'app_download_enabled' => 'required|in:0,1',
            'custom_buttons' => 'nullable|string',
            'social_links_location' => 'required|in:header,footer,both',
            'search_separate_row' => 'required|in:0,1',
            'app_caption' => 'nullable|string|max:100',
            'home_sections_order' => 'nullable|string',
            'pos_layout' => 'required|in:general,sidebar,cart-first',
            'pos_cols' => 'required|in:2,3,4,5,6,7,8',
            'loader_enabled' => 'required|in:0,1',
            'loader_type' => 'required|in:spinner,dots,bar,logo_pulse',
            'loader_bg_color' => 'required|string|max:30',
            'loader_accent_color' => 'required|string|max:30',
            'loader_show_logo' => 'required|in:0,1',
            'loader_text' => 'nullable|string|max:200',
            'loader_min_duration' => 'required|integer|min:0|max:10000',
            'loader_fade_duration' => 'required|integer|min:100|max:2000',
        ]);

        foreach ($data as $key => $value) {
            Setting::set($key, $value ?? '');
        }

        return response()->json([
            'type' => 'success',
            'message' => 'Site configuration saved successfully.',
        ]);
    }

    /**
     * Update Firebase configuration (web config fields + optional service account JSON upload).
     */
    public function updateFirebase(Request $request): JsonResponse
    {
        $request->validate([
            'firebase_api_key' => 'nullable|string|max:200',
            'firebase_auth_domain' => 'nullable|string|max:200',
            'firebase_project_id' => 'nullable|string|max:200',
            'firebase_storage_bucket' => 'nullable|string|max:200',
            'firebase_messaging_sender_id' => 'nullable|string|max:200',
            'firebase_app_id' => 'nullable|string|max:200',
            'firebase_measurement_id' => 'nullable|string|max:200',
            'service_account_json' => 'nullable|file|max:64',
        ]);

        // Save web config fields to settings
        $webKeys = [
            'firebase_api_key', 'firebase_auth_domain', 'firebase_project_id',
            'firebase_storage_bucket', 'firebase_messaging_sender_id',
            'firebase_app_id', 'firebase_measurement_id', 'firebase_vapid_key',
        ];
        foreach ($webKeys as $key) {
            if ($request->has($key)) {
                Setting::set($key, $request->input($key) ?? '');
            }
        }

        // Handle service account JSON file upload
        if ($request->hasFile('service_account_json')) {
            $file = $request->file('service_account_json');
            $content = file_get_contents($file->getRealPath());
            $json = json_decode($content, true);

            if (! $json || empty($json['type']) || empty($json['project_id']) || empty($json['private_key'])) {
                return response()->json([
                    'type' => 'error',
                    'message' => 'Invalid Firebase service account JSON — required fields missing.',
                ], 422);
            }

            $dir = storage_path('firebase');
            if (! is_dir($dir)) {
                mkdir($dir, 0755, true);
            }
            file_put_contents($dir.'/firebase-service-account.json', $content);
        }

        // Regenerate the public service worker with updated web config
        $this->regenerateFirebaseSW();

        return response()->json([
            'type' => 'success',
            'message' => 'Firebase configuration saved. Service worker regenerated.',
        ]);
    }

    /**
     * Write public/firebase-messaging-sw.js from current settings.
     */
    private function regenerateFirebaseSW(): void
    {
        $s = Setting::allSettings();

        $apiKey = addslashes($s['firebase_api_key'] ?? '');
        $authDomain = addslashes($s['firebase_auth_domain'] ?? '');
        $projectId = addslashes($s['firebase_project_id'] ?? '');
        $bucket = addslashes($s['firebase_storage_bucket'] ?? '');
        $senderId = addslashes($s['firebase_messaging_sender_id'] ?? '');
        $appId = addslashes($s['firebase_app_id'] ?? '');
        $measureId = addslashes($s['firebase_measurement_id'] ?? '');

        $js = <<<JS
        // Firebase messaging service worker
        // Auto-generated from admin configuration — do not edit manually.

        importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js');
        importScripts('https://www.gstatic.com/firebasejs/10.7.1/firebase-messaging-compat.js');

        const firebaseConfig = {
            apiKey: '$apiKey',
            authDomain: '$authDomain',
            projectId: '$projectId',
            storageBucket: '$bucket',
            messagingSenderId: '$senderId',
            appId: '$appId',
            measurementId: '$measureId',
        };

        firebase.initializeApp(firebaseConfig);

        const messaging = firebase.messaging();

        messaging.onBackgroundMessage((payload) => {
            const notificationTitle = payload.notification?.title || 'New Notification';
            const notificationOptions = {
                body: payload.notification?.body || '',
                icon: '/logo.png',
                badge: '/logo.png',
                data: payload.data || {},
            };
            self.registration.showNotification(notificationTitle, notificationOptions);
        });

        self.addEventListener('notificationclick', (event) => {
            event.notification.close();
            const data = event.notification.data;
            let url = '/';
            if (data.type === 'order' && data.order_no) {
                url = '/order/confirmation/' + data.order_no;
            } else if (data.type === 'new_order' && data.order_no) {
                url = '/admin/orders/' + data.order_no;
            }
            event.waitUntil(clients.openWindow(url));
        });
        JS;

        file_put_contents(public_path('firebase-messaging-sw.js'), $js);
    }

    public function generateFeatures(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'business_category' => 'required|string|max:200',
        ]);

        $category = $validated['business_category'];

        $prompt = "Generate exactly 4 home-page feature highlights for a '{$category}' business website.\n"
                ."Each feature must convince visitors to shop here. Return a JSON array with exactly 4 objects.\n"
                ."Each object must have:\n"
                ."  icon  (one of: TrendingUp, Clock, Shield, ShoppingCart, Truck, Star, Package, Zap, Award, Gift, CreditCard, Phone, Heart, CheckCircle, Headphones, Leaf, ThumbsUp)\n"
                ."  title   (2-4 words, title-case)\n"
                ."  subtitle (3-6 words, sentence-case)\n"
                .'Return ONLY the raw JSON array, no markdown, no explanation.';

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer '.env('OPENAI_API_KEY'),
                'Content-Type' => 'application/json',
            ])->timeout(30)->post('https://api.openai.com/v1/chat/completions', [
                'model' => 'gpt-3.5-turbo',
                'messages' => [
                    ['role' => 'system', 'content' => 'You are a UX copywriter. Output only valid JSON arrays, no markdown.'],
                    ['role' => 'user', 'content' => $prompt],
                ],
                'temperature' => 0.7,
                'max_tokens' => 300,
            ]);

            if ($response->successful()) {
                $raw = trim($response->json()['choices'][0]['message']['content'] ?? '[]');
                $raw = preg_replace('/^```[a-z]*\n?|\n?```$/', '', $raw);
                $features = json_decode($raw, true);

                if (! is_array($features)) {
                    return response()->json(['success' => false, 'message' => 'AI returned unexpected format.'], 500);
                }

                return response()->json(['success' => true, 'features' => $features]);
            }

            return response()->json(['success' => false, 'message' => 'OpenAI request failed.'], 500);
        } catch (\Exception $e) {
            Log::error('OpenAI generate-features: '.$e->getMessage());

            return response()->json(['success' => false, 'message' => 'Failed to generate features.'], 500);
        }
    }

    public function generateFooterContent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'field' => 'required|in:footer_text,footer_custom_html',
            'business_category' => 'required|string|max:200',
            'layout_type' => 'nullable|string|max:100',
        ]);

        $field = $validated['field'];
        $category = $validated['business_category'];
        $layoutType = $validated['layout_type'] ?? 'auto';
        $appName = Setting::get('app_name', config('app.name', 'Our Store'));

        if ($field === 'footer_text') {
            $prompt = "Write a short footer tagline / copyright line for a '{$category}' e-commerce store called '{$appName}'.\n"
                    .'It should be 1-2 sentences, friendly, include the current year ('.date('Y')."), brand name, and a brief value prop.\n"
                    .'Return ONLY the plain text (no HTML, no markdown, no quotes).';
            $system = 'You are a concise marketing copywriter. Output only the requested text, nothing else.';
        } else {
            $layoutLabels = [
                'payment-methods' => 'Payment Methods (show accepted payment icons/names in a styled grid)',
                'why-choose-us' => 'Why Choose Us (3-4 bullet points with emoji icons and short descriptions)',
                'quick-links' => 'Quick Links (a styled list of common store links: Home, Shop, About, Contact, FAQs)',
                'policies' => 'Policies (list with icons: Shipping, Returns, Privacy, Terms)',
                'testimonial' => 'Customer Testimonial (1 featured quote with star rating and customer name)',
                'newsletter' => 'Newsletter Signup (compact inline email form with a call-to-action)',
                'contact-info' => 'Contact Info (phone, email, hours in a clean icon-list layout)',
                'auto' => 'an appropriate footer column',
            ];
            $layout = $layoutLabels[$layoutType] ?? $layoutLabels['auto'];

            $prompt = "Create a visually polished HTML section for a footer column on a '{$category}' e-commerce store called '{$appName}'.\n"
                    ."Section type: {$layout}.\n"
                    ."Design requirements:\n"
                    ."- Use Tailwind CSS utility classes throughout for spacing, typography, colors and layout.\n"
                    ."- Use a CSS grid or flexbox layout where appropriate (e.g. grid grid-cols-2 gap-2, flex flex-wrap gap-3).\n"
                    ."- Apply text sizing: heading with text-sm font-semibold uppercase tracking-wide text-white/90 mb-3, body with text-sm text-white/70.\n"
                    ."- Inline SVG icons or Unicode characters/emojis are welcome for visual flair.\n"
                    ."- The footer background is dark (slate-800 / slate-900), so use light text classes (text-white, text-white/70, text-white/50).\n"
                    ."- Links should have class hover:text-white transition-colors.\n"
                    ."- Keep it compact and tasteful — no extra wrapper padding (the column already has px-4).\n"
                    ."- Be creative but production-ready.\n"
                    .'Return ONLY the raw HTML (starting with <div ...) — no markdown fences, no explanation.';
            $system = 'You are a senior frontend developer who writes clean, production-ready Tailwind HTML. Output only raw HTML — no markdown, no code fences, no commentary.';
        }

        try {
            $response = Http::withHeaders([
                'Authorization' => 'Bearer '.env('OPENAI_API_KEY'),
                'Content-Type' => 'application/json',
            ])->timeout(30)->post('https://api.openai.com/v1/chat/completions', [
                'model' => 'gpt-3.5-turbo',
                'messages' => [
                    ['role' => 'system', 'content' => $system],
                    ['role' => 'user',   'content' => $prompt],
                ],
                'temperature' => 0.7,
                'max_tokens' => 700,
            ]);

            if ($response->successful()) {
                $content = trim($response->json()['choices'][0]['message']['content'] ?? '');
                $content = preg_replace('/^```[a-z]*\n?|\n?```$/', '', $content);

                return response()->json(['success' => true, 'content' => $content]);
            }

            return response()->json(['success' => false, 'message' => 'OpenAI request failed.'], 500);
        } catch (\Exception $e) {
            Log::error('OpenAI generate-footer: '.$e->getMessage());

            return response()->json(['success' => false, 'message' => 'Failed to generate content.'], 500);
        }
    }
}
