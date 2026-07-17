import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { BreadcrumbItem } from '@/types';

interface CustomerEntry { id: number; transaction_date: string; entry_type: string; description: string; debit: number; credit: number; running_balance: number; reference_type: string | null; reference_id: number | null; }
interface Customer { id: number; name: string; email: string; phone: string | null; }
interface Props {
    customers: Array<{ id: number; name: string; email: string; phone: string | null }>;
    entries: CustomerEntry[];
    balance: number | null;
    customer: Customer | null;
    filters: { from: string; to: string; customerId: string | null };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Customer Ledger', href: '/admin/reports/customer-ledger' },
];

export default function CustomerLedger({ customers, entries, balance, customer, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const [customerId, setCustomerId] = useState(filters.customerId ?? '');

    const handleFilter = () => router.get('/admin/reports/customer-ledger', { from, to, customer_id: customerId || undefined }, { preserveState: true, replace: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Customer Ledger Report" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Customer Ledger Report</h1>
                        <p className="text-muted-foreground mt-2">View transaction history and outstanding balance for any customer</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <select className="h-9 rounded-md border border-input bg-background px-3 text-sm w-64" value={customerId} onChange={e => setCustomerId(e.target.value)}>
                            <option value="">Select customer...</option>
                            {customers.map(c => <option key={c.id} value={c.id}>{c.name} ({c.email})</option>)}
                        </select>
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <Button onClick={handleFilter}>Load</Button>
                    </div>
                </div>

                {customer && (
                    <>
                        <div className="flex justify-between items-start">
                            <div>
                                <h2 className="text-lg font-semibold">{customer.name}</h2>
                                <p className="text-sm text-gray-500">{customer.email} {customer.phone && `· ${customer.phone}`}</p>
                            </div>
                            {balance !== null && (
                                <div className={`text-right px-4 py-2 rounded-lg ${balance > 0 ? 'bg-red-50' : 'bg-green-50'}`}>
                                    <p className="text-xs text-gray-500">Current Balance</p>
                                    <p className={`text-xl font-bold ${balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                                        {balance > 0 ? `₹${balance.toLocaleString()} DR` : balance < 0 ? `₹${Math.abs(balance).toLocaleString()} CR` : 'Settled'}
                                    </p>
                                </div>
                            )}
                        </div>

                        <Card>
                            <CardHeader><CardTitle>Statement ({entries.length} entries)</CardTitle></CardHeader>
                            <CardContent>
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Description</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader>
                                        <TableBody>
                                            {(entries as CustomerEntry[]).map(e => (
                                                <TableRow key={e.id}>
                                                    <TableCell>{e.transaction_date}</TableCell>
                                                    <TableCell className="max-w-xs truncate">{e.description}</TableCell>
                                                    <TableCell><Badge variant="secondary" className="text-xs">{e.entry_type}</Badge></TableCell>
                                                    <TableCell className="text-right text-red-500">{e.debit > 0 ? `₹${Number(e.debit).toLocaleString()}` : '—'}</TableCell>
                                                    <TableCell className="text-right text-green-600">{e.credit > 0 ? `₹${Number(e.credit).toLocaleString()}` : '—'}</TableCell>
                                                    <TableCell className="text-right font-medium">{e.running_balance > 0 ? `₹${Number(e.running_balance).toLocaleString()} DR` : e.running_balance < 0 ? `₹${Math.abs(e.running_balance).toLocaleString()} CR` : '0'}</TableCell>
                                                </TableRow>
                                            ))}
                                            {(entries as CustomerEntry[]).length === 0 && <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No entries in this period</TableCell></TableRow>}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </>
                )}

                {!customer && (
                    <Card><CardContent className="py-12 text-center text-muted-foreground">Select a customer above to view their ledger statement.</CardContent></Card>
                )}
            </div>
        </AppLayout>
    );
}

