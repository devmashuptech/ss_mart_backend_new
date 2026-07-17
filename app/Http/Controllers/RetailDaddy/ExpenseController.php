<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ExpenseController extends Controller
{
    /**
     * GET /expenses/categories
     */
    public function categories(): JsonResponse
    {
        try {
            $categories = ExpenseCategory::where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'description']);

            return response()->json(['success' => true, 'data' => $categories]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load categories.'], 500);
        }
    }

    /**
     * GET /expenses
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = Expense::with('category')
                ->latest('expense_date')
                ->latest('id');

            if ($request->filled('search')) {
                $s = $request->search;
                $query->where(fn ($q) => $q->where('title', 'like', "%{$s}%")->orWhere('reference', 'like', "%{$s}%"));
            }

            if ($request->filled('category_id')) {
                $query->where('expense_category_id', $request->category_id);
            }

            if ($request->filled('from')) {
                $query->where('expense_date', '>=', $request->from);
            }

            if ($request->filled('to')) {
                $query->where('expense_date', '<=', $request->to);
            }

            $perPage  = min((int) $request->get('per_page', 15), 100);
            $expenses = $query->paginate($perPage);

            $totalQuery = Expense::query();
            if ($request->filled('from')) $totalQuery->where('expense_date', '>=', $request->from);
            if ($request->filled('to'))   $totalQuery->where('expense_date', '<=', $request->to);
            if ($request->filled('category_id')) $totalQuery->where('expense_category_id', $request->category_id);
            $totalAmount = (float) $totalQuery->sum('amount');

            return response()->json(['success' => true, 'data' => ['expenses' => $expenses, 'total_amount' => $totalAmount]]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load expenses.'], 500);
        }
    }

    /**
     * POST /expenses
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'expense_category_id' => 'required|integer|exists:expense_categories,id',
                'expense_date'        => 'required|date',
                'title'               => 'required|string|max:200',
                'description'         => 'nullable|string',
                'amount'              => 'required|numeric|min:0.01',
                'payment_method'      => 'required|in:cash,upi,bank,card,other',
                'reference'           => 'nullable|string|max:100',
            ]);

            $expense = Expense::create(array_merge($validated, ['recorded_by' => Auth::id()]));

            return response()->json([
                'success' => true,
                'message' => 'Expense recorded successfully.',
                'data'    => $expense->load('category'),
            ], 201);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to save expense.'], 500);
        }
    }
}
