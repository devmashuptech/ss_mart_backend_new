import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { ArrowLeft, TrendingDown, TrendingUp, CreditCard, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

interface LedgerEntry {
    id: number;
    type: string;
    description: string | null;
    transaction_date: string;
    debit: number;
    credit: number;
    balance: number;
    payment_method: string | null;
}

interface CreditNote {
    id: number;
    credit_note_number: string;
    amount: number;
    amount_used: number;
    reason: string | null;
    status: string;
    expires_at: string | null;
}

interface Customer { id: number; name: string; email: string; phone: string | null; }

export default function CustomerStatement({
    customer, entries, balance, credit_notes, filters,
}: {
    customer: Customer;
    entries: LedgerEntry[];
    balance: number;
    credit_notes: CreditNote[];
    filters: { from?: string; to?: string };
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Customer Dues', href: '/admin/customer-dues' },
        { title: customer.name },
    ];

    const [from, setFrom] = useState(filters.from ?? '');
    const [to, setTo] = useState(filters.to ?? '');
    const [paymentModal, setPaymentModal] = useState(false);
    const [creditNoteModal, setCreditNoteModal] = useState(false);
    const [paymentForm, setPaymentForm] = useState({ amount: '', payment_method: 'cash', reference: '' });
    const [creditForm, setCreditForm] = useState({ amount: '', reason: '', expires_at: '' });

    const applyFilter = () => {
        router.get(`/admin/customer-dues/${customer.id}`, { from: from || undefined, to: to || undefined });
    };

    const recordPayment = async () => {
        try {
            await axios.post(`/admin/customer-dues/${customer.id}/payment`, paymentForm);
            toast.success('Payment recorded.');
            setPaymentModal(false);
            router.reload();
        } catch (err: any) {
            toast.error(err.response?.data?.message ?? 'Failed');
        }
    };

    const issueCreditNote = async () => {
        try {
            await axios.post(`/admin/customer-dues/${customer.id}/credit-note`, creditForm);
            toast.success('Credit note issued.');
            setCreditNoteModal(false);
            router.reload();
        } catch (err: any) {
            toast.error(err.response?.data?.message ?? 'Failed');
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Statement — ${customer.name}`} />
            <div className="p-6 space-y-6">
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="sm" onClick={() => router.visit('/admin/customer-dues')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold">{customer.name}</h1>
                        <p className="text-gray-500 text-sm">{customer.email} · {customer.phone}</p>
                    </div>
                    <div className="ml-auto text-right">
                        <div className="text-sm text-gray-500">Balance</div>
                        <div className={`text-2xl font-bold ${balance > 0 ? 'text-red-600' : balance < 0 ? 'text-green-600' : 'text-gray-500'}`}>
                            ₹{Math.abs(balance).toLocaleString()}
                            {balance !== 0 && <span className="text-sm font-normal ml-1">{balance > 0 ? '(Customer Owes)' : '(We Owe)'}</span>}
                        </div>
                    </div>
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setPaymentModal(true)}>
                        <CreditCard className="h-4 w-4 mr-2" />Record Payment
                    </Button>
                    <Button variant="outline" onClick={() => setCreditNoteModal(true)}>
                        <FileText className="h-4 w-4 mr-2" />Issue Credit Note
                    </Button>
                </div>

                {/* Active Credit Notes */}
                {credit_notes.length > 0 && (
                    <Card>
                        <CardHeader><CardTitle className="text-base">Active Credit Notes</CardTitle></CardHeader>
                        <CardContent className="p-0">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 border-b">
                                    <tr>
                                        {['Credit Note #', 'Amount', 'Used', 'Remaining', 'Reason', 'Expires'].map(h => (
                                            <th key={h} className="px-4 py-2 text-left font-medium">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {credit_notes.map(cn => (
                                        <tr key={cn.id} className="border-b">
                                            <td className="px-4 py-2 font-mono text-xs">{cn.credit_note_number}</td>
                                            <td className="px-4 py-2">₹{Number(cn.amount).toLocaleString()}</td>
                                            <td className="px-4 py-2 text-gray-500">₹{Number(cn.amount_used).toLocaleString()}</td>
                                            <td className="px-4 py-2 font-semibold text-green-700">₹{Number(cn.amount - cn.amount_used).toLocaleString()}</td>
                                            <td className="px-4 py-2">{cn.reason ?? '—'}</td>
                                            <td className="px-4 py-2 text-gray-500">{cn.expires_at ?? 'No expiry'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* Date Filter */}
                <Card>
                    <CardContent className="pt-4">
                        <div className="flex gap-3 items-end">
                            <div><label className="text-sm font-medium">From</label><Input type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
                            <div><label className="text-sm font-medium">To</label><Input type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
                            <Button onClick={applyFilter}>Apply</Button>
                            <Button variant="outline" onClick={() => { setFrom(''); setTo(''); router.get(`/admin/customer-dues/${customer.id}`); }}>Clear</Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Ledger */}
                <Card>
                    <CardContent className="p-0">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 border-b">
                                <tr>
                                    {['Date', 'Type', 'Description', 'Debit (Owed)', 'Credit (Paid)', 'Balance'].map(h => (
                                        <th key={h} className="px-4 py-3 text-left font-medium text-gray-600">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {entries.map(e => (
                                    <tr key={e.id} className="border-b hover:bg-gray-50">
                                        <td className="px-4 py-3 text-gray-500">{e.transaction_date}</td>
                                        <td className="px-4 py-3"><Badge variant="outline" className="capitalize">{e.type.replace(/_/g, ' ')}</Badge></td>
                                        <td className="px-4 py-3">{e.description ?? '—'}</td>
                                        <td className="px-4 py-3 text-red-700">
                                            {e.debit > 0 ? <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3" />₹{Number(e.debit).toLocaleString()}</span> : '—'}
                                        </td>
                                        <td className="px-4 py-3 text-green-700">
                                            {e.credit > 0 ? <span className="flex items-center gap-1"><TrendingDown className="h-3 w-3" />₹{Number(e.credit).toLocaleString()}</span> : '—'}
                                        </td>
                                        <td className={`px-4 py-3 font-semibold ${e.balance > 0 ? 'text-red-600' : e.balance < 0 ? 'text-green-600' : ''}`}>
                                            ₹{Number(Math.abs(e.balance)).toLocaleString()}
                                            {e.balance !== 0 && <span className="text-xs ml-1">{e.balance > 0 ? 'DR' : 'CR'}</span>}
                                        </td>
                                    </tr>
                                ))}
                                {entries.length === 0 && (
                                    <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No transactions found.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>

            {/* Record Payment Modal */}
            {paymentModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl p-6 w-full max-w-sm">
                        <h3 className="text-lg font-bold mb-4">Record Payment</h3>
                        <div className="space-y-3">
                            <div><label className="text-sm font-medium">Amount *</label>
                                <Input type="number" value={paymentForm.amount} onChange={e => setPaymentForm(f => ({ ...f, amount: e.target.value }))} /></div>
                            <div><label className="text-sm font-medium">Method *</label>
                                <select className="w-full border rounded-md px-3 py-2 text-sm" value={paymentForm.payment_method}
                                    onChange={e => setPaymentForm(f => ({ ...f, payment_method: e.target.value }))}>
                                    {['cash', 'bank', 'upi', 'cheque'].map(m => <option key={m} value={m}>{m}</option>)}
                                </select></div>
                            <div><label className="text-sm font-medium">Reference</label>
                                <Input value={paymentForm.reference} onChange={e => setPaymentForm(f => ({ ...f, reference: e.target.value }))} /></div>
                        </div>
                        <div className="flex gap-3 justify-end mt-4">
                            <Button variant="outline" onClick={() => setPaymentModal(false)}>Cancel</Button>
                            <Button onClick={recordPayment}>Record</Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Issue Credit Note Modal */}
            {creditNoteModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-xl p-6 w-full max-w-sm">
                        <h3 className="text-lg font-bold mb-4">Issue Credit Note</h3>
                        <div className="space-y-3">
                            <div><label className="text-sm font-medium">Amount (₹) *</label>
                                <Input type="number" value={creditForm.amount} onChange={e => setCreditForm(f => ({ ...f, amount: e.target.value }))} /></div>
                            <div><label className="text-sm font-medium">Reason *</label>
                                <Input value={creditForm.reason} onChange={e => setCreditForm(f => ({ ...f, reason: e.target.value }))} /></div>
                            <div><label className="text-sm font-medium">Expires At</label>
                                <Input type="date" value={creditForm.expires_at} onChange={e => setCreditForm(f => ({ ...f, expires_at: e.target.value }))} /></div>
                        </div>
                        <div className="flex gap-3 justify-end mt-4">
                            <Button variant="outline" onClick={() => setCreditNoteModal(false)}>Cancel</Button>
                            <Button onClick={issueCreditNote}>Issue</Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
