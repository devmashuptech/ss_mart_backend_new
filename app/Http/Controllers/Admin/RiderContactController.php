<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\RiderContactService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RiderContactController extends Controller
{
    public function __construct(
        private readonly RiderContactService $contacts,
    ) {}

    public function index(): Response
    {
        $storeId = $this->storeId();

        return Inertia::render('Admin/Delivery/RiderContact/Index', [
            'contact_settings' => $this->contacts->settingsForFrontend($storeId),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'emails' => 'nullable|string|max:1000',
            'phones' => 'nullable|string|max:500',
        ]);

        $saved = $this->contacts->saveSettings(
            $this->storeId(),
            $validated['emails'] ?? '',
            $validated['phones'] ?? '',
        );

        return response()->json([
            'type' => 'success',
            'message' => 'Rider app contact details updated.',
            'contact_settings' => array_merge(
                $this->contacts->settingsForFrontend($this->storeId()),
                $saved,
            ),
        ]);
    }
}
