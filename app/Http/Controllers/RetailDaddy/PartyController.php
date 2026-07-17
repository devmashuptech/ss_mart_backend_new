<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Models\Party;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PartyController extends Controller
{
    /**
     * GET /parties
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = Party::query();

            if ($request->filled('search')) {
                $s = $request->search;
                $query->where(function ($q) use ($s) {
                    $q->where('name', 'like', "%{$s}%")
                        ->orWhere('phone', 'like', "%{$s}%")
                        ->orWhere('company_name', 'like', "%{$s}%")
                        ->orWhere('gstin', 'like', "%{$s}%");
                });
            }

            if ($request->filled('type')) {
                $query->where('type', $request->type);
            }

            if ($request->filled('is_active')) {
                $query->where('is_active', $request->boolean('is_active'));
            }

            $sortMap = ['name' => 'name', 'created_at' => 'created_at'];
            $sortBy  = $sortMap[$request->get('sort', '')] ?? 'id';
            $query->orderBy($sortBy, $request->get('order', 'desc') === 'asc' ? 'asc' : 'desc');

            $perPage = min((int) $request->get('per_page', 15), 100);
            $parties = $query->paginate($perPage);

            return response()->json(['success' => true, 'data' => $parties]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load parties.'], 500);
        }
    }

    /**
     * POST /parties
     */
    public function store(Request $request): JsonResponse
    {
        try {
            $validated = $request->validate([
                'name'          => 'required|string|max:150',
                'type'          => 'required|in:supplier,customer,both',
                'company_name'  => 'nullable|string|max:200',
                'phone'         => 'nullable|string|max:20',
                'email'         => 'nullable|email|max:150',
                'address'       => 'nullable|string|max:500',
                'city'          => 'nullable|string|max:100',
                'state'         => 'nullable|string|max:100',
                'pincode'       => 'nullable|string|max:10',
                'gstin'         => 'nullable|string|max:20',
                'pan'           => 'nullable|string|max:15',
                'credit_limit'  => 'nullable|numeric|min:0',
                'opening_balance'=> 'nullable|numeric',
                'notes'         => 'nullable|string',
                'is_active'     => 'boolean',
            ]);

            $party = Party::create($validated);

            return response()->json([
                'success' => true,
                'message' => 'Party created successfully.',
                'data'    => $party,
            ], 201);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to create party.'], 500);
        }
    }
}
