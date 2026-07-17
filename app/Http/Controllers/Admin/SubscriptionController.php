<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Services\SubscriptionModuleService;
use App\Models\SubscriptionTransaction;
use App\Models\CreditTransaction;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Razorpay\Api\Api;

class SubscriptionController extends Controller
{
    /**
     * Display all subscriptions across all stores (Super Admin only)
     */
    public function index(Request $request)
    {
        $user = Auth::user();

        if (!$user || !$user->is_super_admin) {
            abort(403, 'Unauthorized');
        }

        $stores = DB::table('stores')->orderBy('id')->get(['id', 'name'])->keyBy('id');

        $subscriptions = Subscription::with('plan')
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($sub) use ($stores) {
                $store = $stores->get($sub->store_id);
                return [
                    'id'             => $sub->id,
                    'store_id'       => $sub->store_id,
                    'store_name'     => $store ? $store->name : 'Store #' . $sub->store_id,
                    'plan'           => $sub->plan ? ['id' => $sub->plan->id, 'name' => $sub->plan->name] : null,
                    'start_date'     => $sub->start_date?->format('Y-m-d'),
                    'end_date'       => $sub->end_date?->format('Y-m-d'),
                    'status'         => $sub->status,
                    'payment_method' => $sub->payment_method,
                    'amount_paid'    => $sub->amount_paid,
                    'created_at'     => $sub->created_at,
                ];
            });

        return Inertia::render('Admin/Subscriptions/Index', [
            'subscriptions' => $subscriptions,
        ]);
    }

    /**
     * Show current app subscription (single tenant)
     */
    public function mySubscription()
    {
        $subscription = Subscription::where('store_id', $this->storeId())
            ->whereIn('status', ['trial', 'active', 'expired'])
            ->with('plan')
            ->orderBy('created_at', 'desc')
            ->first();

        if (!$subscription) {
            $subscription = null;
            $transactions = [];
        } else {
            $transactions = SubscriptionTransaction::where('subscription_id', $subscription->id)
                ->orderBy('created_at', 'desc')
                ->get();
        }

        // Get all active plans for super admin
        $plans = Auth::user()->is_super_admin 
            ? SubscriptionPlan::where('is_active', true)->orderBy('sort_order')->get()
            : [];

        return Inertia::render('Admin/Subscriptions/MySubscription', [
            'subscription' => $subscription ? [
                'id' => $subscription->id,
                'plan' => $subscription->plan ? [
                    'id' => $subscription->plan->id,
                    'name' => $subscription->plan->name,
                    'duration_months' => $subscription->plan->duration_months,
                    'price' => $subscription->plan->price,
                    'modules' => $subscription->plan->modules ?? [],
                ] : null,
                'start_date' => $subscription->start_date->format('Y-m-d'),
                'end_date' => $subscription->end_date->format('Y-m-d'),
                'status' => $subscription->status,
                'payment_method' => $subscription->payment_method,
                'amount_paid' => $subscription->amount_paid,
                'auto_renew' => $subscription->auto_renew,
                'days_remaining' => $subscription->daysRemaining(),
                'is_in_grace_period' => $subscription->isInGracePeriod(),
            ] : null,
            'transactions' => $transactions,
            'plans' => $plans,
            'isSuperAdmin' => Auth::user()->is_super_admin,
        ]);
    }

    /**
     * Show subscribe page with available plans.
     * Super admins can pass ?store_id= to target a specific store.
     */
    public function subscribe(Request $request)
    {
        $user         = Auth::user();
        $isSuperAdmin = $user && $user->is_super_admin;

        // Super admin may target any store via query param
        $storeId = $this->storeId();
        if ($isSuperAdmin && $request->filled('store_id')) {
            $storeId = (int) $request->query('store_id');
        }

        // Redirect non-super-admins away if already subscribed
        if (!$isSuperAdmin) {
            $hasActiveSubscription = Subscription::whereIn('status', ['trial', 'active'])
                ->where('store_id', $storeId)
                ->where('end_date', '>=', now())
                ->exists();

            if ($hasActiveSubscription) {
                return redirect()->route('admin.my-subscription');
            }
        }

        $plans = SubscriptionPlan::where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        $currentSubscription = null;
        $storeInfo           = null;

        if ($isSuperAdmin) {
            $sub = Subscription::where('store_id', $storeId)
                ->whereIn('status', ['trial', 'active', 'expired'])
                ->with('plan')
                ->orderBy('created_at', 'desc')
                ->first();

            if ($sub) {
                $currentSubscription = [
                    'id'      => $sub->id,
                    'status'  => $sub->status,
                    'end_date'=> $sub->end_date?->format('Y-m-d'),
                    'plan'    => $sub->plan ? ['id' => $sub->plan->id, 'name' => $sub->plan->name] : null,
                ];
            }

            $storeRow  = DB::table('stores')->where('id', $storeId)->first(['id', 'name']);
            $storeInfo = $storeRow ? ['id' => $storeRow->id, 'name' => $storeRow->name] : null;
        }

        return Inertia::render('Admin/Subscriptions/Subscribe', [
            'plans'               => $plans,
            'isSuperAdmin'        => $isSuperAdmin,
            'targetStoreId'       => $storeId,
            'storeInfo'           => $storeInfo,
            'currentSubscription' => $currentSubscription,
        ]);
    }

    /**
     * Create Razorpay order for subscription
     */
    public function createOrder(Request $request)
    {
        $validated = $request->validate([
            'plan_id' => 'required|exists:subscription_plans,id',
        ]);

        $plan = SubscriptionPlan::findOrFail($validated['plan_id']);

        try {
            $api = new Api(config('services.razorpay.key'), config('services.razorpay.secret'));

            $orderData = [
                'receipt' => 'subscription_' . time(),
                'amount' => $plan->price * 100, // Amount in paise
                'currency' => 'INR',
                'notes' => [
                    'plan_id' => $plan->id,
                    'user_id' => Auth::id(),
                ],
            ];

            $razorpayOrder = $api->order->create($orderData);

            return response()->json([
                'success' => true,
                'order_id' => $razorpayOrder['id'],
                'amount' => $razorpayOrder['amount'],
                'currency' => $razorpayOrder['currency'],
                'razorpay_key' => config('services.razorpay.key'),
                'plan_name' => $plan->name,
                'user_name' => Auth::user()->name,
                'user_email' => Auth::user()->email,
                'user_phone' => Auth::user()->phone ?? '',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create payment order: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Verify payment and activate subscription
     */
    public function verifyPayment(Request $request)
    {
        $validated = $request->validate([
            'razorpay_payment_id' => 'required|string',
            'razorpay_order_id' => 'required|string',
            'razorpay_signature' => 'required|string',
            'plan_id' => 'required|exists:subscription_plans,id',
        ]);

        try {
            $api = new Api(config('services.razorpay.key'), config('services.razorpay.secret'));

            // Verify signature
            $attributes = [
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'razorpay_signature' => $validated['razorpay_signature'],
            ];

            $api->utility->verifyPaymentSignature($attributes);

            // Payment verified, create/update subscription
            $plan = SubscriptionPlan::findOrFail($validated['plan_id']);

            DB::beginTransaction();

            $startDate = now();
            $endDate = now()->addMonths($plan->duration_months);

            // Cancel any existing subscriptions first and carry over credits
            $oldSubscription = Subscription::whereIn('status', ['trial', 'active'])
                ->where('store_id', $this->storeId())
                ->first();
            $carriedOverCredits = $oldSubscription ? $oldSubscription->credits : 0;
            
            if ($oldSubscription) {
                $oldSubscription->update(['status' => 'cancelled']);
            }

            // Create new subscription for the app with carried over credits + plan credits
            $subscription = Subscription::create([
                'store_id' => $this->storeId(),
                'plan_id' => $plan->id,
                'start_date' => $startDate,
                'end_date' => $endDate,
                'status' => 'active',
                'payment_method' => 'RAZORPAY',
                'payment_id' => $validated['razorpay_payment_id'],
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'amount_paid' => $plan->price,
                'credits' => $carriedOverCredits + $plan->initial_credits, // Add plan credits + carried over
            ]);

            // Record subscription transaction
            SubscriptionTransaction::create([
                'subscription_id' => $subscription->id,
                'transaction_type' => 'purchase',
                'amount' => $plan->price,
                'payment_id' => $validated['razorpay_payment_id'],
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'payment_status' => 'success',
                'payment_method' => 'RAZORPAY',
            ]);

            // Record credit transaction for plan credits
            if ($plan->initial_credits > 0) {
                CreditTransaction::create([
                    'subscription_id' => $subscription->id,
                    'type' => 'earned',
                    'amount' => $plan->initial_credits,
                    'balance_after' => $carriedOverCredits + $plan->initial_credits,
                    'service_type' => 'subscription',
                    'description' => "Received {$plan->initial_credits} credits with {$plan->name}",
                    'metadata' => [
                        'plan_id' => $plan->id,
                        'plan_name' => $plan->name,
                        'carried_over' => $carriedOverCredits,
                    ],
                ]);
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Subscription activated successfully!',
                'subscription' => $subscription,
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Payment verification failed: ' . $e->getMessage(),
            ], 400);
        }
    }

    /**
     * Show renew page
     */
    public function renew()
    {
        $plans = SubscriptionPlan::where('is_active', true)
            ->orderBy('sort_order')
            ->get();

        $subscription = Subscription::whereIn('status', ['trial', 'active', 'expired'])
            ->where('store_id', $this->storeId())
            ->with('plan')
            ->orderBy('created_at', 'desc')
            ->first();

        return Inertia::render('Admin/Subscriptions/Renew', [
            'plans'        => $plans,
            'subscription' => $subscription ? [
                'id'          => $subscription->id,
                'status'      => $subscription->status,
                'end_date'    => $subscription->end_date?->format('Y-m-d'),
                'plan'        => $subscription->plan ? [
                    'id'   => $subscription->plan->id,
                    'name' => $subscription->plan->name,
                ] : null,
            ] : null,
            'isSuperAdmin' => Auth::user()?->is_super_admin ?? false,
        ]);
    }

    /**
     * Show expired subscription page
     */
    public function expired()
    {
        return Inertia::render('Admin/Subscriptions/Expired');
    }

    /**
     * Manually activate subscription (Super Admin only)
     */
    public function manualActivate(Subscription $subscription)
    {
        $user = Auth::user();
        
        if (!$user || !$user->is_super_admin) {
            abort(403, 'Unauthorized');
        }

        $subscription->update([
            'status' => 'active',
        ]);

        return back()->with('success', 'Subscription activated successfully.');
    }

    /**
     * Suspend subscription (Super Admin only)
     */
    public function suspend(Subscription $subscription)
    {
        $user = Auth::user();
        
        if (!$user || !$user->is_super_admin) {
            abort(403, 'Unauthorized');
        }

        $subscription->update(['status' => 'suspended']);

        return back()->with('success', 'Subscription suspended successfully.');
    }

    /**
     * Cancel subscription
     */
    public function cancel(Subscription $subscription)
    {
        if ($subscription->user_id !== Auth::id() && !Auth::user()->is_super_admin) {
            abort(403);
        }

        $subscription->update([
            'status' => 'cancelled',
            'cancelled_at' => now(),
        ]);

        return back()->with('success', 'Subscription cancelled successfully.');
    }

    /**
     * Manually renew subscription (Super Admin only)
     */
    public function manualRenew(Request $request)
    {
        $user = Auth::user();
        
        if (!$user || !$user->is_super_admin) {
            abort(403, 'Unauthorized - Super Admin access required');
        }

        $validated = $request->validate([
            'subscription_id' => 'required|exists:subscriptions,id',
            'plan_id' => 'required|exists:subscription_plans,id',
            'transaction_type' => 'required|in:purchase,renewal,upgrade,refund',
            'payment_method' => 'nullable|string|max:255',
            'notes' => 'nullable|string',
        ]);

        DB::beginTransaction();
        try {
            $subscription = Subscription::findOrFail($validated['subscription_id']);
            $plan = SubscriptionPlan::findOrFail($validated['plan_id']);
            
            // Calculate new end date based on current end date or now
            if ($plan->duration_months) {
                $baseDate = $subscription->end_date && $subscription->end_date->isFuture() 
                    ? $subscription->end_date 
                    : now();
                $endDate = $baseDate->addMonths($plan->duration_months);
            } else {
                // Lifetime plan
                $endDate = null;
            }

            // Update subscription
            $subscription->update([
                'plan_id' => $plan->id,
                'end_date' => $endDate,
                'status' => 'active',
                'amount_paid' => $subscription->amount_paid + $plan->price,
            ]);

            // Create transaction record
            SubscriptionTransaction::create([
                'subscription_id' => $subscription->id,
                'transaction_type' => $validated['transaction_type'],
                'amount' => $plan->price,
                'payment_status' => 'success',
                'payment_method' => $validated['payment_method'] ?? 'manual',
                'razorpay_order_id' => 'manual_renewal_' . time(),
                'razorpay_payment_id' => 'manual_renewal_' . time(),
                'notes' => $validated['notes'] ?? 'Manually renewed by Super Admin',
            ]);

            // Add credits
            if ($plan->initial_credits > 0) {
                $currentBalance = CreditTransaction::sum('amount');
                CreditTransaction::create([
                    'subscription_id' => $subscription->id,
                    'type' => 'earned',
                    'amount' => $plan->initial_credits,
                    'balance_after' => $currentBalance + $plan->initial_credits,
                    'service_type' => 'subscription',
                    'description' => "Credits from {$plan->name} plan (Manual Renewal)",
                    'metadata' => [
                        'plan_id' => $plan->id,
                        'renewed_by' => 'super_admin',
                    ],
                ]);
            }

            DB::commit();

            return response()->json([
                'type' => 'success',
                'message' => 'Subscription renewed successfully!',
                'data' => $subscription->fresh(),
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to renew subscription: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update the modules on the current active plan (Super Admin only)
     */
    public function updatePlanModules(Request $request)
    {
        $user = $request->user();

        if (! $user || ! $user->is_super_admin) {
            abort(403, 'Unauthorized');
        }

        $validated = $request->validate([
            'plan_id' => 'required|exists:subscription_plans,id',
            'modules' => 'present|array',
            'modules.*' => 'string|max:50',
        ]);

        try {
            $plan = SubscriptionPlan::findOrFail($validated['plan_id']);
            $modules = SubscriptionModuleService::normalizeModules($validated['modules']);
            $plan->update(['modules' => $modules]);

            if (! in_array(SubscriptionModuleService::MODULE_DELIVERY_PARTNER, $modules, true)) {
                SubscriptionModuleService::disableCustomChargeModeForPlan($plan->id);
            }

            return response()->json([
                'type' => 'success',
                'success' => true,
                'message' => 'Plan modules updated successfully.',
            ]);
        } catch (\Throwable $e) {
            report($e);

            return response()->json([
                'type' => 'error',
                'success' => false,
                'message' => 'Failed to update plan modules: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Manually add subscription (Super Admin only)
     */
    public function manualSubscribe(Request $request)
    {
        $user = Auth::user();

        if (!$user || !$user->is_super_admin) {
            abort(403, 'Unauthorized - Super Admin access required');
        }

        $isSuperAdmin = true; // gate above ensures this

        $validated = $request->validate([
            'plan_id'          => 'required|exists:subscription_plans,id',
            'transaction_type' => 'required|in:purchase,renewal,upgrade,refund',
            'payment_method'   => 'nullable|string|max:255',
            'notes'            => 'nullable|string',
            'store_id'         => 'nullable|exists:stores,id',
        ]);

        // Super admin can target a specific store via request body
        $targetStoreId = ($isSuperAdmin && !empty($validated['store_id']))
            ? (int) $validated['store_id']
            : $this->storeId();

        DB::beginTransaction();
        try {
            $plan = SubscriptionPlan::findOrFail($validated['plan_id']);

            // Check for existing active subscription
            $existingSubscription = Subscription::whereIn('status', ['trial', 'active'])
                ->where('store_id', $targetStoreId)
                ->where('end_date', '>=', now())
                ->first();

            $startDate = now();
            $endDate = $plan->duration_months
                ? now()->addMonths($plan->duration_months)
                : null; // null for lifetime

            if ($existingSubscription) {
                // Extend existing subscription
                if ($existingSubscription->end_date && $plan->duration_months) {
                    $endDate = max($existingSubscription->end_date, now())->addMonths($plan->duration_months);
                }

                $existingSubscription->update([
                    'plan_id'     => $plan->id,
                    'end_date'    => $endDate,
                    'status'      => 'active',
                    'amount_paid' => $existingSubscription->amount_paid + $plan->price,
                ]);

                $subscription = $existingSubscription;
            } else {
                // Create new subscription
                $subscription = Subscription::create([
                    'store_id' => $targetStoreId,
                    'plan_id' => $plan->id,
                    'start_date' => $startDate,
                    'end_date' => $endDate,
                    'status' => 'active',
                    'payment_method' => $validated['payment_method'] ?? 'manual',
                    'amount_paid' => $plan->price,
                    'credits' => $plan->initial_credits ?? 0,
                ]);
            }

            // Create transaction record
            SubscriptionTransaction::create([
                'subscription_id' => $subscription->id,
                'transaction_type' => $validated['transaction_type'],
                'amount' => $plan->price,
                'payment_status' => 'success',
                'payment_method' => $validated['payment_method'] ?? 'manual',
                'razorpay_order_id' => 'manual_' . time(),
                'razorpay_payment_id' => 'manual_' . time(),
                'notes' => $validated['notes'] ?? 'Manually added by Super Admin',
            ]);

            // Add credits
            if ($plan->initial_credits > 0) {
                $currentBalance = CreditTransaction::sum('amount');
                CreditTransaction::create([
                    'subscription_id' => $subscription->id,
                    'type' => 'earned',
                    'amount' => $plan->initial_credits,
                    'balance_after' => $currentBalance + $plan->initial_credits,
                    'service_type' => 'subscription',
                    'description' => "Credits from {$plan->name} plan (Manual)",
                    'metadata' => [
                        'plan_id' => $plan->id,
                        'added_by' => 'super_admin',
                    ],
                ]);
            }

            DB::commit();

            return response()->json([
                'type' => 'success',
                'message' => $existingSubscription ? 'Subscription extended successfully!' : 'Subscription added successfully!',
                'data' => $subscription->fresh(),
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'type' => 'error',
                'message' => 'Failed to add subscription: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Create a trial subscription for the app (single tenant)
     */
    public static function createTrialSubscription()
    {
        // Check if trial already exists
        $existingSubscription = Subscription::first();
        if ($existingSubscription) {
            return $existingSubscription;
        }

        $startDate = now();
        $endDate = now()->addDays(2); // 2 days trial

        $subscription = Subscription::create([
            'plan_id' => null,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'status' => 'trial',
            'amount_paid' => 0,
            'credits' => 20, // 20 free trial credits
        ]);

        // Record credit transaction
        CreditTransaction::create([
            'subscription_id' => $subscription->id,
            'type' => 'earned',
            'amount' => 20,
            'balance_after' => 20,
            'service_type' => 'subscription',
            'description' => 'Welcome! 20 free trial credits',
            'metadata' => ['type' => 'trial'],
        ]);

        return $subscription;
    }
}
