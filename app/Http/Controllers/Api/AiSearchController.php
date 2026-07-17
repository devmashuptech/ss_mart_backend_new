<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\AiSearchService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AiSearchController extends Controller
{
    public function __construct(private readonly AiSearchService $aiSearch) {}

    /**
     * AI-powered product search.
     *
     * POST /api/search/ai
     * Body: { "query": "healthy snacks for kids" }
     */
    public function search(Request $request)
    {
        $request->validate([
            'query' => 'required|string|min:2|max:300',
        ]);

        $rawQuery = trim($request->input('query'));

        $resolved = $this->aiSearch->resolve($rawQuery);
        $matchedIds = $resolved['ids'];
        $correctedQuery = $resolved['corrected_query'];

        if (empty($matchedIds)) {
            return response()->json([
                'success' => true,
                'products' => [],
                'total' => 0,
                'corrected_query' => $correctedQuery,
                'message' => 'No matching products found',
            ]);
        }

        $products = $this->fetchProductsByIds($matchedIds);

        return response()->json([
            'success' => true,
            'products' => $products,
            'total' => count($products),
            'ids' => $matchedIds,
            'corrected_query' => $correctedQuery,
        ]);
    }

    /**
     * Fetch full product rows for the given IDs, preserving the AI-supplied order.
     */
    private function fetchProductsByIds(array $ids): array
    {
        if (empty($ids)) {
            return [];
        }

        $rows = DB::table('product')
            ->where('status', 1)
            ->whereIn('id', $ids)
            ->select('id', 'pname', 'sname', 'pprice', 'sprice', 'pimg', 'pgms', 'discount', 'stock')
            ->get()
            ->keyBy('id');

        // Return in AI-relevance order
        $result = [];
        foreach ($ids as $id) {
            if (isset($rows[$id])) {
                $p = $rows[$id];
                $result[] = [
                    'id' => (int) $p->id,
                    'pname' => $p->pname,
                    'sname' => $p->sname,
                    'pprice' => $p->pprice,
                    'sprice' => $p->sprice,
                    'pimg' => $p->pimg,
                    'pgms' => $p->pgms,
                    'discount' => (int) $p->discount,
                    'stock' => $p->stock,
                ];
            }
        }

        return $result;
    }
}
