import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    User,
    Mail,
    Phone,
    MapPin,
    ShoppingBag,
    IndianRupee,
    Calendar,
    CheckCircle2,
    XCircle,
    RotateCcw,
    ChevronDown,
    ChevronRight,
    CreditCard,
    UserCheck,
    UserX,
    Trash2,
    Package,
    Gift,
    Wallet,
    Plus,
    Minus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { useState } from 'react';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import type { BreadcrumbItem } from '@/types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Customer {
    id: number;
    name: string;
    email: string | null;
    phone: string;
    country_code: string;
    phone_verified_at: string | null;
    email_verified_at: string | null;
    is_active: number;
    created_at: string;
    updated_at: string;
}

interface Order {
    id: number;
    order_no: string;
    total_amount: number;
    delivery_charge: number;
    payment_method: string;
    payment_status: string | null;
    razorpay_payment_id: string | null;
    status: string;
    created_at: string;
    cancel_reason: string | null;
    delivery_location: string;
    items_count: number;
}

interface OrderItem {
    online_order_id: number;
    product_name: string;
    quantity: number;
    price: number;
}

interface Address {
    id: number;
    address_type: string;
    full_address: string;
    pincode: string;
    city: string;
    state: string;
    is_default: number;
}

interface Return {
    id: number;
    return_status: string;
    overall_note: string | null;
    admin_note: string | null;
    created_at: string;
    refund_issued_at: string | null;
    order_no: string;
    total_amount: number;
}

interface Stats {
    total_orders: number;
    total_spent: number;
    average_order_value: number;
    completed_orders: number;
    cancelled_orders: number;
}

interface LoyaltyAccount {
    balance: number;
    total_earned: number;
    total_redeemed: number;
}

interface LoyaltyTransaction {
    id: number;
    type: string;
    points: number;
    balance_after: number;
    reference_type: string | null;
    reference_id: number | null;
    event: string | null;
    notes: string | null;
    expires_at: string | null;
    created_at: string;
}

interface WalletTransaction {
    id: number;
    type: string;
    debit: string;
    credit: string;
    balance: string;
    description: string | null;
    transaction_date: string;
}

interface Props {
    customer: Customer;
    orders: Order[];
    orderItems: Record<number, OrderItem[]>;
    addresses: Address[];
    returns: Return[];
    stats: Stats;
    loyalty_account: LoyaltyAccount | null;
    loyalty_transactions: LoyaltyTransaction[];
    loyalty_rupee_value: number;
    advance_balance: number;
    wallet_transactions: WalletTransaction[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(n);

const fmtDate = (d: string) =>
    new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

const fmtDateTime = (d: string) =>
    new Date(d).toLocaleString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });

const ORDER_STATUS_VARIANT: Record<string, string> = {
    NEW: 'bg-blue-100 text-blue-700 border-blue-200',
    PROCESSING: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    COMPLETED: 'bg-green-100 text-green-700 border-green-200',
    CANCELLED: 'bg-red-100 text-red-700 border-red-200',
    SHIPPED: 'bg-purple-100 text-purple-700 border-purple-200',
    OUT_FOR_DELIVERY: 'bg-orange-100 text-orange-700 border-orange-200',
};

const RETURN_STATUS_VARIANT: Record<string, string> = {
    PENDING: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    APPROVED: 'bg-blue-100 text-blue-700 border-blue-200',
    REJECTED: 'bg-red-100 text-red-700 border-red-200',
    REFUND_ISSUED: 'bg-green-100 text-green-700 border-green-200',
};

function StatusBadge({ status, map }: { status: string; map: Record<string, string> }) {
    const cls = map[status] ?? 'bg-gray-100 text-gray-700 border-gray-200';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${cls}`}>
            {status.replace(/_/g, ' ')}
        </span>
    );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function CustomerShow({
    customer, orders, orderItems, addresses, returns, stats,
    loyalty_account, loyalty_transactions, loyalty_rupee_value,
    advance_balance, wallet_transactions,
}: Props) {
    const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    // ── Coerce loyalty_account decimals to numbers (DB::table returns strings) ──
    const loyaltyBalance = Number(loyalty_account?.balance ?? 0);
    const loyaltyEarned = Number(loyalty_account?.total_earned ?? 0);
    const loyaltyRedeemed = Number(loyalty_account?.total_redeemed ?? 0);

    // ── Loyalty adjustment state ───────────────────────────────────────
    const [showAdjustModal, setShowAdjustModal] = useState(false);
    const [adjustType, setAdjustType] = useState<'add' | 'deduct'>('add');
    const [adjustPoints, setAdjustPoints] = useState('');
    const [adjustNotes, setAdjustNotes] = useState('');
    const [adjustLoading, setAdjustLoading] = useState(false);

    // ── Wallet top-up state ────────────────────────────────────────────
    const [showWalletModal, setShowWalletModal] = useState(false);
    const [walletAmount, setWalletAmount] = useState('');
    const [walletPayMethod, setWalletPayMethod] = useState('cash');
    const [walletNotes, setWalletNotes] = useState('');
    const [walletLoading, setWalletLoading] = useState(false);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Customers', href: '/admin/customers' },
        { title: customer.name, href: `/admin/customers/${customer.id}` },
    ];

    const handleToggleActive = async () => {
        setActionLoading(true);
        try {
            const url = customer.is_active
                ? `/admin/customers/${customer.id}/deactivate`
                : `/admin/customers/${customer.id}/activate`;
            const response = await axios.patch(url);
            handleApiResponse(response.data);
            router.reload({ preserveScroll: true });
        } catch (err) {
            handleApiError(err);
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        setActionLoading(true);
        try {
            const response = await axios.delete(`/admin/customers/${customer.id}`);
            handleApiResponse(response.data);
            router.visit('/admin/customers');
        } catch (err) {
            handleApiError(err);
        } finally {
            setActionLoading(false);
            setShowDeleteDialog(false);
        }
    };

    const handleAdjustLoyalty = async () => {
        if (!adjustPoints || parseFloat(adjustPoints) <= 0) return;
        setAdjustLoading(true);
        try {
            const response = await axios.post(`/admin/customers/${customer.id}/loyalty/adjust`, {
                type: adjustType,
                points: parseFloat(adjustPoints),
                notes: adjustNotes || null,
            });
            handleApiResponse(response.data);
            setShowAdjustModal(false);
            setAdjustPoints('');
            setAdjustNotes('');
            router.reload({ preserveScroll: true });
        } catch (err) {
            handleApiError(err);
        } finally {
            setAdjustLoading(false);
        }
    };

    const handleWalletTopUp = async () => {
        if (!walletAmount || parseFloat(walletAmount) <= 0) return;
        setWalletLoading(true);
        try {
            const response = await axios.post(`/admin/customers/${customer.id}/wallet/topup`, {
                amount: parseFloat(walletAmount),
                payment_method: walletPayMethod,
                notes: walletNotes || null,
            });
            handleApiResponse(response.data);
            setShowWalletModal(false);
            setWalletAmount('');
            setWalletNotes('');
            router.reload({ preserveScroll: true });
        } catch (err) {
            handleApiError(err);
        } finally {
            setWalletLoading(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Customer — ${customer.name}`} />

            <div className="space-y-6 p-1">

                {/* ── Top bar ── */}
                <div className="flex items-start justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                        <Link href="/admin/customers">
                            <Button variant="outline" size="icon">
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                        </Link>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">{customer.name}</h1>
                            <p className="text-sm text-muted-foreground">
                                Customer #{customer.id} · Joined {fmtDate(customer.created_at)}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleToggleActive}
                            disabled={actionLoading}
                        >
                            {customer.is_active ? (
                                <><UserX className="h-4 w-4 mr-1.5" /> Deactivate</>
                            ) : (
                                <><UserCheck className="h-4 w-4 mr-1.5" /> Activate</>
                            )}
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setShowDeleteDialog(true)}
                            disabled={actionLoading}
                        >
                            <Trash2 className="h-4 w-4 mr-1.5" /> Delete
                        </Button>
                    </div>
                </div>

                {/* ── Profile + Stats ── */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    {/* Profile card */}
                    <Card className="lg:col-span-1">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-sm text-muted-foreground font-medium uppercase tracking-wide">
                                Profile
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* Avatar */}
                            <div className="flex items-center gap-3">
                                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                                    <User className="h-6 w-6 text-primary" />
                                </div>
                                <div>
                                    <p className="font-semibold">{customer.name}</p>
                                    <div className="flex items-center gap-1.5 mt-0.5">
                                        {customer.is_active ? (
                                            <Badge className="bg-green-500 text-white text-xs">Active</Badge>
                                        ) : (
                                            <Badge variant="secondary" className="text-xs">Inactive</Badge>
                                        )}
                                        {customer.phone_verified_at ? (
                                            <Badge className="bg-blue-500 text-white text-xs">Verified</Badge>
                                        ) : (
                                            <Badge variant="outline" className="text-xs">Unverified</Badge>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <Separator />

                            <div className="space-y-3 text-sm">
                                <div className="flex items-center gap-2 text-muted-foreground">
                                    <Phone className="h-4 w-4 shrink-0" />
                                    <span>{customer.country_code} {customer.phone}</span>
                                </div>
                                {customer.email && (
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Mail className="h-4 w-4 shrink-0" />
                                        <span className="truncate">{customer.email}</span>
                                    </div>
                                )}
                                <div className="flex items-center gap-2 text-muted-foreground">
                                    <Calendar className="h-4 w-4 shrink-0" />
                                    <span>Joined {fmtDate(customer.created_at)}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Stats */}
                    <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4 content-start">
                        {[
                            { label: 'Total Orders', value: stats.total_orders, icon: ShoppingBag, color: 'text-blue-600', bg: 'bg-blue-50' },
                            { label: 'Total Spent', value: fmt(stats.total_spent), icon: IndianRupee, color: 'text-green-600', bg: 'bg-green-50' },
                            { label: 'Avg Order Value', value: fmt(stats.average_order_value), icon: CreditCard, color: 'text-purple-600', bg: 'bg-purple-50' },
                            { label: 'Completed', value: stats.completed_orders, icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50' },
                            { label: 'Cancelled', value: stats.cancelled_orders, icon: XCircle, color: 'text-red-600', bg: 'bg-red-50' },
                            { label: 'Returns', value: returns.length, icon: RotateCcw, color: 'text-orange-600', bg: 'bg-orange-50' },
                        ].map((s) => (
                            <Card key={s.label} className="flex-1">
                                <CardContent className="pt-4 pb-4">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2 rounded-lg ${s.bg}`}>
                                            <s.icon className={`h-4 w-4 ${s.color}`} />
                                        </div>
                                        <div>
                                            <p className="text-xs text-muted-foreground">{s.label}</p>
                                            <p className="text-lg font-bold">{s.value}</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>

                {/* ── Tabs ── */}
                <Tabs defaultValue="orders">
                    <TabsList>
                        <TabsTrigger value="orders">
                            Orders <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">{orders.length}</span>
                        </TabsTrigger>
                        <TabsTrigger value="transactions">
                            Transactions <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">{orders.length}</span>
                        </TabsTrigger>
                        <TabsTrigger value="loyalty">
                            <Gift className="h-3.5 w-3.5 mr-1.5" />
                            Loyalty & Wallet
                        </TabsTrigger>
                        <TabsTrigger value="addresses">
                            Addresses <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">{addresses.length}</span>
                        </TabsTrigger>
                        <TabsTrigger value="returns">
                            Returns <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">{returns.length}</span>
                        </TabsTrigger>
                    </TabsList>

                    {/* ── Orders Tab ── */}
                    <TabsContent value="orders" className="mt-4">
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Order History</CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {orders.length === 0 ? (
                                    <div className="py-12 text-center text-sm text-muted-foreground">
                                        <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                        No orders yet
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-8"></TableHead>
                                                <TableHead>Order No</TableHead>
                                                <TableHead>Date</TableHead>
                                                <TableHead>Items</TableHead>
                                                <TableHead>Payment</TableHead>
                                                <TableHead>Location</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead className="text-right">Amount</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {orders.map((order) => {
                                                const items = (orderItems as Record<number, OrderItem[]>)[order.id] ?? [];
                                                const expanded = expandedOrder === order.id;
                                                return (
                                                    <>
                                                        <TableRow
                                                            key={order.id}
                                                            className="cursor-pointer hover:bg-muted/50"
                                                            onClick={() => setExpandedOrder(expanded ? null : order.id)}
                                                        >
                                                            <TableCell>
                                                                {items.length > 0 ? (
                                                                    expanded
                                                                        ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                                                                        : <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                                                ) : null}
                                                            </TableCell>
                                                            <TableCell className="font-mono font-medium">{order.order_no}</TableCell>
                                                            <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{fmtDate(order.created_at)}</TableCell>
                                                            <TableCell>
                                                                <span className="inline-flex items-center gap-1 text-sm">
                                                                    <Package className="h-3.5 w-3.5 text-muted-foreground" />
                                                                    {order.items_count}
                                                                </span>
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="flex flex-col gap-0.5">
                                                                    <span className="text-xs font-medium">{order.payment_method}</span>
                                                                    {order.payment_status && (
                                                                        <span className={`text-[10px] ${order.payment_status === 'PAID' ? 'text-green-600' : 'text-muted-foreground'}`}>
                                                                            {order.payment_status}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="text-sm text-muted-foreground max-w-30 truncate">{order.delivery_location || '—'}</TableCell>
                                                            <TableCell>
                                                                <StatusBadge status={order.status} map={ORDER_STATUS_VARIANT} />
                                                            </TableCell>
                                                            <TableCell className="text-right font-semibold">{fmt(order.total_amount)}</TableCell>
                                                        </TableRow>
                                                        {expanded && items.length > 0 && (
                                                            <TableRow key={`${order.id}-items`} className="bg-muted/30">
                                                                <TableCell colSpan={8} className="py-3 px-6">
                                                                    <p className="text-xs font-medium text-muted-foreground mb-2">Order Items</p>
                                                                    <div className="space-y-1">
                                                                        {items.map((item, i) => (
                                                                            <div key={i} className="flex items-center justify-between text-sm">
                                                                                <span>{item.product_name} × {item.quantity}</span>
                                                                                <span className="font-medium">{fmt(item.price * item.quantity)}</span>
                                                                            </div>
                                                                        ))}
                                                                        {order.delivery_charge > 0 && (
                                                                            <div className="flex items-center justify-between text-sm text-muted-foreground border-t pt-1 mt-1">
                                                                                <span>Delivery charge</span>
                                                                                <span>{fmt(order.delivery_charge)}</span>
                                                                            </div>
                                                                        )}
                                                                        {order.cancel_reason && (
                                                                            <p className="text-xs text-red-600 mt-1">Cancel reason: {order.cancel_reason}</p>
                                                                        )}
                                                                    </div>
                                                                </TableCell>
                                                            </TableRow>
                                                        )}
                                                    </>
                                                );
                                            })}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* ── Transactions Tab ── */}
                    <TabsContent value="transactions" className="mt-4">
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Payment Transactions</CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {orders.length === 0 ? (
                                    <div className="py-12 text-center text-sm text-muted-foreground">
                                        <CreditCard className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                        No transactions yet
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Date & Time</TableHead>
                                                <TableHead>Order No</TableHead>
                                                <TableHead>Payment Method</TableHead>
                                                <TableHead>Razorpay ID</TableHead>
                                                <TableHead>Payment Status</TableHead>
                                                <TableHead>Order Status</TableHead>
                                                <TableHead className="text-right">Amount</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {orders.map((order) => (
                                                <TableRow key={order.id}>
                                                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">{fmtDateTime(order.created_at)}</TableCell>
                                                    <TableCell className="font-mono font-medium">{order.order_no}</TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline">{order.payment_method}</Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        {order.razorpay_payment_id ? (
                                                            <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{order.razorpay_payment_id}</span>
                                                        ) : (
                                                            <span className="text-muted-foreground text-xs">—</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        {order.payment_status ? (
                                                            <span className={`text-xs font-medium ${order.payment_status === 'PAID' ? 'text-green-600' : 'text-muted-foreground'}`}>
                                                                {order.payment_status}
                                                            </span>
                                                        ) : '—'}
                                                    </TableCell>
                                                    <TableCell>
                                                        <StatusBadge status={order.status} map={ORDER_STATUS_VARIANT} />
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold">{fmt(order.total_amount)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* ── Loyalty & Wallet Tab ── */}
                    <TabsContent value="loyalty" className="mt-4 space-y-4">

                        {/* Summary cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-linear-to-br from-amber-400 to-orange-500 text-white rounded-xl p-5 shadow-sm">
                                <div className="flex items-center gap-2 mb-1 opacity-90">
                                    <Gift className="h-4 w-4" />
                                    <span className="text-xs font-medium">Loyalty Points</span>
                                </div>
                                <p className="text-3xl font-bold">{loyaltyBalance.toFixed(0)}</p>
                                <p className="text-xs opacity-80 mt-1">
                                    ≈ {fmt(loyaltyBalance * loyalty_rupee_value)} at checkout
                                </p>
                                <div className="flex gap-4 mt-3 text-xs opacity-80">
                                    <span>Earned: {loyaltyEarned.toFixed(0)}</span>
                                    <span>Redeemed: {loyaltyRedeemed.toFixed(0)}</span>
                                </div>
                            </div>

                            <div className="bg-linear-to-br from-blue-500 to-indigo-600 text-white rounded-xl p-5 shadow-sm">
                                <div className="flex items-center gap-2 mb-1 opacity-90">
                                    <Wallet className="h-4 w-4" />
                                    <span className="text-xs font-medium">Wallet Balance</span>
                                </div>
                                <p className="text-3xl font-bold">{fmt(advance_balance)}</p>
                                <p className="text-xs opacity-80 mt-1">Available for checkout</p>
                            </div>

                            <div className="flex flex-col gap-2">
                                <p className="text-sm font-medium text-foreground">Admin Actions</p>
                                <Button
                                    size="sm"
                                    className="w-full justify-start bg-green-600 hover:bg-green-700 text-white"
                                    onClick={() => { setAdjustType('add'); setShowAdjustModal(true); }}
                                >
                                    <Plus className="h-4 w-4 mr-2" /> Add Loyalty Points
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="w-full justify-start border-red-300 text-red-600 hover:bg-red-50"
                                    onClick={() => { setAdjustType('deduct'); setShowAdjustModal(true); }}
                                    disabled={loyaltyBalance <= 0}
                                >
                                    <Minus className="h-4 w-4 mr-2" /> Deduct Loyalty Points
                                </Button>
                                <Button
                                    size="sm"
                                    className="w-full justify-start bg-blue-600 hover:bg-blue-700 text-white"
                                    onClick={() => setShowWalletModal(true)}
                                >
                                    <Wallet className="h-4 w-4 mr-2" /> Add Wallet Balance
                                </Button>
                                <p className="text-xs text-muted-foreground">
                                    1 pt = {fmt(loyalty_rupee_value)} · Balance: {loyaltyBalance.toFixed(0)} pts
                                </p>
                            </div>
                        </div>

                        {/* Loyalty Transactions */}
                        <Card>
                            <CardHeader className="pb-3 flex flex-row items-center gap-2">
                                <Gift className="h-4 w-4 text-amber-500" />
                                <CardTitle className="text-base">Points History</CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {loyalty_transactions.length === 0 ? (
                                    <div className="py-12 text-center text-sm text-muted-foreground">
                                        <Gift className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                        No loyalty transactions yet
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Date</TableHead>
                                                <TableHead>Type</TableHead>
                                                <TableHead>Event</TableHead>
                                                <TableHead>Notes</TableHead>
                                                <TableHead className="text-right">Points</TableHead>
                                                <TableHead className="text-right">Balance After</TableHead>
                                                <TableHead>Expires</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {loyalty_transactions.map((t) => (
                                                <TableRow key={t.id}>
                                                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                                                        {fmtDate(t.created_at)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${t.type === 'earned'
                                                            ? 'bg-green-100 text-green-700 border-green-200'
                                                            : t.type === 'redeemed'
                                                                ? 'bg-red-100 text-red-700 border-red-200'
                                                                : 'bg-gray-100 text-gray-600 border-gray-200'
                                                            }`}>
                                                            {t.type}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-sm text-muted-foreground capitalize">
                                                        {t.event ? t.event.replace(/_/g, ' ') : '—'}
                                                    </TableCell>
                                                    <TableCell className="text-sm text-muted-foreground max-w-45 truncate">
                                                        {t.notes ?? '—'}
                                                    </TableCell>
                                                    <TableCell className={`text-right font-semibold ${t.points >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                                        {t.points >= 0 ? '+' : ''}{Number(t.points).toFixed(0)}
                                                    </TableCell>
                                                    <TableCell className="text-right text-sm font-medium">
                                                        {Number(t.balance_after).toFixed(0)}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                                        {t.expires_at ? fmtDate(t.expires_at) : '—'}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>

                        {/* Wallet Transactions */}
                        {wallet_transactions.length > 0 && (
                            <Card>
                                <CardHeader className="pb-3 flex flex-row items-center gap-2">
                                    <Wallet className="h-4 w-4 text-blue-500" />
                                    <CardTitle className="text-base">Wallet History</CardTitle>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Date</TableHead>
                                                <TableHead>Type</TableHead>
                                                <TableHead>Description</TableHead>
                                                <TableHead className="text-right">Credit</TableHead>
                                                <TableHead className="text-right">Debit</TableHead>
                                                <TableHead className="text-right">Balance</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {wallet_transactions.map((t) => (
                                                <TableRow key={t.id}>
                                                    <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                                                        {fmtDate(t.transaction_date)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline" className="capitalize text-xs">
                                                            {t.type.replace(/_/g, ' ')}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-sm text-muted-foreground max-w-50 truncate">
                                                        {t.description ?? '—'}
                                                    </TableCell>
                                                    <TableCell className="text-right text-green-600 font-medium text-sm">
                                                        {parseFloat(t.credit) > 0 ? `+${fmt(parseFloat(t.credit))}` : '—'}
                                                    </TableCell>
                                                    <TableCell className="text-right text-red-600 font-medium text-sm">
                                                        {parseFloat(t.debit) > 0 ? `−${fmt(parseFloat(t.debit))}` : '—'}
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold text-sm">
                                                        {fmt(parseFloat(t.balance))}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        )}
                    </TabsContent>

                    {/* ── Addresses Tab ── */}
                    <TabsContent value="addresses" className="mt-4">                        <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">Saved Addresses</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {addresses.length === 0 ? (
                                <div className="py-12 text-center text-sm text-muted-foreground">
                                    <MapPin className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                    No saved addresses
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {addresses.map((addr) => (
                                        <div key={addr.id} className="border rounded-lg p-4 space-y-2">
                                            <div className="flex items-center gap-2">
                                                <Badge variant="outline">{addr.address_type}</Badge>
                                                {addr.is_default === 1 && (
                                                    <Badge className="bg-blue-500 text-white text-xs">Default</Badge>
                                                )}
                                            </div>
                                            <div className="flex items-start gap-2 text-sm">
                                                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                                                <div>
                                                    <p>{addr.full_address}</p>
                                                    <p className="text-muted-foreground">{addr.city}, {addr.state} — {addr.pincode}</p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                    </TabsContent>

                    {/* ── Returns Tab ── */}
                    <TabsContent value="returns" className="mt-4">
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-base">Return Requests</CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {returns.length === 0 ? (
                                    <div className="py-12 text-center text-sm text-muted-foreground">
                                        <RotateCcw className="h-8 w-8 mx-auto mb-2 opacity-30" />
                                        No return requests
                                    </div>
                                ) : (
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Order No</TableHead>
                                                <TableHead>Requested</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead>Refund Issued</TableHead>
                                                <TableHead>Note</TableHead>
                                                <TableHead className="text-right">Order Amount</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {returns.map((ret) => (
                                                <TableRow key={ret.id}>
                                                    <TableCell className="font-mono font-medium">{ret.order_no}</TableCell>
                                                    <TableCell className="text-sm text-muted-foreground">{fmtDate(ret.created_at)}</TableCell>
                                                    <TableCell>
                                                        <StatusBadge status={ret.return_status} map={RETURN_STATUS_VARIANT} />
                                                    </TableCell>
                                                    <TableCell className="text-sm text-muted-foreground">
                                                        {ret.refund_issued_at ? fmtDate(ret.refund_issued_at) : '—'}
                                                    </TableCell>
                                                    <TableCell className="text-sm max-w-50 truncate text-muted-foreground">
                                                        {ret.overall_note || ret.admin_note || '—'}
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold">{fmt(ret.total_amount)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            {/* ── Delete Confirmation ── */}
            <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete customer?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will soft-delete <strong>{customer.name}</strong>. Their data is preserved but they will be hidden from the customer list.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={actionLoading}>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} disabled={actionLoading} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            {actionLoading ? 'Deleting…' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* ── Adjust Loyalty Points Modal ── */}
            {showAdjustModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl w-full max-w-md">
                        <div className="flex items-center justify-between p-5 border-b">
                            <div className="flex items-center gap-2">
                                <Gift className="h-5 w-5 text-amber-500" />
                                <h2 className="font-semibold">
                                    {adjustType === 'add' ? 'Add' : 'Deduct'} Loyalty Points
                                </h2>
                            </div>
                            <button
                                onClick={() => setShowAdjustModal(false)}
                                className="text-muted-foreground hover:text-foreground"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setAdjustType('add')}
                                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md border-2 text-sm font-medium transition-colors ${adjustType === 'add'
                                        ? 'border-green-500 bg-green-50 text-green-700'
                                        : 'border-border bg-background text-muted-foreground'
                                        }`}
                                >
                                    <Plus className="h-4 w-4" /> Add Points
                                </button>
                                <button
                                    onClick={() => setAdjustType('deduct')}
                                    className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-md border-2 text-sm font-medium transition-colors ${adjustType === 'deduct'
                                        ? 'border-red-500 bg-red-50 text-red-700'
                                        : 'border-border bg-background text-muted-foreground'
                                        }`}
                                >
                                    <Minus className="h-4 w-4" /> Deduct Points
                                </button>
                            </div>

                            <div className="bg-muted/50 rounded-lg p-3 text-sm">
                                <p className="text-muted-foreground">Current balance:</p>
                                <p className="text-xl font-bold">{loyaltyBalance.toFixed(0)} pts
                                    <span className="text-sm font-normal text-muted-foreground ml-2">
                                        ≈ {fmt(loyaltyBalance * loyalty_rupee_value)}
                                    </span>
                                </p>
                            </div>

                            <div>
                                <label className="text-sm font-medium block mb-1.5">Points</label>
                                <Input
                                    type="number"
                                    min="1"
                                    step="1"
                                    placeholder="Enter points amount"
                                    value={adjustPoints}
                                    onChange={(e) => setAdjustPoints(e.target.value)}
                                    autoFocus
                                />
                                {adjustPoints && parseFloat(adjustPoints) > 0 && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                        ≈ {fmt(parseFloat(adjustPoints) * loyalty_rupee_value)} value
                                    </p>
                                )}
                            </div>

                            <div>
                                <label className="text-sm font-medium block mb-1.5">Reason / Notes <span className="text-muted-foreground font-normal">(optional)</span></label>
                                <Input
                                    placeholder="e.g. Goodwill gesture, data correction..."
                                    value={adjustNotes}
                                    onChange={(e) => setAdjustNotes(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex gap-2 p-5 border-t">
                            <Button variant="outline" className="flex-1" onClick={() => setShowAdjustModal(false)}>
                                Cancel
                            </Button>
                            <Button
                                className={`flex-1 ${adjustType === 'add' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'} text-white`}
                                disabled={!adjustPoints || parseFloat(adjustPoints) <= 0 || adjustLoading}
                                onClick={handleAdjustLoyalty}
                            >
                                {adjustLoading
                                    ? 'Saving…'
                                    : `${adjustType === 'add' ? 'Add' : 'Deduct'} ${adjustPoints || '0'} pts`}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {showWalletModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl w-full max-w-md">
                        <div className="flex items-center justify-between p-5 border-b">
                            <div className="flex items-center gap-2">
                                <Wallet className="h-5 w-5 text-blue-500" />
                                <h2 className="font-semibold">Add Wallet Balance</h2>
                            </div>
                            <button
                                onClick={() => setShowWalletModal(false)}
                                className="text-muted-foreground hover:text-foreground"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            <div className="bg-muted/50 rounded-lg p-3 text-sm">
                                <p className="text-muted-foreground">Current wallet balance:</p>
                                <p className="text-xl font-bold">{fmt(Number(advance_balance ?? 0))}</p>
                            </div>

                            <div>
                                <label className="text-sm font-medium block mb-1.5">Amount (₹)</label>
                                <Input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    placeholder="Enter amount"
                                    value={walletAmount}
                                    onChange={(e) => setWalletAmount(e.target.value)}
                                    autoFocus
                                />
                            </div>

                            <div>
                                <label className="text-sm font-medium block mb-1.5">Payment Method</label>
                                <select
                                    value={walletPayMethod}
                                    onChange={(e) => setWalletPayMethod(e.target.value)}
                                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                                >
                                    <option value="cash">Cash</option>
                                    <option value="upi">UPI</option>
                                    <option value="bank_transfer">Bank Transfer</option>
                                    <option value="card">Card</option>
                                    <option value="other">Other</option>
                                </select>
                            </div>

                            <div>
                                <label className="text-sm font-medium block mb-1.5">
                                    Notes <span className="text-muted-foreground font-normal">(optional)</span>
                                </label>
                                <Input
                                    placeholder="e.g. Advance payment for next order..."
                                    value={walletNotes}
                                    onChange={(e) => setWalletNotes(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex gap-2 p-5 border-t">
                            <Button variant="outline" className="flex-1" onClick={() => setShowWalletModal(false)}>
                                Cancel
                            </Button>
                            <Button
                                className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                                disabled={!walletAmount || parseFloat(walletAmount) <= 0 || walletLoading}
                                onClick={handleWalletTopUp}
                            >
                                {walletLoading ? 'Saving…' : `Add ₹${walletAmount || '0'}`}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
