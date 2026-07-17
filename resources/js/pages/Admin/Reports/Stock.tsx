import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Package, BarChart3, DollarSign, AlertCircle, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface Product { id: number; name: string; category: string | null; stock: number; min_stock_level: number; price: number; stock_value: number; }
interface Movement { id: number; created_at: string; product_name: string; type: string; quantity: number; reference_type: string; reference_id: number | null; notes: string | null; }
interface Props {
    products: { data: Product[]; current_page: number; last_page: number; total: number };
    totals: { total_skus: number; total_units: number; total_value: number; low_stock_count: number } | null;
    movements: Movement[];
    categories: string[];
    filters: { category: string | null; lowStock: boolean };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Stock Report', href: '/admin/reports/stock' },
];

export default function StockReport({ products, totals, movements, categories, filters }: Props) {
    const [category, setCategory] = useState(filters.category ?? '');
    const [lowStock, setLowStock] = useState(filters.lowStock ?? false);
    const [tab, setTab] = useState<'products' | 'movements'>('products');

    const handleFilter = () => router.get('/admin/reports/stock', { category: category || undefined, low_stock: lowStock ? 1 : undefined }, { preserveState: true, replace: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Stock Report" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Stock / Inventory Report</h1>
                        <p className="text-muted-foreground mt-2">Monitor inventory levels, stock value, and movements</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={category} onChange={e => setCategory(e.target.value)}>
                            <option value="">All Categories</option>
                            {categories.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={lowStock} onChange={e => setLowStock(e.target.checked)} />
                            Low Stock Only
                        </label>
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                {/* Summary */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total SKUs</CardTitle><Package className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{totals?.total_skus ?? 0}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Units</CardTitle><BarChart3 className="h-4 w-4 text-blue-600" /></CardHeader><CardContent><div className="text-2xl font-bold">{totals?.total_units ?? 0}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Stock Value</CardTitle><DollarSign className="h-4 w-4 text-green-600" /></CardHeader><CardContent><div className="text-2xl font-bold">₹{Number(totals?.total_value ?? 0).toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Low Stock Items</CardTitle><AlertCircle className="h-4 w-4 text-red-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-red-700">{totals?.low_stock_count ?? 0}</div></CardContent></Card>
                </div>

                {/* Tabs */}
                <div className="flex gap-2">
                    <Button variant={tab === 'products' ? 'default' : 'outline'} size="sm" onClick={() => setTab('products')}>Product Stock</Button>
                    <Button variant={tab === 'movements' ? 'default' : 'outline'} size="sm" onClick={() => setTab('movements')}>Stock Movements</Button>
                </div>

                {tab === 'products' && (
                    <Card>
                        <CardHeader><CardTitle>Product Stock ({products.total})</CardTitle></CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Category</TableHead><TableHead className="text-right">Stock</TableHead><TableHead className="text-right">Min</TableHead><TableHead className="text-right">Price</TableHead><TableHead className="text-right">Value</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {products.data.map(p => (
                                            <TableRow key={p.id} className={p.stock <= p.min_stock_level ? 'bg-red-50' : ''}>
                                                <TableCell className="font-medium">{p.name}</TableCell>
                                                <TableCell className="text-muted-foreground">{p.category ?? '—'}</TableCell>
                                                <TableCell className="text-right"><span className={p.stock <= p.min_stock_level ? 'text-red-600 font-bold' : ''}>{p.stock}</span></TableCell>
                                                <TableCell className="text-right text-muted-foreground">{p.min_stock_level}</TableCell>
                                                <TableCell className="text-right">₹{Number(p.price).toLocaleString()}</TableCell>
                                                <TableCell className="text-right font-medium">₹{Number(p.stock_value).toLocaleString()}</TableCell>
                                            </TableRow>
                                        ))}
                                        {products.data.length === 0 && <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No products</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </div>
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                                <div className="text-sm text-muted-foreground">{products.total} total — Page {products.current_page} of {products.last_page}</div>
                                <div className="flex items-center gap-2">
                                    <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/stock', { category: category || undefined, low_stock: lowStock ? 1 : undefined, page: 1 }, { preserveState: true, replace: true })} disabled={products.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                    <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/stock', { category: category || undefined, low_stock: lowStock ? 1 : undefined, page: products.current_page - 1 }, { preserveState: true, replace: true })} disabled={products.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                    <div className="text-sm">Page {products.current_page} of {products.last_page}</div>
                                    <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/stock', { category: category || undefined, low_stock: lowStock ? 1 : undefined, page: products.current_page + 1 }, { preserveState: true, replace: true })} disabled={products.current_page >= products.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                    <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/stock', { category: category || undefined, low_stock: lowStock ? 1 : undefined, page: products.last_page }, { preserveState: true, replace: true })} disabled={products.current_page >= products.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                )}

                {tab === 'movements' && (
                    <Card>
                        <CardHeader><CardTitle>Recent Stock Movements</CardTitle></CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Product</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Qty</TableHead><TableHead>Reference</TableHead><TableHead>Notes</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {movements.map(m => (
                                            <TableRow key={m.id}>
                                                <TableCell className="text-xs">{m.created_at?.split('T')[0]}</TableCell>
                                                <TableCell>{m.product_name}</TableCell>
                                                <TableCell><Badge variant={['purchase', 'return', 'manual_add'].includes(m.type) ? 'default' : 'destructive'} className="text-xs">{m.type}</Badge></TableCell>
                                                <TableCell className="text-right font-medium">{m.quantity > 0 ? `+${m.quantity}` : m.quantity}</TableCell>
                                                <TableCell className="text-xs text-muted-foreground">{m.reference_type} #{m.reference_id}</TableCell>
                                                <TableCell className="text-xs text-muted-foreground">{m.notes}</TableCell>
                                            </TableRow>
                                        ))}
                                        {movements.length === 0 && <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No movements</TableCell></TableRow>}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}

