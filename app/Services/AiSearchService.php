<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use OpenAI\Laravel\Facades\OpenAI;

class AiSearchService
{
    /** Max products sent to AI context (token budget). */
    private const MAX_PRODUCTS = 500;

    /** Description character limit per product. */
    private const DESC_LIMIT = 150;

    /** Cache TTL for the product catalogue (seconds). */
    private const CACHE_TTL = 120;

    /**
     * Resolve product IDs and the corrected query via OpenAI.
     *
     * Returns:
     *   [
     *     'ids'             => int[],   // matching product IDs, best match first
     *     'corrected_query' => string,  // spelling-corrected / interpreted query
     *   ]
     *
     * Falls back to a plain LIKE search if OpenAI fails.
     */
    public function resolve(string $query): array
    {
        try {
            $catalogue = $this->getCompactCatalogue();

            if (empty($catalogue)) {
                return ['ids' => [], 'corrected_query' => $query];
            }

            return $this->askAi($query, $catalogue);
        } catch (\Exception $e) {
            Log::warning('AiSearchService: AI failed, falling back to keyword search. ' . $e->getMessage());

            return [
                'ids'             => $this->fallbackIds($query),
                'corrected_query' => $query,
            ];
        }
    }

    /**
     * Convenience wrapper – returns only the IDs array (backward compat).
     *
     * @return int[]
     */
    public function resolveIds(string $query): array
    {
        return $this->resolve($query)['ids'];
    }

    /**
     * Return compact catalogue joined with category & subcategory (cached).
     */
    public function getCompactCatalogue(): array
    {
        return Cache::remember('ai_search_catalogue', self::CACHE_TTL, function () {
            return DB::table('product as p')
                ->leftJoin('category as c',    'c.id',  '=', 'p.cid')
                ->leftJoin('subcategory as sc', 'sc.id', '=', 'p.sid')
                ->where('p.status', 1)
                ->select('p.id', 'p.pname', 'p.sname', 'p.psdesc', 'p.pgms', 'p.unit', 'c.catname', 'sc.name as subcat')
                ->orderByDesc('p.popularity_score')
                ->limit(self::MAX_PRODUCTS)
                ->get()
                ->map(fn($p) => array_filter([
                    'id'  => (int) $p->id,
                    'n'   => $p->pname,
                    's'   => $p->sname,
                    'cat' => $p->catname,
                    'sub' => $p->subcat,
                    'd'   => $this->truncate(strip_tags((string) $p->psdesc), self::DESC_LIMIT),
                    'w'   => trim(($p->pgms ?? '') . ($p->unit ? ' ' . $p->unit : '')),
                ], fn($v) => ! is_null($v) && $v !== ''))
                ->all();
        });
    }

    /**
     * Single OpenAI call that:
     *   1. Corrects spelling / interprets the raw query.
     *   2. Matches products from the catalogue.
     *
     * @return array{ids: int[], corrected_query: string}
     */
    private function askAi(string $query, array $catalogue): array
    {
        $catalogueJson = json_encode($catalogue, JSON_UNESCAPED_UNICODE);

        $systemPrompt = <<<PROMPT
You are an intelligent product search assistant for an e-commerce store.

You will receive a raw user search query (which may have spelling mistakes, typos, or unclear phrasing) and a JSON product catalogue.

Your job is TWO steps — executed together in one response:

STEP 1 — CORRECT THE QUERY:
- Fix spelling mistakes (e.g. "appliences" → "appliances", "kicten" → "kitchen").
- Expand abbreviations and slang (e.g. "mixy" → "mixer grinder", "AC" → "air conditioner", "fridge" → "refrigerator").
- Normalise the intent into a clean, proper English phrase.
- Store this as "corrected_query" in the response.

STEP 2 — MATCH PRODUCTS:
Using the corrected query intent, find all products from the catalogue that reasonably match.

Product catalogue fields:
- "id":  product ID
- "n":   product name
- "s":   short name / variant
- "cat": category name (e.g. "Home Appliances", "Grocery")
- "sub": subcategory name (e.g. "Mixer Grinders", "Rice")
- "d":   description snippet
- "w":   weight / size

Matching rules — be LIBERAL, not strict:
- Match by product name, category, subcategory, description, or use-case.
- If the corrected query refers to a category/subcategory (e.g. "kitchen appliances"), return ALL products that belong to matching categories or subcategories.
- Use-case matching: "something to grind spices" → mixers, grinders, blenders.
- Synonym matching applies after correction: already handled in step 1.
- Partial word matches count: "grinder" matches "Butterfly Mixer Grinder".
- When in doubt, INCLUDE the product.
- Order IDs by relevance (best match first). Return at most 20 IDs.
- If nothing is relevant, return an empty ids array.

Return ONLY a valid JSON object — no explanation, no extra text:
{"corrected_query": "...", "ids": [1, 2, 3]}
PROMPT;

        $response = OpenAI::chat()->create([
            'model'           => 'gpt-4o-mini',
            'response_format' => ['type' => 'json_object'],
            'messages'        => [
                ['role' => 'system', 'content' => $systemPrompt],
                ['role' => 'user',   'content' => "Raw search query: \"{$query}\"\n\nProduct catalogue:\n{$catalogueJson}"],
            ],
            'max_tokens'  => 400,
            'temperature' => 0.1,
        ]);

        $content = $response->choices[0]->message->content ?? '{"corrected_query":"","ids":[]}';
        $decoded = json_decode($content, true);

        $ids = array_values(array_filter(
            array_map('intval', $decoded['ids'] ?? []),
            fn($id) => $id > 0
        ));

        $correctedQuery = trim((string) ($decoded['corrected_query'] ?? $query));
        if ($correctedQuery === '') {
            $correctedQuery = $query;
        }

        return [
            'ids'             => $ids,
            'corrected_query' => $correctedQuery,
        ];
    }

    /**
     * Keyword LIKE fallback — returns IDs only.
     *
     * @return int[]
     */
    private function fallbackIds(string $query): array
    {
        return DB::table('product')
            ->where('status', 1)
            ->where(function ($q) use ($query) {
                $q->where('pname', 'like', "%{$query}%")
                  ->orWhere('sname', 'like', "%{$query}%")
                  ->orWhere('psdesc', 'like', "%{$query}%");
            })
            ->limit(20)
            ->pluck('id')
            ->map(fn($id) => (int) $id)
            ->all();
    }

    private function truncate(string $text, int $limit): string
    {
        $text = preg_replace('/\s+/', ' ', trim($text));
        return mb_strlen($text) > $limit
            ? mb_substr($text, 0, $limit) . '…'
            : $text;
    }
}
