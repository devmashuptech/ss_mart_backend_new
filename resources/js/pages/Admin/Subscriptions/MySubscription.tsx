import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Calendar, CreditCard, RefreshCw, AlertCircle, Plus, ShieldCheck } from 'lucide-react';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import { format } from 'date-fns';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useState } from 'react';
import { ModulesSelector } from './Plans/ModulesSelector';
import { ALL_MODULE_KEYS, MODULE_GROUPS, REQUIRED_MODULE_KEYS } from './Plans/module-list';

interface SubscriptionPlan {
    id: number;
    name: string;
    duration_months: number;
    price: number;
    initial_credits?: number;
    modules: string[];
}

interface Subscription {
    id: number;
    plan: SubscriptionPlan | null;
    start_date: string;
    end_date: string;
    status: 'trial' | 'active' | 'expired' | 'cancelled' | 'suspended';
    payment_method: string;
    amount_paid: number;
    auto_renew: boolean;
    days_remaining: number;
    is_in_grace_period: boolean;
}

interface Transaction {
    id: number;
    transaction_type: string;
    amount: number;
    payment_status: string;
    payment_method: string;
    created_at: string;
}

interface Props {
    subscription: Subscription | null;
    transactions: Transaction[];
    plans: SubscriptionPlan[];
    isSuperAdmin: boolean;
}

export default function MySubscription({ subscription, transactions, plans, isSuperAdmin }: Props) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [renewDialogOpen, setRenewDialogOpen] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [formData, setFormData] = useState({
        plan_id: '',
        transaction_type: 'purchase',
        payment_method: '',
        notes: '',
    });
    const [renewFormData, setRenewFormData] = useState({
        plan_id: '',
        transaction_type: 'renewal',
        payment_method: '',
        notes: '',
    });
    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active':
                return 'bg-green-100 text-green-800';
            case 'trial':
                return 'bg-blue-100 text-blue-800';
            case 'expired':
                return 'bg-red-100 text-red-800';
            case 'cancelled':
                return 'bg-gray-100 text-gray-800';
            case 'suspended':
                return 'bg-yellow-100 text-yellow-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    };

    const getDaysRemainingColor = (days: number) => {
        if (days > 7) return 'text-green-600';
        if (days > 3) return 'text-yellow-600';
        return 'text-red-600';
    };

    const handleManualSubscribe = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);

        try {
            const response = await axios.post('/admin/subscription/manual-subscribe', formData);
            handleApiResponse(response.data);
            setDialogOpen(false);
            setFormData({ plan_id: '', transaction_type: 'purchase', payment_method: '', notes: '' });
            // Reload the page to show updated subscription
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        } finally {
            setProcessing(false);
        }
    };

    const handleManualRenew = async (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);

        try {
            const response = await axios.post('/admin/subscription/manual-renew', {
                subscription_id: subscription?.id,
                ...renewFormData,
            });
            handleApiResponse(response.data);
            setRenewDialogOpen(false);
            setRenewFormData({ plan_id: '', transaction_type: 'renewal', payment_method: '', notes: '' });
            // Reload the page to show updated subscription
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        } finally {
            setProcessing(false);
        }
    };

    const selectedPlan = plans.find(p => p.id === parseInt(formData.plan_id));
    const selectedRenewPlan = plans.find(p => p.id === parseInt(renewFormData.plan_id));

    // Modules editing state (super admin)
    const [moduleKeys, setModuleKeys] = useState<string[]>(subscription?.plan?.modules ?? []);
    const [isSavingModules, setIsSavingModules] = useState(false);

    const handleSaveModules = async () => {
        if (!subscription?.plan) return;
        setIsSavingModules(true);
        try {
            const response = await axios.post('/admin/subscription/update-plan-modules', {
                plan_id: subscription.plan.id,
                modules: [...new Set([...REQUIRED_MODULE_KEYS, ...moduleKeys])],
            });
            handleApiResponse(response.data);
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsSavingModules(false);
        }
    };

    return (
        <AppLayout>
            <Head title="My Subscription" />

            <div className="py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="mb-6 flex justify-between items-center">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900">My Subscription</h2>
                            <p className="mt-1 text-sm text-gray-600">Manage your subscription and billing</p>
                        </div>
                        {isSuperAdmin && (
                            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                                <DialogTrigger asChild>
                                    <Button variant="outline">
                                        <Plus className="mr-2 h-4 w-4" />
                                        Add Subscription (Super Admin)
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-w-2xl">
                                    <form onSubmit={handleManualSubscribe}>
                                        <DialogHeader>
                                            <DialogTitle>Manually Add Subscription</DialogTitle>
                                            <DialogDescription>
                                                As a super admin, you can manually add or extend subscriptions for the app. This is useful when administrators have payment issues.
                                            </DialogDescription>
                                        </DialogHeader>

                                        <div className="space-y-4 py-4">
                                            <div>
                                                <Label htmlFor="plan_id">Subscription Plan *</Label>
                                                <Select
                                                    value={formData.plan_id}
                                                    onValueChange={(value) => setFormData({ ...formData, plan_id: value })}
                                                    required
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select a plan" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {plans.map((plan) => (
                                                            <SelectItem key={plan.id} value={plan.id.toString()}>
                                                                {plan.name} - ₹{plan.price.toLocaleString('en-IN')}
                                                                {plan.duration_months ? ` (${plan.duration_months} months)` : ' (Lifetime)'}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            {selectedPlan && (
                                                <div className="bg-blue-50 p-4 rounded-md">
                                                    <h4 className="font-medium text-blue-900 mb-2">Plan Details:</h4>
                                                    <ul className="text-sm text-blue-700 space-y-1">
                                                        <li>• Price: ₹{selectedPlan.price.toLocaleString('en-IN')}</li>
                                                        <li>• Duration: {selectedPlan.duration_months ? `${selectedPlan.duration_months} months` : 'Lifetime'}</li>
                                                        {selectedPlan.initial_credits && (
                                                            <li>• Credits: {selectedPlan.initial_credits}</li>
                                                        )}
                                                    </ul>
                                                </div>
                                            )}

                                            <div>
                                                <Label htmlFor="transaction_type">Transaction Type *</Label>
                                                <Select
                                                    value={formData.transaction_type}
                                                    onValueChange={(value) => setFormData({ ...formData, transaction_type: value })}
                                                    required
                                                >
                                                    <SelectTrigger>
                                                        <SelectValue placeholder="Select transaction type" />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="purchase">Purchase</SelectItem>
                                                        <SelectItem value="renewal">Renewal</SelectItem>
                                                        <SelectItem value="upgrade">Upgrade</SelectItem>
                                                        <SelectItem value="refund">Refund</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div>
                                                <Label htmlFor="payment_method">Payment Method (Optional)</Label>
                                                <Input
                                                    id="payment_method"
                                                    value={formData.payment_method}
                                                    onChange={(e) => setFormData({ ...formData, payment_method: e.target.value })}
                                                    placeholder="e.g., Cash, Bank Transfer, Manual"
                                                />
                                            </div>

                                            <div>
                                                <Label htmlFor="notes">Notes (Optional)</Label>
                                                <Textarea
                                                    id="notes"
                                                    value={formData.notes}
                                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                                    placeholder="Reason for manual subscription, payment details, etc."
                                                    rows={3}
                                                />
                                            </div>

                                            <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
                                                <p className="text-sm text-yellow-700">
                                                    <strong>Note:</strong> This will immediately activate or extend the subscription without requiring payment verification.
                                                </p>
                                            </div>
                                        </div>

                                        <DialogFooter>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setDialogOpen(false)}
                                                disabled={processing}
                                            >
                                                Cancel
                                            </Button>
                                            <Button type="submit" disabled={processing || !formData.plan_id}>
                                                {processing ? 'Adding...' : 'Add Subscription'}
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        )}
                    </div>

                    {!subscription ? (
                        <Card>
                            <CardContent className="flex flex-col items-center justify-center py-12">
                                <AlertCircle className="h-12 w-12 text-gray-400 mb-4" />
                                <p className="text-gray-500 mb-4">No active subscription found</p>
                                <Link href="/admin/subscribe">
                                    <Button>
                                        <CreditCard className="mr-2 h-4 w-4" />
                                        Subscribe Now
                                    </Button>
                                </Link>
                            </CardContent>
                        </Card>
                    ) : (
                        <>
                            {subscription.is_in_grace_period && (
                                <div className="mb-6 bg-yellow-50 border-l-4 border-yellow-400 p-4">
                                    <div className="flex">
                                        <AlertCircle className="h-5 w-5 text-yellow-400 mr-3" />
                                        <div>
                                            <p className="text-sm text-yellow-700">
                                                Your subscription has expired but you're in the grace period.
                                                Please renew to continue accessing the admin panel.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                                <Card className="lg:col-span-2">
                                    <CardHeader>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <CardTitle className="text-2xl">
                                                    {subscription.plan ? subscription.plan.name : 'Trial'} Plan
                                                </CardTitle>
                                                <CardDescription>Current subscription details</CardDescription>
                                            </div>
                                            <Badge className={getStatusColor(subscription.status)}>
                                                {subscription.status.toUpperCase()}
                                            </Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <p className="text-sm text-gray-500">Start Date</p>
                                                <p className="font-medium flex items-center">
                                                    <Calendar className="mr-2 h-4 w-4 text-gray-400" />
                                                    {format(new Date(subscription.start_date), 'MMM dd, yyyy')}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-gray-500">End Date</p>
                                                <p className="font-medium flex items-center">
                                                    <Calendar className="mr-2 h-4 w-4 text-gray-400" />
                                                    {format(new Date(subscription.end_date), 'MMM dd, yyyy')}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <p className="text-sm text-gray-500">Days Remaining</p>
                                                <p className={`text-2xl font-bold ${getDaysRemainingColor(subscription.days_remaining)}`}>
                                                    {subscription.days_remaining} days
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-gray-500">Amount Paid</p>
                                                <p className="text-2xl font-bold text-gray-900">
                                                    ₹{subscription.amount_paid?.toLocaleString('en-IN') || '0'}
                                                </p>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="text-sm text-gray-500">Payment Method</p>
                                            <p className="font-medium capitalize">
                                                {subscription.payment_method || 'N/A'}
                                            </p>
                                        </div>

                                        <div>
                                            <p className="text-sm text-gray-500">Auto-Renewal</p>
                                            <Badge variant={subscription.auto_renew ? 'default' : 'outline'}>
                                                {subscription.auto_renew ? 'Enabled' : 'Disabled'}
                                            </Badge>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader>
                                        <CardTitle>Quick Actions</CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3">
                                        <Link href="/admin/subscription/renew" className="block">
                                            <Button className="w-full" variant="default">
                                                <RefreshCw className="mr-2 h-4 w-4" />
                                                Renew Subscription
                                            </Button>
                                        </Link>
                                        {isSuperAdmin && (
                                            <Dialog open={renewDialogOpen} onOpenChange={setRenewDialogOpen}>
                                                <DialogTrigger asChild>
                                                    <Button className="w-full" variant="outline">
                                                        <RefreshCw className="mr-2 h-4 w-4" />
                                                        Renew (Super Admin)
                                                    </Button>
                                                </DialogTrigger>
                                                <DialogContent className="max-w-2xl">
                                                    <form onSubmit={handleManualRenew}>
                                                        <DialogHeader>
                                                            <DialogTitle>Manually Renew Subscription</DialogTitle>
                                                            <DialogDescription>
                                                                Renew the current subscription with a selected plan. The duration will be added to the existing end date (or start from now if expired).
                                                            </DialogDescription>
                                                        </DialogHeader>

                                                        <div className="space-y-4 py-4">
                                                            <div>
                                                                <Label htmlFor="renew_plan_id">Subscription Plan *</Label>
                                                                <Select
                                                                    value={renewFormData.plan_id}
                                                                    onValueChange={(value) => setRenewFormData({ ...renewFormData, plan_id: value })}
                                                                    required
                                                                >
                                                                    <SelectTrigger>
                                                                        <SelectValue placeholder="Select a plan" />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        {plans.map((plan) => (
                                                                            <SelectItem key={plan.id} value={plan.id.toString()}>
                                                                                {plan.name} - ₹{plan.price.toLocaleString('en-IN')}
                                                                                {plan.duration_months ? ` (${plan.duration_months} months)` : ' (Lifetime)'}
                                                                            </SelectItem>
                                                                        ))}
                                                                    </SelectContent>
                                                                </Select>
                                                            </div>

                                                            {selectedRenewPlan && (
                                                                <div className="bg-blue-50 p-4 rounded-md">
                                                                    <h4 className="font-medium text-blue-900 mb-2">Plan Details:</h4>
                                                                    <ul className="text-sm text-blue-700 space-y-1">
                                                                        <li>• Price: ₹{selectedRenewPlan.price.toLocaleString('en-IN')}</li>
                                                                        <li>• Duration: {selectedRenewPlan.duration_months ? `${selectedRenewPlan.duration_months} months` : 'Lifetime'}</li>
                                                                        {selectedRenewPlan.initial_credits && (
                                                                            <li>• Credits: {selectedRenewPlan.initial_credits}</li>
                                                                        )}
                                                                        {subscription?.end_date && selectedRenewPlan.duration_months && (
                                                                            <li>• New End Date: {format(
                                                                                new Date(subscription.end_date).getTime() > Date.now()
                                                                                    ? new Date(new Date(subscription.end_date).setMonth(new Date(subscription.end_date).getMonth() + selectedRenewPlan.duration_months))
                                                                                    : new Date(new Date().setMonth(new Date().getMonth() + selectedRenewPlan.duration_months)),
                                                                                'MMM dd, yyyy'
                                                                            )}</li>
                                                                        )}
                                                                    </ul>
                                                                </div>
                                                            )}

                                                            <div>
                                                                <Label htmlFor="renew_transaction_type">Transaction Type *</Label>
                                                                <Select
                                                                    value={renewFormData.transaction_type}
                                                                    onValueChange={(value) => setRenewFormData({ ...renewFormData, transaction_type: value })}
                                                                    required
                                                                >
                                                                    <SelectTrigger>
                                                                        <SelectValue placeholder="Select transaction type" />
                                                                    </SelectTrigger>
                                                                    <SelectContent>
                                                                        <SelectItem value="purchase">Purchase</SelectItem>
                                                                        <SelectItem value="renewal">Renewal</SelectItem>
                                                                        <SelectItem value="upgrade">Upgrade</SelectItem>
                                                                        <SelectItem value="refund">Refund</SelectItem>
                                                                    </SelectContent>
                                                                </Select>
                                                            </div>

                                                            <div>
                                                                <Label htmlFor="renew_payment_method">Payment Method (Optional)</Label>
                                                                <Input
                                                                    id="renew_payment_method"
                                                                    value={renewFormData.payment_method}
                                                                    onChange={(e) => setRenewFormData({ ...renewFormData, payment_method: e.target.value })}
                                                                    placeholder="e.g., Cash, Bank Transfer, Manual"
                                                                />
                                                            </div>

                                                            <div>
                                                                <Label htmlFor="renew_notes">Notes (Optional)</Label>
                                                                <Textarea
                                                                    id="renew_notes"
                                                                    value={renewFormData.notes}
                                                                    onChange={(e) => setRenewFormData({ ...renewFormData, notes: e.target.value })}
                                                                    placeholder="Reason for manual renewal, payment details, etc."
                                                                    rows={3}
                                                                />
                                                            </div>

                                                            <div className="bg-green-50 border-l-4 border-green-400 p-4">
                                                                <p className="text-sm text-green-700">
                                                                    <strong>Note:</strong> This will extend the subscription period and activate it immediately.
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <DialogFooter>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                onClick={() => setRenewDialogOpen(false)}
                                                                disabled={processing}
                                                            >
                                                                Cancel
                                                            </Button>
                                                            <Button type="submit" disabled={processing || !renewFormData.plan_id}>
                                                                {processing ? 'Renewing...' : 'Renew Subscription'}
                                                            </Button>
                                                        </DialogFooter>
                                                    </form>
                                                </DialogContent>
                                            </Dialog>
                                        )}
                                        <Link href="/admin/subscribe" className="block">
                                            <Button className="w-full" variant="outline">
                                                <CreditCard className="mr-2 h-4 w-4" />
                                                Upgrade Plan
                                            </Button>
                                        </Link>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* ── Modules Card ── */}
                            <Card className={isSuperAdmin ? 'border-2 border-amber-400' : ''}>
                                <CardHeader className="pb-3">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className="flex items-center gap-2">
                                                {isSuperAdmin && <ShieldCheck className="w-5 h-5 text-amber-600" />}
                                                Included Modules
                                            </CardTitle>
                                            <CardDescription>
                                                {isSuperAdmin
                                                    ? `Editing modules for the "${subscription.plan?.name}" plan`
                                                    : 'Features available in your current plan'}
                                            </CardDescription>
                                        </div>
                                        {isSuperAdmin && (
                                            <Button
                                                size="sm"
                                                onClick={handleSaveModules}
                                                disabled={isSavingModules}
                                                className="bg-amber-600 hover:bg-amber-700 text-white"
                                            >
                                                {isSavingModules ? 'Saving…' : 'Save Modules'}
                                            </Button>
                                        )}
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {isSuperAdmin ? (
                                        <>
                                            <ModulesSelector value={moduleKeys} onChange={setModuleKeys} />
                                            <Alert>
                                                <AlertCircle className="h-4 w-4" />
                                                <AlertTitle>Delivery Partner module</AlertTitle>
                                                <AlertDescription>
                                                    If you uncheck <strong>Delivery Partner (Rider App)</strong> and save,
                                                    Rider Delivery, Rider Details, custom delivery mode, live order tracking,
                                                    and the Delivery Daddy rider app are hidden or disabled for this store.
                                                </AlertDescription>
                                            </Alert>
                                        </>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                            {MODULE_GROUPS.map((group) => (
                                                <div key={group.group} className="rounded-lg border p-3 space-y-2">
                                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{group.group}</p>
                                                    <div className="space-y-1">
                                                        {group.items.map((item) => {
                                                            const enabled = ALL_MODULE_KEYS.length === 0 || (subscription.plan?.modules ?? []).includes(item.key);
                                                            return (
                                                                <div key={item.key} className="space-y-0.5">
                                                                    <div className="flex items-center gap-2 text-sm">
                                                                        <span className={`w-2 h-2 rounded-full ${enabled ? 'bg-green-500' : 'bg-gray-300'}`} />
                                                                        <span className={enabled ? '' : 'text-muted-foreground line-through'}>{item.label}</span>
                                                                    </div>
                                                                    {item.description && (
                                                                        <p className="pl-4 text-xs text-muted-foreground leading-snug">
                                                                            {item.description}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {transactions.length > 0 && (
                                <Card>
                                    <CardHeader>
                                        <CardTitle>Transaction History</CardTitle>
                                        <CardDescription>Your recent subscription payments</CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-4">
                                            {transactions.map((transaction) => (
                                                <div key={transaction.id} className="flex items-center justify-between border-b pb-4 last:border-0">
                                                    <div>
                                                        <p className="font-medium capitalize">{transaction.transaction_type}</p>
                                                        <p className="text-sm text-gray-500">
                                                            {format(new Date(transaction.created_at), 'MMM dd, yyyy HH:mm')}
                                                        </p>
                                                    </div>
                                                    <div className="text-right">
                                                        <p className="font-bold text-gray-900">
                                                            ₹{transaction.amount.toLocaleString('en-IN')}
                                                        </p>
                                                        <Badge
                                                            variant={transaction.payment_status === 'success' ? 'default' : 'outline'}
                                                            className="text-xs"
                                                        >
                                                            {transaction.payment_status}
                                                        </Badge>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            )}
                        </>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
