import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Search, Plus, Eye, CreditCard, RotateCcw, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Purchases', href: '/admin/purchases' }];

interface Party { id: number; name: string; type: string; }
interface Purchase {
    id: number;
    invoice_number: string;
    party: Party;
    purchase_date: string;
    subtotal: number;
    tax_amount: number;
    total_amount: number;
    amount_paid: number;
    balance_due: number;
    payment_status: string;
    status: string;
}

const STATUS_COLORS: Record<string, string> = {
    unpaid: 'bg-red-100 text-red-700',
    partial: 'bg-yellow-100 text-yellow-700',
    paid: 'bg-green-100 text-green-700',
};

export default function PurchasesIndex({
    purchases,
    filters,
}: {
    purchases: { data: Purchase[]; current_page: number; last_page: number; total: number };
    filters: { search?: string; status?: string; from?: string; to?: string };
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [statusFilter, setStatusFilter] = useState(filters.status ?? '');
    const [from, setFrom] = useState(filters.from ?? '');
    const [to, setTo] = useState(filters.to ?? '');
    const [paymentModal, setPaymentModal] = useState<Purchase | null>(null);
    const [paymentForm, setPaymentForm] = useState({ amount: '', payment_date: new Date().toISOString().slice(0, 10), payment_method: 'cash', reference: '' });

    const applyFilters = (extra: Record<string, any> = {}) => {
        router.get('/admin/purchases', {
            search: search || undefined,
            status: statusFilter || undefined,
            from: from || undefined,
            to: to || undefined,
            ...extra,
        }, { preserveState: true, replace: true });
    };

    const recordPayment = async () => {
        if (!paymentModal) return;
        try {
            await axios.post(`/admin/purchases/${paymentModal.id}/payment`, paymentForm);
            toast.success('Payment recorded.');
            setPaymentModal(null);
            router.reload();
        } catch (err: any) {
            toast.error(err.response?.data?.message ?? 'Failed');
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Purchases" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Purchases</h1>
                        <p className="text-muted-foreground mt-2">Manage purchase invoices and supplier payments</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" onClick={() => router.visit('/admin/purchases/returns')}>
                            <RotateCcw className="h-4 w-4 mr-2" />Returns
                        </Button>
                        <Button onClick={() => router.visit('/admin/purchases/create')}><Plus className="h-4 w-4 mr-2" />New Purchase</Button>
                    </div>
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <CardTitle>All Purchases</CardTitle>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-56">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Invoice # or supplier..." className="pl-8" value={search}
                                        onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && applyFilters()} />
                                </div>
                                <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={statusFilter}
                                    onChange={e => { setStatusFilter(e.target.value); applyFilters({ status: e.target.value }); }}>
                                    <option value="">All Statuses</option>
                                    <option value="unpaid">Unpaid</option>
                                    <option value="partial">Partial</option>
                                    <option value="paid">Paid</option>
                                </select>
                                <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                                <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                                <Button variant="outline" onClick={() => applyFilters()}>Filter</Button>
                                <Button variant="outline" size="icon" onClick={() => router.reload()}><RefreshCw className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Invoice #</TableHead>
                                        <TableHead>Supplier</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Total</TableHead>
                                        <TableHead>Paid</TableHead>
                                        <TableHead>Balance</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="w-[80px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {purchases.data.length === 0 ? (
                                        <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">No purchases found.</TableCell></TableRow>
                                    ) : purchases.data.map(p => (
                                        <TableRow key={p.id}>
                                            <TableCell className="font-mono text-xs font-medium">{p.invoice_number}</TableCell>
                                            <TableCell>
                                                <div className="font-medium">{p.party?.name}</div>
                                                <div className="text-xs text-muted-foreground">{p.party?.type}</div>
                                            </TableCell>
                                            <TableCell className="text-muted-foreground">{p.purchase_date ? new Date(p.purchase_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</TableCell>
                                            <TableCell className="font-semibold">₹{Number(p.total_amount).toLocaleString()}</TableCell>
                                            <TableCell className="text-green-700">₹{Number(p.amount_paid).toLocaleString()}</TableCell>
                                            <TableCell className="text-red-700">₹{Number(p.balance_due).toLocaleString()}</TableCell>
                                            <TableCell>
                                                <span className={`text-xs px-2 py-1 rounded-full font-medium ${STATUS_COLORS[p.payment_status]}`}>{p.payment_status}</span>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex gap-1">
                                                    <Button size="sm" variant="outline" onClick={() => router.visit(`/admin/purchases/${p.id}`)}><Eye className="h-3 w-3" /></Button>
                                                    {p.payment_status !== 'paid' && (
                                                        <Button size="sm" variant="outline" onClick={() => { setPaymentModal(p); setPaymentForm({ amount: String(p.balance_due), payment_date: new Date().toISOString().slice(0, 10), payment_method: 'cash', reference: '' }); }}><CreditCard className="h-3 w-3" /></Button>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{purchases.total} total purchases — Page {purchases.current_page} of {purchases.last_page}</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: 1 })} disabled={purchases.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: purchases.current_page - 1 })} disabled={purchases.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {purchases.current_page} of {purchases.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: purchases.current_page + 1 })} disabled={purchases.current_page >= purchases.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => applyFilters({ page: purchases.last_page })} disabled={purchases.current_page >= purchases.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Payment Modal */}
            {paymentModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl p-6 w-full max-w-md">
                        <h3 className="text-lg font-bold mb-4">Record Payment — {paymentModal.invoice_number}</h3>
                        <div className="space-y-3">
                            <div>
                                <label className="text-sm font-medium">Amount *</label>
                                <Input type="number" value={paymentForm.amount} onChange={e => setPaymentForm(f => ({ ...f, amount: e.target.value }))} />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Date *</label>
                                <Input type="date" value={paymentForm.payment_date} onChange={e => setPaymentForm(f => ({ ...f, payment_date: e.target.value }))} />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Method *</label>
                                <select className="w-full border rounded-md px-3 py-2 text-sm" value={paymentForm.payment_method}
                                    onChange={e => setPaymentForm(f => ({ ...f, payment_method: e.target.value }))}>
                                    {['cash', 'bank', 'upi', 'cheque'].map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-sm font-medium">Reference</label>
                                <Input value={paymentForm.reference} onChange={e => setPaymentForm(f => ({ ...f, reference: e.target.value }))} />
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end mt-4">
                            <Button variant="outline" onClick={() => setPaymentModal(null)}>Cancel</Button>
                            <Button onClick={recordPayment}>Record Payment</Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
