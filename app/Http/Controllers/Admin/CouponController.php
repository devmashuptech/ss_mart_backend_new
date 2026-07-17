<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Coupon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Inertia\Inertia;

class CouponController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $this->storeId();
        $query = Coupon::where('store_id', $storeId)
            ->when($request->filled('search'), fn ($q) =>
                $q->where('code', 'like', "%{$request->search}%")
                  ->orWhere('name', 'like', "%{$request->search}%")
            )
            ->when($request->filled('type'), fn ($q) => $q->where('type', $request->type))
            ->when($request->filled('status'), function ($q) use ($request) {
                $request->status === 'active'
                    ? $q->where('is_active', true)
                    : $q->where('is_active', false);
            })
            ->orderByDesc('created_at');

        $coupons = $query->paginate(20);

        $stats = [
            'total'    => Coupon::where('store_id', $storeId)->count(),
            'active'   => Coupon::where('store_id', $storeId)->where('is_active', true)->count(),
            'inactive' => Coupon::where('store_id', $storeId)->where('is_active', false)->count(),
            'expired'  => Coupon::where('store_id', $storeId)->where('expires_at', '<', now())->count(),
        ];

        return Inertia::render('Admin/Coupons/Index', [
            'coupons' => $coupons,
            'stats'   => $stats,
            'filters' => $request->only(['search', 'type', 'status']),
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'code'             => 'nullable|string|max:30|unique:coupons,code',
            'name'             => 'required|string|max:100',
            'description'      => 'nullable|string|max:500',
            'type'             => 'required|in:flat,percent,free_shipping,buy_x_get_y',
            'value'            => 'required|numeric|min:0',
            'max_discount'     => 'nullable|numeric|min:0',
            'min_order_value'  => 'nullable|numeric|min:0',
            'buy_quantity'     => 'nullable|integer|min:1',
            'get_quantity'     => 'nullable|integer|min:1',
            'get_product_id'   => 'nullable|integer',
            'first_order_only' => 'boolean',
            'usage_limit'      => 'nullable|integer|min:1',
            'per_user_limit'   => 'nullable|integer|min:1',
            'starts_at'        => 'nullable|date',
            'expires_at'       => 'nullable|date|after_or_equal:starts_at',
            'is_active'        => 'boolean',
        ]);

        $validated['code']       = strtoupper($validated['code'] ?? Str::random(8));
        $validated['created_by'] = Auth::id();
        $validated['store_id']   = $this->storeId();

        $coupon = Coupon::create($validated);

        return response()->json([
            'type'    => 'success',
            'message' => "Coupon \"{$coupon->code}\" created.",
            'coupon'  => $coupon,
        ]);
    }

    public function update(Request $request, Coupon $coupon)
    {
        abort_if($coupon->store_id !== $this->storeId(), 403);
        $validated = $request->validate([
            'name'             => 'required|string|max:100',
            'description'      => 'nullable|string|max:500',
            'type'             => 'required|in:flat,percent,free_shipping,buy_x_get_y',
            'value'            => 'required|numeric|min:0',
            'max_discount'     => 'nullable|numeric|min:0',
            'min_order_value'  => 'nullable|numeric|min:0',
            'buy_quantity'     => 'nullable|integer|min:1',
            'get_quantity'     => 'nullable|integer|min:1',
            'get_product_id'   => 'nullable|integer',
            'first_order_only' => 'boolean',
            'usage_limit'      => 'nullable|integer|min:1',
            'per_user_limit'   => 'nullable|integer|min:1',
            'starts_at'        => 'nullable|date',
            'expires_at'       => 'nullable|date',
            'is_active'        => 'boolean',
        ]);

        $coupon->update($validated);

        return response()->json(['type' => 'success', 'message' => 'Coupon updated.', 'coupon' => $coupon->fresh()]);
    }

    public function destroy(Coupon $coupon)
    {
        abort_if($coupon->store_id !== $this->storeId(), 403);
        $coupon->delete();
        return response()->json(['type' => 'success', 'message' => 'Coupon deleted.']);
    }

    public function toggleStatus(Coupon $coupon)
    {
        abort_if($coupon->store_id !== $this->storeId(), 403);
        $coupon->update(['is_active' => ! $coupon->is_active]);
        $status = $coupon->is_active ? 'activated' : 'deactivated';
        return response()->json(['type' => 'success', 'message' => "Coupon {$status}.", 'is_active' => $coupon->is_active]);
    }
}
