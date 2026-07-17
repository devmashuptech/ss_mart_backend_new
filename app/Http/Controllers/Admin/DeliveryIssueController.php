<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DeliveryIssueReport;
use App\Services\DeliveryIssueService;
use App\Services\StoreService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryIssueController extends Controller
{
    public function __construct(
        protected DeliveryIssueService $issues,
    ) {}

    public function index(): Response
    {
        $storeId = StoreService::currentId();

        return Inertia::render('Admin/Delivery/DeliveryIssues/Index', [
            'issues' => $this->issues->pendingReportsForStore($storeId)->values(),
        ]);
    }

    public function list(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => $this->issues->pendingReportsForStore(StoreService::currentId())->values(),
        ]);
    }

    public function resolve(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'action' => 'required|in:cancel_order,reassign,returned_to_store',
            'admin_note' => 'nullable|string|max:500',
        ]);

        $report = DeliveryIssueReport::query()
            ->where('id', $id)
            ->where('store_id', StoreService::currentId())
            ->firstOrFail();

        $resolved = $this->issues->resolve(
            $report,
            $validated['action'],
            (int) $request->user()->id,
            $validated['admin_note'] ?? null,
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Delivery issue resolved.',
            'data' => $this->issues->formatReport($resolved),
        ]);
    }
}
