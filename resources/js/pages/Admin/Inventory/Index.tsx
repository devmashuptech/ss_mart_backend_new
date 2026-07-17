import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import axios from 'axios';
import {
    Package,
    AlertTriangle,
    XCircle,
    CheckCircle,
    Search,
    ChevronLeft,
    ChevronRight,
    ArrowUpDown,
    Plus,
    Minus,
    History,
    X,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Inventory', href: '/admin/inventory' },
];

interface Product {
    id: number;
    name: string;
    short_name: string;
    barcode: string | null;
    stock: number;
    status: number;
    unit: string;
    price: string;
    category_name: string | null;
    subcategory_name: string | null;
}

interface PaginatedProducts {
    data: Product[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Stats {
    total_products: number;
    out_of_stock: number;
    low_stock: number;
    in_stock: number;
}

interface Filters {
    search?: string;
    stock_filter?: string;
    sort?: string;
    order?: string;
    per_page?: number;
}

interface Movement {
    id: number;
    product_id: number;
    variant_id: number | null;
    type: string;
    quantity: string;
    before_stock: string;
    after_stock: string;
    reference_type: string | null;
    reference_id: number | null;
    notes: string | null;
    created_by_name: string | null;
    variant_sku: string | null;
    created_at: string;
}

interface MovementsResponse {
    product: { id: number; name: string; barcode: string; stock: number; unit: string };
    variants: { id: number; sku: string; stock: number; price: string; sale_price: string }[];
    movements: { data: Movement[]; current_page: number; last_page: number; total: number };
}

const TYPE_LABELS: Record<string, string> = {
    opening: 'Opening Stock',
    purchase_in: 'Purchase In',
    sale_out: 'Sale Out',
    sale_return_in: 'Sale Return',
    purchase_return_out: 'Purchase Return',
    adjustment_add: 'Adjustment (+)',
    adjustment_remove: 'Adjustment (-)',
};

const TYPE_COLORS: Record<string, string> = {
    opening: 'bg-blue-100 text-blue-800',
    purchase_in: 'bg-green-100 text-green-800',
    sale_out: 'bg-red-100 text-red-800',
    sale_return_in: 'bg-teal-100 text-teal-800',
    purchase_return_out: 'bg-orange-100 text-orange-800',
    adjustment_add: 'bg-green-100 text-green-800',
    adjustment_remove: 'bg-red-100 text-red-800',
};

const ADD_TYPES = ['opening', 'purchase_in', 'sale_return_in', 'adjustment_add'];

export default function InventoryIndex({
    products,
    stats,
    filters,
}: {
    products: PaginatedProducts;
    stats: Stats;
    filters: Filters;
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [stockFilter, setStockFilter] = useState(filters.stock_filter ?? '');

    // Movements panel
    const [showMovements, setShowMovements] = useState(false);
    const [movementsData, setMovementsData] = useState<MovementsResponse | null>(null);
    const [movementsLoading, setMovementsLoading] = useState(false);

    // Adjust panel
    const [showAdjust, setShowAdjust] = useState(false);
    const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
    const [adjustType, setAdjustType] = useState<'adjustment_add' | 'adjustment_remove' | 'opening'>('adjustment_add');
    const [adjustQty, setAdjustQty] = useState('');
    const [adjustNotes, setAdjustNotes] = useState('');
    const [adjustLoading, setAdjustLoading] = useState(false);

    const applyFilters = (extra: Partial<Filters> = {}) => {
        router.get('/admin/inventory', {
            search: search || undefined,
            stock_filter: stockFilter || undefined,
            ...extra,
        }, { preserveState: true, replace: true });
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({ page: 1 } as any);
    };

    const openMovements = async (product: Product) => {
        setMovementsLoading(true);
        setShowMovements(true);
        setMovementsData(null);
        try {
            const res = await axios.get(`/admin/inventory/${product.id}/movements`);
            setMovementsData(res.data);
        } catch {
            toast.error('Failed to load movements');
            setShowMovements(false);
        } finally {
            setMovementsLoading(false);
        }
    };

    const openAdjust = (product: Product) => {
        setAdjustProduct(product);
        setAdjustType('adjustment_add');
        setAdjustQty('');
        setAdjustNotes('');
        setShowAdjust(true);
    };

    const submitAdjust = async () => {
        if (!adjustProduct || !adjustQty) return;
        setAdjustLoading(true);
        try {
            const res = await axios.post('/admin/inventory/adjust', {
                product_id: adjustProduct.id,
                type: adjustType,
                quantity: parseFloat(adjustQty),
                notes: adjustNotes || null,
            });
            toast.success(res.data.message);
            setShowAdjust(false);
            router.reload();
        } catch (err: any) {
            toast.error(err.response?.data?.message ?? 'Adjustment failed');
        } finally {
            setAdjustLoading(false);
        }
    };

    const stockBadge = (stock: number) => {
        if (stock <= 0) return <Badge className="bg-red-100 text-red-800 border-0">Out of Stock</Badge>;
        if (stock <= 10) return <Badge className="bg-yellow-100 text-yellow-800 border-0">Low ({stock})</Badge>;
        return <Badge className="bg-green-100 text-green-800 border-0">{stock}</Badge>;
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Inventory" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Inventory</h1>
                        <p className="text-muted-foreground mt-2">
                            Monitor stock levels and make manual adjustments
                        </p>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    {[
                        { label: 'Total Products', value: stats.total_products, icon: Package, color: 'text-blue-600' },
                        { label: 'In Stock', value: stats.in_stock, icon: CheckCircle, color: 'text-green-600' },
                        { label: 'Low Stock', value: stats.low_stock, icon: AlertTriangle, color: 'text-yellow-600' },
                        { label: 'Out of Stock', value: stats.out_of_stock, icon: XCircle, color: 'text-red-600' },
                    ].map(({ label, value, icon: Icon, color }) => (
                        <Card key={label}>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">{label}</CardTitle>
                                <Icon className={`h-4 w-4 ${color}`} />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{value}</div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Filters */}
                <Card>
                    <CardContent className="pt-4">
                        <form onSubmit={handleSearch} className="flex flex-wrap gap-3 items-end">
                            <div className="relative flex-1 min-w-[200px]">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    placeholder="Search product name or barcode..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="pl-9"
                                />
                            </div>
                            <select
                                value={stockFilter}
                                onChange={(e) => {
                                    setStockFilter(e.target.value);
                                    router.get('/admin/inventory', {
                                        search: search || undefined,
                                        stock_filter: e.target.value || undefined,
                                    }, { preserveState: true, replace: true });
                                }}
                                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                            >
                                <option value="">All Stock Levels</option>
                                <option value="out">Out of Stock</option>
                                <option value="low">Low Stock (≤10)</option>
                                <option value="ok">In Stock (&gt;10)</option>
                            </select>
                            <Button type="submit" size="sm">Search</Button>
                        </form>
                    </CardContent>
                </Card>

                {/* Table */}
                <Card>
                    <CardContent className="pt-0">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b text-left">
                                    <th className="py-3 px-4 font-medium">Product</th>
                                    <th className="py-3 px-4 font-medium">Category</th>
                                    <th className="py-3 px-4 font-medium">Barcode</th>
                                    <th className="py-3 px-4 font-medium">
                                        <button
                                            className="flex items-center gap-1"
                                            onClick={() => applyFilters({ sort: 'product.stock', order: filters.order === 'asc' ? 'desc' : 'asc' })}
                                        >
                                            Stock <ArrowUpDown className="h-3 w-3" />
                                        </button>
                                    </th>
                                    <th className="py-3 px-4 font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {products.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-8 text-center text-muted-foreground">
                                            No products found
                                        </td>
                                    </tr>
                                ) : (
                                    products.data.map((p) => (
                                        <tr key={p.id} className="border-b hover:bg-muted/30 transition-colors">
                                            <td className="py-3 px-4">
                                                <div className="font-medium">{p.name}</div>
                                                <div className="text-xs text-muted-foreground">{p.short_name}</div>
                                            </td>
                                            <td className="py-3 px-4 text-muted-foreground">{p.category_name ?? '—'}</td>
                                            <td className="py-3 px-4 font-mono text-xs">{p.barcode ?? '—'}</td>
                                            <td className="py-3 px-4">{stockBadge(p.stock)}</td>
                                            <td className="py-3 px-4">
                                                <div className="flex items-center gap-2">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 text-xs"
                                                        onClick={() => openAdjust(p)}
                                                    >
                                                        <ArrowUpDown className="h-3 w-3 mr-1" />
                                                        Adjust
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="h-7 text-xs"
                                                        onClick={() => openMovements(p)}
                                                    >
                                                        <History className="h-3 w-3 mr-1" />
                                                        History
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>

                        {/* Pagination */}
                        {products.last_page > 1 && (
                            <div className="flex items-center justify-between pt-4 px-4">
                                <p className="text-sm text-muted-foreground">
                                    Showing {products.from}–{products.to} of {products.total}
                                </p>
                                <div className="flex gap-2">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={products.current_page === 1}
                                        onClick={() => router.get('/admin/inventory', { ...filters, page: products.current_page - 1 })}
                                    >
                                        <ChevronLeft className="h-4 w-4" />
                                    </Button>
                                    <span className="text-sm self-center">
                                        {products.current_page} / {products.last_page}
                                    </span>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        disabled={products.current_page === products.last_page}
                                        onClick={() => router.get('/admin/inventory', { ...filters, page: products.current_page + 1 })}
                                    >
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* ── Movements Panel ─────────────────────────────────────── */}
            {showMovements && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col">
                        <div className="flex items-center justify-between p-4 border-b">
                            <div>
                                <h2 className="font-semibold text-lg">
                                    {movementsData?.product.name ?? 'Stock Movements'}
                                </h2>
                                {movementsData && (
                                    <p className="text-sm text-muted-foreground">
                                        Current stock: <strong>{movementsData.product.stock}</strong> {movementsData.product.unit}
                                    </p>
                                )}
                            </div>
                            <Button size="sm" variant="ghost" onClick={() => setShowMovements(false)}>
                                <X className="h-4 w-4" />
                            </Button>
                        </div>

                        <div className="overflow-y-auto flex-1 p-4">
                            {movementsLoading && (
                                <div className="py-12 text-center text-muted-foreground">Loading...</div>
                            )}

                            {movementsData && (
                                <>
                                    {/* Variants */}
                                    {movementsData.variants.length > 0 && (
                                        <div className="mb-4">
                                            <p className="text-sm font-medium mb-2">Variant Stocks</p>
                                            <div className="flex flex-wrap gap-2">
                                                {movementsData.variants.map((v) => (
                                                    <span key={v.id} className="text-xs border rounded px-2 py-1">
                                                        {v.sku}: <strong>{v.stock}</strong>
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Movements table */}
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b text-left text-muted-foreground">
                                                <th className="py-2 pr-3">Date</th>
                                                <th className="py-2 pr-3">Type</th>
                                                <th className="py-2 pr-3">Qty</th>
                                                <th className="py-2 pr-3">Before</th>
                                                <th className="py-2 pr-3">After</th>
                                                <th className="py-2 pr-3">Ref</th>
                                                <th className="py-2">By</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {movementsData.movements.data.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="py-6 text-center text-muted-foreground">
                                                        No movements recorded yet
                                                    </td>
                                                </tr>
                                            ) : (
                                                movementsData.movements.data.map((m) => (
                                                    <tr key={m.id} className="border-b">
                                                        <td className="py-2 pr-3 text-xs text-muted-foreground whitespace-nowrap">
                                                            {new Date(m.created_at).toLocaleDateString('en-IN')}
                                                        </td>
                                                        <td className="py-2 pr-3">
                                                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${TYPE_COLORS[m.type] ?? 'bg-gray-100 text-gray-800'}`}>
                                                                {TYPE_LABELS[m.type] ?? m.type}
                                                            </span>
                                                        </td>
                                                        <td className="py-2 pr-3 font-medium">
                                                            <span className={ADD_TYPES.includes(m.type) ? 'text-green-600' : 'text-red-600'}>
                                                                {ADD_TYPES.includes(m.type) ? '+' : '-'}{m.quantity}
                                                            </span>
                                                        </td>
                                                        <td className="py-2 pr-3 text-muted-foreground">{m.before_stock}</td>
                                                        <td className="py-2 pr-3 font-medium">{m.after_stock}</td>
                                                        <td className="py-2 pr-3 text-xs text-muted-foreground">
                                                            {m.reference_type ? `${m.reference_type} #${m.reference_id}` : '—'}
                                                        </td>
                                                        <td className="py-2 text-xs text-muted-foreground">{m.created_by_name ?? '—'}</td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* ── Adjust Panel ────────────────────────────────────────── */}
            {showAdjust && adjustProduct && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl w-full max-w-md">
                        <div className="flex items-center justify-between p-4 border-b">
                            <h2 className="font-semibold">Adjust Stock</h2>
                            <Button size="sm" variant="ghost" onClick={() => setShowAdjust(false)}>
                                <X className="h-4 w-4" />
                            </Button>
                        </div>

                        <div className="p-4 space-y-4">
                            <div>
                                <p className="font-medium">{adjustProduct.name}</p>
                                <p className="text-sm text-muted-foreground">
                                    Current stock: <strong>{adjustProduct.stock}</strong>
                                </p>
                            </div>

                            <div>
                                <label className="text-sm font-medium block mb-1">Adjustment Type</label>
                                <div className="flex gap-2">
                                    {([
                                        { value: 'adjustment_add', label: 'Add Stock', icon: Plus, color: 'border-green-500 bg-green-50 text-green-700' },
                                        { value: 'adjustment_remove', label: 'Remove Stock', icon: Minus, color: 'border-red-500 bg-red-50 text-red-700' },
                                        { value: 'opening', label: 'Set Opening', icon: Package, color: 'border-blue-500 bg-blue-50 text-blue-700' },
                                    ] as const).map(({ value, label, icon: Icon, color }) => (
                                        <button
                                            key={value}
                                            onClick={() => setAdjustType(value)}
                                            className={`flex-1 flex flex-col items-center gap-1 p-3 rounded-md border-2 text-xs font-medium transition-colors ${adjustType === value ? color : 'border-border bg-background text-muted-foreground'
                                                }`}
                                        >
                                            <Icon className="h-4 w-4" />
                                            {label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-sm font-medium block mb-1">Quantity</label>
                                <Input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    placeholder="Enter quantity"
                                    value={adjustQty}
                                    onChange={(e) => setAdjustQty(e.target.value)}
                                />
                            </div>

                            <div>
                                <label className="text-sm font-medium block mb-1">Notes (optional)</label>
                                <Input
                                    placeholder="Reason for adjustment..."
                                    value={adjustNotes}
                                    onChange={(e) => setAdjustNotes(e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="flex gap-2 p-4 border-t">
                            <Button variant="outline" className="flex-1" onClick={() => setShowAdjust(false)}>
                                Cancel
                            </Button>
                            <Button
                                className="flex-1"
                                disabled={!adjustQty || adjustLoading}
                                onClick={submitAdjust}
                            >
                                {adjustLoading ? 'Saving...' : 'Save Adjustment'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
