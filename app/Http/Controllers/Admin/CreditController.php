<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\CreditService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Razorpay\Api\Api;
use Illuminate\Support\Facades\DB;

class CreditController extends Controller
{
    protected $creditService;

    public function __construct(CreditService $creditService)
    {
        $this->creditService = $creditService;
    }

    /**
     * Show credit balance and history
     */
    public function index()
    {
        $balance = $this->creditService->getBalance();
        $transactions = $this->creditService->getTransactionHistory();
        $isLowBalance = $this->creditService->isLowBalance();

        return Inertia::render('Admin/Credits/Index', [
            'balance' => $balance,
            'transactions' => $transactions,
            'isLowBalance' => $isLowBalance,
        ]);
    }

    /**
     * Show top-up page
     */
    public function topup()
    {
        $balance = $this->creditService->getBalance();
        
        return Inertia::render('Admin/Credits/Topup', [
            'balance' => $balance,
            'pricePerCredit' => 0.25,
            'isSuperAdmin' => auth()->user()->is_super_admin ?? false,
        ]);
    }

    /**
     * Create Razorpay order for credit top-up
     */
    public function createTopupOrder(Request $request)
    {
        $validated = $request->validate([
            'credits' => 'required|integer|min:100',
        ]);

        // Validate credits are multiple of 100
        if (!$this->creditService->validateCreditAmount($validated['credits'])) {
            return response()->json([
                'success' => false,
                'message' => 'Credits must be in multiples of 100',
            ], 400);
        }

        $price = $this->creditService->calculatePrice($validated['credits']);

        try {
            $api = new Api(config('services.razorpay.key'), config('services.razorpay.secret'));

            $orderData = [
                'receipt' => 'credit_topup_' . time(),
                'amount' => $price * 100, // Amount in paise
                'currency' => 'INR',
                'notes' => [
                    'credits' => $validated['credits'],
                    'type' => 'credit_topup',
                ],
            ];

            $razorpayOrder = $api->order->create($orderData);

            return response()->json([
                'success' => true,
                'order_id' => $razorpayOrder['id'],
                'amount' => $razorpayOrder['amount'],
                'currency' => $razorpayOrder['currency'],
                'razorpay_key' => config('services.razorpay.key'),
                'credits' => $validated['credits'],
                'user_name' => auth()->user()->name,
                'user_email' => auth()->user()->email,
                'user_phone' => auth()->user()->phone ?? '',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to create payment order: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Verify payment and add credits
     */
    public function verifyTopupPayment(Request $request)
    {
        $validated = $request->validate([
            'razorpay_payment_id' => 'required|string',
            'razorpay_order_id' => 'required|string',
            'razorpay_signature' => 'required|string',
            'credits' => 'required|integer|min:100',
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

            // Payment verified, add credits
            $price = $this->creditService->calculatePrice($validated['credits']);

            $transaction = $this->creditService->addCredits(
                $validated['credits'],
                'topup',
                'topup',
                "Top-up of {$validated['credits']} credits for ₹{$price}",
                [
                    'razorpay_payment_id' => $validated['razorpay_payment_id'],
                    'razorpay_order_id' => $validated['razorpay_order_id'],
                    'amount_paid' => $price,
                ]
            );

            return response()->json([
                'success' => true,
                'message' => "Successfully added {$validated['credits']} credits!",
                'balance' => $this->creditService->getBalance(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Payment verification failed: ' . $e->getMessage(),
            ], 400);
        }
    }

    /**
     * Manual top-up by superadmin (offline payment recording)
     */
    public function manualTopup(Request $request)
    {
        if (!auth()->user()->is_super_admin) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $validated = $request->validate([
            'credits'         => 'required|integer|min:100',
            'payment_mode'    => 'required|in:cash,upi,bank_transfer,cheque,neft_rtgs',
            'payment_details' => 'nullable|array',
        ]);

        if ($validated['credits'] % 100 !== 0) {
            return response()->json(['success' => false, 'message' => 'Credits must be in multiples of 100'], 400);
        }

        $price = $this->creditService->calculatePrice($validated['credits']);
        $mode  = $validated['payment_mode'];
        $details = $validated['payment_details'] ?? [];

        $modeLabels = [
            'cash'          => 'Cash',
            'upi'           => 'UPI',
            'bank_transfer' => 'Bank Transfer',
            'cheque'        => 'Cheque',
            'neft_rtgs'     => 'NEFT/RTGS',
        ];

        $description = "Manual top-up of {$validated['credits']} credits (₹{$price}) via {$modeLabels[$mode]}";

        $transaction = $this->creditService->addCredits(
            $validated['credits'],
            'topup',
            'topup',
            $description,
            array_merge(['payment_mode' => $mode, 'amount_paid' => $price], $details)
        );

        return response()->json([
            'success' => true,
            'message' => "Successfully added {$validated['credits']} credits!",
            'balance' => $this->creditService->getBalance(),
        ]);
    }

    /**
     * Get current credit balance (API)
     */
    public function getBalance()
    {
        return response()->json([
            'balance' => $this->creditService->getBalance(),
            'isLowBalance' => $this->creditService->isLowBalance(),
        ]);
    }
}

