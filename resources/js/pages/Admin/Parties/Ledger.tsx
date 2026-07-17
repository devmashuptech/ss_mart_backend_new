import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { ArrowLeft, TrendingDown, TrendingUp } from 'lucide-react';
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

interface Party {
    id: number;
    name: string;
    type: string;
    phone: string | null;
    gstin: string | null;
}

export default function PartyLedger({
    party,
    entries,
    balance,
    filters,
}: {
    party: Party;
    entries: LedgerEntry[];
    balance: number;
    filters: { from?: string; to?: string };
}) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Parties', href: '/admin/parties' },
        { title: party.name, href: `/admin/parties/${party.id}/ledger` },
    ];

    const [from, setFrom] = useState(filters.from ?? '');
    const [to, setTo] = useState(filters.to ?? '');

    const applyFilter = () => {
        router.get(`/admin/parties/${party.id}/ledger`, { from: from || undefined, to: to || undefined });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Ledger — ${party.name}`} />
            <div className="p-6 space-y-6">
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="sm" onClick={() => router.visit('/admin/parties')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold">{party.name}</h1>
                        <p className="text-gray-500 text-sm">{party.type} {party.gstin ? `· GST: ${party.gstin}` : ''}</p>
                    </div>
                    <div className="ml-auto text-right">
                        <div className="text-sm text-gray-500">Outstanding Balance</div>
                        <div className={`text-2xl font-bold ${balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                            ₹{Math.abs(balance).toLocaleString()}
                            <span className="text-sm font-normal ml-1">{balance > 0 ? '(We Owe)' : balance < 0 ? '(They Owe)' : ''}</span>
                        </div>
                    </div>
                </div>

                {/* Date Filter */}
                <Card>
                    <CardContent className="pt-4">
                        <div className="flex gap-3 items-end">
                            <div>
                                <label className="text-sm font-medium">From</label>
                                <Input type="date" value={from} onChange={e => setFrom(e.target.value)} />
                            </div>
                            <div>
                                <label className="text-sm font-medium">To</label>
                                <Input type="date" value={to} onChange={e => setTo(e.target.value)} />
                            </div>
                            <Button onClick={applyFilter}>Apply</Button>
                            <Button variant="outline" onClick={() => { setFrom(''); setTo(''); router.get(`/admin/parties/${party.id}/ledger`); }}>Clear</Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Ledger Table */}
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 border-b">
                                    <tr>
                                        {['Date', 'Type', 'Description', 'Debit (We Paid)', 'Credit (We Owe)', 'Balance'].map(h => (
                                            <th key={h} className="px-4 py-3 text-left font-medium text-gray-600">{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {entries.map(e => (
                                        <tr key={e.id} className="border-b hover:bg-gray-50">
                                            <td className="px-4 py-3 text-gray-500">{e.transaction_date}</td>
                                            <td className="px-4 py-3">
                                                <Badge variant="outline" className="capitalize">{e.type.replace('_', ' ')}</Badge>
                                            </td>
                                            <td className="px-4 py-3">{e.description ?? '—'}</td>
                                            <td className="px-4 py-3 text-green-700">
                                                {e.debit > 0 ? <span className="flex items-center gap-1"><TrendingDown className="h-3 w-3" />₹{Number(e.debit).toLocaleString()}</span> : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-red-700">
                                                {e.credit > 0 ? <span className="flex items-center gap-1"><TrendingUp className="h-3 w-3" />₹{Number(e.credit).toLocaleString()}</span> : '—'}
                                            </td>
                                            <td className={`px-4 py-3 font-semibold ${e.balance > 0 ? 'text-red-600' : e.balance < 0 ? 'text-green-600' : ''}`}>
                                                ₹{Number(Math.abs(e.balance)).toLocaleString()}
                                                {e.balance !== 0 && <span className="text-xs ml-1">{e.balance > 0 ? 'CR' : 'DR'}</span>}
                                            </td>
                                        </tr>
                                    ))}
                                    {entries.length === 0 && (
                                        <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">No transactions yet.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
