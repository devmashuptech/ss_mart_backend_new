<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\Expense;
use App\Models\ExpenseCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class ExpenseController extends BaseController
{
    /**
     * GET /mdaddy/v1/expenses
     *
     * Paginated expense list. Filters: category_id, payment_method, from, to, search.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Expense::with('category')
            ->orderBy('expense_date', 'desc')
            ->orderBy('id', 'desc');

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                  ->orWhere('reference', 'like', "%{$search}%");
            });
        }

        if ($categoryId = $request->input('category_id')) {
            $query->where('expense_category_id', $categoryId);
        }

        if ($method = $request->input('payment_method')) {
            $query->where('payment_method', $method);
        }

        if ($from = $request->input('from')) {
            $query->whereDate('expense_date', '>=', $from);
        }

        if ($to = $request->input('to')) {
            $query->whereDate('expense_date', '<=', $to);
        }

        $paginator = $query->paginate(20);

        $items = collect($paginator->items())->map(fn (Expense $e) => $this->formatExpense($e));

        return response()->json([
            'success' => true,
            'data'    => $items,
            'meta'    => [
                'current_page' => $paginator->currentPage(),
                'last_page'    => $paginator->lastPage(),
                'per_page'     => $paginator->perPage(),
                'total'        => $paginator->total(),
            ],
        ]);
    }

    /**
     * GET /mdaddy/v1/expenses/{id}
     */
    public function show(int $id): JsonResponse
    {
        $expense = Expense::with('category')->find($id);
        if (! $expense) {
            return response()->json(['success' => false, 'message' => 'Expense not found'], 404);
        }

        return response()->json([
            'success' => true,
            'data'    => $this->formatExpense($expense),
        ]);
    }

    /**
     * POST /mdaddy/v1/expenses
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'title'               => 'required|string|max:255',
                'description'         => 'nullable|string',
                'expense_date'        => 'required|date',
                'amount'              => 'required|numeric|min:0',
                'expense_category_id' => 'nullable|integer|exists:expense_categories,id',
                'payment_method'      => 'nullable|in:cash,bank,upi,card,cheque,other',
                'reference'           => 'nullable|string|max:255',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        }

        $validated['recorded_by'] = Auth::id();
        $expense = Expense::create($validated);
        $expense->load('category');

        return response()->json([
            'success' => true,
            'message' => 'Expense recorded',
            'data'    => $this->formatExpense($expense),
        ], 201);
    }

    /**
     * PUT /mdaddy/v1/expenses/{id}
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $expense = Expense::find($id);
        if (! $expense) {
            return response()->json(['success' => false, 'message' => 'Expense not found'], 404);
        }

        try {
            $validated = $request->validate([
                'title'               => 'sometimes|string|max:255',
                'description'         => 'nullable|string',
                'expense_date'        => 'sometimes|date',
                'amount'              => 'sometimes|numeric|min:0',
                'expense_category_id' => 'nullable|integer|exists:expense_categories,id',
                'payment_method'      => 'nullable|in:cash,bank,upi,card,cheque,other',
                'reference'           => 'nullable|string|max:255',
            ]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors'  => $e->errors(),
            ], 422);
        }

        $expense->fill($validated)->save();
        $expense->load('category');

        return response()->json([
            'success' => true,
            'message' => 'Expense updated',
            'data'    => $this->formatExpense($expense),
        ]);
    }

    /**
     * DELETE /mdaddy/v1/expenses/{id}
     */
    public function destroy(int $id): JsonResponse
    {
        $expense = Expense::find($id);
        if (! $expense) {
            return response()->json(['success' => false, 'message' => 'Expense not found'], 404);
        }

        $expense->delete();

        return response()->json(['success' => true, 'message' => 'Expense deleted']);
    }

    /**
     * GET /mdaddy/v1/expenses/categories
     *
     * All active expense categories for dropdowns.
     */
    public function categories(): JsonResponse
    {
        $categories = ExpenseCategory::where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'description'])
            ->map(fn (ExpenseCategory $c) => [
                'id'          => $c->id,
                'name'        => $c->name,
                'description' => $c->description,
            ]);

        return response()->json([
            'success' => true,
            'data'    => $categories,
        ]);
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private function formatExpense(Expense $e): array
    {
        return [
            'id'                  => $e->id,
            'title'               => $e->title,
            'description'         => $e->description,
            'expense_date'        => $e->expense_date?->toDateString(),
            'amount'              => (float) $e->amount,
            'expense_category_id' => $e->expense_category_id,
            'category_name'       => $e->category?->name,
            'payment_method'      => $e->payment_method,
            'reference'           => $e->reference,
            'recorded_by'         => $e->recorded_by,
            'created_at'          => $e->created_at,
            'updated_at'          => $e->updated_at,
        ];
    }
}
