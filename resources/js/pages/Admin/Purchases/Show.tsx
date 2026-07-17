import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import axios from 'axios';
import { toast } from 'sonner';
import { ArrowLeft, RotateCcw, CreditCard } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

interface PurchaseItem {
    id: number;
    product_name: string;
    sku: string | null;
    quantity: number;
    unit: string | null;
    purchase_price: number;
    selling_price: number | null;
    discount_percent: number;
    tax_percent: number;
    tax_amount: number;
    total: number;
}

interface Payment {
    id: number;
    amount: number;
    payment_date: string;
    payment_method: string;
    reference: string | null;
}

interface Purchase {
    id: number;
    invoice_number: string;
    purchase_date: string;
    supplier_invoice_no: string | null;
    subtotal: number;
    discount_amount: number;
    tax_amount: number;
    total_amount: number;
    amount_paid: number;
    balance_due: number;
    payment_status: string;
    notes: string | null;
    party: { id: number; name: string; type: string; phone: string | null; gstin: string | null };
    items: PurchaseItem[];
    payments: Payment[];
}

const STATUS_COLORS: Record<string, string> = {
    unpaid: 'bg-red-100 text-red-700', partial: 'bg-yellow-100 text-yellow-700', paid: 'bg-green-100 text-green-700',
};

export default function PurchaseShow({ purchase }: { purchase: Purchase }) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Purchases', href: '/admin/purchases' },
        { title: purchase.invoice_number, href: `/admin/purchases/${purchase.id}` },
    ];

    const initiateReturn = async () => {
        // Navigate to return creation form
        router.visit(`/admin/purchases/${purchase.id}/return`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Purchase ${purchase.invoice_number}`} />
            <div className="p-6 space-y-6">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="sm" onClick={() => router.visit('/admin/purchases')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold">{purchase.invoice_number}</h1>
                        <p className="text-gray-500">Purchase Date: {purchase.purchase_date ? new Date(purchase.purchase_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</p>
                    </div>
                    <div className="ml-auto flex gap-2">
                        <span className={`text-sm px-3 py-1 rounded-full font-medium ${STATUS_COLORS[purchase.payment_status]}`}>
                            {purchase.payment_status}
                        </span>
                        <Button variant="outline" size="sm" onClick={initiateReturn}>
                            <RotateCcw className="h-4 w-4 mr-2" />Return
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                    {/* Supplier Info */}
                    <Card>
                        <CardHeader><CardTitle className="text-base">Supplier</CardTitle></CardHeader>
                        <CardContent className="space-y-1 text-sm">
                            <div className="font-semibold">{purchase.party.name}</div>
                            <div className="text-gray-500 capitalize">{purchase.party.type}</div>
                            {purchase.party.phone && <div>{purchase.party.phone}</div>}
                            {purchase.party.gstin && <div className="font-mono text-xs">GST: {purchase.party.gstin}</div>}
                            {purchase.supplier_invoice_no && <div>Supplier Invoice: {purchase.supplier_invoice_no}</div>}
                        </CardContent>
                    </Card>

                    {/* Summary */}
                    <Card>
                        <CardHeader><CardTitle className="text-base">Payment Summary</CardTitle></CardHeader>
                        <CardContent className="space-y-2 text-sm">
                            <div className="flex justify-between"><span>Subtotal</span><span>₹{Number(purchase.subtotal).toLocaleString()}</span></div>
                            <div className="flex justify-between"><span>Tax</span><span>₹{Number(purchase.tax_amount).toLocaleString()}</span></div>
                            <div className="flex justify-between"><span>Discount</span><span>-₹{Number(purchase.discount_amount).toLocaleString()}</span></div>
                            <div className="flex justify-between font-bold border-t pt-2"><span>Total</span><span>₹{Number(purchase.total_amount).toLocaleString()}</span></div>
                            <div className="flex justify-between text-green-700"><span>Paid</span><span>₹{Number(purchase.amount_paid).toLocaleString()}</span></div>
                            <div className="flex justify-between text-red-700 font-semibold"><span>Balance</span><span>₹{Number(purchase.balance_due).toLocaleString()}</span></div>
                        </CardContent>
                    </Card>
                </div>

                {/* Items */}
                <Card>
                    <CardHeader><CardTitle className="text-base">Items ({purchase.items.length})</CardTitle></CardHeader>
                    <CardContent className="p-0">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 border-b">
                                <tr>
                                    {['Product', 'SKU', 'Qty', 'Purchase Price', 'Tax%', 'Disc%', 'Total'].map(h => (
                                        <th key={h} className="px-4 py-2 text-left font-medium">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {purchase.items.map(item => (
                                    <tr key={item.id} className="border-b">
                                        <td className="px-4 py-2">{item.product_name}</td>
                                        <td className="px-4 py-2 font-mono text-xs">{item.sku ?? '—'}</td>
                                        <td className="px-4 py-2">{item.quantity} {item.unit ?? ''}</td>
                                        <td className="px-4 py-2">₹{Number(item.purchase_price).toLocaleString()}</td>
                                        <td className="px-4 py-2">{item.tax_percent}%</td>
                                        <td className="px-4 py-2">{item.discount_percent}%</td>
                                        <td className="px-4 py-2 font-semibold">₹{Number(item.total).toLocaleString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>

                {/* Payments */}
                <Card>
                    <CardHeader><CardTitle className="text-base">Payment History</CardTitle></CardHeader>
                    <CardContent className="p-0">
                        {purchase.payments.length === 0 ? (
                            <p className="px-4 py-4 text-gray-400 text-sm">No payments recorded.</p>
                        ) : (
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 border-b">
                                    <tr>
                                        {['Date', 'Amount', 'Method', 'Reference'].map(h => (
                                            <th key={h} className="px-4 py-2 text-left font-medium">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {purchase.payments.map(p => (
                                        <tr key={p.id} className="border-b">
                                            <td className="px-4 py-2">{p.payment_date ? new Date(p.payment_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                                            <td className="px-4 py-2 font-semibold text-green-700">₹{Number(p.amount).toLocaleString()}</td>
                                            <td className="px-4 py-2 capitalize">{p.payment_method}</td>
                                            <td className="px-4 py-2 text-gray-500">{p.reference ?? '—'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
