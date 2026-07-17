import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Gift, Users, TrendingUp, Coins, Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X, Settings, Plus, Minus, RefreshCw } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Loyalty & Rewards', href: '/admin/loyalty' }];

interface LoyaltyAccount {
    id: number;
    user_id: number;
    user_name: string;
    user_phone: string;
    user_email: string;
    balance: number;
    total_earned: number;
    total_redeemed: number;
}

interface LoyaltyRule {
    id?: number;
    name: string;
    type: string;
    event: string | null;
    points_value: number;
    rupee_value: number;
    expiry_days: number | null;
    is_active: boolean;
}

interface Stats {
    total_accounts: number;
    total_points: number;
    total_earned_all: number;
    total_redeemed_all: number;
}

interface Transaction {
    id: number;
    type: string;
    points: number;
    balance_after: number;
    reference_type: string | null;
    event: string | null;
    notes: string | null;
    created_at: string;
}

export default function LoyaltyIndex({
    accounts,
    rules: initialRules,
    stats,
    filters,
}: {
    accounts: { data: LoyaltyAccount[]; current_page: number; last_page: number; total: number };
    rules: LoyaltyRule[];
    stats: Stats;
    filters: { search?: string };
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [showRules, setShowRules] = useState(false);
    const [rules, setRules] = useState<LoyaltyRule[]>(initialRules.length ? initialRules : [
        { name: 'Purchase Earn', type: 'purchase_earn', event: 'purchase', points_value: 1, rupee_value: 0, expiry_days: 365, is_active: true },
        { name: 'Redeem Points', type: 'redeem', event: null, points_value: 0, rupee_value: 0.25, expiry_days: null, is_active: true },
    ]);
    const [savingRules, setSavingRules] = useState(false);

    // Transactions panel
    const [txUser, setTxUser] = useState<LoyaltyAccount | null>(null);
    const [txData, setTxData] = useState<{ account: any; transactions: { data: Transaction[] } } | null>(null);
    const [txLoading, setTxLoading] = useState(false);

    // Manual adjust
    const [adjustUser, setAdjustUser] = useState<LoyaltyAccount | null>(null);
    const [adjustPoints, setAdjustPoints] = useState('');
    const [adjustNotes, setAdjustNotes] = useState('');
    const [adjustLoading, setAdjustLoading] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/loyalty', { search: search || undefined }, { preserveState: true, replace: true });
    };

    const loadTransactions = async (acc: LoyaltyAccount) => {
        setTxUser(acc);
        setTxLoading(true);
        setTxData(null);
        try {
            const res = await axios.get(`/admin/loyalty/user/${acc.user_id}/transactions`);
            setTxData(res.data);
        } catch { toast.error('Failed to load transactions'); }
        finally { setTxLoading(false); }
    };

    const saveRules = async () => {
        setSavingRules(true);
        try {
            await axios.post('/admin/loyalty/rules', { rules });
            toast.success('Loyalty rules saved.');
            setShowRules(false);
        } catch (err: any) {
            toast.error(err.response?.data?.message ?? 'Save failed');
        } finally { setSavingRules(false); }
    };

    const submitAdjust = async () => {
        if (!adjustUser || !adjustPoints) return;
        setAdjustLoading(true);
        try {
            const res = await axios.post('/admin/loyalty/adjust', {
                user_id: adjustUser.user_id,
                points: parseFloat(adjustPoints),
                notes: adjustNotes || null,
            });
            toast.success(res.data.message);
            setAdjustUser(null);
            router.reload();
        } catch (err: any) {
            toast.error(err.response?.data?.message ?? 'Adjustment failed');
        } finally { setAdjustLoading(false); }
    };

    const txTypeColor: Record<string, string> = {
        earned: 'bg-green-100 text-green-800',
        redeemed: 'bg-blue-100 text-blue-800',
        expired: 'bg-red-100 text-red-800',
        adjusted: 'bg-purple-100 text-purple-800',
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Loyalty & Rewards" />
            <div className="space-y-6">

                {/* Stats */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    {[
                        { label: 'Active Accounts', value: stats.total_accounts, icon: Users, color: 'text-blue-600' },
                        { label: 'Total Points Balance', value: stats.total_points.toLocaleString(), icon: Coins, color: 'text-yellow-600' },
                        { label: 'All-Time Earned', value: stats.total_earned_all.toLocaleString(), icon: TrendingUp, color: 'text-green-600' },
                        { label: 'All-Time Redeemed', value: stats.total_redeemed_all.toLocaleString(), icon: Gift, color: 'text-purple-600' },
                    ].map(({ label, value, icon: Icon, color }) => (
                        <Card key={label}>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">{label}</CardTitle>
                                <Icon className={`h-4 w-4 ${color}`} />
                            </CardHeader>
                            <CardContent><div className="text-2xl font-bold">{value}</div></CardContent>
                        </Card>
                    ))}
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <CardTitle>Loyalty Accounts</CardTitle>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        placeholder="Search customers..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') router.get('/admin/loyalty', { search: search || undefined }, { preserveState: true, replace: true }); }}
                                        className="pl-8"
                                    />
                                </div>
                                <Button variant="outline" size="sm" onClick={() => router.get('/admin/loyalty', { search: search || undefined }, { preserveState: true, replace: true })}>
                                    Search
                                </Button>
                                <Button variant="outline" size="sm" onClick={() => setShowRules(true)}>
                                    <Settings className="h-4 w-4 mr-1" /> Rules
                                </Button>
                                <Button variant="outline" size="icon" onClick={() => router.reload()}>
                                    <RefreshCw className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Phone</TableHead>
                                        <TableHead>Balance</TableHead>
                                        <TableHead>Earned</TableHead>
                                        <TableHead>Redeemed</TableHead>
                                        <TableHead className="w-[150px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {accounts.data.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No loyalty accounts found.</TableCell>
                                        </TableRow>
                                    ) : accounts.data.map((acc) => (
                                        <TableRow key={acc.id}>
                                            <TableCell className="font-medium">{acc.user_name}</TableCell>
                                            <TableCell className="text-muted-foreground">{acc.user_phone}</TableCell>
                                            <TableCell><Badge className="bg-yellow-100 text-yellow-800 border-0">{acc.balance.toLocaleString()} pts</Badge></TableCell>
                                            <TableCell className="text-green-700">+{acc.total_earned.toLocaleString()}</TableCell>
                                            <TableCell className="text-blue-700">{acc.total_redeemed.toLocaleString()}</TableCell>
                                            <TableCell>
                                                <div className="flex gap-2">
                                                    <Button size="sm" variant="outline" onClick={() => loadTransactions(acc)}>History</Button>
                                                    <Button size="sm" variant="outline" onClick={() => { setAdjustUser(acc); setAdjustPoints(''); setAdjustNotes(''); }}>Adjust</Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">
                                {accounts.total} total accounts — Page {accounts.current_page} of {accounts.last_page}
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/loyalty', { search: search || undefined, page: 1 }, { preserveState: true })} disabled={accounts.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/loyalty', { search: search || undefined, page: accounts.current_page - 1 }, { preserveState: true })} disabled={accounts.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {accounts.current_page} of {accounts.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/loyalty', { search: search || undefined, page: accounts.current_page + 1 }, { preserveState: true })} disabled={accounts.current_page >= accounts.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/loyalty', { search: search || undefined, page: accounts.last_page }, { preserveState: true })} disabled={accounts.current_page >= accounts.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Rules Modal */}
            {showRules && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between p-4 border-b">
                            <h2 className="text-lg font-semibold">Loyalty Rules</h2>
                            <button onClick={() => setShowRules(false)}><X className="h-5 w-5" /></button>
                        </div>
                        <div className="p-4 space-y-4">
                            {rules.map((rule, i) => (
                                <div key={i} className="border rounded-lg p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium text-sm">{rule.type === 'purchase_earn' ? '🛒 Purchase Earn' : rule.type === 'event_earn' ? '🎉 Event Earn' : '💱 Redeem'}</span>
                                        <label className="flex items-center gap-2 text-sm">
                                            <input type="checkbox" checked={rule.is_active} onChange={(e) => { const r = [...rules]; r[i] = { ...r[i], is_active: e.target.checked }; setRules(r); }} />
                                            Active
                                        </label>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-xs text-muted-foreground">Name</label>
                                            <Input value={rule.name} onChange={(e) => { const r = [...rules]; r[i] = { ...r[i], name: e.target.value }; setRules(r); }} />
                                        </div>
                                        {rule.type !== 'redeem' ? (
                                            <div>
                                                <label className="text-xs text-muted-foreground">Points per ₹1 spent</label>
                                                <Input type="number" min="0" step="0.1" value={rule.points_value} onChange={(e) => { const r = [...rules]; r[i] = { ...r[i], points_value: parseFloat(e.target.value) }; setRules(r); }} />
                                            </div>
                                        ) : (
                                            <div>
                                                <label className="text-xs text-muted-foreground">₹ value per 1 point</label>
                                                <Input type="number" min="0" step="0.01" value={rule.rupee_value} onChange={(e) => { const r = [...rules]; r[i] = { ...r[i], rupee_value: parseFloat(e.target.value) }; setRules(r); }} />
                                            </div>
                                        )}
                                        <div>
                                            <label className="text-xs text-muted-foreground">Expiry (days, blank = never)</label>
                                            <Input type="number" min="1" value={rule.expiry_days ?? ''} onChange={(e) => { const r = [...rules]; r[i] = { ...r[i], expiry_days: e.target.value ? parseInt(e.target.value) : null }; setRules(r); }} />
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <Button onClick={() => setRules([...rules, { name: 'New Rule', type: 'event_earn', event: '', points_value: 0, rupee_value: 0, expiry_days: null, is_active: true }])} variant="outline" size="sm">
                                <Plus className="h-4 w-4 mr-1" /> Add Rule
                            </Button>
                        </div>
                        <div className="flex justify-end gap-3 p-4 border-t">
                            <Button variant="outline" onClick={() => setShowRules(false)}>Cancel</Button>
                            <Button onClick={saveRules} disabled={savingRules}>{savingRules ? 'Saving...' : 'Save Rules'}</Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Transactions Drawer */}
            {txUser && (
                <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
                    <div className="bg-background w-full max-w-lg h-full overflow-y-auto">
                        <div className="flex items-center justify-between p-4 border-b">
                            <div>
                                <h2 className="font-semibold">{txUser.user_name}</h2>
                                <p className="text-xs text-muted-foreground">{txUser.user_phone}</p>
                            </div>
                            <button onClick={() => setTxUser(null)}><X className="h-5 w-5" /></button>
                        </div>
                        {txLoading ? (
                            <div className="p-8 text-center text-muted-foreground">Loading...</div>
                        ) : txData ? (
                            <div className="p-4 space-y-3">
                                <div className="grid grid-cols-3 gap-3 text-center">
                                    <div className="bg-yellow-50 rounded p-2"><p className="text-xs text-muted-foreground">Balance</p><p className="font-bold text-yellow-700">{txData.account.balance}</p></div>
                                    <div className="bg-green-50 rounded p-2"><p className="text-xs text-muted-foreground">Earned</p><p className="font-bold text-green-700">{txData.account.total_earned}</p></div>
                                    <div className="bg-blue-50 rounded p-2"><p className="text-xs text-muted-foreground">Redeemed</p><p className="font-bold text-blue-700">{txData.account.total_redeemed}</p></div>
                                </div>
                                {txData.transactions.data.map((tx: Transaction) => (
                                    <div key={tx.id} className="border rounded p-3 flex items-center justify-between">
                                        <div>
                                            <Badge className={`${txTypeColor[tx.type] ?? 'bg-gray-100 text-gray-800'} border-0 text-xs`}>{tx.type}</Badge>
                                            <p className="text-xs text-muted-foreground mt-1">{tx.notes ?? tx.event ?? ''}</p>
                                            <p className="text-xs text-muted-foreground">{new Date(tx.created_at).toLocaleString('en-IN')}</p>
                                        </div>
                                        <span className={`font-semibold ${tx.points >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                            {tx.points >= 0 ? '+' : ''}{tx.points}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : null}
                    </div>
                </div>
            )}

            {/* Adjust Modal */}
            {adjustUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-background rounded-lg shadow-xl w-full max-w-sm">
                        <div className="flex items-center justify-between p-4 border-b">
                            <h2 className="font-semibold">Adjust Points — {adjustUser.user_name}</h2>
                            <button onClick={() => setAdjustUser(null)}><X className="h-5 w-5" /></button>
                        </div>
                        <div className="p-4 space-y-3">
                            <p className="text-sm text-muted-foreground">Current balance: <strong>{adjustUser.balance} pts</strong></p>
                            <div>
                                <label className="text-sm font-medium">Points (use negative to deduct)</label>
                                <Input type="number" value={adjustPoints} onChange={(e) => setAdjustPoints(e.target.value)} placeholder="e.g. 100 or -50" />
                            </div>
                            <div>
                                <label className="text-sm font-medium">Notes</label>
                                <Input value={adjustNotes} onChange={(e) => setAdjustNotes(e.target.value)} placeholder="Reason for adjustment" />
                            </div>
                        </div>
                        <div className="flex justify-end gap-3 p-4 border-t">
                            <Button variant="outline" onClick={() => setAdjustUser(null)}>Cancel</Button>
                            <Button onClick={submitAdjust} disabled={adjustLoading || !adjustPoints}>{adjustLoading ? 'Saving...' : 'Apply'}</Button>
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
