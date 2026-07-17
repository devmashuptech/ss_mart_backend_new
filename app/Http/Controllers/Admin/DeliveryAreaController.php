<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DeliveryAreaController extends Controller
{
    public function index(): Response
    {
        $query = DB::table('delivery_areas');

        if (request('search')) {
            $query->where('name', 'like', '%'.request('search').'%');
        }

        $query->orderBy(request('sort', 'id'), request('order', 'desc'));
        $areas = $query->paginate(request('per_page', 10));

        return Inertia::render('Admin/DeliveryAreas/Index', [
            'areas' => $areas,
            'stats' => [
                'total'    => DB::table('delivery_areas')->count(),
                'active'   => DB::table('delivery_areas')->where('status', 1)->count(),
                'inactive' => DB::table('delivery_areas')->where('status', 0)->count(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name'            => 'required|string|max:100',
            'delivery_charge' => 'required|numeric|min:0|max:9999.99',
            'status'          => 'required|integer|in:0,1',
        ]);

        $id   = DB::table('delivery_areas')->insertGetId($validated);
        $area = DB::table('delivery_areas')->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Delivery area created successfully', 'data' => $area]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'name'            => 'required|string|max:100',
            'delivery_charge' => 'required|numeric|min:0|max:9999.99',
            'status'          => 'required|integer|in:0,1',
        ]);

        DB::table('delivery_areas')->where('id', $id)->update($validated);
        $area = DB::table('delivery_areas')->where('id', $id)->first();

        return response()->json(['type' => 'success', 'message' => 'Delivery area updated successfully', 'data' => $area]);
    }

    public function destroy(int $id): JsonResponse
    {
        DB::table('delivery_areas')->where('id', $id)->delete();

        return response()->json(['type' => 'success', 'message' => 'Delivery area deleted successfully']);
    }
}
