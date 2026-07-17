<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\SubscriptionPlan;
use Illuminate\Http\Request;
use Inertia\Inertia;

class SubscriptionPlanController extends Controller
{
    /**
     * Check if user is super admin
     */
    private function checkSuperAdmin()
    {
        $user = auth()->user();
        
        if (!$user || !$user->is_super_admin) {
            abort(403, 'Unauthorized - Super Admin access required');
        }
    }

    /**
     * Display a listing of subscription plans (Super Admin only)
     */
    public function index()
    {
        $this->checkSuperAdmin();
        
        $plans = SubscriptionPlan::orderBy('sort_order')->get();

        return Inertia::render('Admin/Subscriptions/Plans/Index', [
            'plans' => $plans,
        ]);
    }

    /**
     * Show the form for creating a new plan
     */
    public function create()
    {
        $this->checkSuperAdmin();
        
        return Inertia::render('Admin/Subscriptions/Plans/Create');
    }

    /**
     * Store a newly created plan
     */
    public function store(Request $request)
    {
        $this->checkSuperAdmin();
        
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'duration_months' => 'nullable|integer|min:1',
            'price' => 'required|numeric|min:0',
            'initial_credits' => 'nullable|integer|min:0',
            'discount_percentage' => 'nullable|numeric|min:0|max:100',
            'description' => 'nullable|string',
            'is_active' => 'boolean',
            'sort_order' => 'nullable|integer',
            'modules' => 'nullable|array',
            'modules.*' => 'string|max:50',
        ]);

        SubscriptionPlan::create($validated);

        return redirect()->route('admin.subscription-plans.index')
            ->with('success', 'Subscription plan created successfully.');
    }

    /**
     * Show the form for editing the plan
     */
    public function edit(SubscriptionPlan $subscriptionPlan)
    {
        $this->checkSuperAdmin();
        
        return Inertia::render('Admin/Subscriptions/Plans/Edit', [
            'plan' => $subscriptionPlan,
        ]);
    }

    /**
     * Update the plan
     */
    public function update(Request $request, SubscriptionPlan $subscriptionPlan)
    {
        $this->checkSuperAdmin();
        
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'duration_months' => 'nullable|integer|min:1',
            'price' => 'required|numeric|min:0',
            'initial_credits' => 'nullable|integer|min:0',
            'discount_percentage' => 'nullable|numeric|min:0|max:100',
            'description' => 'nullable|string',
            'is_active' => 'boolean',
            'sort_order' => 'nullable|integer',
            'modules' => 'nullable|array',
            'modules.*' => 'string|max:50',
        ]);

        $subscriptionPlan->update($validated);

        return redirect()->route('admin.subscription-plans.index')
            ->with('success', 'Subscription plan updated successfully.');
    }

    /**
     * Remove the plan
     */
    public function destroy(SubscriptionPlan $subscriptionPlan)
    {
        $this->checkSuperAdmin();
        
        // Check if any active subscriptions are using this plan
        $activeSubscriptions = $subscriptionPlan->subscriptions()
            ->whereIn('status', ['trial', 'active'])
            ->count();

        if ($activeSubscriptions > 0) {
            return back()->with('error', 'Cannot delete plan with active subscriptions.');
        }

        $subscriptionPlan->delete();

        return back()->with('success', 'Subscription plan deleted successfully.');
    }

    /**
     * Toggle plan active status
     */
    public function toggleStatus(SubscriptionPlan $subscriptionPlan)
    {
        $this->checkSuperAdmin();
        
        $subscriptionPlan->update([
            'is_active' => !$subscriptionPlan->is_active,
        ]);

        return back()->with('success', 'Plan status updated successfully.');
    }
}
