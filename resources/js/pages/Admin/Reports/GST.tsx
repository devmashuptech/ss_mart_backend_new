import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Receipt, DollarSign } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface GstSummaryRow { supply_type: string; total_cgst?: number; total_sgst?: number; total_igst?: number; total_taxable?: number; total_tax?: number; invoice_count?: number; }
interface SalesGstRow { id: number; order_number: string; date: string; total_amount: number; cgst_amount: number; sgst_amount: number; igst_amount: number; supply_type: string | null; customer_gstin: string | null; }
interface Props {
    salesGst: GstSummaryRow[];
    purchaseGst: GstSummaryRow[];
    salesGstRows: { data: SalesGstRow[]; current_page: number; last_page: number; total: number };
    filters: { from: string; to: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'GST Report', href: '/admin/reports/gst' },
];

export default function GSTReport({ salesGst, purchaseGst, salesGstRows, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const [tab, setTab] = useState<'sales' | 'purchases'>('sales');

    const handleFilter = () => router.get('/admin/reports/gst', { from, to }, { preserveState: true, replace: true });

    const totalSalesTax = salesGst.reduce((a, r) => a + (Number(r.total_cgst ?? 0) + Number(r.total_sgst ?? 0) + Number(r.total_igst ?? 0)), 0);
    const totalPurchaseTax = purchaseGst.reduce((a, r) => a + Number(r.total_tax ?? 0), 0);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="GST Report" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">GST Report</h1>
                        <p className="text-muted-foreground mt-2">Tax collected on sales and input tax credit on purchases</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">GST Collected (Sales)</CardTitle><Receipt className="h-4 w-4 text-green-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-green-700">₹{totalSalesTax.toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">GST Paid (Purchases)</CardTitle><Receipt className="h-4 w-4 text-red-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-red-700">₹{totalPurchaseTax.toLocaleString()}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Net GST Payable</CardTitle><DollarSign className={`h-4 w-4 ${totalSalesTax - totalPurchaseTax >= 0 ? 'text-blue-600' : 'text-orange-600'}`} /></CardHeader><CardContent><div className={`text-2xl font-bold ${totalSalesTax - totalPurchaseTax >= 0 ? 'text-blue-700' : 'text-orange-700'}`}>₹{(totalSalesTax - totalPurchaseTax).toLocaleString()}</div></CardContent></Card>
                </div>

                <div className="flex gap-2">
                    <Button variant={tab === 'sales' ? 'default' : 'outline'} size="sm" onClick={() => setTab('sales')}>GSTR-1 (Sales)</Button>
                    <Button variant={tab === 'purchases' ? 'default' : 'outline'} size="sm" onClick={() => setTab('purchases')}>GSTR-2 (Purchases)</Button>
                </div>

                {tab === 'sales' && (
                    <>
                        <Card>
                            <CardHeader><CardTitle>Sales GST Summary</CardTitle></CardHeader>
                            <CardContent>
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader><TableRow><TableHead>Supply Type</TableHead><TableHead>Invoices</TableHead><TableHead className="text-right">CGST</TableHead><TableHead className="text-right">SGST</TableHead><TableHead className="text-right">IGST</TableHead></TableRow></TableHeader>
                                        <TableBody>
                                            {salesGst.map((r, i) => (
                                                <TableRow key={i}>
                                                    <TableCell className="capitalize">{r.supply_type ?? 'N/A'}</TableCell>
                                                    <TableCell>{r.invoice_count}</TableCell>
                                                    <TableCell className="text-right">₹{Number(r.total_cgst ?? 0).toLocaleString()}</TableCell>
                                                    <TableCell className="text-right">₹{Number(r.total_sgst ?? 0).toLocaleString()}</TableCell>
                                                    <TableCell className="text-right">₹{Number(r.total_igst ?? 0).toLocaleString()}</TableCell>
                                                </TableRow>
                                            ))}
                                            {salesGst.length === 0 && <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No GST data for this period. Apply GST to orders to see data here.</TableCell></TableRow>}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader><CardTitle>Invoice-wise Sales GST ({salesGstRows.total})</CardTitle></CardHeader>
                            <CardContent>
                                <div className="rounded-md border">
                                    <Table>
                                        <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Order #</TableHead><TableHead>Type</TableHead><TableHead>GSTIN</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="text-right">CGST</TableHead><TableHead className="text-right">SGST</TableHead><TableHead className="text-right">IGST</TableHead></TableRow></TableHeader>
                                        <TableBody>
                                            {salesGstRows.data.map(r => (
                                                <TableRow key={r.id}>
                                                    <TableCell>{r.date}</TableCell>
                                                    <TableCell className="font-mono text-xs">{r.order_number}</TableCell>
                                                    <TableCell className="capitalize text-xs">{r.supply_type}</TableCell>
                                                    <TableCell className="text-xs text-muted-foreground">{r.customer_gstin ?? '—'}</TableCell>
                                                    <TableCell className="text-right">₹{Number(r.total_amount).toLocaleString()}</TableCell>
                                                    <TableCell className="text-right">₹{Number(r.cgst_amount).toLocaleString()}</TableCell>
                                                    <TableCell className="text-right">₹{Number(r.sgst_amount).toLocaleString()}</TableCell>
                                                    <TableCell className="text-right">₹{Number(r.igst_amount).toLocaleString()}</TableCell>
                                                </TableRow>
                                            ))}
                                            {salesGstRows.data.length === 0 && <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">No invoices with GST data</TableCell></TableRow>}
                                        </TableBody>
                                    </Table>
                                </div>
                            </CardContent>
                        </Card>
                    </>
                )}

                {tab === 'purchases' && (
                    <Card>
                        <CardHeader><CardTitle>Purchase GST Summary (Input Tax Credit)</CardTitle></CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader><TableRow><TableHead>Supply Type</TableHead><TableHead className="text-right">Taxable</TableHead><TableHead className="text-right">CGST</TableHead><TableHead className="text-right">SGST</TableHead><TableHead className="text-right">IGST</TableHead><TableHead className="text-right">Total Tax</TableHead></TableRow></TableHeader>
                                    <TableBody>
                                        {purchaseGst.map((r, i) => (
                                            <TableRow key={i}>
                                                <TableCell className="capitalize">{r.supply_type}</TableCell>
                                                <TableCell className="text-right">₹{Number(r.total_taxable ?? 0).toLocaleString()}</TableCell>
                                                <TableCell className="text-right">₹{Number(r.total_cgst ?? 0).toLocaleString()}</TableCell>
                                                <TableCell className="text-right">₹{Number(r.total_sgst ?? 0).toLocaleString()}</TableCell>
                                                <TableCell className="text-right">₹{Number(r.total_igst ?? 0).toLocaleString()}</TableCell>
                                                <TableCell className="text-right font-medium">₹{Number(r.total_tax ?? 0).toLocaleString()}</TableCell>
                                            </TableRow>
                                        ))}
                                        {purchaseGst.length === 0 && <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No purchase GST data. Record GST on purchases to see ITC here.</TableCell></TableRow>}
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

