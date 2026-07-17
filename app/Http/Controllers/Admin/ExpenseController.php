<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\ExpenseCategory;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ExpenseController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $this->storeId();

        $query = Expense::with('category')->where('store_id', $storeId)->latest('expense_date');

        if ($search = $request->input('search')) {
            $query->where('title', 'like', "%$search%");
        }

        if ($category = $request->input('category_id')) {
            $query->where('expense_category_id', $category);
        }

        if ($from = $request->input('from')) {
            $query->whereDate('expense_date', '>=', $from);
        }
        if ($to = $request->input('to')) {
            $query->whereDate('expense_date', '<=', $to);
        }

        $expenses = $query->paginate(25)->withQueryString();

        $totalFiltered = Expense::where('store_id', $storeId)->when($from, fn($q) => $q->whereDate('expense_date', '>=', $from))
            ->when($to, fn($q) => $q->whereDate('expense_date', '<=', $to))
            ->when($category, fn($q) => $q->where('expense_category_id', $category))
            ->sum('amount');

        return Inertia::render('Admin/Expenses/Index', [
            'expenses'   => $expenses,
            'categories' => ExpenseCategory::where('store_id', $storeId)->where('is_active', true)->orderBy('name')->get(),
            'total'      => $totalFiltered,
            'filters'    => $request->only('search', 'category_id', 'from', 'to'),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'expense_category_id' => 'nullable|exists:expense_categories,id',
            'expense_date'        => 'required|date',
            'title'               => 'required|string|max:255',
            'description'         => 'nullable|string',
            'amount'              => 'required|numeric|min:0.01',
            'payment_method'      => 'required|in:cash,bank,upi,cheque',
            'reference'           => 'nullable|string|max:255',
        ]);

        $data['recorded_by'] = auth()->id();
        $data['store_id'] = $this->storeId();
        Expense::create($data);

        return back()->with('success', 'Expense recorded.');
    }

    public function update(Request $request, Expense $expense)
    {
        $data = $request->validate([
            'expense_category_id' => 'nullable|exists:expense_categories,id',
            'expense_date'        => 'required|date',
            'title'               => 'required|string|max:255',
            'description'         => 'nullable|string',
            'amount'              => 'required|numeric|min:0.01',
            'payment_method'      => 'required|in:cash,bank,upi,cheque',
            'reference'           => 'nullable|string|max:255',
        ]);

        $expense->update($data);

        return back()->with('success', 'Expense updated.');
    }

    public function destroy(Expense $expense)
    {
        abort_if($expense->store_id !== $this->storeId(), 403);
        $expense->delete();
        return back()->with('success', 'Expense deleted.');
    }

    // ── Categories ──────────────────────────────────────────────────────────

    public function categories()
    {
        return Inertia::render('Admin/Expenses/Categories', [
            'categories' => ExpenseCategory::where('store_id', $this->storeId())->withCount('expenses')->orderBy('name')->get(),
        ]);
    }

    public function storeCategory(Request $request)
    {
        $data = $request->validate([
            'name'        => 'required|string|max:100|unique:expense_categories,name',
            'description' => 'nullable|string|max:255',
        ]);
        $data['store_id'] = $this->storeId();
        ExpenseCategory::create($data);
        if ($request->expectsJson()) {
            return response()->json(['type' => 'success', 'message' => 'Category created.']);
        }
        return back()->with('success', 'Category created.');
    }

    public function updateCategory(Request $request, ExpenseCategory $category)
    {
        abort_if($category->store_id !== $this->storeId(), 403);
        $data = $request->validate([
            'name'        => 'required|string|max:100|unique:expense_categories,name,' . $category->id,
            'description' => 'nullable|string|max:255',
            'is_active'   => 'boolean',
        ]);
        $category->update($data);
        if ($request->expectsJson()) {
            return response()->json(['type' => 'success', 'message' => 'Category updated.']);
        }
        return back()->with('success', 'Category updated.');
    }

    public function destroyCategory(ExpenseCategory $category)
    {
        abort_if($category->store_id !== $this->storeId(), 403);
        if ($category->expenses()->exists()) {
            if (request()->expectsJson()) {
                return response()->json(['message' => 'Cannot delete category with expenses.'], 422);
            }
            return back()->withErrors(['error' => 'Cannot delete category with expenses.']);
        }
        $category->delete();
        if (request()->expectsJson()) {
            return response()->json(['type' => 'success', 'message' => 'Category deleted.']);
        }
        return back()->with('success', 'Category deleted.');
    }
}
