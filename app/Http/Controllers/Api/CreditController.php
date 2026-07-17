<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\CreditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Razorpay\Api\Api;

class CreditController extends Controller
{
    protected $creditService;

    public function __construct(CreditService $creditService)
    {
        $this->creditService = $creditService;
    }

    /**
     * Get credit balance
     */
    public function balance()
    {
        $balance = $this->creditService->getBalance();
        $isLowBalance = $this->creditService->isLowBalance();

        return response()->json([
            'success' => true,
            'data' => [
                'balance' => $balance,
                'balance_inr' => $balance * 0.25,
                'is_low_balance' => $isLowBalance,
                'low_balance_threshold' => 20,
                'pricing' => [
                    'otp' => 1,
                    'whatsapp' => 4,
                    'ai_image' => 8,
                    'credit_value' => 0.25,
                ],
            ],
        ]);
    }

    /**
     * Get credit transaction history
     */
    public function history(Request $request)
    {
        $limit = $request->input('limit', 50);
        $transactions = $this->creditService->getTransactionHistory($limit);

        return response()->json([
            'success' => true,
            'data' => $transactions->map(function ($transaction) {
                return [
                    'id' => $transaction->id,
                    'type' => $transaction->type,
                    'amount' => $transaction->amount,
                    'balance_after' => $transaction->balance_after,
                    'service_type' => $transaction->service_type,
                    'description' => $transaction->description,
                    'created_at' => $transaction->created_at->toIso8601String(),
                ];
            }),
        ]);
    }

    /**
     * Create Razorpay order for credit top-up
     */
    public function createOrder(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'credits' => 'required|integer|min:100',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $validator->errors(),
            ], 422);
        }

        $credits = $request->credits;

        // Validate credits amount
        if (! $this->creditService->validateCreditAmount($credits)) {
            return response()->json([
                'success' => false,
                'message' => 'Credits must be in multiples of 100',
            ], 400);
        }

        $price = $this->creditService->calculatePrice($credits);

        try {
            $api = new Api(config('services.razorpay.key'), config('services.razorpay.secret'));

            $orderData = [
                'receipt' => 'credit_topup_'.time(),
                'amount' => $price * 100, // Convert to paise
                'currency' => 'INR',
                'notes' => [
                    'credits' => $credits,
                    'type' => 'credit_topup',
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
                    'credits' => $credits,
                    'price' => $price,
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
     * Verify payment and add credits
     */
    public function verifyPayment(Request $request)
    {
        $validator = Validator::make($request->all(), [
            'razorpay_payment_id' => 'required|string',
            'razorpay_order_id' => 'required|string',
            'razorpay_signature' => 'required|string',
            'credits' => 'required|integer|min:100',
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

            $credits = $request->credits;
            $price = $this->creditService->calculatePrice($credits);

            // Add credits
            $this->creditService->addCredits(
                $credits,
                'topup',
                'topup',
                "Top-up purchase of {$credits} credits",
                [
                    'amount_paid' => $price,
                    'razorpay_payment_id' => $request->razorpay_payment_id,
                    'razorpay_order_id' => $request->razorpay_order_id,
                ]
            );

            $newBalance = $this->creditService->getBalance();

            return response()->json([
                'success' => true,
                'message' => 'Credits added successfully',
                'data' => [
                    'credits_added' => $credits,
                    'new_balance' => $newBalance,
                    'amount_paid' => $price,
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
                'message' => 'Payment verification failedd: '.$e->getMessage(),
            ], 500);
        }
    }
}
