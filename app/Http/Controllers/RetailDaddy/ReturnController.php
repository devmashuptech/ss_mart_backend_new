<?php

namespace App\Http\Controllers\RetailDaddy;

use App\Http\Controllers\Controller;
use App\Models\OrderReturn;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReturnController extends Controller
{
    /**
     * GET /returns
     */
    public function index(Request $request): JsonResponse
    {
        try {
            $query = DB::table('order_returns')
                ->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')
                ->leftJoin('users', 'order_returns.user_id', '=', 'users.id')
                ->select(
                    'order_returns.id',
                    'order_returns.status',
                    'order_returns.overall_note',
                    'order_returns.admin_note',
                    'order_returns.refund_issued_at',
                    'order_returns.refund_method',
                    'order_returns.created_at',
                    'online_orders.order_no',
                    'online_orders.total_amount',
                    'users.name as customer_name',
                    'users.phone as customer_phone',
                );

            if ($request->filled('status')) {
                $query->where('order_returns.status', $request->status);
            }

            if ($request->filled('search')) {
                $s = $request->search;
                $query->where(function ($q) use ($s) {
                    $q->where('online_orders.order_no', 'like', "%{$s}%")
                        ->orWhere('users.name', 'like', "%{$s}%")
                        ->orWhere('users.phone', 'like', "%{$s}%");
                });
            }

            $query->orderByDesc('order_returns.created_at');
            $perPage = min((int) $request->get('per_page', 15), 100);
            $returns = $query->paginate($perPage);

            $stats = DB::table('order_returns')
                ->selectRaw("
                    COUNT(*) as total,
                    SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END) as pending,
                    SUM(CASE WHEN status = 'APPROVED' THEN 1 ELSE 0 END) as approved,
                    SUM(CASE WHEN status = 'REJECTED' THEN 1 ELSE 0 END) as rejected,
                    SUM(CASE WHEN refund_issued_at IS NOT NULL THEN 1 ELSE 0 END) as refund_issued
                ")
                ->first();

            return response()->json([
                'success' => true,
                'data' => ['returns' => $returns, 'stats' => (array) $stats],
            ]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load returns.'], 500);
        }
    }

    /**
     * GET /returns/{id}
     */
    public function show(int $id): JsonResponse
    {
        try {
            $return = DB::table('order_returns')
                ->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')
                ->leftJoin('users', 'order_returns.user_id', '=', 'users.id')
                ->select(
                    'order_returns.*',
                    'online_orders.order_no',
                    'online_orders.total_amount as order_amount',
                    'online_orders.payment_method',
                    'users.name as customer_name',
                    'users.phone as customer_phone',
                    'users.email as customer_email',
                )
                ->where('order_returns.id', $id)
                ->first();

            if (! $return) {
                return response()->json(['success' => false, 'message' => 'Return not found.'], 404);
            }

            $items = DB::table('order_return_items')
                ->leftJoin('product', 'order_return_items.product_id', '=', 'product.id')
                ->where('order_return_items.order_return_id', $id)
                ->select(
                    'order_return_items.*',
                    'product.pname as product_name',
                    'product.pimg as product_image',
                )
                ->get();

            return response()->json(['success' => true, 'data' => array_merge((array) $return, ['items' => $items])]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to load return.'], 500);
        }
    }

    /**
     * PATCH /returns/{id}/approve
     */
    public function approve(int $id): JsonResponse
    {
        try {
            $return = OrderReturn::find($id);

            if (! $return) {
                return response()->json(['success' => false, 'message' => 'Return not found.'], 404);
            }

            if ($return->status !== 'PENDING') {
                return response()->json(['success' => false, 'message' => "Return is already {$return->status}."], 422);
            }

            DB::transaction(function () use ($return) {
                /** @var \App\Models\OrderReturn $return */
                $return->update(['status' => 'APPROVED']);

                $returnItems = DB::table('order_return_items')
                    ->where('order_return_id', $return->id)
                    ->get();

                $inv = app(InventoryService::class);

                foreach ($returnItems as $ri) {
                    $product = DB::table('product')->where('id', $ri->product_id)->first();
                    if ($product && ! $product->is_weight_based) {
                        $beforeStock = (float) $product->stock;
                        $returnQty   = (float) $ri->quantity_returned;
                        $afterStock  = $beforeStock + $returnQty;

                        DB::table('product')->where('id', $ri->product_id)
                            ->update(['stock' => $afterStock]);

                        $inv->logMovement(
                            productId:     $ri->product_id,
                            variantId:     null,
                            type:          'return_in',
                            quantity:      $returnQty,
                            beforeStock:   $beforeStock,
                            afterStock:    $afterStock,
                            referenceType: 'order_return',
                            referenceId:   $return->id,
                            notes:         'Auto-restocked on return approval',
                        );
                    }

                    if (! empty($ri->variant_id)) {
                        $beforeV = (float) DB::table('product_variants')->where('id', $ri->variant_id)->value('stock');
                        $qtyV    = (float) $ri->quantity_returned;
                        $afterV  = $beforeV + $qtyV;
                        DB::table('product_variants')->where('id', $ri->variant_id)->update(['stock' => $afterV]);
                        $inv->logMovement(
                            productId:     $ri->product_id,
                            variantId:     (int) $ri->variant_id,
                            type:          'return_in',
                            quantity:      $qtyV,
                            beforeStock:   $beforeV,
                            afterStock:    $afterV,
                            referenceType: 'order_return',
                            referenceId:   $return->id,
                            notes:         'Variant auto-restocked on return approval',
                        );
                    }
                }
            });

            return response()->json(['success' => true, 'message' => 'Return approved.', 'data' => ['id' => $id, 'status' => 'APPROVED']]);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to approve return.'], 500);
        }
    }

    /**
     * PATCH /returns/{id}/reject
     */
    public function reject(Request $request, int $id): JsonResponse
    {
        try {
            $validated = $request->validate([
                'reason' => 'required|string|max:500',
            ]);

            $return = OrderReturn::find($id);

            if (! $return) {
                return response()->json(['success' => false, 'message' => 'Return not found.'], 404);
            }

            if ($return->status !== 'PENDING') {
                return response()->json(['success' => false, 'message' => "Return is already {$return->status}."], 422);
            }

            $return->update(['status' => 'REJECTED', 'admin_note' => $validated['reason']]);

            return response()->json(['success' => true, 'message' => 'Return rejected.', 'data' => ['id' => $id, 'status' => 'REJECTED']]);
        } catch (\Illuminate\Validation\ValidationException $e) {
            return response()->json(['success' => false, 'message' => 'Validation failed.', 'errors' => $e->errors()], 422);
        } catch (\Throwable $e) {
            return response()->json(['success' => false, 'message' => 'Failed to reject return.'], 500);
        }
    }
}
