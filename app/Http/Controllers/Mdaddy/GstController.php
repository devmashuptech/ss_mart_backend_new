<?php

namespace App\Http\Controllers\Mdaddy;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class GstController extends BaseController
{
    /**
     * GET /mdaddy/v1/gst-rates
     *
     * Returns all active GST slabs for use in product create/edit pickers.
     */
    public function index(): JsonResponse
    {
        $rates = DB::table('gst_rates')
            ->where('is_active', true)
            ->orderBy('rate')
            ->get(['id', 'name', 'rate', 'cgst', 'sgst', 'igst'])
            ->map(fn ($r) => [
                'id'   => $r->id,
                'name' => $r->name,
                'rate' => (float) $r->rate,
                'cgst' => (float) $r->cgst,
                'sgst' => (float) $r->sgst,
                'igst' => (float) $r->igst,
            ]);

        return response()->json([
            'success' => true,
            'data'    => $rates,
        ]);
    }
}
