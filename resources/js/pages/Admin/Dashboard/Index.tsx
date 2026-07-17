"use no memo"
import { useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Area, AreaChart, Bar, BarChart, CartesianGrid,
    Cell, Pie, PieChart, XAxis, YAxis,
} from 'recharts';
import {
    ChartContainer, ChartTooltip, ChartTooltipContent,
    ChartLegend, ChartLegendContent,
    type ChartConfig,
} from '@/components/ui/chart';
import {
    ShoppingCart, Users, Package,
    TrendingUp, TrendingDown, AlertTriangle,
    IndianRupee,
} from 'lucide-react';
import { formatFulfillmentType, getFulfillmentTypeColor } from '@/lib/orderStatus';
import type { SharedData } from '@/types';

//  Types 

interface DashboardStats {
    revenue: { total: number; month: number; growth: number };
    orders: { total: number; today: number; month: number; growth: number };
    customers: { total: number; new: number; growth: number };
    products: { total: number; active: number; inactive: number };
}

interface ChartPoint {
    date: string;
    orders: number;
    revenue: number;
}

interface TopProduct {
    pname: string;
    pimg: string;
    total_sold: number;
    revenue: number;
}

interface RecentOrder {
    id: number;
    order_no: string;
    total_amount: number;
    status: string;
    fulfillment_type?: string | null;
    created_at: string;
    customer_name: string | null;
    customer_email: string | null;
    customer_phone: string | null;
}

interface PaymentData {
    name: string;
    value: number;
}

interface LowStockProduct {
    id: number;
    pname: string;
    stock: number;
    pimg: string;
}

interface Props {
    stats: DashboardStats;
    ordersByStatus: Record<string, number>;
    currentMonth: string;
    salesChartData: ChartPoint[];
    weeklyChartData: ChartPoint[];
    yearlyChartData: ChartPoint[];
    topProducts: TopProduct[];
    recentOrders: RecentOrder[];
    revenueByPayment: PaymentData[];
    lowStockProducts: LowStockProduct[];
}

//  Chart configs 

const salesChartConfig = {
    revenue: { label: 'Revenue', color: 'var(--chart-1)' },
    orders: { label: 'Orders', color: 'var(--chart-2)' },
} satisfies ChartConfig;

const paymentChartConfig = {
    value: { label: 'Revenue', color: 'var(--chart-1)' },
} satisfies ChartConfig;

const PIE_COLORS = [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-4)',
    'var(--chart-5)',
];

//  StatCard 

function StatCard({
    title, value, sub, growth, icon: Icon,
}: {
    title: string;
    value: string;
    sub: string;
    growth?: number;
    icon: React.ElementType;
}) {
    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{value}</div>
                <div className="flex items-center gap-2 mt-1">
                    <p className="text-xs text-muted-foreground">{sub}</p>
                    {growth !== undefined && growth !== 0 && (
                        <span className={`flex items-center text-xs font-medium ${growth > 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {growth > 0
                                ? <TrendingUp className="h-3 w-3 mr-0.5" />
                                : <TrendingDown className="h-3 w-3 mr-0.5" />
                            }
                            {Math.abs(growth)}%
                        </span>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

//  Main Component 

type Period = 'weekly' | 'monthly' | 'yearly';

export default function Dashboard({
    stats,
    ordersByStatus,
    currentMonth,
    salesChartData,
    weeklyChartData,
    yearlyChartData,
    topProducts,
    recentOrders,
    revenueByPayment,
    lowStockProducts,
}: Props) {
    const { deliveryPartnerEnabled } = usePage<SharedData>().props;
    const [period, setPeriod] = useState<Period>('monthly');

    const chartData: ChartPoint[] =
        period === 'weekly' ? weeklyChartData :
            period === 'yearly' ? yearlyChartData :
                salesChartData;

    const fmt = (n: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);

    const fmtDate = (s: string) =>
        new Date(s).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

    const orderStatusData = Object.entries(ordersByStatus).map(([name, value]) => ({ name, value }));

    const maxSold = topProducts[0]?.total_sold || 1;

    const stockColor = (s: number) =>
        s === 0 ? 'bg-red-500' : s <= 3 ? 'bg-orange-500' : 'bg-amber-400';

    const statusBadge: Record<string, string> = {
        NEW: 'bg-blue-100 text-blue-700',
        PROCESSING: 'bg-yellow-100 text-yellow-700',
        COMPLETED: 'bg-green-100 text-green-700',
        CANCELLED: 'bg-red-100 text-red-700',
    };

    return (
        <AppLayout>
            <Head title="Dashboard" />
            <div className="space-y-6 p-6">

                {/* Header */}
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
                    <p className="text-muted-foreground mt-1">Welcome back! Here&apos;s an overview of your store.</p>
                </div>

                {/*  Stat Cards  */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <StatCard
                        title="Total Revenue"
                        value={fmt(stats.revenue.total)}
                        sub={`${fmt(stats.revenue.month)} this month`}
                        growth={stats.revenue.growth}
                        icon={IndianRupee}
                    />
                    <StatCard
                        title="Total Orders"
                        value={String(stats.orders.total)}
                        sub={`${stats.orders.today} today  ${stats.orders.month} this month`}
                        growth={stats.orders.growth}
                        icon={ShoppingCart}
                    />
                    <StatCard
                        title="Total Customers"
                        value={String(stats.customers.total)}
                        sub={`${stats.customers.new} new this month`}
                        growth={stats.customers.growth}
                        icon={Users}
                    />
                    <StatCard
                        title="Products"
                        value={String(stats.products.total)}
                        sub={`${stats.products.active} active  ${stats.products.inactive} inactive`}
                        icon={Package}
                    />
                </div>

                {/*  Sales Chart with period tabs  */}
                <Card>
                    <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle>Sales Overview</CardTitle>
                            <CardDescription>
                                {period === 'weekly' && 'Last 7 days'}
                                {period === 'monthly' && `${currentMonth} — day by day`}
                                {period === 'yearly' && 'Last 12 months'}
                            </CardDescription>
                        </div>
                        <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
                            <TabsList>
                                <TabsTrigger value="weekly">Weekly</TabsTrigger>
                                <TabsTrigger value="monthly">Monthly</TabsTrigger>
                                <TabsTrigger value="yearly">Yearly</TabsTrigger>
                            </TabsList>
                        </Tabs>
                    </CardHeader>
                    <CardContent>
                        <ChartContainer config={salesChartConfig} className="h-72 w-full">
                            <AreaChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="gradRevenue" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--color-revenue)" stopOpacity={0.35} />
                                        <stop offset="95%" stopColor="var(--color-revenue)" stopOpacity={0} />
                                    </linearGradient>
                                    <linearGradient id="gradOrders" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--color-orders)" stopOpacity={0.35} />
                                        <stop offset="95%" stopColor="var(--color-orders)" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                                <YAxis yAxisId="rev" orientation="left" tick={{ fontSize: 11 }} tickFormatter={(v) => `?${(v / 1000).toFixed(0)}k`} />
                                <YAxis yAxisId="ord" orientation="right" tick={{ fontSize: 11 }} />
                                <ChartTooltip content={<ChartTooltipContent />} />
                                <ChartLegend content={<ChartLegendContent />} />
                                <Area
                                    yAxisId="rev"
                                    type="monotone"
                                    dataKey="revenue"
                                    stroke="var(--color-revenue)"
                                    strokeWidth={2.5}
                                    fill="url(#gradRevenue)"
                                />
                                <Area
                                    yAxisId="ord"
                                    type="monotone"
                                    dataKey="orders"
                                    stroke="var(--color-orders)"
                                    strokeWidth={2.5}
                                    fill="url(#gradOrders)"
                                />
                            </AreaChart>
                        </ChartContainer>
                    </CardContent>
                </Card>

                {/*  Order Status + Payment Method  */}
                <div className="grid gap-4 lg:grid-cols-2">

                    {/* Donut � order status */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Order Status</CardTitle>
                            <CardDescription>Distribution across all statuses</CardDescription>
                        </CardHeader>
                        <CardContent className="flex items-center justify-center">
                            <ChartContainer config={{}} className="h-64 w-full max-w-xs">
                                <PieChart>
                                    <Pie
                                        data={orderStatusData}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={55}
                                        outerRadius={90}
                                        paddingAngle={3}
                                        dataKey="value"
                                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                        labelLine={false}
                                    >
                                        {orderStatusData.map((_, i) => (
                                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <ChartTooltip content={<ChartTooltipContent />} />
                                </PieChart>
                            </ChartContainer>
                        </CardContent>
                    </Card>

                    {/* Horizontal bar � payment methods */}
                    <Card>
                        <CardHeader>
                            <CardTitle>Revenue by Payment</CardTitle>
                            <CardDescription>Breakdown by payment method</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ChartContainer config={paymentChartConfig} className="h-64 w-full">
                                <BarChart
                                    data={revenueByPayment}
                                    layout="vertical"
                                    margin={{ top: 4, right: 16, left: 10, bottom: 0 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                                    <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `?${(v / 1000).toFixed(0)}k`} />
                                    <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={80} />
                                    <ChartTooltip
                                        content={<ChartTooltipContent formatter={(v) => fmt(Number(v))} />}
                                    />
                                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                                        {revenueByPayment.map((_, i) => (
                                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ChartContainer>
                        </CardContent>
                    </Card>
                </div>

                {/*  Top Products + Low Stock  */}
                <div className="grid gap-4 lg:grid-cols-3">

                    {/* Top products */}
                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle>Top Selling Products</CardTitle>
                            <CardDescription>Best performers by units sold</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {topProducts.length === 0 ? (
                                <p className="py-8 text-center text-sm text-muted-foreground">No sales data yet</p>
                            ) : (
                                <div className="space-y-4">
                                    {topProducts.map((p, i) => (
                                        <div key={i} className="flex items-center gap-4">
                                            <img
                                                src={p.pimg || '/placeholder.png'}
                                                alt={p.pname}
                                                className="h-11 w-11 rounded-md object-cover shrink-0"
                                            />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium truncate">{p.pname}</p>
                                                <div className="mt-1 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                                    <div
                                                        className="h-full rounded-full bg-primary"
                                                        style={{ width: `${(p.total_sold / maxSold) * 100}%` }}
                                                    />
                                                </div>
                                                <p className="mt-0.5 text-xs text-muted-foreground">{p.total_sold} units sold</p>
                                            </div>
                                            <p className="shrink-0 font-semibold text-sm">{fmt(p.revenue)}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Low stock */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <AlertTriangle className="h-4 w-4 text-orange-500" />
                                Low Stock
                            </CardTitle>
                            <CardDescription>Products needing attention</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {lowStockProducts.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted-foreground">All products well stocked</p>
                            ) : (
                                <div className="space-y-3">
                                    {lowStockProducts.map((p) => (
                                        <div key={p.id} className="flex items-center gap-3">
                                            <img
                                                src={p.pimg || '/placeholder.png'}
                                                alt={p.pname}
                                                className="h-10 w-10 rounded-md object-cover shrink-0"
                                            />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium truncate">{p.pname}</p>
                                                <div className="mt-1 flex items-center gap-2">
                                                    <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full ${stockColor(p.stock)}`}
                                                            style={{ width: `${Math.min((p.stock / 10) * 100, 100)}%` }}
                                                        />
                                                    </div>
                                                    <span className={`text-xs font-semibold ${p.stock === 0 ? 'text-red-600' : p.stock <= 3 ? 'text-orange-600' : 'text-amber-600'}`}>
                                                        {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/*  Recent Orders  */}
                <Card>
                    <CardHeader>
                        <CardTitle>Recent Orders</CardTitle>
                        <CardDescription>Latest 5 orders</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {recentOrders.length === 0 ? (
                            <p className="py-8 text-center text-sm text-muted-foreground">No orders yet</p>
                        ) : (
                            <div className="divide-y">
                                {recentOrders.map((o) => (
                                    <div key={o.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                                        <div className="space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="text-sm font-medium">{o.order_no}</span>
                                                {deliveryPartnerEnabled && (
                                                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${getFulfillmentTypeColor(o.fulfillment_type)}`}>
                                                    {formatFulfillmentType(o.fulfillment_type)}
                                                </span>
                                                )}
                                                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge[o.status] ?? 'bg-muted text-muted-foreground'}`}>
                                                    {o.status}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {o.customer_name || 'Guest'}{o.customer_email ? `  ${o.customer_email}` : o.customer_phone ? `  ${o.customer_phone}` : ''}
                                            </p>
                                            <p className="text-xs text-muted-foreground">{fmtDate(o.created_at)}</p>
                                        </div>
                                        <p className="shrink-0 font-semibold">{fmt(o.total_amount)}</p>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

            </div>
        </AppLayout>
    );
}
