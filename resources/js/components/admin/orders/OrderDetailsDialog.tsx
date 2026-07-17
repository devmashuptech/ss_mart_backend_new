import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Package, User, Clock, CreditCard, Loader2, Printer, ChevronDown, MapPin, MessageSquare, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import axios from 'axios';
import { printReceipt, type PrintVariant } from '@/lib/printReceipt';
import {
    ORDER_STATUS_COLORS,
    ORDER_STATUS_OPTIONS,
    formatFulfillmentType,
    formatOrderStatus,
    getFulfillmentTypeColor,
} from '@/lib/orderStatus';
import type { SharedData } from '@/types';

interface OrderItem {
    id: number;
    online_order_id: number;
    product_id: number;
    variant_id?: number | null;
    variant_label?: string | null;
    variant_sku?: string | null;
    variant_image?: string | null;
    quantity: number;       // dispatch qty (paid + free)
    paid_qty: number;       // units charged
    free_qty: number;       // free units from Buy X Get Y
    price: string;
    original_price?: string | null;
    deal_id?: number | null;
    deal_type?: string | null;
    deal_title?: string | null;
    product_name?: string;
    product_image?: string;
}

interface DeliveryAddress {
    full_address: string;
    city: string;
    pincode?: string | null;
    state?: string | null;
    landmark?: string | null;
    address_type?: string | null;
}

interface DeliveryAssignment {
    id: number | null;
    status: string | null;
    rider_id: number | null;
    rider_name?: string | null;
    rider_phone?: string | null;
    can_assign: boolean;
    can_manual_assign?: boolean;
    broadcast_pending?: boolean;
    broadcast_attempted?: boolean;
    pending_offer_count?: number;
    pending_rider_name?: string | null;
    pending_rider_names?: string[];
}

interface Order {
    id: number;
    order_no: string;
    user_id: number | null;
    guest_phone: string | null;
    total_amount: string;
    delivery_charge: string;
    discount_amount?: string;
    coupon_code?: string | null;
    coupon_discount?: string;
    advance_balance_used?: string;
    loyalty_points_used?: string;
    loyalty_discount?: string;
    payment_method: string;
    status: string;
    time_slot_id: number | null;
    delivery_notes: string | null;
    is_exported_to_pos: number;
    is_delivery_charge_pending?: number;
    fulfillment_type?: string | null;
    created_at: string;
    user_name?: string;
    user_email?: string;
    user_phone?: string | null;
    user_country_code?: string | null;
    time_slot?: string;
    address?: DeliveryAddress | null;
    items?: OrderItem[];
    delivery_assignment?: DeliveryAssignment;
    auto_assign_enabled?: boolean;
    awaiting_auto_assign?: boolean;
}

interface OrderDetailsDialogProps {
    order: Order | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onStatusUpdate: (id: number, status: string) => void;
}

const STATUS_OPTIONS = ORDER_STATUS_OPTIONS;
const STATUS_COLORS = ORDER_STATUS_COLORS;

export default function OrderDetailsDialog({
    order,
    open,
    onOpenChange,
    onStatusUpdate,
}: OrderDetailsDialogProps) {
    const [orderDetails, setOrderDetails] = useState<Order | null>(order);
    const [loading, setLoading] = useState(false);
    const [chargeInput, setChargeInput] = useState('');
    const [settingCharge, setSettingCharge] = useState(false);
    const [onlineRiders, setOnlineRiders] = useState<Array<{ id: number; name: string; phone: string }>>([]);
    const [selectedRiderId, setSelectedRiderId] = useState<string>('');
    const [assigningRider, setAssigningRider] = useState(false);
    const { settings, deliveryPartnerEnabled } = usePage<SharedData>().props;

    useEffect(() => {
        if (open && order) {
            const fetchDetails = (showLoader = false) => {
                if (showLoader) setLoading(true);
                axios.get(`/admin/orders/${order.id}`)
                    .then(response => {
                        setOrderDetails(response.data);
                    })
                    .catch(error => {
                        console.error('Error fetching order details:', error);
                    })
                    .finally(() => {
                        if (showLoader) setLoading(false);
                    });
            };

            fetchDetails(true);

            if (deliveryPartnerEnabled) {
                axios.get('/admin/delivery-boys/online')
                    .then(response => {
                        setOnlineRiders(response.data?.data ?? []);
                    })
                    .catch(() => setOnlineRiders([]));
            } else {
                setOnlineRiders([]);
            }

            const poll = window.setInterval(() => fetchDetails(false), 5000);

            return () => window.clearInterval(poll);
        }
    }, [open, order, deliveryPartnerEnabled]);

    if (!order) return null;

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleString('en-IN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const formatCurrency = (amount: string) => {
        return `₹${parseFloat(amount).toFixed(2)}`;
    };

    const handleSetDeliveryCharge = async () => {
        const charge = parseFloat(chargeInput);
        if (isNaN(charge) || charge < 0) return;
        setSettingCharge(true);
        try {
            const res = await axios.patch(`/admin/orders/${displayOrder.id}/delivery-charge`, {
                delivery_charge: charge,
            });
            if (res.data.type === 'success') {
                setOrderDetails((prev) => prev ? {
                    ...prev,
                    delivery_charge: res.data.data.delivery_charge,
                    total_amount: res.data.data.total_amount,
                    is_delivery_charge_pending: 0,
                } : prev);
                setChargeInput('');
            }
        } catch (e) {
            console.error(e);
        } finally {
            setSettingCharge(false);
        }
    };

    const handleAssignRider = async () => {
        if (!selectedRiderId) return;
        setAssigningRider(true);
        try {
            const res = await axios.post(`/admin/orders/${displayOrder.id}/assign-rider`, {
                rider_id: parseInt(selectedRiderId, 10),
            });
            if (res.data.type === 'success') {
                setSelectedRiderId('');
                const refreshed = await axios.get(`/admin/orders/${displayOrder.id}`);
                setOrderDetails(refreshed.data);
                onStatusUpdate(displayOrder.id, refreshed.data.status || displayOrder.status);
            }
        } catch (e: unknown) {
            console.error(e);
            const message = axios.isAxiosError(e)
                ? e.response?.data?.message ?? 'Failed to assign delivery partner'
                : 'Failed to assign delivery partner';
            window.alert(message);
        } finally {
            setAssigningRider(false);
        }
    };

    const displayOrder = orderDetails || order;
    const assignment = displayOrder.delivery_assignment;
    const isCancelled = displayOrder.status === 'CANCELLED';
    const isProcessing = displayOrder.status === 'PROCESSING';
    const broadcastPending = assignment?.broadcast_pending === true;
    const broadcastAttempted = assignment?.broadcast_attempted === true;
    const pendingOfferCount = assignment?.pending_offer_count ?? 0;
    const canManualAssign = assignment?.can_manual_assign === true || (assignment?.can_assign === true && !broadcastPending);
    const showManualAssign = canManualAssign && !isCancelled && isProcessing;
    const hasAcceptedRider = Boolean(
        assignment?.rider_name
        && assignment?.status
        && ['accepted', 'picked_up', 'out_for_delivery', 'delivered'].includes(assignment.status),
    );
    const assignmentStatusLabel = assignment?.status
        ? assignment.status.replaceAll('_', ' ')
        : null;
    const isPendingCharge = displayOrder.is_delivery_charge_pending === 1;
    const discountTotal = parseFloat(displayOrder.discount_amount || '0');
    const itemsSubtotal = parseFloat(displayOrder.total_amount) - parseFloat(displayOrder.delivery_charge) + discountTotal;
    const couponDiscount = parseFloat(displayOrder.coupon_discount || '0');
    const walletUsed = parseFloat(displayOrder.advance_balance_used || '0');
    const loyaltyDiscount = parseFloat(displayOrder.loyalty_discount || '0');

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader className="space-y-3 pr-8">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <DialogTitle className="text-2xl shrink-0">Order Details</DialogTitle>
                        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="sm" disabled={loading}>
                                        <Printer className="h-4 w-4 mr-2" />
                                        Print Receipt
                                        <ChevronDown className="h-3 w-3 ml-1" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Print Format</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem onClick={() => printReceipt(displayOrder, settings, 'normal')}>
                                        🖨️ Normal (A4)
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => printReceipt(displayOrder, settings, 'thermal-80')}>
                                        🧾 Thermal 80mm
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => printReceipt(displayOrder, settings, 'thermal-58')}>
                                        🧾 Thermal 58mm
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                            {deliveryPartnerEnabled && (
                            <Badge className={getFulfillmentTypeColor(displayOrder.fulfillment_type)}>
                                {formatFulfillmentType(displayOrder.fulfillment_type)}
                            </Badge>
                            )}
                            <Badge className={STATUS_COLORS[displayOrder.status as keyof typeof STATUS_COLORS]}>
                                {formatOrderStatus(displayOrder.status)}
                            </Badge>
                        </div>
                    </div>
                </DialogHeader>

                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <div className="space-y-6">
                        {/* Order Info */}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            <div className="min-w-0">
                                <p className="text-sm text-muted-foreground">Order Number</p>
                                <p className="font-semibold text-base break-all">{displayOrder.order_no}</p>
                            </div>
                            <div className="min-w-0">
                                <p className="text-sm text-muted-foreground">Order Date</p>
                                <p className="font-medium text-sm sm:text-base break-words">{formatDate(displayOrder.created_at)}</p>
                            </div>
                            {deliveryPartnerEnabled && (
                            <div className="min-w-0">
                                <p className="text-sm text-muted-foreground">Delivery Method</p>
                                <Badge className={`mt-1 ${getFulfillmentTypeColor(displayOrder.fulfillment_type)}`}>
                                    {formatFulfillmentType(displayOrder.fulfillment_type)}
                                </Badge>
                            </div>
                            )}
                        </div>

                        <Separator />

                        {/* Customer Info */}
                        <div>
                            <h3 className="font-semibold mb-3 flex items-center gap-2">
                                <User className="h-4 w-4" />
                                Customer Information
                            </h3>
                            <div className="grid grid-cols-2 gap-4 bg-muted/30 p-4 rounded-lg">
                                <div>
                                    <p className="text-sm text-muted-foreground">Name</p>
                                    <p className="font-medium">{displayOrder.user_name || 'Guest Customer'}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Email</p>
                                    <p className="font-medium">{displayOrder.user_email || '—'}</p>
                                </div>
                                <div>
                                    <p className="text-sm text-muted-foreground">Phone</p>
                                    <p className="font-medium">
                                        {displayOrder.user_phone
                                            ? `${displayOrder.user_country_code || ''}${displayOrder.user_phone}`
                                            : displayOrder.guest_phone || '—'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Delivery Address */}
                        {displayOrder.address ? (
                            <div>
                                <h3 className="font-semibold mb-3 flex items-center gap-2">
                                    <MapPin className="h-4 w-4" />
                                    Delivery Address
                                </h3>
                                <div className="bg-muted/30 p-4 rounded-lg space-y-1">
                                    <div className="flex items-center gap-2">
                                        <p className="font-medium">{displayOrder.address.full_address}</p>
                                        {displayOrder.address.address_type && (
                                            <Badge variant="outline" className="text-xs capitalize">
                                                {displayOrder.address.address_type}
                                            </Badge>
                                        )}
                                    </div>
                                    <p className="text-sm text-muted-foreground">
                                        {[displayOrder.address.city, displayOrder.address.state, displayOrder.address.pincode]
                                            .filter(Boolean)
                                            .join(', ')}
                                    </p>
                                    {displayOrder.address.landmark && (
                                        <p className="text-sm text-muted-foreground">Landmark: {displayOrder.address.landmark}</p>
                                    )}
                                </div>
                            </div>
                        ) : null}

                        {/* Order Items */}
                        <div>
                            <h3 className="font-semibold mb-3 flex items-center gap-2">
                                <Package className="h-4 w-4" />
                                Order Items
                            </h3>
                            <div className="border rounded-lg overflow-hidden">
                                {displayOrder.items && displayOrder.items.length > 0 ? (
                                    <div className="divide-y">
                                        {displayOrder.items.map((item) => (
                                            <div key={item.id} className="flex items-center gap-4 p-4">
                                                {(item.variant_image || item.product_image) && (
                                                    <img
                                                        src={item.variant_image || item.product_image}
                                                        alt={item.product_name}
                                                        className="w-16 h-16 object-cover rounded"
                                                    />
                                                )}
                                                <div className="flex-1">
                                                    <p className="font-medium">{item.product_name || `Product #${item.product_id}`}</p>
                                                    {item.variant_label && (
                                                        <p className="text-sm font-medium text-indigo-600 mt-0.5">
                                                            Variant: {item.variant_label}
                                                        </p>
                                                    )}
                                                    {item.variant_sku && (
                                                        <p className="text-xs text-muted-foreground">SKU: {item.variant_sku}</p>
                                                    )}
                                                    {item.free_qty > 0 ? (
                                                        <p className="text-sm text-muted-foreground">
                                                            Qty: {item.paid_qty}{' '}
                                                            <span className="text-green-700 font-semibold">
                                                                + {item.free_qty} FREE
                                                            </span>
                                                            <span className="text-xs ml-1">(total {item.quantity} dispatched)</span>
                                                        </p>
                                                    ) : (
                                                        <p className="text-sm text-muted-foreground">
                                                            Qty: {item.quantity}
                                                        </p>
                                                    )}
                                                    {item.deal_title && (
                                                        <p className="text-xs text-primary/80 mt-0.5">🏷️ {item.deal_title}</p>
                                                    )}
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-semibold">
                                                        {formatCurrency(item.price)}
                                                        <span className="text-xs font-normal text-muted-foreground ml-1">/ unit</span>
                                                    </p>
                                                    {item.original_price && parseFloat(item.original_price) > parseFloat(item.price) && (
                                                        <p className="text-xs text-muted-foreground line-through">{formatCurrency(item.original_price)}</p>
                                                    )}
                                                    <p className="text-sm text-muted-foreground">
                                                        {formatCurrency((parseFloat(item.price) * item.paid_qty).toString())}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="p-8 text-center text-muted-foreground">
                                        No items found
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Payment & Delivery Info */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <h3 className="font-semibold mb-3 flex items-center gap-2">
                                    <CreditCard className="h-4 w-4" />
                                    Payment
                                </h3>
                                <div className="bg-muted/30 p-4 rounded-lg">
                                    <p className="text-sm text-muted-foreground">Payment Method</p>
                                    <p className="font-medium">{displayOrder.payment_method}</p>
                                </div>
                            </div>
                            {displayOrder.time_slot && (
                                <div>
                                    <h3 className="font-semibold mb-3 flex items-center gap-2">
                                        <Clock className="h-4 w-4" />
                                        Delivery Time
                                    </h3>
                                    <div className="bg-muted/30 p-4 rounded-lg">
                                        <p className="text-sm text-muted-foreground">Time Slot</p>
                                        <p className="font-medium">{displayOrder.time_slot}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Delivery Notes */}
                        {displayOrder.delivery_notes && (
                            <div>
                                <h3 className="font-semibold mb-3 flex items-center gap-2">
                                    <MessageSquare className="h-4 w-4" />
                                    Delivery Notes
                                </h3>
                                <div className="bg-amber-50 border border-amber-200 p-4 rounded-lg">
                                    <p className="text-sm text-amber-900">{displayOrder.delivery_notes}</p>
                                </div>
                            </div>
                        )}

                        <Separator />

                        {/* Order Summary */}
                        <div>
                            <h3 className="font-semibold mb-3">Order Summary</h3>
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Items Subtotal</span>
                                    <span className="font-medium">{formatCurrency(itemsSubtotal.toString())}</span>
                                </div>
                                {couponDiscount > 0 && (
                                    <div className="flex justify-between text-sm">
                                        <span className="text-muted-foreground">
                                            Coupon Discount
                                            {displayOrder.coupon_code && (
                                                <span className="ml-1 text-xs font-mono bg-green-100 text-green-700 px-1.5 py-0.5 rounded">
                                                    {displayOrder.coupon_code}
                                                </span>
                                            )}
                                        </span>
                                        <span className="font-medium text-green-600">−{formatCurrency(displayOrder.coupon_discount!)}</span>
                                    </div>
                                )}
                                {walletUsed > 0 && (
                                    <div className="flex justify-between text-sm">
                                        <span className="text-muted-foreground">Wallet Used</span>
                                        <span className="font-medium text-green-600">−{formatCurrency(displayOrder.advance_balance_used!)}</span>
                                    </div>
                                )}
                                {loyaltyDiscount > 0 && (
                                    <div className="flex justify-between text-sm">
                                        <span className="text-muted-foreground">
                                            Loyalty Points
                                            {displayOrder.loyalty_points_used && parseFloat(displayOrder.loyalty_points_used) > 0 && (
                                                <span className="ml-1 text-xs text-muted-foreground">({displayOrder.loyalty_points_used} pts)</span>
                                            )}
                                        </span>
                                        <span className="font-medium text-green-600">−{formatCurrency(displayOrder.loyalty_discount!)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Delivery Charge</span>
                                    {isPendingCharge ? (
                                        <span className="text-amber-600 font-medium text-xs">To be set</span>
                                    ) : (
                                        <span className="font-medium">{formatCurrency(displayOrder.delivery_charge)}</span>
                                    )}
                                </div>
                                {discountTotal > 0 && (
                                    <div className="flex justify-between text-sm font-medium text-green-600">
                                        <span>Total Savings</span>
                                        <span>−{formatCurrency(discountTotal.toString())}</span>
                                    </div>
                                )}
                                <Separator />
                                <div className="flex justify-between text-lg font-bold">
                                    <span>Total</span>
                                    <span className="text-green-600">{formatCurrency(displayOrder.total_amount)}</span>
                                </div>
                            </div>

                            {/* Set Delivery Charge Panel */}
                            {deliveryPartnerEnabled && isPendingCharge && (
                                <div className="mt-4 p-4 rounded-lg border border-amber-200 bg-amber-50">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Truck className="h-4 w-4 text-amber-700" />
                                        <p className="font-semibold text-amber-900 text-sm">Set Delivery Charge</p>
                                    </div>
                                    <p className="text-xs text-amber-700 mb-3">
                                        This order was placed without a delivery charge. Enter the amount to collect from the customer manually. A push notification will be sent to the customer.
                                    </p>
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">₹</span>
                                            <Input
                                                type="number"
                                                min="0"
                                                step="0.01"
                                                placeholder="0.00"
                                                value={chargeInput}
                                                onChange={(e) => setChargeInput(e.target.value)}
                                                className="pl-7"
                                                disabled={settingCharge}
                                            />
                                        </div>
                                        <Button
                                            size="sm"
                                            disabled={settingCharge || chargeInput === '' || isNaN(parseFloat(chargeInput))}
                                            onClick={handleSetDeliveryCharge}
                                        >
                                            {settingCharge && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                            Set Charge
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Delivery Partner */}
                        {deliveryPartnerEnabled && (showManualAssign || hasAcceptedRider || broadcastPending || (isProcessing && !isCancelled)) && (
                        <div className="bg-muted/30 p-4 rounded-lg">
                            <div className="flex items-center gap-2 mb-3">
                                <Truck className="h-4 w-4" />
                                <p className="font-semibold">Delivery Partner</p>
                            </div>
                            {hasAcceptedRider && (
                                <p className="text-sm mb-2">
                                    Assigned to: <strong>{assignment?.rider_name}</strong>
                                    {assignment?.rider_phone ? ` (${assignment.rider_phone})` : ''}
                                    {assignmentStatusLabel ? (
                                        <Badge className="ml-2 capitalize">{assignmentStatusLabel}</Badge>
                                    ) : null}
                                </p>
                            )}
                            {broadcastPending && (
                                <p className="text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-md px-3 py-2 mb-3">
                                    Offer sent to <strong>{pendingOfferCount}</strong> online delivery partner{pendingOfferCount === 1 ? '' : 's'}.
                                    Waiting for one to accept — first accept wins.
                                </p>
                            )}
                            {isCancelled && assignment?.rider_name && (
                                <p className="text-sm text-destructive mb-2">
                                    This order was cancelled. The delivery partner has been notified.
                                </p>
                            )}
                            {!broadcastPending && !hasAcceptedRider && isProcessing && !isCancelled && broadcastAttempted && (
                                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 mb-3">
                                    No rider accepted the broadcast offer. You can assign a specific delivery partner below.
                                </p>
                            )}
                            {!broadcastPending && !hasAcceptedRider && isProcessing && !isCancelled && !broadcastAttempted && (
                                <p className="text-sm text-muted-foreground mb-3">
                                    Set status to Processing to broadcast to all online riders, or assign one rider below.
                                </p>
                            )}
                            {showManualAssign && (
                                <>
                            <p className="text-sm text-muted-foreground mb-3">
                                Send this order to one selected online delivery partner.
                            </p>
                            <div className="flex flex-wrap gap-2 items-center">
                                <Select
                                    value={selectedRiderId}
                                    onValueChange={setSelectedRiderId}
                                >
                                    <SelectTrigger className="w-[220px]">
                                        <SelectValue placeholder={onlineRiders.length ? 'Select online rider' : 'No riders online'} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {onlineRiders.map((rider) => (
                                            <SelectItem key={rider.id} value={String(rider.id)}>
                                                {rider.name} ({rider.phone})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Button
                                    size="sm"
                                    disabled={!selectedRiderId || assigningRider}
                                    onClick={handleAssignRider}
                                >
                                    {assigningRider && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                    Assign Rider
                                </Button>
                            </div>
                                </>
                            )}
                        </div>
                        )}

                        {/* Status Update */}
                        <div className="bg-muted/30 p-4 rounded-lg">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold mb-1">Update Order Status</p>
                                    <p className="text-sm text-muted-foreground">
                                        Change the status of this order
                                    </p>
                                </div>
                                <div className="w-full shrink-0 sm:w-[220px]">
                                    <Select
                                        value={displayOrder.status}
                                        onValueChange={(value) => {
                                            onStatusUpdate(displayOrder.id, value);
                                            onOpenChange(false);
                                        }}
                                    >
                                        <SelectTrigger
                                            className={`h-10 w-full border px-3 text-sm font-medium ${STATUS_COLORS[displayOrder.status as keyof typeof STATUS_COLORS] ?? ''}`}
                                        >
                                            <SelectValue>{formatOrderStatus(displayOrder.status)}</SelectValue>
                                        </SelectTrigger>
                                        <SelectContent>
                                            {STATUS_OPTIONS.map((status) => (
                                                <SelectItem key={status} value={status}>
                                                    {formatOrderStatus(status)}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
