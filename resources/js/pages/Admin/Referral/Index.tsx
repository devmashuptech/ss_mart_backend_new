import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Share2, Users, Award, DollarSign, Search, Settings, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Copy, RefreshCw } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [{ title: 'Referral Program', href: '/admin/referral' }];

interface ReferralCode {
    id: number;
    user_id: number;
    user_name: string;
    user_phone: string;
    user_email: string;
    code: string;
    total_referrals: number;
    total_reward: number;
}

interface ReferralSettings {
    referral_reward_type?: string;
    referral_reward_value?: string;
}

export default function ReferralIndex({
    codes,
    stats,
    settings: initialSettings,
    filters,
}: {
    codes: { data: ReferralCode[]; current_page: number; last_page: number; total: number };
    stats: { total_codes: number; total_referrals: number; total_awarded: number; total_reward_value: number };
    settings: ReferralSettings;
    filters: { search?: string };
}) {
    const [search, setSearch] = useState(filters.search ?? '');
    const [showSettings, setShowSettings] = useState(false);
    const [settings, setSettings] = useState({
        referral_reward_type: initialSettings.referral_reward_type ?? 'loyalty_points',
        referral_reward_value: initialSettings.referral_reward_value ?? '100',
    });
    const [savingSettings, setSavingSettings] = useState(false);

    // Transactions drawer
    const [txUser, setTxUser] = useState<ReferralCode | null>(null);
    const [txData, setTxData] = useState<any>(null);
    const [txLoading, setTxLoading] = useState(false);

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get('/admin/referral', { search: search || undefined }, { preserveState: true, replace: true });
    };

    const saveSettings = async () => {
        setSavingSettings(true);
        try {
            await axios.post('/admin/referral/settings', settings);
            toast.success('Referral settings saved.');
            setShowSettings(false);
        } catch (err: any) {
            toast.error(err.response?.data?.message ?? 'Save failed');
        } finally { setSavingSettings(false); }
    };

    const loadTx = async (code: ReferralCode) => {
        setTxUser(code);
        setTxLoading(true);
        setTxData(null);
        try {
            const res = await axios.get(`/admin/referral/user/${code.user_id}/transactions`);
            setTxData(res.data);
        } catch { toast.error('Failed to load transactions'); }
        finally { setTxLoading(false); }
    };

    const copyCode = (code: string) => {
        navigator.clipboard.writeText(code);
        toast.success(`Code "${code}" copied!`);
    };

    const rewardTypeLabel: Record<string, string> = {
        loyalty_points: 'Loyalty Points',
        coupon: 'Coupon',
        credit: 'Store Credit',
    };

    const txStatusColor: Record<string, string> = {
        pending: 'bg-yellow-100 text-yellow-800',
        awarded: 'bg-green-100 text-green-800',
        expired: 'bg-red-100 text-red-800',
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Referral Program" />
            <div className="space-y-6">

                {/* Stats */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    {[
                        { label: 'Referral Codes', value: stats.total_codes, icon: Share2, color: 'text-blue-600' },
                        { label: 'Total Referrals', value: stats.total_referrals, icon: Users, color: 'text-green-600' },
                        { label: 'Awarded', value: stats.total_awarded, icon: Award, color: 'text-purple-600' },
                        { label: 'Total Reward Value', value: `₹${stats.total_reward_value.toLocaleString()}`, icon: DollarSign, color: 'text-yellow-600' },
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

                {/* Reward settings banner */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center justify-between">
                    <div>
                        <p className="text-sm font-medium text-blue-900">Current Referral Reward</p>
                        <p className="text-sm text-blue-700">
                            {settings.referral_reward_value} {rewardTypeLabel[settings.referral_reward_type] ?? settings.referral_reward_type} per successful referral
                        </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => setShowSettings(true)}>
                        <Settings className="h-4 w-4 mr-1" /> Configure
                    </Button>
                </div>

                {/* Table */}
                <Card>
                    <CardHeader>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                            <CardTitle>Referral Codes</CardTitle>
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <div className="relative w-full sm:w-64">
                                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input placeholder="Search code or customer..." value={search} onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') router.get('/admin/referral', { search: search || undefined }, { preserveState: true, replace: true }); }}
                                        className="pl-8" />
                                </div>
                                <Button variant="outline" size="sm" onClick={() => router.get('/admin/referral', { search: search || undefined }, { preserveState: true, replace: true })}>Search</Button>
                                <Button variant="outline" size="icon" onClick={() => router.reload()}><RefreshCw className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Referral Code</TableHead>
                                        <TableHead>Total Referrals</TableHead>
                                        <TableHead>Total Reward</TableHead>
                                        <TableHead className="w-[120px]">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {codes.data.length === 0 ? (
                                        <TableRow><TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No referral codes yet.</TableCell></TableRow>
                                    ) : codes.data.map((c) => (
                                        <TableRow key={c.id}>
                                            <TableCell>
                                                <div className="font-medium">{c.user_name}</div>
                                                <div className="text-xs text-muted-foreground">{c.user_phone}</div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono font-semibold">{c.code}</span>
                                                    <button onClick={() => copyCode(c.code)} title="Copy code" className="text-muted-foreground hover:text-foreground">
                                                        <Copy className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </TableCell>
                                            <TableCell><Badge className="bg-green-100 text-green-800 border-0">{c.total_referrals}</Badge></TableCell>
                                            <TableCell className="font-medium">₹{c.total_reward.toLocaleString()}</TableCell>
                                            <TableCell><Button size="sm" variant="outline" onClick={() => loadTx(c)}>View Referrals</Button></TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mt-4">
                            <div className="text-sm text-muted-foreground">{codes.total} total referral codes</div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/referral', { search: search || undefined, page: 1 }, { preserveState: true })} disabled={codes.current_page <= 1}><ChevronsLeft className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/referral', { search: search || undefined, page: codes.current_page - 1 }, { preserveState: true })} disabled={codes.current_page <= 1}><ChevronLeft className="h-4 w-4" /></Button>
                                <div className="text-sm">Page {codes.current_page} of {codes.last_page}</div>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/referral', { search: search || undefined, page: codes.current_page + 1 }, { preserveState: true })} disabled={codes.current_page >= codes.last_page}><ChevronRight className="h-4 w-4" /></Button>
                                <Button variant="outline" size="icon" onClick={() => router.get('/admin/referral', { search: search || undefined, page: codes.last_page }, { preserveState: true })} disabled={codes.current_page >= codes.last_page}><ChevronsRight className="h-4 w-4" /></Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Settings Modal */}
            {
                showSettings && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-background rounded-lg shadow-xl w-full max-w-sm">
                            <div className="flex items-center justify-between p-4 border-b">
                                <h2 className="font-semibold">Referral Settings</h2>
                                <button onClick={() => setShowSettings(false)}><X className="h-5 w-5" /></button>
                            </div>
                            <div className="p-4 space-y-4">
                                <div>
                                    <label className="text-sm font-medium">Reward Type</label>
                                    <select value={settings.referral_reward_type} onChange={(e) => setSettings(s => ({ ...s, referral_reward_type: e.target.value }))}
                                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm mt-1">
                                        <option value="loyalty_points">Loyalty Points</option>
                                        <option value="coupon">Coupon Code</option>
                                        <option value="credit">Store Credit</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-sm font-medium">
                                        Reward Value {settings.referral_reward_type === 'loyalty_points' ? '(points)' : '(₹)'}
                                    </label>
                                    <Input type="number" min="0" step="1" value={settings.referral_reward_value}
                                        onChange={(e) => setSettings(s => ({ ...s, referral_reward_value: e.target.value }))} className="mt-1" />
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    The referrer receives this reward when a new user registers using their referral code.
                                </p>
                            </div>
                            <div className="flex justify-end gap-3 p-4 border-t">
                                <Button variant="outline" onClick={() => setShowSettings(false)}>Cancel</Button>
                                <Button onClick={saveSettings} disabled={savingSettings}>{savingSettings ? 'Saving...' : 'Save'}</Button>
                            </div>
                        </div>
                    </div>
                )
            }

            {/* Referral Transactions Drawer */}
            {
                txUser && (
                    <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
                        <div className="bg-background w-full max-w-lg h-full overflow-y-auto">
                            <div className="flex items-center justify-between p-4 border-b">
                                <div>
                                    <h2 className="font-semibold">Referrals by {txUser.user_name}</h2>
                                    <p className="text-xs text-muted-foreground">Code: {txUser.code}</p>
                                </div>
                                <button onClick={() => setTxUser(null)}><X className="h-5 w-5" /></button>
                            </div>
                            {txLoading ? (
                                <div className="p-8 text-center text-muted-foreground">Loading...</div>
                            ) : txData ? (
                                <div className="p-4 space-y-3">
                                    {txData.transactions.data.length === 0 && (
                                        <p className="text-center text-muted-foreground py-8">No referrals yet.</p>
                                    )}
                                    {txData.transactions.data.map((tx: any) => (
                                        <div key={tx.id} className="border rounded p-3 flex items-center justify-between">
                                            <div>
                                                <p className="font-medium text-sm">{tx.referred_name}</p>
                                                <p className="text-xs text-muted-foreground">{tx.referred_phone}</p>
                                                <Badge className={`${txStatusColor[tx.status] ?? 'bg-gray-100 text-gray-700'} border-0 text-xs mt-1`}>{tx.status}</Badge>
                                            </div>
                                            <div className="text-right">
                                                <p className="font-semibold text-green-600">{tx.reward_value} {rewardTypeLabel[tx.reward_type] ?? tx.reward_type}</p>
                                                <p className="text-xs text-muted-foreground">{new Date(tx.created_at).toLocaleDateString('en-IN')}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : null}
                        </div>
                    </div>
                )
            }
        </AppLayout >
    );
}
