<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Models\DeliveryOtp;
use App\Models\OrderAssignment;
use App\Services\CodUpiPaymentService;
use App\Services\DeliveryAssignmentService;
use App\Services\DeliveryAvailabilityService;
use App\Services\DeliveryDispatchSettingsService;
use App\Services\DeliveryIssueService;
use App\Services\FirebaseService;
use App\Services\MSG91Service;
use App\Services\RiderCodSettlementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class OrderController extends Controller
{
    public function __construct(
        protected DeliveryAssignmentService $assignments,
        protected DeliveryAvailabilityService $availability,
        protected DeliveryIssueService $deliveryIssues,
        protected MSG91Service $msg91,
        protected FirebaseService $firebase,
        protected CodUpiPaymentService $codUpi,
        protected RiderCodSettlementService $codSettlements,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->assignments->expireStaleOffers();

        $status = $request->input('filter', 'active');
        $query = OrderAssignment::query()
            ->where('rider_id', $request->user()->id)
            ->whereHas('order', fn ($q) => $q->where('status', '!=', 'CANCELLED'))
            ->orderByDesc('created_at');

        if ($status === 'active') {
            $query->whereIn('status', ['accepted', 'picked_up', 'out_for_delivery']);
        } elseif ($status === 'completed') {
            $query->where('status', 'delivered');
        } elseif ($status === 'offers') {
            $query->where('status', 'offered')->where('expires_at', '>', now());
        }

        $items = $query->limit(50)->get()->map(
            fn ($a) => $this->assignments->formatOrderDetail($a)
        );

        return response()->json(['success' => true, 'data' => $items]);
    }

    public function pendingOffers(Request $request): JsonResponse
    {
        $this->assignments->expireStaleOffers();

        $offers = $this->assignments->formatPendingOfferGroups((int) $request->user()->id);

        return response()->json(['success' => true, 'data' => $offers]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $assignment = $this->findAssignment($request, $id);

        return response()->json([
            'success' => true,
            'data' => $this->assignments->formatOrderDetail($assignment),
        ]);
    }

    public function accept(Request $request, int $id): JsonResponse
    {
        $assignment = $this->findAssignment($request, $id, 'offered');
        $offerPreview = collect($this->assignments->formatPendingOfferGroups((int) $request->user()->id))
            ->first(fn (array $offer) => in_array(
                $id,
                $offer['assignment_ids'] ?? [$offer['assignment_id'] ?? 0],
                true
            ));
        $assignment = $this->assignments->accept($assignment, $request->user());

        return response()->json([
            'success' => true,
            'message' => match ($offerPreview['offer_type'] ?? 'single') {
                'batch' => 'Batch accepted.',
                'addon_batch' => 'Add-on order accepted.',
                default => 'Order accepted.',
            },
            'data' => $offerPreview ?? $this->assignments->formatOrderDetail($assignment),
        ]);
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $request->validate(['reason' => 'nullable|string|max:255']);
        $assignment = $this->findAssignment($request, $id, 'offered');
        $assignment = $this->assignments->reject($assignment, $request->user(), $request->input('reason'));
        $profile = $this->availability->getOrCreateProfile($request->user());

        return response()->json([
            'success' => true,
            'message' => 'Order rejected.',
            'availability' => $this->availability->getAvailabilityPayload($profile),
        ]);
    }

    public function expire(Request $request, int $id): JsonResponse
    {
        $assignment = $this->findAssignment($request, $id, 'offered');
        $this->assignments->expireOffer($assignment, $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Offer expired.',
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $request->validate([
            'status' => 'required|in:picked_up,out_for_delivery',
        ]);

        $assignment = $this->findAssignment($request, $id);
        if (! in_array($assignment->status, ['accepted', 'picked_up', 'out_for_delivery'], true)) {
            return response()->json(['success' => false, 'message' => 'Invalid assignment state.'], 422);
        }

        $assignment = $this->assignments->updateStatus($assignment, $request->status);

        if ($request->status === 'out_for_delivery') {
            $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
            if ($order?->user_id) {
                $this->firebase->sendToUser(
                    (int) $order->user_id,
                    'Out for Delivery',
                    "Your order #{$order->order_no} is on its way!",
                    ['type' => 'order_status', 'order_id' => (string) $order->id, 'status' => 'OUT_FOR_DELIVERY']
                );
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Status updated.',
            'data' => $this->assignments->formatOrderDetail($assignment),
        ]);
    }

    public function requestDeliveryOtp(Request $request, int $id): JsonResponse
    {
        $assignment = $this->findAssignment($request, $id);
        if (! in_array($assignment->status, ['out_for_delivery', 'picked_up', 'accepted'], true)) {
            return response()->json(['success' => false, 'message' => 'Order is not ready for delivery verification.'], 422);
        }

        $order = DB::table('online_orders')
            ->leftJoin('users', 'online_orders.user_id', '=', 'users.id')
            ->where('online_orders.id', $assignment->order_id)
            ->select('online_orders.*', 'users.phone as user_phone', 'users.country_code')
            ->first();

        $phone = $order->user_phone ?? $order->guest_phone;
        if (! $phone) {
            return response()->json(['success' => false, 'message' => 'Customer phone not available for OTP.'], 422);
        }

        $otp = (string) random_int(100000, 999999);
        $expiryMinutes = config('delivery.delivery_otp_expiry_minutes', 5);

        DeliveryOtp::where('order_id', $assignment->order_id)
            ->whereNull('verified_at')
            ->delete();

        DeliveryOtp::create([
            'order_id' => $assignment->order_id,
            'assignment_id' => $assignment->id,
            'otp_hash' => Hash::make($otp),
            'expires_at' => now()->addMinutes($expiryMinutes),
            'created_at' => now(),
        ]);

        Cache::put(
            "delivery_otp:{$assignment->order_id}",
            $otp,
            now()->addMinutes($expiryMinutes)
        );

        $countryCode = ltrim($order->country_code ?? '+91', '+');
        $mobile = $countryCode.preg_replace('/[^0-9]/', '', $phone);
        $result = $this->msg91->sendWhatsAppOTP($mobile, $otp);

        if (! $result['success']) {
            return response()->json(['success' => false, 'message' => 'Failed to send OTP via WhatsApp.'], 500);
        }

        if ($order->user_id) {
            $this->firebase->sendToUser(
                (int) $order->user_id,
                'Delivery OTP',
                "Your delivery OTP is {$otp}. Share it with your delivery partner.",
                ['type' => 'delivery_otp', 'order_id' => (string) $order->id]
            );
        }

        return response()->json([
            'success' => true,
            'message' => 'OTP sent to customer via WhatsApp.',
            'expires_in' => $expiryMinutes * 60,
        ]);
    }

    public function codUpi(Request $request, int $id): JsonResponse
    {
        $assignment = $this->findAssignment($request, $id, 'out_for_delivery');

        return response()->json([
            'success' => true,
            'data' => $this->codUpi->payloadForAssignment($assignment),
        ]);
    }

    public function verifyDeliveryOtp(Request $request, int $id): JsonResponse
    {
        $request->validate([
            'otp' => 'required|string|size:6',
            'cod_collection_method' => 'nullable|in:cash,upi',
        ]);

        $assignment = $this->findAssignment($request, $id);
        $profile = $this->availability->getOrCreateProfile($request->user());

        if ($profile->registration_source === 'admin' && ! $profile->hasBothDocuments()) {
            return response()->json([
                'success' => false,
                'message' => 'Upload license and vehicle photo before completing delivery.',
                'block_reason' => 'documents_not_uploaded',
            ], 422);
        }

        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        $isCod = ($order->payment_method ?? '') === 'COD';
        $collectionMethod = $request->input('cod_collection_method');

        if ($isCod) {
            if (! in_array($collectionMethod, ['cash', 'upi'], true)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Select whether the customer paid by cash or UPI before completing delivery.',
                ], 422);
            }

            if ($collectionMethod === 'upi' && ! $this->codUpi->isConfigured((int) $assignment->store_id)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Store UPI ID is not configured. Collect cash instead.',
                ], 422);
            }
        }

        $otpRecord = DeliveryOtp::where('assignment_id', $assignment->id)
            ->whereNull('verified_at')
            ->orderByDesc('id')
            ->first();

        if (! $otpRecord || ! $otpRecord->isValid()) {
            return response()->json(['success' => false, 'message' => 'OTP expired. Request a new one.'], 422);
        }

        if ($otpRecord->attempts >= config('delivery.delivery_otp_max_attempts', 3)) {
            return response()->json(['success' => false, 'message' => 'Too many attempts. Request a new OTP.'], 422);
        }

        if (! Hash::check($request->otp, $otpRecord->otp_hash)) {
            $otpRecord->increment('attempts');

            return response()->json(['success' => false, 'message' => 'Invalid OTP.'], 422);
        }

        $otpRecord->update(['verified_at' => now()]);
        $assignment = $this->assignments->markDelivered(
            $assignment,
            $isCod ? $collectionMethod : null,
        );

        $order = DB::table('online_orders')->where('id', $assignment->order_id)->first();
        if ($order?->user_id) {
            $this->firebase->sendToUser(
                (int) $order->user_id,
                'Order Delivered',
                "Your order #{$order->order_no} has been delivered.",
                ['type' => 'order_status', 'order_id' => (string) $order->id, 'status' => 'DELIVERED']
            );
        }

        if ($isCod) {
            $this->codSettlements->syncToday((int) $request->user()->id, (int) $assignment->store_id);
        }

        return response()->json([
            'success' => true,
            'message' => 'Delivery verified successfully.',
            'data' => $this->assignments->formatOrderDetail($assignment),
        ]);
    }

    public function reportIssue(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'reason_code' => 'required|string|max:64',
            'notes' => 'nullable|string|max:500',
            'latitude' => 'nullable|numeric',
            'longitude' => 'nullable|numeric',
        ]);

        $assignment = $this->findAssignment($request, $id);
        if (! in_array($assignment->status, ['accepted', 'picked_up', 'out_for_delivery'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'This delivery can no longer be reported.',
            ], 422);
        }

        $storeId = (int) ($assignment->store_id ?? $request->user()->store_id ?? 0);
        if (! app(DeliveryDispatchSettingsService::class)->isCannotCompleteEnabled($storeId)) {
            return response()->json([
                'success' => false,
                'message' => 'Reporting delivery issues is disabled by the store. Contact the store for help.',
            ], 422);
        }

        $report = $this->deliveryIssues->reportIssue(
            $assignment,
            $request->user(),
            $validated['reason_code'],
            $validated['notes'] ?? null,
            isset($validated['latitude']) ? (float) $validated['latitude'] : null,
            isset($validated['longitude']) ? (float) $validated['longitude'] : null,
        );

        return response()->json([
            'success' => true,
            'message' => $report->assignment_status_at_report === 'accepted'
                ? 'Issue reported. Order was released and sent back to riders.'
                : 'Issue reported. The store will follow up with you.',
            'data' => [
                'report_id' => $report->id,
                'resolution' => $report->resolution,
            ],
        ]);
    }

    private function findAssignment(Request $request, int $id, ?string $status = null): OrderAssignment
    {
        $query = OrderAssignment::where('id', $id)
            ->where('rider_id', $request->user()->id);

        if ($status) {
            $query->where('status', $status);
        }

        $assignment = $query->first();
        if (! $assignment) {
            abort(404, 'Assignment not found.');
        }

        return $assignment;
    }
}
