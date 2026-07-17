import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Users, Gift, ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface AffiliateRow { id: number; created_at: string; referrer_name: string; referred_name: string; order_id: number | null; reward_amount: number; status: string; }
interface TopReferrer { name: string; email: string; referrals: number; earned: number; }
interface Props {
    summary: { total: number; total_rewards: number } | null;
    topReferrers: TopReferrer[];
    rows: { data: AffiliateRow[]; current_page: number; last_page: number; total: number };
    filters: { from: string; to: string };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports/sales' },
    { title: 'Affiliate / Referral', href: '/admin/reports/affiliate' },
];

export default function AffiliateReport({ summary, topReferrers, rows, filters }: Props) {
    const [from, setFrom] = useState(filters.from);
    const [to, setTo] = useState(filters.to);
    const handleFilter = () => router.get('/admin/reports/affiliate', { from, to }, { preserveState: true, replace: true });

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Affiliate & Referral Report" />
            <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Affiliate &amp; Referral Report</h1>
                        <p className="text-muted-foreground mt-2">Track referral activity, top referrers, and rewards paid</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Input type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-36 h-9" />
                        <Input type="date" value={to} onChange={e => setTo(e.target.value)} className="w-36 h-9" />
                        <Button onClick={handleFilter}>Apply</Button>
                    </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Referrals</CardTitle><Users className="h-4 w-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{summary?.total ?? 0}</div></CardContent></Card>
                    <Card><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">Total Rewards Paid</CardTitle><Gift className="h-4 w-4 text-orange-600" /></CardHeader><CardContent><div className="text-2xl font-bold text-orange-600">₹{Number(summary?.total_rewards ?? 0).toLocaleString()}</div></CardContent></Card>
                </div>

                <Card>
                    <CardHeader><CardTitle>Top Referrers</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead className="text-right">Referrals</TableHead><TableHead className="text-right">Earned</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {topReferrers.map((r, i) => (
                                        <TableRow key={i}>
                                            <TableCell className="font-medium">{r.name}</TableCell>
                                            <TableCell className="text-muted-foreground text-xs">{r.email}</TableCell>
                                            <TableCell className="text-right">{r.referrals}</TableCell>
                                            <TableCell className="text-right font-medium text-orange-600">₹{Number(r.earned).toLocaleString()}</TableCell>
                                        </TableRow>
                                    ))}
                                    {topReferrers.length === 0 && <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">No referrals yet</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader><CardTitle>All Referral Transactions ({rows.total})</CardTitle></CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Referrer</TableHead><TableHead>Referred</TableHead><TableHead>Order</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Reward</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {rows.data.map(r => (
                                        <TableRow key={r.id}>
                                            <TableCell>{r.created_at?.split('T')[0]}</TableCell>
                                            <TableCell>{r.referrer_name}</TableCell>
                                            <TableCell>{r.referred_name}</TableCell>
                                            <TableCell className="text-xs text-muted-foreground">#{r.order_id ?? '—'}</TableCell>
                                            <TableCell><Badge variant={r.status === 'paid' ? 'default' : 'secondary'} className="text-xs">{r.status}</Badge></TableCell>
                                            <TableCell className="text-right font-medium">₹{Number(r.reward_amount).toLocaleString()}</TableCell>
                                        </TableRow>
                                    ))}
                                    {rows.data.length === 0 && <TableRow><TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No referral transactions</TableCell></TableRow>}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{rows.total} total — Page {rows.current_page} of {rows.last_page}</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/affiliate', { from, to, page: 1 }, { preserveState: true, replace: true })} disabled={rows.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/affiliate', { from, to, page: rows.current_page - 1 }, { preserveState: true, replace: true })} disabled={rows.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {rows.current_page} of {rows.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/affiliate', { from, to, page: rows.current_page + 1 }, { preserveState: true, replace: true })} disabled={rows.current_page >= rows.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/reports/affiliate', { from, to, page: rows.last_page }, { preserveState: true, replace: true })} disabled={rows.current_page >= rows.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}

