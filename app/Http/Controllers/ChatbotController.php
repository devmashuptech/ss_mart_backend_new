<?php

namespace App\Http\Controllers;

use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class ChatbotController extends Controller
{
    // ─── OpenAI Tool Definitions ──────────────────────────────────────────────

    private static function tools(): array
    {
        return [
            [
                'type' => 'function',
                'function' => [
                    'name' => 'check_delivery',
                    'description' => 'Check whether we deliver to a specific location — accepts a pincode number, area name, city, district, or state name.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => [
                            'query' => [
                                'type' => 'string',
                                'description' => 'The pincode, area name, city, district, or state to check for delivery availability.',
                            ],
                        ],
                        'required' => ['query'],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'search_products',
                    'description' => 'Search for products by name or keyword. Returns product name, price, selling price, discount, stock availability, and category.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => [
                            'query' => [
                                'type' => 'string',
                                'description' => 'Product name, brand, or keyword to search.',
                            ],
                        ],
                        'required' => ['query'],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'get_active_deals',
                    'description' => 'Get all currently active deals, discounts, offers, and promotions available in the store.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => (object) [],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'get_order_status',
                    'description' => 'Look up the status and details of a customer order. Use this when the customer asks about their order.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => [
                            'order_number' => [
                                'type' => 'string',
                                'description' => 'The order number (e.g. ORD-1234). Optional — if omitted and user is logged in, returns recent orders.',
                            ],
                        ],
                        'required' => [],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'list_categories',
                    'description' => 'List all product categories available in the store. Use when the customer asks what categories or types of products are available.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => (object) [],
                    ],
                ],
            ],
        ];
    }

    // ─── Tool Implementations ─────────────────────────────────────────────────

    private static function toolCheckDelivery(string $query): string
    {
        $settings = Setting::allSettings();
        $mode = $settings['delivery_mode'] ?? 'pincode';
        $query = trim($query);

        if ($mode === 'pincode') {
            // Try exact numeric pincode first
            if (ctype_digit($query)) {
                $row = DB::table('delivery_pincodes')
                    ->where('pincode', $query)
                    ->where('status', 1)
                    ->first();

                if ($row) {
                    return json_encode([
                        'deliverable' => true,
                        'pincode' => $row->pincode,
                        'area' => $row->area_name,
                        'charge' => $row->delivery_charge,
                    ]);
                }

                return json_encode([
                    'deliverable' => false,
                    'pincode' => $query,
                    'message' => 'We currently do not deliver to this pincode.',
                ]);
            }

            // Text search on area_name (area / city / district)
            $rows = DB::table('delivery_pincodes')
                ->where('status', 1)
                ->where('area_name', 'LIKE', "%{$query}%")
                ->select('pincode', 'area_name', 'delivery_charge')
                ->limit(5)
                ->get()
                ->toArray();

            if (count($rows) > 0) {
                return json_encode([
                    'deliverable' => true,
                    'matches' => $rows,
                ]);
            }

            return json_encode([
                'deliverable' => false,
                'query' => $query,
                'message' => 'We could not find any serviceable pincodes matching that area name.',
            ]);
        }

        // State-based delivery
        $row = DB::table('delivery_states')
            ->where('status', 1)
            ->where('state_name', 'LIKE', "%{$query}%")
            ->first();

        if ($row) {
            return json_encode([
                'deliverable' => true,
                'state' => $row->state_name,
                'charge' => $row->delivery_charge,
            ]);
        }

        return json_encode([
            'deliverable' => false,
            'query' => $query,
            'message' => 'We currently do not deliver to this state/region.',
        ]);
    }

    private static function toolSearchProducts(string $query): string
    {
        // ── Step 1: Fetch all active product names + categories from DB ────────
        $allProducts = DB::table('product as p')
            ->leftJoin('category as c', 'p.cid', '=', 'c.id')
            ->where('p.status', 1)
            ->select('p.pname', 'c.catname')
            ->get()
            ->toArray();

        if (empty($allProducts)) {
            return json_encode(['found' => false, 'message' => 'No products available in the store.']);
        }

        // ── Step 2: Ask AI to intelligently match products against the query ───
        // Build compact catalog: "Product Name [Category]"
        $catalogLines = [];
        foreach ($allProducts as $p) {
            $line = $p->pname;
            if (! empty($p->catname)) {
                $line .= " [{$p->catname}]";
            }
            $catalogLines[] = $line;
        }
        $catalog = implode("\n", $catalogLines);

        $apiKey = env('OPENAI_API_KEY');
        $matchedNames = [];

        $aiResponse = Http::withHeaders([
            'Authorization' => "Bearer {$apiKey}",
            'Content-Type' => 'application/json',
        ])->timeout(15)->post('https://api.openai.com/v1/chat/completions', [
            'model' => 'gpt-3.5-turbo',
            'messages' => [
                [
                    'role' => 'system',
                    'content' => 'You are a product-matching assistant. Given a product catalog and a customer search query, identify which products match. Use general knowledge to infer product types — e.g. "Samsung Galaxy" and "Nokia" are mobile phones, "Dove" is a soap/personal care product, "Lays" is a snack. Return JSON in this exact format: {"matches": ["Exact Product Name 1", "Exact Product Name 2"]}. Use the exact product names as they appear in the catalog. Return {"matches": []} if nothing matches.',
                ],
                [
                    'role' => 'user',
                    'content' => "Catalog:\n{$catalog}\n\nCustomer search: \"{$query}\"",
                ],
            ],
            'temperature' => 0,
            'max_tokens' => 400,
            'response_format' => ['type' => 'json_object'],
        ]);

        if ($aiResponse->successful()) {
            $content = $aiResponse->json()['choices'][0]['message']['content'] ?? '{}';
            $decoded = json_decode($content, true);
            $matchedNames = is_array($decoded['matches'] ?? null) ? $decoded['matches'] : [];
        }

        // ── Step 3: Fetch full details for AI-matched products ─────────────────
        $rows = [];
        if (! empty($matchedNames)) {
            $rows = DB::table('product as p')
                ->leftJoin('category as c', 'p.cid', '=', 'c.id')
                ->where('p.status', 1)
                ->whereIn('p.pname', $matchedNames)
                ->select('p.pname', 'p.pprice', 'p.sprice', 'p.discount',
                    'p.stock', 'p.pgms', 'p.is_weight_based', 'c.catname')
                ->limit(6)->get()->toArray();
        }

        // ── Step 4: Fallback — simple LIKE search if AI matched nothing ─────────
        if (empty($rows)) {
            $like = '%'.trim($query).'%';
            $rows = DB::table('product as p')
                ->leftJoin('category as c', 'p.cid', '=', 'c.id')
                ->where('p.status', 1)
                ->where(function ($q) use ($like) {
                    $q->where('p.pname', 'LIKE', $like)
                        ->orWhere('p.sname', 'LIKE', $like)
                        ->orWhere('c.catname', 'LIKE', $like);
                })
                ->select('p.pname', 'p.pprice', 'p.sprice', 'p.discount',
                    'p.stock', 'p.pgms', 'p.is_weight_based', 'c.catname')
                ->limit(6)->get()->toArray();
        }

        if (empty($rows)) {
            return json_encode(['found' => false, 'message' => 'No products found matching that search.']);
        }

        $results = array_map(function ($r) {
            return [
                'name' => $r->pname,
                'category' => $r->catname ?? 'General',
                'mrp' => (float) $r->pprice,
                'selling_price' => (float) $r->sprice,
                'discount_pct' => (int) $r->discount,
                'in_stock' => (int) $r->stock > 0,
                'size' => ! empty($r->pgms) ? $r->pgms : null,
            ];
        }, $rows);

        return json_encode(['found' => true, 'count' => count($results), 'products' => $results]);
    }

    private static function toolGetActiveDeals(): string
    {
        $now = now()->toDateTimeString();

        $deals = DB::table('deals')
            ->where('is_active', 1)
            ->where(function ($q) use ($now) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', $now);
            })
            ->where(function ($q) use ($now) {
                $q->whereNull('ends_at')->orWhere('ends_at', '>=', $now);
            })
            ->select('title', 'description', 'badge_label', 'type', 'value', 'buy_qty', 'get_qty', 'ends_at')
            ->orderBy('id', 'desc')
            ->limit(8)
            ->get()
            ->toArray();

        if (count($deals) === 0) {
            return json_encode(['found' => false, 'message' => 'No active deals at the moment.']);
        }

        $results = array_map(function ($d) {
            $desc = match ($d->type) {
                'percentage' => "{$d->value}% off",
                'fixed' => "₹{$d->value} off",
                'flat_price' => "Flat price ₹{$d->value}",
                'buy_x_get_y' => "Buy {$d->buy_qty} Get {$d->get_qty} Free",
                default => $d->type,
            };

            return [
                'title' => $d->title,
                'deal' => $desc,
                'badge' => $d->badge_label,
                'expires' => $d->ends_at,
                'details' => $d->description,
            ];
        }, $deals);

        return json_encode(['found' => true, 'count' => count($results), 'deals' => $results]);
    }

    private static function toolGetOrderStatus(Request $request, ?string $orderNumber): string
    {
        $user = $request->user();

        if (! $user && ! $orderNumber) {
            return json_encode([
                'found' => false,
                'message' => 'Please provide your order number, or log in to view your orders.',
            ]);
        }

        $queryBuilder = DB::table('online_orders')
            ->select('order_no', 'status', 'total_amount', 'delivery_charge', 'payment_method', 'created_at');

        if ($orderNumber) {
            $queryBuilder->where('order_no', $orderNumber);
            if ($user) {
                $queryBuilder->where('user_id', $user->id);
            }
            $order = $queryBuilder->first();
        } else {
            // Authenticated user — show last 3 orders
            $orders = $queryBuilder
                ->where('user_id', $user->id)
                ->orderBy('created_at', 'desc')
                ->limit(3)
                ->get()
                ->toArray();

            if (count($orders) === 0) {
                return json_encode(['found' => false, 'message' => 'No orders found for your account.']);
            }

            return json_encode(['found' => true, 'orders' => $orders]);
        }

        if (! $order) {
            return json_encode([
                'found' => false,
                'message' => "No order found with number {$orderNumber}.",
            ]);
        }

        return json_encode([
            'found' => true,
            'order_no' => $order->order_no,
            'status' => $order->status,
            'total' => $order->total_amount,
            'delivery_charge' => $order->delivery_charge,
            'payment_method' => $order->payment_method,
            'placed_on' => $order->created_at,
        ]);
    }

    private static function toolListCategories(): string
    {
        $cats = DB::table('category')
            ->select('id', 'catname')
            ->orderBy('catname')
            ->get()
            ->toArray();

        if (count($cats) === 0) {
            return json_encode(['found' => false, 'message' => 'No categories found.']);
        }

        $names = array_column($cats, 'catname');

        return json_encode(['found' => true, 'categories' => $names]);
    }

    // ─── Tool Dispatcher ──────────────────────────────────────────────────────

    private function dispatchTool(Request $request, string $name, array $args): string
    {
        return match ($name) {
            'check_delivery' => self::toolCheckDelivery($args['query'] ?? ''),
            'search_products' => self::toolSearchProducts($args['query'] ?? ''),
            'get_active_deals' => self::toolGetActiveDeals(),
            'get_order_status' => self::toolGetOrderStatus($request, $args['order_number'] ?? null),
            'list_categories' => self::toolListCategories(),
            default => json_encode(['error' => "Unknown tool: {$name}"]),
        };
    }

    // ─── Main Handler ─────────────────────────────────────────────────────────

    public function message(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => 'required|string|max:1000',
            'history' => 'nullable|array|max:20',
            'history.*.role' => 'required|in:user,assistant',
            'history.*.content' => 'required|string|max:2000',
        ]);

        $settings = Setting::allSettings();

        if (($settings['chatbot_enabled'] ?? '0') !== '1') {
            return response()->json(['error' => 'Chatbot is disabled.'], 403);
        }

        $botName = $settings['chatbot_name'] ?? 'Assistant';
        $whatsappRaw = trim($settings['whatsapp_number'] ?? '');
        $contactNumber = preg_replace('/\D/', '', $whatsappRaw);

        $fallback = $contactNumber
            ? "If you cannot answer, tell the customer to contact support on +{$contactNumber} (WhatsApp/call)."
            : 'If you cannot answer, politely say you can only help with topics related to this website.';

        $systemPrompt = "You are {$botName}, a friendly and helpful customer assistant for this online store.\n"
            ."Answer in a concise, warm tone (2-5 sentences). Use bullet points for lists.\n"
            ."{$fallback}\n\n"
            ."## Tool usage rules\n"
            ."- Use `search_products` when the customer asks whether a product is available, asks for its price, weight, or stock — i.e. any question about a specific product.\n"
            ."- Use `check_delivery` when the customer asks about delivery to a specific pincode, area, city, or state.\n"
            ."- Use `get_active_deals` when the customer asks about offers, discounts, or deals.\n"
            ."- Use `get_order_status` when the customer asks about their order.\n"
            ."- Use `list_categories` when the customer asks what types of products are available.\n"
            ."- The Store Context below is maintained by the store owner. If the context explicitly says a product/service IS available, trust that even if the search tool returns empty results.\n"
            ."- If the search tool returns results, confirm availability based on those results.\n"
            ."- Only say a product is unavailable if BOTH the search tool returns nothing AND the Store Context does not mention it.\n";

        // Build structured context from QA fields
        $qaLabels = [
            'store_name' => 'Store name',
            'business_type' => 'Business type',
            'hours' => 'Operating hours',
            'areas' => 'Delivery areas',
            'min_order' => 'Minimum order',
            'free_delivery_above' => 'Free delivery above',
            'payment_methods' => 'Payment methods',
            'return_policy' => 'Return / refund policy',
            'support_contact' => 'Support contact',
        ];

        $qa = json_decode($settings['chatbot_qa'] ?? '{}', true) ?: [];
        $qaLines = [];
        foreach ($qaLabels as $key => $label) {
            $val = trim($qa[$key] ?? '');
            if ($val !== '') {
                $qaLines[] = "- {$label}: {$val}";
            }
        }

        $contextExtra = trim($settings['chatbot_context_extra'] ?? '');
        $contextLegacy = trim($settings['chatbot_context'] ?? '');

        $contextBlock = '';
        if ($qaLines) {
            $contextBlock .= implode("\n", $qaLines)."\n";
        }
        if ($contextExtra !== '') {
            $contextBlock .= "\n".$contextExtra."\n";
        } elseif ($contextLegacy !== '') {
            // Backward compat: use legacy field if extra is empty
            $contextBlock .= "\n".$contextLegacy."\n";
        }

        if ($contextBlock !== '') {
            $systemPrompt .= "\n--- Store Context ---\n".trim($contextBlock)."\n--- End Context ---\n";
        }

        // Build message array
        $messages = [['role' => 'system', 'content' => $systemPrompt]];

        foreach (($validated['history'] ?? []) as $msg) {
            $messages[] = ['role' => $msg['role'], 'content' => $msg['content']];
        }

        $messages[] = ['role' => 'user', 'content' => $validated['message']];

        $apiKey = env('OPENAI_API_KEY');

        try {
            // Allow up to 3 tool-call rounds to prevent infinite loops
            for ($round = 0; $round < 3; $round++) {
                $response = Http::withHeaders([
                    'Authorization' => "Bearer {$apiKey}",
                    'Content-Type' => 'application/json',
                ])->timeout(30)->post('https://api.openai.com/v1/chat/completions', [
                    'model' => 'gpt-3.5-turbo',
                    'messages' => $messages,
                    'tools' => self::tools(),
                    'tool_choice' => 'auto',
                    'temperature' => 0.5,
                    'max_tokens' => 500,
                ]);

                if (! $response->successful()) {
                    Log::error('Chatbot OpenAI error', ['status' => $response->status(), 'body' => $response->body()]);

                    return response()->json(['error' => 'AI service unavailable.'], 500);
                }

                $choice = $response->json()['choices'][0] ?? null;
                $finishReason = $choice['finish_reason'] ?? 'stop';
                $assistantMsg = $choice['message'] ?? [];

                // Append the assistant turn (may contain tool_calls)
                $messages[] = $assistantMsg;

                // If the model chose to call tools, execute them
                if ($finishReason === 'tool_calls' && ! empty($assistantMsg['tool_calls'])) {
                    foreach ($assistantMsg['tool_calls'] as $toolCall) {
                        $name = $toolCall['function']['name'] ?? '';
                        $args = json_decode($toolCall['function']['arguments'] ?? '{}', true) ?? [];
                        $result = $this->dispatchTool($request, $name, $args);

                        // Append the tool result
                        $messages[] = [
                            'role' => 'tool',
                            'tool_call_id' => $toolCall['id'],
                            'content' => $result,
                        ];
                    }

                    // Continue to next round to get the final answer
                    continue;
                }

                // Model produced a regular reply — return it
                $reply = trim($assistantMsg['content'] ?? '');

                return response()->json(['reply' => $reply]);
            }

            // Exhausted rounds without a final answer — return last content if any
            $lastContent = trim(end($messages)['content'] ?? '');

            return response()->json(['reply' => $lastContent ?: 'Sorry, I could not get a response. Please try again.']);

        } catch (\Exception $e) {
            Log::error('Chatbot exception: '.$e->getMessage());

            return response()->json(['error' => 'Something went wrong.'], 500);
        }
    }
}
