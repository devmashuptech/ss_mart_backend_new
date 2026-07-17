import { Head, router, usePage } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import OrderTable from '@/components/admin/orders/OrderTable';
import OrderDetailsDialog from '@/components/admin/orders/OrderDetailsDialog';
import { ShoppingBag, Clock, CheckCircle, XCircle, Package } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import axios from 'axios';
import { printReceipt } from '@/lib/printReceipt';
import type { BreadcrumbItem } from '@/types';

interface OrderItem {
    id: number;
    online_order_id: number;
    product_id: number;
    quantity: number;
    price: string;
    product_name?: string;
    product_image?: string;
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
    full_address?: string | null;
    city?: string | null;
    pincode?: string | null;
    state?: string | null;
    time_slot?: string;
    items?: OrderItem[];
}

interface OrdersIndexProps {
    orders: {
        data: Order[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    stats: {
        total: number;
        new: number;
        confirmed: number;
        processing: number;
        out_for_delivery: number;
        delivered: number;
        completed: number;
        cancelled: number;
    };
}

const getBreadcrumbs = (): BreadcrumbItem[] => [{ title: 'Orders', href: '/admin/orders' }];

export default function OrdersIndex({ orders, stats }: OrdersIndexProps) {
    const [detailsOpen, setDetailsOpen] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [orderList, setOrderList] = useState<Order[]>(orders.data);
    const [totalCount, setTotalCount] = useState(stats.total);
    const [newCount, setNewCount] = useState(stats.new);
    const [confirmedCount, setConfirmedCount] = useState(stats.confirmed);
    const [processingCount, setProcessingCount] = useState(stats.processing);
    const [outForDeliveryCount, setOutForDeliveryCount] = useState(stats.out_for_delivery);
    const [deliveredCount, setDeliveredCount] = useState(stats.delivered);
    const [completedCount, setCompletedCount] = useState(stats.completed);
    const [cancelledCount, setCancelledCount] = useState(stats.cancelled);

    // Sync state with prop changes (for pagination, search, etc.)
    useEffect(() => {
        setOrderList(orders.data);
        setTotalCount(stats.total);
        setNewCount(stats.new);
        setConfirmedCount(stats.confirmed);
        setProcessingCount(stats.processing);
        setOutForDeliveryCount(stats.out_for_delivery);
        setDeliveredCount(stats.delivered);
        setCompletedCount(stats.completed);
        setCancelledCount(stats.cancelled);
    }, [orders.data, stats]);

    const { settings } = usePage().props as { settings: Record<string, string> };

    const handleView = (order: Order) => {
        setSelectedOrder(order);
        setDetailsOpen(true);
    };

    const handleStatusUpdate = (orderId: number, newStatus: string) => {
        router.put(
            `/admin/orders/${orderId}/status`,
            { status: newStatus },
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success('Order status updated successfully!');
                    // Update local state
                    setOrderList((prev) =>
                        prev.map((order) =>
                            order.id === orderId ? { ...order, status: newStatus } : order
                        )
                    );
                    // Update stats
                    const oldOrder = orderList.find(o => o.id === orderId);
                    if (oldOrder) {
                        updateStats(oldOrder.status, newStatus);
                    }
                },
                onError: () => {
                    toast.error('Failed to update order status');
                },
            }
        );
    };

    const updateStats = (oldStatus: string, newStatus: string) => {
        const decrement = (status: string) => {
            switch (status) {
                case 'NEW': setNewCount(prev => Math.max(0, prev - 1)); break;
                case 'CONFIRMED': setConfirmedCount(prev => Math.max(0, prev - 1)); break;
                case 'PROCESSING': setProcessingCount(prev => Math.max(0, prev - 1)); break;
                case 'OUT_FOR_DELIVERY': setOutForDeliveryCount(prev => Math.max(0, prev - 1)); break;
                case 'DELIVERED': setDeliveredCount(prev => Math.max(0, prev - 1)); break;
                case 'COMPLETED': setCompletedCount(prev => Math.max(0, prev - 1)); break;
                case 'CANCELLED': setCancelledCount(prev => Math.max(0, prev - 1)); break;
            }
        };
        const increment = (status: string) => {
            switch (status) {
                case 'NEW': setNewCount(prev => prev + 1); break;
                case 'CONFIRMED': setConfirmedCount(prev => prev + 1); break;
                case 'PROCESSING': setProcessingCount(prev => prev + 1); break;
                case 'OUT_FOR_DELIVERY': setOutForDeliveryCount(prev => prev + 1); break;
                case 'DELIVERED': setDeliveredCount(prev => prev + 1); break;
                case 'COMPLETED': setCompletedCount(prev => prev + 1); break;
                case 'CANCELLED': setCancelledCount(prev => prev + 1); break;
            }
        };
        decrement(oldStatus);
        increment(newStatus);
    };

    const handleDelete = (orderId: number) => {
        if (!confirm('Are you sure you want to delete this order?')) return;

        router.delete(`/admin/orders/${orderId}`, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Order deleted successfully!');
                setOrderList((prev) => prev.filter((order) => order.id !== orderId));
                setTotalCount((prev) => prev - 1);
            },
            onError: () => {
                toast.error('Failed to delete order');
            },
        });
    };

    const handlePrint = async (order: Order, variant: 'normal' | 'thermal-80' | 'thermal-58' = 'normal') => {
        try {
            const response = await axios.get(`/admin/orders/${order.id}`);
            printReceipt(response.data, settings, variant);
        } catch {
            toast.error('Failed to load order details for printing');
        }
    };

    return (
        <AppLayout breadcrumbs={getBreadcrumbs()}>
            <Head title="Orders" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
                        <p className="text-muted-foreground mt-2">
                            Manage customer orders and track their status
                        </p>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
                            <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">New</CardTitle>
                            <Package className="h-4 w-4 text-blue-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-blue-600">{newCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Confirmed</CardTitle>
                            <CheckCircle className="h-4 w-4 text-indigo-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-indigo-600">{confirmedCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Processing</CardTitle>
                            <Clock className="h-4 w-4 text-yellow-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-yellow-600">{processingCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Out for Delivery</CardTitle>
                            <Clock className="h-4 w-4 text-purple-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-purple-600">{outForDeliveryCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Delivered</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-green-600">{deliveredCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Completed</CardTitle>
                            <CheckCircle className="h-4 w-4 text-teal-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-teal-600">{completedCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Cancelled</CardTitle>
                            <XCircle className="h-4 w-4 text-red-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-red-600">{cancelledCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Orders Table */}
                <OrderTable
                    orders={orderList}
                    pagination={orders}
                    onView={handleView}
                    onStatusUpdate={handleStatusUpdate}
                    onDelete={handleDelete}
                    onPrint={handlePrint}
                />

                {/* Order Details Dialog */}
                <OrderDetailsDialog
                    order={selectedOrder}
                    open={detailsOpen}
                    onOpenChange={setDetailsOpen}
                    onStatusUpdate={handleStatusUpdate}
                />
            </div>
        </AppLayout>
    );
}
