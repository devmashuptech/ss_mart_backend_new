<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DeliveryProfile;
use App\Models\OnlineOrder;
use App\Models\User;
use App\Services\DeliveryAssignmentService;
use App\Services\DeliveryAutoAssignService;
use App\Services\DeliveryAvailabilityService;
use App\Services\FirebaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DeliveryBoyAdminController extends Controller
{
    public function __construct(
        protected DeliveryAssignmentService $assignments,
        protected DeliveryAvailabilityService $availability,
        protected FirebaseService $firebase
    ) {}

    public function listDeliveryBoys(Request $request): JsonResponse
    {
        $query = DeliveryProfile::query()
            ->join('users', 'delivery_profiles.user_id', '=', 'users.id')
            ->where('delivery_profiles.store_id', $this->storeId())
            ->where('users.role', 'deliver_boy')
            ->whereNull('users.deleted_at')
            ->select(
                'users.id',
                'users.name',
                'users.phone',
                'delivery_profiles.is_online',
                'delivery_profiles.documents_status',
                'delivery_profiles.registration_source'
            );

        if ($request->boolean('online')) {
            $query->where('delivery_profiles.is_online', true);
        }

        return response()->json(['success' => true, 'data' => $query->get()]);
    }

    public function assignRider(Request $request, int $orderId): JsonResponse
    {
        $request->validate(['rider_id' => 'required|integer|exists:users,id']);

        $order = OnlineOrder::where('id', $orderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $order) {
            return response()->json(['success' => false, 'message' => 'Order not found.'], 404);
        }

        $rider = User::where('id', $request->rider_id)
            ->where('role', 'deliver_boy')
            ->where('store_id', $this->storeId())
            ->first();

        if (! $rider) {
            return response()->json(['success' => false, 'message' => 'Delivery partner not found.'], 404);
        }

        $profile = DeliveryProfile::where('user_id', $rider->id)->first();
        if (! $profile?->is_online) {
            return response()->json(['success' => false, 'message' => 'Rider is not online.'], 422);
        }

        if (! app(DeliveryAutoAssignService::class)->riderCanAcceptMoreOrders((int) $rider->id)) {
            return response()->json([
                'success' => false,
                'message' => 'This rider already has the maximum number of active orders.',
            ], 422);
        }

        if (app(DeliveryAutoAssignService::class)->riderBlocksNewAssignments((int) $rider->id)) {
            return response()->json([
                'success' => false,
                'message' => 'This rider is out for delivery. Wait until all deliveries are completed.',
            ], 422);
        }

        $assignment = $this->assignments->offerToRider($order, $rider, $request->user()->id);

        return response()->json([
            'success' => true,
            'message' => 'Order offered to delivery partner.',
            'data' => $this->assignments->formatOrderDetail($assignment),
        ]);
    }

    public function unassignRider(int $orderId): JsonResponse
    {
        $updated = DB::table('order_assignments')
            ->where('order_id', $orderId)
            ->where('store_id', $this->storeId())
            ->whereIn('status', ['offered', 'accepted', 'picked_up', 'out_for_delivery'])
            ->update(['status' => 'cancelled', 'updated_at' => now()]);

        return response()->json([
            'success' => true,
            'message' => $updated ? 'Assignment cancelled.' : 'No active assignment found.',
        ]);
    }

    public function pendingDocuments(Request $request): JsonResponse
    {
        $status = $request->input('status', 'all');
        $source = $request->input('source', 'all');

        $query = DeliveryProfile::query()
            ->join('users', 'delivery_profiles.user_id', '=', 'users.id')
            ->where('delivery_profiles.store_id', $this->storeId())
            ->where('users.role', 'deliver_boy')
            ->whereNull('users.deleted_at')
            ->where(function ($q) {
                $q->whereNotNull('delivery_profiles.license_image_url')
                    ->orWhereNotNull('delivery_profiles.vehicle_image_url');
            })
            ->select(
                'users.id as rider_id',
                'users.name',
                'users.phone',
                'delivery_profiles.registration_source',
                'delivery_profiles.license_image_url',
                'delivery_profiles.vehicle_image_url',
                'delivery_profiles.documents_status',
                'delivery_profiles.documents_submitted_at',
                'delivery_profiles.documents_verified_at'
            )
            ->orderByDesc('delivery_profiles.documents_submitted_at');

        if ($status && $status !== 'all') {
            $query->where('delivery_profiles.documents_status', $status);
        }

        if ($source && $source !== 'all') {
            $query->where('delivery_profiles.registration_source', $source);
        }

        return response()->json(['success' => true, 'data' => $query->get()]);
    }

    public function reviewDocuments(Request $request, int $riderId): JsonResponse
    {
        $request->validate([
            'action' => 'required|in:approve,reject',
            'note' => 'required_if:action,reject|nullable|string|max:500',
        ]);

        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $profile) {
            return response()->json(['success' => false, 'message' => 'Delivery profile not found.'], 404);
        }

        if ($request->action === 'approve') {
            $profile->update([
                'documents_status' => 'approved',
                'documents_verified_at' => now(),
                'verified_by' => $request->user()->id,
                'rejection_note' => null,
            ]);
            $this->firebase->sendToUser($riderId, 'Account Verified', 'Your documents have been approved. You can now go online.', ['type' => 'documents_approved']);
            $message = 'Documents approved.';
        } else {
            $profile->update([
                'documents_status' => 'rejected',
                'rejection_note' => $request->note,
                'is_online' => false,
            ]);
            $this->firebase->sendToUser($riderId, 'Documents Rejected', $request->note ?? 'Please re-upload your documents.', ['type' => 'documents_rejected']);
            $message = 'Documents rejected.';
        }

        return response()->json(['success' => true, 'message' => $message]);
    }

    public function unblockRider(int $riderId): JsonResponse
    {
        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $profile) {
            return response()->json(['success' => false, 'message' => 'Delivery profile not found.'], 404);
        }

        $this->availability->clearRejectBlock($profile);

        return response()->json(['success' => true, 'message' => 'Rider unblocked.']);
    }
}
