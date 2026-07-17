<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class OnlineOrder extends Model
{
    protected $table = 'online_orders';

    // Only created_at exists — no updated_at column
    const UPDATED_AT = null;

    protected $fillable = [
        'store_id',
        'order_no',
        'user_id',
        'address_id',
        'time_slot_id',
        'guest_phone',
        'pos_customer_name',
        'total_amount',
        'delivery_charge',
        'is_delivery_charge_pending',
        'discount_amount',
        'coupon_code',
        'coupon_discount',
        'loyalty_points_used',
        'loyalty_discount',
        'advance_balance_used',
        'loyalty_awarded',
        'amount_paid',
        'balance_due',
        'payment_method',
        'payment_status',
        'razorpay_payment_id',
        'razorpay_order_id',
        'delivery_notes',
        'fulfillment_type',
        'status',
        'delivery_batch_id',
        'is_exported_to_pos',
        'source',
        'cancel_reason',
        'cancel_note',
        'cancelled_at',
        'cgst_amount',
        'sgst_amount',
        'igst_amount',
        'supply_type',
        'customer_gstin',
    ];

    protected $casts = [
        'total_amount' => 'float',
        'delivery_charge' => 'float',
        'discount_amount' => 'float',
        'coupon_discount' => 'float',
        'loyalty_points_used' => 'float',
        'loyalty_discount' => 'float',
        'advance_balance_used' => 'float',
        'amount_paid' => 'float',
        'balance_due' => 'float',
        'is_exported_to_pos' => 'integer',
        'loyalty_awarded' => 'integer',
        'is_delivery_charge_pending' => 'integer',
        'cancelled_at' => 'datetime',
        'cgst_amount' => 'float',
        'sgst_amount' => 'float',
        'igst_amount' => 'float',
    ];

    // ─── Relationships ───────────────────────────────────────────────────────

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function address(): BelongsTo
    {
        return $this->belongsTo(Address::class, 'address_id');
    }

    public function timeSlot(): BelongsTo
    {
        return $this->belongsTo(TimeSlot::class, 'time_slot_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(OnlineOrderItem::class, 'online_order_id');
    }

    public function returns(): HasMany
    {
        return $this->hasMany(OrderReturn::class, 'online_order_id');
    }
}
