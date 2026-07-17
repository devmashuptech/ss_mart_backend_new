<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Razorpay\Api\Api;

class SubscriptionController extends Controller
{
    /**
     * Get current subscription details
     */
    public function current()
    {
        $subscription = Subscription::with('plan')
            ->where('status', 'active')
            ->orWhere('status', 'trial')
            ->first();

        if (! $subscription) {
            return response()->json([
                'success' => false,
                'message' => 'No active subscription found',
                'data' => null,
            ], 404);
        }

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $subscription->id,
                'plan' => $subscription->plan ? [
                    'id' => $subscription->plan->id,
                    'name' => $subscription->plan->name,
                    'duration_months' => $subscription->plan->duration_months,
                    'price' => $subscription->plan->price,
                    'discount_percentage' => $subscription->plan->discount_percentage,
                ] : null,
                'status' => $subscription->status,
                'start_date' => $subscription->start_date->toDateString(),
                'end_date' => $subscription->end_date->toDateString(),
                'days_remaining' => now()->diffInDays($subscription->end_date, false),
                'credits' => $subscription->credits ?? 0,
                'amount_paid' => $subscription->amount_paid,
            ],
        ]);
    }

    /**
     * Get all available plans
     */
    public function plans()
    {
        $plans = SubscriptionPlan::where('is_active', true)
            ->orderBy('sort_order')
            ->get()
            ->map(function ($plan) {
                return [
                    'id' => $plan->id,
                    'name' => $plan->name,
                    'duration_months' => $plan->duration_months,
                    'price' => $plan->price,
                    'discount_percentage' => $plan->discount_percentage,
                    'description' => $plan->description,
                    'initial_credits' => $plan->initial_credits ?? 0,
                    'features' => [
                        'Full admin panel access',
                        'All features included',
                        'Priority support',
                        'Auto-renewal option',
                        "{$plan->initial_credits} credits included",
                    ],
                ];
            });

        return response()->json([
            'success' => true,
            'data' => $plans,
        ]);
    }

    /**
     * Create Razorpay order for subscription/renewal
     */
    public function createOrder(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'plan_id' => 'required|exists:subscription_plans,id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $plan = SubscriptionPlan::findOrFail($request->plan_id);

        if (! $plan->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'This plan is not available',
            ], 400);
        }

        try {
            $api = new Api(config('services.razorpay.key'), config('services.razorpay.secret'));

            $orderData = [
                'receipt' => 'subscription_'.time(),
                'amount' => $plan->price * 100, // Convert to paise
                'currency' => 'INR',
                'notes' => [
                    'plan_id' => $plan->id,
                    'plan_name' => $plan->name,
                ],
            ];

            $razorpayOrder = $api->order->create($orderData);

            return response()->json([
                'success' => true,
                'data' => [
                    'order_id' => $razorpayOrder['id'],
                    'amount' => $razorpayOrder['amount'],
                    'currency' => $razorpayOrder['currency'],
                    'razorpay_key' => config('services.razorpay.key'),
                    'plan' => [
                        'id' => $plan->id,
                        'name' => $plan->name,
                        'price' => $plan->price,
                        'duration_months' => $plan->duration_months,
                        'initial_credits' => $plan->initial_credits ?? 0,
                    ],
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create order: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Verify payment and activate/renew subscription
     */
    public function verifyPayment(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'razorpay_payment_id' => 'required|string',
            'razorpay_order_id' => 'required|string',
            'razorpay_signature' => 'required|string',
            'plan_id' => 'required|exists:subscription_plans,id',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        try {
            $api = new Api(config('services.razorpay.key'), config('services.razorpay.secret'));

            // Verify signature
            $attributes = [
                'razorpay_order_id' => $request->razorpay_order_id,
                'razorpay_payment_id' => $request->razorpay_payment_id,
                'razorpay_signature' => $request->razorpay_signature,
            ];

            $api->utility->verifyPaymentSignature($attributes);

            // Get plan details
            $plan = SubscriptionPlan::findOrFail($request->plan_id);

            // Get payment details
            $payment = $api->payment->fetch($request->razorpay_payment_id);

            // Check for existing active subscription
            $existingSubscription = Subscription::whereIn('status', ['active', 'trial'])->first();

            if ($existingSubscription) {
                // Renew/Upgrade: carry over credits
                $oldCredits = $existingSubscription->credits ?? 0;
                $newCredits = $oldCredits + ($plan->initial_credits ?? 0);

                $existingSubscription->update([
                    'plan_id' => $plan->id,
                    'status' => 'active',
                    'start_date' => now(),
                    'end_date' => now()->addMonths($plan->duration_months),
                    'amount_paid' => $payment->amount / 100,
                    'razorpay_payment_id' => $request->razorpay_payment_id,
                    'razorpay_order_id' => $request->razorpay_order_id,
                    'credits' => $newCredits,
                ]);

                // Record credit transaction
                $existingSubscription->creditTransactions()->create([
                    'type' => 'earned',
                    'amount' => $plan->initial_credits ?? 0,
                    'balance_after' => $newCredits,
                    'service_type' => 'subscription',
                    'description' => "Credits from {$plan->name} plan",
                    'razorpay_payment_id' => $request->razorpay_payment_id,
                ]);

                $subscription = $existingSubscription;
            } else {
                // New subscription
                $subscription = Subscription::create([
                    'plan_id' => $plan->id,
                    'status' => 'active',
                    'start_date' => now(),
                    'end_date' => now()->addMonths($plan->duration_months),
                    'amount_paid' => $payment->amount / 100,
                    'razorpay_payment_id' => $request->razorpay_payment_id,
                    'razorpay_order_id' => $request->razorpay_order_id,
                    'credits' => $plan->initial_credits ?? 0,
                ]);

                // Record credit transaction
                $subscription->creditTransactions()->create([
                    'type' => 'earned',
                    'amount' => $plan->initial_credits ?? 0,
                    'balance_after' => $plan->initial_credits ?? 0,
                    'service_type' => 'subscription',
                    'description' => "Initial credits from {$plan->name} plan",
                    'razorpay_payment_id' => $request->razorpay_payment_id,
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Subscription activated successfully',
                'data' => [
                    'subscription_id' => $subscription->id,
                    'status' => $subscription->status,
                    'end_date' => $subscription->end_date->toDateString(),
                    'credits' => $subscription->credits,
                ],
            ]);
        } catch (\Razorpay\Api\Errors\SignatureVerificationError $e) {
            return response()->json([
                'success' => false,
                'message' => 'Payment verification failed: Invalid signature',
            ], 400);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Payment verification failed: '.$e->getMessage(),
            ], 500);
        }
    }
}
