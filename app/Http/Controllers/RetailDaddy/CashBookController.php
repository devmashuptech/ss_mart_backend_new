<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Services\CashBookService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class CashBookController extends Controller
{
    public function __construct(private CashBookService $cashBookService) {}

    /**
     * GET /cash-book?from=&to=&account=&type=
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $from    = $request->get('from', Carbon::now()->startOfMonth()->toDateString());
            $to      = $request->get('to', Carbon::now()->toDateString());
            $account = $request->get('account');
            $type    = $request->get('type');

            $storeId = $this->storeId();
            $entries = $this->cashBookService->getEntries($from, $to, $storeId, $account ?: null, $type ?: null);
            $summary = $this->cashBookService->getSummary($from, $to, $storeId);

            $totals = ['inflow' => 0, 'outflow' => 0, 'net' => 0];
            foreach ($summary as $accountSummary) {
                $totals['inflow']  += $accountSummary['inflow'];
                $totals['outflow'] += $accountSummary['outflow'];
            }
            $totals['net'] = $totals['inflow'] - $totals['outflow'];

            return response()->json([
                'success' => true,
                'data' => [
                    'entries' => $entries,
                    'summary' => $summary,
                    'totals'  => $totals,
                    'from'    => $from,
                    'to'      => $to,
                ],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load cash book.'], 500);
        }
    }

    /**
     * POST /cash-book
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'entry_date'     => 'required|date',
                'account'        => 'required|in:cash,bank,upi',
                'type'           => 'required|in:inflow,outflow',
                'category'       => 'required|string|max:100',
                'amount'         => 'required|numeric|min:0.01',
                'description'    => 'nullable|string|max:500',
                'reference_type' => 'nullable|string|max:50',
                'reference_id'   => 'nullable|integer',
                'payment_method' => 'nullable|string|max:50',
            ]);

            $id = $this->cashBookService->record(array_merge($validated, ['recorded_by' => Auth::id(), 'store_id' => $this->storeId()]));

            return response()->json([
                'success' => true,
                'message' => 'Entry recorded successfully.',
                'data'    => ['id' => $id],
            ], 201);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to record entry.'], 500);
        }
    }
}
