<?php

namespace App\Http\Controllers\Delivery;

use App\Http\Controllers\Controller;
use App\Services\DeliveryAvailabilityService;
use App\Services\FirebaseService;
use App\Services\RiderIdCardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class DocumentController extends Controller
{
    public function __construct(
        protected DeliveryAvailabilityService $availability,
        protected FirebaseService $firebase,
        protected RiderIdCardService $idCards,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $profile = $this->availability->getOrCreateProfile($request->user());

        return response()->json([
            'success' => true,
            'data' => [
                'license_image_url' => $profile->license_image_url,
                'vehicle_image_url' => $profile->vehicle_image_url,
                'documents_status' => $profile->documents_status,
                'rejection_note' => $profile->rejection_note,
                'registration_source' => $profile->registration_source,
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'license' => 'required_without:vehicle|image|max:5120',
            'vehicle' => 'required_without:license|image|max:5120',
        ]);

        $profile = $this->availability->getOrCreateProfile($request->user());
        $baseUrl = rtrim(env('AWS_URL', 'https://dokcxi4egyjqg.cloudfront.net'), '/');
        $updates = ['documents_submitted_at' => now()];

        if ($request->hasFile('license')) {
            $path = $request->file('license')->store('delivery-documents/licenses', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $updates['license_image_url'] = $baseUrl.'/'.$path;
        }

        if ($request->hasFile('vehicle')) {
            $path = $request->file('vehicle')->store('delivery-documents/vehicles', 's3');
            Storage::disk('s3')->setVisibility($path, 'public');
            $updates['vehicle_image_url'] = $baseUrl.'/'.$path;
        }

        if ($profile->registration_source === 'admin') {
            if (
                (! empty($updates['license_image_url']) || $profile->license_image_url)
                && (! empty($updates['vehicle_image_url']) || $profile->vehicle_image_url)
            ) {
                $updates['documents_status'] = 'approved';
                $updates['documents_verified_at'] = now();
                $updates['rejection_note'] = null;
            }
        } else {
            $updates['documents_status'] = 'pending';
            $updates['documents_verified_at'] = null;
            $updates['rejection_note'] = null;
        }

        $profile->update($updates);
        $profile->refresh();

        if ($profile->documents_status === 'approved') {
            $this->idCards->issueCard($profile);
            $profile->refresh();
        }

        return response()->json([
            'success' => true,
            'message' => $profile->registration_source === 'self'
                ? 'Documents submitted for admin review.'
                : 'Documents uploaded successfully.',
            'data' => [
                'license_image_url' => $profile->license_image_url,
                'vehicle_image_url' => $profile->vehicle_image_url,
                'documents_status' => $profile->documents_status,
            ],
            'availability' => $this->availability->getAvailabilityPayload($profile),
        ]);
    }
}
