<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Models\Store;
use App\Services\DeliveryAvailabilityService;
use App\Services\RiderIdCardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class IdCardController extends Controller
{
    public function __construct(
        protected DeliveryAvailabilityService $availability,
        protected RiderIdCardService $idCards,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $profile = $this->availability->getOrCreateProfile($user);
        $store = $user->store_id ? Store::query()->find($user->store_id) : null;
        $card = $this->idCards->cardPayload($profile, $user, $store);

        if ($card === null) {
            return response()->json([
                'success' => false,
                'message' => 'Your ID card is available after document approval.',
            ], 403);
        }

        return response()->json([
            'success' => true,
            'data' => $card,
        ]);
    }

    public function uploadPhoto(Request $request): JsonResponse
    {
        $request->validate([
            'photo' => 'required|image|max:5120',
        ]);

        $user = $request->user();
        $profile = $this->availability->getOrCreateProfile($user);

        if ($profile->documents_status !== 'approved') {
            return response()->json([
                'success' => false,
                'message' => 'Upload a profile photo after your documents are approved.',
            ], 422);
        }

        $baseUrl = rtrim(env('AWS_URL', 'https://dokcxi4egyjqg.cloudfront.net'), '/');
        $path = $request->file('photo')->store('delivery-documents/profile-photos', 's3');
        Storage::disk('s3')->setVisibility($path, 'public');

        $profile->update([
            'profile_photo_url' => $baseUrl.'/'.$path,
        ]);

        $store = $user->store_id ? Store::query()->find($user->store_id) : null;

        return response()->json([
            'success' => true,
            'message' => 'Profile photo updated.',
            'data' => $this->idCards->cardPayload($profile->fresh(), $user, $store),
        ]);
    }
}
