<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\OrderReturn;
use App\Services\FirebaseService;
use App\Services\InventoryService;
use App\Services\LedgerService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;

class ReturnController extends Controller
{
    public function index(Request $request)
    {
        $storeId = $this->storeId();

        $query = DB::table('order_returns')
            ->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')
            ->join('users', 'order_returns.user_id', '=', 'users.id')
            ->select(
                'order_returns.*',
                'online_orders.order_no',
                'online_orders.total_amount',
                'online_orders.payment_method',
                'users.name as customer_name',
                'users.email as customer_email',
                'users.phone as customer_phone',
                DB::raw('(SELECT COUNT(*) FROM order_return_items WHERE order_return_items.order_return_id = order_returns.id) as item_count')
            )
            ->where('online_orders.store_id', $storeId)
            ->orderBy('order_returns.created_at', 'desc');

        // Status filter
        if ($request->filled('status')) {
            $query->where('order_returns.status', $request->status);
        }

        // Search
        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('online_orders.order_no', 'like', "%{$search}%")
                    ->orWhere('users.name', 'like', "%{$search}%")
                    ->orWhere('users.email', 'like', "%{$search}%");
            });
        }

        $returns = $query->paginate($request->get('per_page', 15));

        $stats = [
            'total'         => DB::table('order_returns')->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')->where('online_orders.store_id', $storeId)->count(),
            'pending'       => DB::table('order_returns')->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')->where('online_orders.store_id', $storeId)->where('order_returns.status', 'PENDING')->count(),
            'approved'      => DB::table('order_returns')->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')->where('online_orders.store_id', $storeId)->where('order_returns.status', 'APPROVED')->count(),
            'rejected'      => DB::table('order_returns')->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')->where('online_orders.store_id', $storeId)->where('order_returns.status', 'REJECTED')->count(),
            'refund_issued' => DB::table('order_returns')->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')->where('online_orders.store_id', $storeId)->where('order_returns.status', 'REFUND_ISSUED')->count(),
        ];

        return Inertia::render('Admin/Returns/Index', [
            'returns' => $returns,
            'stats'   => $stats,
            'filters' => $request->only(['status', 'search', 'per_page']),
        ]);
    }

    public function show($id)
    {
        $return = DB::table('order_returns')
            ->join('online_orders', 'order_returns.online_order_id', '=', 'online_orders.id')
            ->join('users', 'order_returns.user_id', '=', 'users.id')
            ->where('order_returns.id', $id)
            ->where('online_orders.store_id', $this->storeId())
            ->select(
                'order_returns.*',
                'online_orders.order_no',
                'online_orders.total_amount',
                'online_orders.payment_method',
                'users.name as customer_name',
                'users.email as customer_email',
                'users.phone as customer_phone'
            )
            ->first();

        if (! $return) {
            abort(404);
        }

        $return->items = DB::table('order_return_items')
            ->where('order_return_id', $id)
            ->get();

        return Inertia::render('Admin/Returns/Show', [
            'return' => $return,
        ]);
    }

    public function approve($id)
    {
        $return = OrderReturn::findOrFail($id);
        $belongsToStore = DB::table('online_orders')
            ->where('id', $return->online_order_id)
            ->where('store_id', $this->storeId())
            ->exists();
        abort_if(! $belongsToStore, 403);

        if ($return->status !== 'PENDING') {
            return response()->json(['message' => 'Only pending returns can be approved.'], 422);
        }

        DB::transaction(function () use ($return) {
            $return->update(['status' => 'APPROVED']);

            // Restock returned items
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

        $this->sendReturnNotification($return->user_id, $return->online_order_id, 'APPROVED');

        return response()->json(['message' => 'Return request approved.']);
    }

    public function reject(Request $request, $id)
    {
        $request->validate([
            'admin_note' => 'required|string|max:1000',
        ]);

        $return = OrderReturn::findOrFail($id);
        $belongsToStore = DB::table('online_orders')
            ->where('id', $return->online_order_id)
            ->where('store_id', $this->storeId())
            ->exists();
        abort_if(! $belongsToStore, 403);

        if ($return->status !== 'PENDING') {
            return response()->json(['message' => 'Only pending returns can be rejected.'], 422);
        }

        $return->update([
            'status'     => 'REJECTED',
            'admin_note' => $request->admin_note,
        ]);

        $this->sendReturnNotification($return->user_id, $return->online_order_id, 'REJECTED');

        return response()->json(['message' => 'Return request rejected.']);
    }

    public function markRefundIssued(Request $request, $id)
    {
        $request->validate([
            'refund_method' => 'required|in:wallet,original',
            'refund_amount' => 'nullable|numeric|min:0.01',
        ]);

        $return = OrderReturn::findOrFail($id);
        $belongsToStore = DB::table('online_orders')
            ->where('id', $return->online_order_id)
            ->where('store_id', $this->storeId())
            ->exists();
        abort_if(! $belongsToStore, 403);

        if ($return->status !== 'APPROVED') {
            return response()->json(['message' => 'Only approved returns can be marked as refund issued.'], 422);
        }

        DB::beginTransaction();
        try {
            // Calculate total refundable amount from items
            $calculatedTotal = (float) DB::table('order_return_items')
                ->where('order_return_id', $return->id)
                ->selectRaw('SUM(unit_price * quantity_returned) as total')
                ->value('total');

            // Use custom amount if provided, otherwise use calculated total
            $refundAmount = $request->has('refund_amount') 
                ? (float) $request->refund_amount 
                : $calculatedTotal;

            // Validate custom amount doesn't exceed item total
            if ($refundAmount > $calculatedTotal) {
                return response()->json([
                    'message' => "Refund amount (₹{$refundAmount}) cannot exceed return total (₹{$calculatedTotal})"
                ], 422);
            }

            $return->update([
                'status'           => 'REFUND_ISSUED',
                'refund_issued_at' => now(),
                'refund_method'    => $request->refund_method,
            ]);

            // If wallet selected, credit the refund amount to the customer's wallet
            if ($request->refund_method === 'wallet') {
                if ($refundAmount > 0) {
                    $orderNo = DB::table('online_orders')
                        ->where('id', $return->online_order_id)
                        ->value('order_no');

                    app(LedgerService::class)->recordCustomerEntry(
                        userId:        $return->user_id,
                        type:          'refund',
                        debit:         0,
                        credit:        $refundAmount,
                        refType:       'order_return',
                        refId:         $return->id,
                        description:   "Refund credited to wallet for order #{$orderNo}",
                        paymentMethod: null,
                    );
                }
            }

            DB::commit();
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('markRefundIssued failed', ['return_id' => $id, 'error' => $e->getMessage()]);
            return response()->json(['message' => 'Failed to process refund: ' . $e->getMessage()], 500);
        }

        $this->sendReturnNotification($return->user_id, $return->online_order_id, 'REFUND_ISSUED');

        $msg = $request->refund_method === 'wallet'
            ? 'Refund credited to customer wallet.'
            : 'Refund marked as issued via original payment method.';

        return response()->json(['message' => $msg]);
    }

    private function sendReturnNotification(int $userId, int $onlineOrderId, string $status): void
    {
        try {
            $orderNo = DB::table('online_orders')
                ->where('id', $onlineOrderId)
                ->value('order_no') ?? '';

            $messages = [
                'APPROVED' => [
                    'title' => 'Return Approved ✅',
                    'body'  => "Your return request for order #{$orderNo} has been approved. We will process your refund shortly.",
                ],
                'REJECTED' => [
                    'title' => 'Return Request Update',
                    'body'  => "Your return request for order #{$orderNo} could not be approved. Please check the details in your account.",
                ],
                'REFUND_ISSUED' => [
                    'title' => 'Refund Issued 💸',
                    'body'  => "Your refund for order #{$orderNo} has been processed. Please allow 2–5 business days to reflect.",
                ],
            ];

            $msg = $messages[$status] ?? [
                'title' => 'Return Update',
                'body'  => "Your return request for order #{$orderNo} has been updated.",
            ];

            $firebaseService = app(FirebaseService::class);
            $firebaseService->sendToUser($userId, $msg['title'], $msg['body'], [
                'order_no' => $orderNo,
                'status'   => $status,
                'type'     => 'return_status',
            ]);

            // Send WhatsApp notification via MSG91
            $user = DB::table('users')->where('id', $userId)->select('phone', 'country_code')->first();
            if ($user && $user->phone) {
                $fullPhone = ltrim($user->country_code ?: '+91', '+').$user->phone;
                $msg91 = app(\App\Services\MSG91Service::class);
                $msg91->sendOrderStatusNotification($fullPhone, $orderNo, $status);
            }
        } catch (\Exception $e) {
            Log::error('Failed to send return notification', [
                'user_id'         => $userId,
                'online_order_id' => $onlineOrderId,
                'error'           => $e->getMessage(),
            ]);
        }
    }
}
