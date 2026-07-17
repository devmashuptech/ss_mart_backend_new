<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DeliveryProfile;
use App\Models\User;
use App\Services\DeliveryAvailabilityService;
use App\Services\FirebaseService;
use App\Services\RiderIdCardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryDocumentController extends Controller
{
    public function __construct(
        protected FirebaseService $firebase,
        protected DeliveryAvailabilityService $availability,
        protected RiderIdCardService $idCards,
    ) {}

    public function index(Request $request): Response
    {
        $storeId = $this->storeId();
        $status = $request->input('status', 'all');
        $source = $request->input('source', 'all');

        // Ensure every deliver_boy has a profile row (legacy accounts).
        User::where('store_id', $storeId)
            ->where('role', 'deliver_boy')
            ->whereNull('deleted_at')
            ->whereDoesntHave('deliveryProfile')
            ->each(fn (User $user) => DeliveryProfile::create([
                'user_id' => $user->id,
                'store_id' => $storeId,
                'registration_source' => 'admin',
                'documents_status' => 'missing',
            ]));

        $query = DeliveryProfile::query()
            ->join('users', 'delivery_profiles.user_id', '=', 'users.id')
            ->where('delivery_profiles.store_id', $storeId)
            ->where('users.role', 'deliver_boy')
            ->whereNull('users.deleted_at')
            ->select(
                'users.id as rider_id',
                'users.name',
                'users.phone',
                'users.email',
                'delivery_profiles.registration_source',
                'delivery_profiles.documents_status',
                'delivery_profiles.license_image_url',
                'delivery_profiles.vehicle_image_url',
                'delivery_profiles.profile_photo_url',
                'delivery_profiles.id_card_number',
                'delivery_profiles.id_card_expires_at',
                'delivery_profiles.documents_submitted_at',
                'delivery_profiles.documents_verified_at',
                'delivery_profiles.rejection_note',
                'delivery_profiles.is_online',
                'delivery_profiles.reject_blocked_until'
            )
            ->orderByDesc('delivery_profiles.is_online')
            ->orderByDesc('delivery_profiles.documents_submitted_at');

        if ($status && $status !== 'all') {
            $query->where('delivery_profiles.documents_status', $status);
        }

        if ($source && $source !== 'all') {
            $query->where('delivery_profiles.registration_source', $source);
        }

        $riders = $query->get()->map(function ($rider) {
            $rider->is_online = (bool) $rider->is_online;

            return $rider;
        });

        $baseRiders = DeliveryProfile::query()
            ->where('store_id', $storeId)
            ->whereHas('user', fn ($q) => $q->where('role', 'deliver_boy')->whereNull('deleted_at'));

        $baseWithDocs = (clone $baseRiders)->where(function ($q) {
            $q->whereNotNull('license_image_url')->orWhereNotNull('vehicle_image_url');
        });

        $stats = [
            'total_riders' => (clone $baseRiders)->count(),
            'online' => (clone $baseRiders)->where('is_online', true)->count(),
            'offline' => (clone $baseRiders)->where('is_online', false)->count(),
            'pending' => (clone $baseWithDocs)->where('documents_status', 'pending')->count(),
            'approved' => (clone $baseWithDocs)->where('documents_status', 'approved')->count(),
            'rejected' => (clone $baseWithDocs)->where('documents_status', 'rejected')->count(),
            'total_with_documents' => (clone $baseWithDocs)->count(),
            'self_registered' => (clone $baseWithDocs)->where('registration_source', 'self')->count(),
            'admin_created' => (clone $baseWithDocs)->where('registration_source', 'admin')->count(),
        ];

        return Inertia::render('Admin/DeliveryDocuments/Index', [
            'riders' => $riders,
            'stats' => $stats,
            'filters' => ['status' => $status, 'source' => $source],
        ]);
    }

    public function review(Request $request, int $riderId): JsonResponse
    {
        $request->validate([
            'action' => 'required|in:approve,reject',
            'note' => 'required_if:action,reject|nullable|string|max:500',
        ]);

        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $profile) {
            return response()->json([
                'type' => 'error',
                'message' => 'Delivery profile not found.',
            ], 404);
        }

        if ($profile->registration_source !== 'self') {
            return response()->json([
                'type' => 'error',
                'message' => 'Only self-registered riders require document approval.',
            ], 422);
        }

        if ($request->action === 'approve') {
            $profile->update([
                'documents_status' => 'approved',
                'documents_verified_at' => now(),
                'verified_by' => $request->user()->id,
                'rejection_note' => null,
            ]);
            $this->idCards->issueCard($profile->fresh());
            $this->firebase->sendToUser(
                $riderId,
                'Account Verified',
                'Your documents have been approved. You can now go online.',
                ['type' => 'documents_approved']
            );
            $message = 'Documents approved successfully.';
        } else {
            $profile->update([
                'documents_status' => 'rejected',
                'rejection_note' => $request->note,
                'is_online' => false,
                'last_offline_at' => now(),
            ]);
            $this->firebase->sendToUser(
                $riderId,
                'Documents Rejected',
                $request->note ?? 'Please re-upload your documents.',
                ['type' => 'documents_rejected']
            );
            $message = 'Documents rejected.';
        }

        return response()->json([
            'type' => 'success',
            'message' => $message,
        ]);
    }

    public function unblock(int $riderId): JsonResponse
    {
        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $profile) {
            return response()->json([
                'type' => 'error',
                'message' => 'Delivery profile not found.',
            ], 404);
        }

        $this->availability->clearRejectBlock($profile);

        return response()->json([
            'type' => 'success',
            'message' => 'Rider unblocked. They can go online again.',
        ]);
    }

    public function idCard(int $riderId): JsonResponse
    {
        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $profile) {
            return response()->json([
                'type' => 'error',
                'message' => 'Delivery profile not found.',
            ], 404);
        }

        $user = User::query()->find($riderId);
        if (! $user) {
            return response()->json([
                'type' => 'error',
                'message' => 'Rider not found.',
            ], 404);
        }

        $store = \App\Models\Store::query()->find($this->storeId());
        $card = $this->idCards->cardPayload($profile, $user, $store);

        if ($card === null) {
            return response()->json([
                'type' => 'error',
                'message' => 'ID card is available only for approved riders.',
            ], 422);
        }

        return response()->json([
            'type' => 'success',
            'data' => $card,
        ]);
    }

    public function uploadIdCardPhoto(Request $request, int $riderId): JsonResponse
    {
        $request->validate([
            'photo' => 'required|image|max:5120',
        ]);

        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $profile || $profile->documents_status !== 'approved') {
            return response()->json([
                'type' => 'error',
                'message' => 'Upload a profile photo only for approved riders.',
            ], 422);
        }

        $user = User::query()->find($riderId);
        if (! $user) {
            return response()->json([
                'type' => 'error',
                'message' => 'Rider not found.',
            ], 404);
        }

        $baseUrl = rtrim(env('AWS_URL', 'https://dokcxi4egyjqg.cloudfront.net'), '/');
        $path = $request->file('photo')->store('delivery-documents/profile-photos', 's3');
        \Illuminate\Support\Facades\Storage::disk('s3')->setVisibility($path, 'public');

        $profile->update([
            'profile_photo_url' => $baseUrl.'/'.$path,
        ]);

        $store = \App\Models\Store::query()->find($this->storeId());

        return response()->json([
            'type' => 'success',
            'message' => 'Profile photo updated.',
            'data' => $this->idCards->cardPayload($profile->fresh(), $user, $store),
        ]);
    }

    public function renewIdCard(int $riderId): JsonResponse
    {
        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $profile || $profile->documents_status !== 'approved') {
            return response()->json([
                'type' => 'error',
                'message' => 'Renew ID card only for approved riders.',
            ], 422);
        }

        $user = User::query()->find($riderId);
        $store = \App\Models\Store::query()->find($this->storeId());
        $profile = $this->idCards->renewCard($profile);

        return response()->json([
            'type' => 'success',
            'message' => 'Rider ID card renewed for one year.',
            'data' => $this->idCards->cardPayload($profile, $user, $store),
        ]);
    }

    public function regenerateIdCardQr(int $riderId): JsonResponse
    {
        $profile = DeliveryProfile::where('user_id', $riderId)
            ->where('store_id', $this->storeId())
            ->first();

        if (! $profile || $profile->documents_status !== 'approved') {
            return response()->json([
                'type' => 'error',
                'message' => 'Regenerate QR only for approved riders.',
            ], 422);
        }

        $user = User::query()->find($riderId);
        $store = \App\Models\Store::query()->find($this->storeId());
        $profile = $this->idCards->regenerateQrToken($profile);

        return response()->json([
            'type' => 'success',
            'message' => 'QR code regenerated.',
            'data' => $this->idCards->cardPayload($profile, $user, $store),
        ]);
    }
}
