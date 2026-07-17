<?php

namespace App\Http\Controllers\Mdaddy;

use App\Models\CreditTransaction;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Models\SubscriptionTransaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Razorpay\Api\Api;

class SubscriptionController extends BaseController
{
    /**
     * GET /mdaddy/v1/subscriptions/plans
     *
     * List all active subscription plans.
     */
    public function plans(): JsonResponse
    {
        $plans = SubscriptionPlan::where('is_active', true)
            ->orderBy('sort_order')
            ->get()
            ->map(fn ($p) => [
                'id'                  => $p->id,
                'name'                => $p->name,
                'duration_months'     => $p->duration_months,
                'duration_label'      => $p->getDurationDisplay(),
                'price'               => (float) $p->price,
                'discount_percentage' => (float) $p->discount_percentage,
                'initial_credits'     => $p->initial_credits,
                'description'         => $p->description,
                'modules'             => $p->modules ?? [],
                'is_lifetime'         => $p->isLifetime(),
            ]);

        return response()->json([
            'success' => true,
            'data'    => $plans,
        ]);
    }

    /**
     * GET /mdaddy/v1/subscriptions/current
     *
     * Return the current subscription for this store.
     */
    public function current(): JsonResponse
    {
        $subscription = Subscription::whereIn('status', ['trial', 'active', 'expired'])
            ->with('plan')
            ->latest()
            ->first();

        if (! $subscription) {
            return response()->json([
                'success'      => true,
                'subscription' => null,
                'is_subscribed' => false,
            ]);
        }

        return response()->json([
            'success'       => true,
            'is_subscribed' => $subscription->isActive() || $subscription->isTrial(),
            'subscription'  => [
                'id'             => $subscription->id,
                'status'         => $subscription->status,
                'start_date'     => $subscription->start_date?->toDateString(),
                'end_date'       => $subscription->end_date?->toDateString(),
                'days_remaining' => $subscription->isLifetime() ? null : $subscription->daysRemaining(),
                'is_lifetime'    => $subscription->isLifetime(),
                'amount_paid'    => (float) $subscription->amount_paid,
                'credits'        => $subscription->credits,
                'plan'           => $subscription->plan ? [
                    'id'             => $subscription->plan->id,
                    'name'           => $subscription->plan->name,
                    'duration_label' => $subscription->plan->getDurationDisplay(),
                    'price'          => (float) $subscription->plan->price,
                    'modules'        => $subscription->plan->modules ?? [],
                ] : null,
            ],
        ]);
    }

    /**
     * POST /mdaddy/v1/subscriptions/create-order
     *
     * Create a Razorpay order for the selected plan.
     * Body: { plan_id: int }
     */
    public function createOrder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plan_id' => 'required|integer|exists:subscription_plans,id',
        ]);

        $plan = SubscriptionPlan::where('id', $validated['plan_id'])
            ->where('is_active', true)
            ->firstOrFail();

        try {
            $razorpayKey    = config('services.razorpay.key');
            $razorpaySecret = config('services.razorpay.secret');

            if (! $razorpayKey || ! $razorpaySecret) {
                return response()->json([
                    'success' => false,
                    'message' => 'Payment gateway is not configured.',
                ], 503);
            }

            $api = new Api($razorpayKey, $razorpaySecret);

            $user = $request->user();

            $orderData = [
                'receipt'  => 'sub_' . auth()->id() . '_' . time(),
                'amount'   => (int) ($plan->price * 100), // paise
                'currency' => 'INR',
                'notes'    => [
                    'plan_id'  => $plan->id,
                    'user_id'  => $user->id,
                ],
            ];

            $razorpayOrder = $api->order->create($orderData);

            return response()->json([
                'success'      => true,
                'order_id'     => $razorpayOrder['id'],
                'amount'       => $razorpayOrder['amount'],
                'currency'     => $razorpayOrder['currency'],
                'razorpay_key' => $razorpayKey,
                'plan'         => [
                    'id'    => $plan->id,
                    'name'  => $plan->name,
                    'price' => (float) $plan->price,
                ],
                'prefill' => [
                    'name'    => $user->name,
                    'email'   => $user->email,
                    'contact' => $user->phone ?? '',
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create payment order. Please try again.',
            ], 500);
        }
    }

    /**
     * POST /mdaddy/v1/subscriptions/verify-payment
     *
     * Verify Razorpay signature and activate the subscription.
     * Body: { razorpay_payment_id, razorpay_order_id, razorpay_signature, plan_id }
     */
    public function verifyPayment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'razorpay_payment_id' => 'required|string',
            'razorpay_order_id'   => 'required|string',
            'razorpay_signature'  => 'required|string',
            'plan_id'             => 'required|integer|exists:subscription_plans,id',
        ]);

        try {
            $razorpayKey    = config('services.razorpay.key');
            $razorpaySecret = config('services.razorpay.secret');

            $api = new Api($razorpayKey, $razorpaySecret);

            $api->utility->verifyPaymentSignature([
                'razorpay_order_id'   => $validated['razorpay_order_id'],
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'razorpay_signature'  => $validated['razorpay_signature'],
            ]);

            $plan    = SubscriptionPlan::findOrFail($validated['plan_id']);
            DB::beginTransaction();

            // Cancel existing active/trial subscription, carry over credits
            $old            = Subscription::whereIn('status', ['trial', 'active'])
                ->first();
            $carriedCredits = $old ? (int) $old->credits : 0;
            if ($old) {
                $old->update(['status' => 'cancelled', 'cancelled_at' => now()]);
            }

            $startDate = now();
            $endDate   = $plan->isLifetime()
                ? now()->addYears(100)
                : now()->addMonths($plan->duration_months);

            $totalCredits = $carriedCredits + (int) $plan->initial_credits;

            $subscription = Subscription::create([
                'plan_id'          => $plan->id,
                'start_date'       => $startDate,
                'end_date'         => $endDate,
                'status'           => 'active',
                'payment_method'   => 'RAZORPAY',
                'payment_id'       => $validated['razorpay_payment_id'],
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'amount_paid'      => $plan->price,
                'credits'          => $totalCredits,
                'auto_renew'       => false,
            ]);

            SubscriptionTransaction::create([
                'subscription_id' => $subscription->id,
                'transaction_type' => 'purchase',
                'amount'           => $plan->price,
                'payment_id'       => $validated['razorpay_payment_id'],
                'razorpay_order_id' => $validated['razorpay_order_id'],
                'payment_status'   => 'success',
                'payment_method'   => 'RAZORPAY',
            ]);

            if ($plan->initial_credits > 0) {
                CreditTransaction::create([
                    'subscription_id' => $subscription->id,
                    'type'            => 'earned',
                    'amount'          => $plan->initial_credits,
                    'balance_after'   => $totalCredits,
                    'service_type'    => 'subscription',
                    'description'     => "Received {$plan->initial_credits} credits with {$plan->name}",
                    'metadata'        => [
                        'plan_id'       => $plan->id,
                        'plan_name'     => $plan->name,
                        'carried_over'  => $carriedCredits,
                    ],
                ]);
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Subscription activated successfully.',
                'subscription' => [
                    'id'             => $subscription->id,
                    'status'         => $subscription->status,
                    'start_date'     => $subscription->start_date->toDateString(),
                    'end_date'       => $subscription->end_date->toDateString(),
                    'days_remaining' => $plan->isLifetime() ? null : $subscription->daysRemaining(),
                    'is_lifetime'    => $plan->isLifetime(),
                    'credits'        => $totalCredits,
                    'plan'           => [
                        'id'   => $plan->id,
                        'name' => $plan->name,
                    ],
                ],
            ]);
        } catch (\Razorpay\Api\Errors\SignatureVerificationError $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Payment verification failed. Invalid signature.',
            ], 400);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'success' => false,
                'message' => 'Subscription activation failed. Please contact support.',
            ], 500);
        }
    }
}
