<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Address;
use App\Services\DeliveryService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    /**
     * Check if user is logged in and return basic info
     */
    public function me(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'User not logged in',
                'authenticated' => false,
            ], 401);
        }

        // Get referral code
        $referralCode = DB::table('referral_codes')
            ->where('user_id', $user->id)
            ->value('code');

        // Get wallet balance
        $walletEnabled = (bool) \App\Models\Setting::get('enable_wallet', '0');
        $walletBalance = $walletEnabled
            ? app(\App\Services\LedgerService::class)->getCustomerBalance($user->id)
            : 0.0;

        // Get loyalty points
        $loyaltyEnabled = (bool) \App\Models\Setting::get('enable_loyalty', '1');
        $loyaltyBalance = 0.0;
        $rupeeValuePerPoint = 0.0;

        if ($loyaltyEnabled) {
            $account = app(\App\Services\LoyaltyService::class)->account($user->id);
            $loyaltyBalance = (float) $account->balance;
            $rupeeValuePerPoint = (float) (DB::table('loyalty_rules')
                ->where('type', 'redeem')
                ->where('is_active', true)
                ->value('rupee_value') ?? 0.25);
        }

        return response()->json([
            'success' => true,
            'authenticated' => true,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone,
                'country_code' => $user->country_code,
                'role' => $user->role,
                'referral_code' => $referralCode,
                'wallet_balance' => round($walletBalance, 2),
                'wallet_enabled' => $walletEnabled,
                'loyalty_points' => round($loyaltyBalance, 2),
                'loyalty_enabled' => $loyaltyEnabled,
                'loyalty_rupee_per_point' => $rupeeValuePerPoint,
            ],
        ]);
    }

    /**
     * Logout user (revoke current access token)
     */
    public function logout(Request $request)
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'User not logged in',
            ], 401);
        }

        // Revoke the current access token
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Logged out successfully',
        ]);
    }

    /**
     * Get authenticated user's profile
     */
    public function profile(Request $request)
    {
        try {
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            // Load user's addresses
            $user->load('addresses');

            return response()->json([
                'success' => true,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'country_code' => $user->country_code,
                    'role' => $user->role,
                    'is_active' => $user->is_active,
                    'phone_verified_at' => $user->phone_verified_at,
                    'created_at' => $user->created_at,
                    'addresses' => $user->addresses->map(function ($address) {
                        return $this->formatAddress($address);
                    }),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch profile',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update user's profile
     */
    public function updateProfile(Request $request)
    {
        try {
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            $validated = $request->validate([
                'name' => 'sometimes|required|string|max:255',
                'email' => 'sometimes|nullable|email|max:255|unique:users,email,'.$user->id,
            ]);

            $user->update($validated);

            return response()->json([
                'success' => true,
                'message' => 'Profile updated successfully',
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'phone' => $user->phone,
                    'country_code' => $user->country_code,
                    'role' => $user->role,
                ],
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update profile',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Toggle wishlist for authenticated user
     */
    public function toggleWishlist(Request $request)
    {
        try {
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            $validated = $request->validate([
                'product_id' => 'required|integer',
            ]);

            $productExists = DB::table('product')
                ->where('id', $validated['product_id'])
                ->exists();

            if (! $productExists) {
                return response()->json([
                    'success' => false,
                    'message' => 'Product not found',
                ], 404);
            }

            $existing = DB::table('wishlists')
                ->where('user_id', $user->id)
                ->where('product_id', $validated['product_id'])
                ->first();

            if ($existing) {
                DB::table('wishlists')
                    ->where('id', $existing->id)
                    ->delete();

                return response()->json([
                    'success' => true,
                    'message' => 'Removed from wishlist',
                    'wishlisted' => false,
                ]);
            }

            DB::table('wishlists')->insert([
                'user_id' => $user->id,
                'product_id' => $validated['product_id'],
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Added to wishlist',
                'wishlisted' => true,
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to toggle wishlist',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get wishlist for authenticated user
     */
    public function getWishlist(Request $request)
    {
        try {
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            $items = DB::table('wishlists')
                ->join('product', 'wishlists.product_id', '=', 'product.id')
                ->where('wishlists.user_id', $user->id)
                ->orderBy('wishlists.created_at', 'desc')
                ->get([
                    'product.id',
                    'product.pname',
                    'product.sname',
                    'product.psdesc',
                    'product.pgms',
                    'product.unit',
                    'product.pprice',
                    'product.sprice',
                    'product.discount',
                    'product.stock',
                    'product.pimg',
                    'product.featured',
                    'product.is_weight_based',
                    'product.weight_unit',
                    'product.price_per_unit',
                    'product.cid',
                    'product.sid',
                    'product.Barcode',
                ]);

            // Bulk-load variants
            $productIds = $items->pluck('id')->all();
            $variantsMap = [];
            if (! empty($productIds)) {
                $vRows = DB::table('product_variants as pv')
                    ->leftJoin('product_variant_attributes as pva', 'pv.id', '=', 'pva.variant_id')
                    ->leftJoin('product_attribute_values as pav', 'pva.attribute_value_id', '=', 'pav.id')
                    ->leftJoin('product_attributes as pa', 'pav.attribute_id', '=', 'pa.id')
                    ->whereIn('pv.product_id', $productIds)
                    ->where('pv.status', 1)
                    ->orderBy('pv.product_id')->orderBy('pv.id')
                    ->get([
                        'pv.id as variant_id', 'pv.product_id', 'pv.sku', 'pv.price', 'pv.sale_price',
                        'pv.stock', 'pv.image', 'pv.status',
                        'pav.id as av_id', 'pav.value as av_value', 'pav.color_code',
                        'pa.id as attr_id', 'pa.name as attr_name', 'pa.type as attr_type',
                    ]);
                foreach ($vRows as $vr) {
                    if (! isset($variantsMap[$vr->product_id][$vr->variant_id])) {
                        $variantsMap[$vr->product_id][$vr->variant_id] = [
                            'id' => $vr->variant_id, 'product_id' => $vr->product_id,
                            'sku' => $vr->sku, 'price' => (float) $vr->price,
                            'sale_price' => $vr->sale_price !== null ? (float) $vr->sale_price : null,
                            'stock' => (int) $vr->stock,
                            'image' => $vr->image ? url($vr->image) : null,
                            'status' => (int) $vr->status,
                            'attribute_values' => [],
                        ];
                    }
                    if ($vr->av_id !== null) {
                        $variantsMap[$vr->product_id][$vr->variant_id]['attribute_values'][] = [
                            'id' => $vr->av_id, 'value' => $vr->av_value, 'color_code' => $vr->color_code,
                            'attribute' => ['id' => $vr->attr_id, 'name' => $vr->attr_name, 'type' => $vr->attr_type],
                        ];
                    }
                }
                $variantsMap = array_map(fn ($v) => array_values($v), $variantsMap);
            }

            $items = $items->map(function ($product) use ($variantsMap) {
                    return [
                        'id' => $product->id,
                        'name' => $product->pname,
                        'short_name' => $product->sname,
                        'description' => $product->psdesc,
                        'weight' => $product->pgms,
                        'unit' => $product->unit,
                        'original_price' => (float) $product->pprice,
                        'selling_price' => (float) $product->sprice,
                        'discount' => (int) $product->discount,
                        'stock' => (int) $product->stock,
                        'image' => url($product->pimg),
                        'is_featured' => (bool) $product->featured,
                        'is_weight_based' => (bool) $product->is_weight_based,
                        'weight_unit' => $product->weight_unit,
                        'price_per_unit' => $product->price_per_unit !== null ? (float) $product->price_per_unit : null,
                        'category_id' => $product->cid,
                        'subcategory_id' => $product->sid,
                        'barcode' => $product->Barcode,
                        'is_wishlisted' => true,
                        'variants' => $variantsMap[$product->id] ?? [],
                    ];
                });

            return response()->json([
                'success' => true,
                'data' => [
                    'products' => $items,
                    'total' => $items->count(),
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch wishlist',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get all addresses for authenticated user
     */
    public function getAddresses(Request $request)
    {
        try {
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            $addresses = $user->addresses()->get()->map(function ($address) {
                return $this->formatAddress($address);
            });

            return response()->json([
                'success' => true,
                'addresses' => $addresses,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to fetch addresses',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Add new address
     */
    public function addAddress(Request $request)
    {
        try {
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            $validated = $request->validate([
                'full_address' => 'required|string',
                'city' => 'required|string|max:100',
                'pincode' => 'nullable|string|max:10',
                'state' => 'nullable|string|max:100',
                'landmark' => 'nullable|string|max:150',
                'latitude' => 'nullable|numeric|between:-90,90',
                'longitude' => 'nullable|numeric|between:-180,180',
                'address_type' => 'required|in:home,work,other',
                'is_default' => 'sometimes|boolean',
            ]);

            // If this is set as default, unset other default addresses
            if (isset($validated['is_default']) && $validated['is_default']) {
                Address::where('user_id', $user->id)
                    ->update(['is_default' => false]);
            }

            // If user has no addresses, make this the default
            if ($user->addresses()->count() === 0) {
                $validated['is_default'] = true;
            }

            $address = Address::create([
                'user_id'      => $user->id,
                'full_address' => $validated['full_address'],
                'city'         => $validated['city'],
                'pincode'      => $validated['pincode'] ?? null,
                'state'        => $validated['state'] ?? null,
                'landmark'     => $validated['landmark'] ?? null,
                'latitude'     => $validated['latitude'] ?? null,
                'longitude'    => $validated['longitude'] ?? null,
                'address_type' => $validated['address_type'],
                'is_default'   => $validated['is_default'] ?? false,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Address added successfully',
                'address' => $this->formatAddress($address),
            ], 201);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to add address',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Update existing address
     */
    public function updateAddress(Request $request, $id)
    {
        try {
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            $address = Address::where('id', $id)
                ->where('user_id', $user->id)
                ->first();

            if (! $address) {
                return response()->json([
                    'success' => false,
                    'message' => 'Address not found',
                ], 404);
            }

            $validated = $request->validate([
                'full_address' => 'sometimes|required|string',
                'city'         => 'sometimes|required|string|max:100',
                'pincode'      => 'sometimes|nullable|string|max:10',
                'state'        => 'sometimes|nullable|string|max:100',
                'landmark'     => 'nullable|string|max:150',
                'latitude'     => 'nullable|numeric|between:-90,90',
                'longitude'    => 'nullable|numeric|between:-180,180',
                'address_type' => 'sometimes|required|in:home,work,other',
                'is_default'   => 'sometimes|boolean',
            ]);

            // If this is set as default, unset other default addresses
            if (isset($validated['is_default']) && $validated['is_default']) {
                Address::where('user_id', $user->id)
                    ->where('id', '!=', $id)
                    ->update(['is_default' => false]);
            }

            $address->update($validated);

            return response()->json([
                'success' => true,
                'message' => 'Address updated successfully',
                'address' => $this->formatAddress($address),
            ]);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to update address',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Delete address
     */
    public function deleteAddress(Request $request, $id)
    {
        try {
            $user = $request->user();

            if (! $user) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated',
                ], 401);
            }

            $address = Address::where('id', $id)
                ->where('user_id', $user->id)
                ->first();

            if (! $address) {
                return response()->json([
                    'success' => false,
                    'message' => 'Address not found',
                ], 404);
            }

            $wasDefault = $address->is_default;
            $address->delete();

            // If deleted address was default, set another address as default
            if ($wasDefault) {
                $newDefault = Address::where('user_id', $user->id)->first();
                if ($newDefault) {
                    $newDefault->update(['is_default' => true]);
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Address deleted successfully',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to delete address',
                'error' => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Format address with deliverability check
     */
    private function formatAddress($address)
    {
        $deliveryInfo   = DeliveryService::getDeliveryInfo($address);
        $isDeliverable  = $deliveryInfo !== null;
        $deliveryCharge = $isDeliverable ? (float) $deliveryInfo->delivery_charge : null;

        return [
            'id'             => $address->id,
            'full_address'   => $address->full_address,
            'city'           => $address->city,
            'pincode'        => $address->pincode,
            'state'          => $address->state,
            'landmark'       => $address->landmark,
            'latitude'       => $address->latitude ? (float) $address->latitude : null,
            'longitude'      => $address->longitude ? (float) $address->longitude : null,
            'address_type'   => $address->address_type,
            'is_default'     => $address->is_default,
            'is_deliverable' => $isDeliverable,
            'delivery_charge'=> $deliveryCharge,
            'created_at'     => $address->created_at,
            'updated_at'     => $address->updated_at,
        ];
    }

    /**
     * Check delivery availability for a pincode (pincode mode)
     */
    public function checkDelivery($pincode)
    {
        try {
            $fakeAddress = (object) ['pincode' => $pincode, 'state' => null];
            $deliveryInfo = DeliveryService::getDeliveryInfo($fakeAddress);

            if ($deliveryInfo) {
                return response()->json([
                    'success'         => true,
                    'is_deliverable'  => true,
                    'pincode'         => $pincode,
                    'delivery_charge' => (float) $deliveryInfo->delivery_charge,
                ]);
            }

            return response()->json([
                'success'        => true,
                'is_deliverable' => false,
                'pincode'        => $pincode,
                'message'        => 'Delivery not available for this pincode',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to check delivery availability',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Check delivery availability for a state (state mode)
     */
    public function checkDeliveryState($state)
    {
        try {
            $fakeAddress  = (object) ['pincode' => null, 'state' => $state];
            $deliveryInfo = DeliveryService::getDeliveryInfo($fakeAddress);

            if ($deliveryInfo) {
                return response()->json([
                    'success'         => true,
                    'is_deliverable'  => true,
                    'state'           => $state,
                    'delivery_charge' => (float) $deliveryInfo->delivery_charge,
                ]);
            }

            return response()->json([
                'success'        => true,
                'is_deliverable' => false,
                'state'          => $state,
                'message'        => 'Delivery not available for this state',
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Failed to check delivery availability',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Get all active delivery states (for Flutter dropdowns)
     */
    public function getDeliveryStates()
    {
        $states = DB::table('delivery_states')
            ->where('status', 1)
            ->orderBy('state_name')
            ->get(['state_name', 'delivery_charge']);

        return response()->json(['success' => true, 'states' => $states]);
    }

    /**
     * Return the current delivery mode (pincode|state)
     */
    public function getDeliveryMode()
    {
        return response()->json(['success' => true, 'mode' => DeliveryService::getMode()]);
    }
}
