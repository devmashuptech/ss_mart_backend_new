import AppLayout from '@/layouts/app-layout';
import { Head, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Check, ShieldCheck, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { handleApiResponse, handleApiError } from '@/lib/toast';

interface SubscriptionPlan {
    id: number;
    name: string;
    duration_months: number;
    price: number;
    discount_percentage: number;
    description: string;
    is_active: boolean;
    sort_order: number;
}

interface CurrentSubscription {
    id: number;
    status: string;
    end_date: string | null;
    plan: { id: number; name: string } | null;
}

interface Props {
    plans: SubscriptionPlan[];
    subscription: CurrentSubscription | null;
    isSuperAdmin: boolean;
}

declare global {
    interface Window { Razorpay: any; }
}

export default function Renew({ plans, subscription, isSuperAdmin }: Props) {
    "use no memo";
    const [selectedPlan, setSelectedPlan] = useState<number | null>(null);
    const [processing, setProcessing] = useState(false);

    // Super-admin manual renewal state
    const [manualPlanId, setManualPlanId] = useState<string>(plans[0]?.id?.toString() ?? '');
    const [manualTxType, setManualTxType] = useState<string>('renewal');
    const [manualPaymentMethod, setManualPaymentMethod] = useState<string>('manual');
    const [manualNotes, setManualNotes] = useState<string>('');
    const [isManuallySaving, setIsManuallySaving] = useState(false);

    const handleRenew = async (planId: number) => {
        setSelectedPlan(planId);
        setProcessing(true);

        try {
            const response = await fetch('/admin/subscription/create-order', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ plan_id: planId, is_renewal: true }),
            });

            const orderData = await response.json();

            if (!orderData.success) {
                alert(orderData.message || 'Failed to create order');
                setProcessing(false);
                return;
            }

            const options = {
                key: orderData.razorpay_key,
                amount: orderData.amount,
                currency: 'INR',
                name: 'Your Store Name',
                description: `Renew ${orderData.plan_name}`,
                order_id: orderData.order_id,
                handler: async function (response: any) {
                    const verifyResponse = await fetch('/admin/subscription/verify-payment', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                        },
                        body: JSON.stringify({
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature,
                            plan_id: planId,
                        }),
                    });

                    const verifyData = await verifyResponse.json();

                    if (verifyData.success) {
                        router.visit('/admin/my-subscription', { method: 'get' });
                    } else {
                        alert('Payment verification failed. Please contact support.');
                        setProcessing(false);
                    }
                },
                prefill: {
                    name: orderData.user_name,
                    email: orderData.user_email,
                    contact: orderData.user_phone,
                },
                theme: { color: '#16a34a' },
                modal: {
                    ondismiss: function () {
                        setProcessing(false);
                        setSelectedPlan(null);
                    },
                },
            };

            const razorpay = new window.Razorpay(options);
            razorpay.open();
        } catch (error) {
            console.error('Error:', error);
            alert('An error occurred. Please try again.');
            setProcessing(false);
        }
    };

    const csrfToken = () =>
        document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

    const handleManualRenew = async () => {
        if (!subscription) return;
        if (!manualPlanId) return;

        setIsManuallySaving(true);
        try {
            const res = await fetch('/admin/subscription/manual-renew', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken() },
                body: JSON.stringify({
                    subscription_id: subscription.id,
                    plan_id: parseInt(manualPlanId, 10),
                    transaction_type: manualTxType,
                    payment_method: manualPaymentMethod || 'manual',
                    notes: manualNotes || undefined,
                }),
            });
            const data = await res.json();
            handleApiResponse(data);
            router.reload();
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsManuallySaving(false);
        }
    };

    const handleManualSubscribe = async () => {
        if (!manualPlanId) return;

        setIsManuallySaving(true);
        try {
            const res = await fetch('/admin/subscription/manual-subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': csrfToken() },
                body: JSON.stringify({
                    plan_id: parseInt(manualPlanId, 10),
                    transaction_type: manualTxType,
                    payment_method: manualPaymentMethod || 'manual',
                    notes: manualNotes || undefined,
                }),
            });
            const data = await res.json();
            handleApiResponse(data);
            router.reload();
        } catch (err) {
            handleApiError(err);
        } finally {
            setIsManuallySaving(false);
        }
    };

    const getOriginalPrice = (plan: SubscriptionPlan) => {
        if (plan.discount_percentage === 0) return null;
        return plan.price / (1 - plan.discount_percentage / 100);
    };

    return (
        <AppLayout>
            <Head title="Renew Subscription" />

            <div className="py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">

                    {/* ── Super-Admin Manual Panel ── */}
                    {isSuperAdmin && (
                        <Card className="border-2 border-amber-400 bg-amber-50/40 dark:bg-amber-950/20">
                            <CardHeader className="pb-3">
                                <CardTitle className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                                    <ShieldCheck className="w-5 h-5" />
                                    Super Admin — Manual Subscription
                                </CardTitle>
                                <CardDescription>
                                    Activate or renew the subscription without going through payment. Only visible to super admins.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {subscription && (
                                    <div className="mb-4 p-3 rounded-lg bg-muted text-sm space-y-1">
                                        <p><span className="font-medium">Current status:</span>{' '}
                                            <Badge variant={subscription.status === 'active' ? 'default' : 'destructive'}>
                                                {subscription.status}
                                            </Badge>
                                        </p>
                                        {subscription.plan && (
                                            <p><span className="font-medium">Plan:</span> {subscription.plan.name}</p>
                                        )}
                                        {subscription.end_date && (
                                            <p><span className="font-medium">Expires:</span> {subscription.end_date}</p>
                                        )}
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="space-y-1.5">
                                        <Label>Plan</Label>
                                        <Select value={manualPlanId} onValueChange={setManualPlanId}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select a plan" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {plans.map((p) => (
                                                    <SelectItem key={p.id} value={p.id.toString()}>
                                                        {p.name} — {p.duration_months}m — ₹{p.price.toLocaleString('en-IN')}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label>Transaction Type</Label>
                                        <Select value={manualTxType} onValueChange={setManualTxType}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="purchase">Purchase</SelectItem>
                                                <SelectItem value="renewal">Renewal</SelectItem>
                                                <SelectItem value="upgrade">Upgrade</SelectItem>
                                                <SelectItem value="refund">Refund</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label>Payment Method</Label>
                                        <Select value={manualPaymentMethod} onValueChange={setManualPaymentMethod}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="manual">Manual</SelectItem>
                                                <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                                                <SelectItem value="cash">Cash</SelectItem>
                                                <SelectItem value="upi">UPI</SelectItem>
                                                <SelectItem value="cheque">Cheque</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
                                        <Textarea
                                            value={manualNotes}
                                            onChange={(e) => setManualNotes(e.target.value)}
                                            placeholder="Reason, reference number, etc."
                                            rows={2}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap gap-3 mt-4">
                                    {subscription ? (
                                        <Button
                                            onClick={handleManualRenew}
                                            disabled={isManuallySaving || !manualPlanId}
                                            className="bg-amber-600 hover:bg-amber-700 text-white"
                                        >
                                            <ShieldCheck className="w-4 h-4 mr-2" />
                                            {isManuallySaving ? 'Renewing…' : 'Manually Renew'}
                                        </Button>
                                    ) : (
                                        <Button
                                            onClick={handleManualSubscribe}
                                            disabled={isManuallySaving || !manualPlanId}
                                            className="bg-amber-600 hover:bg-amber-700 text-white"
                                        >
                                            <ShieldCheck className="w-4 h-4 mr-2" />
                                            {isManuallySaving ? 'Activating…' : 'Manually Activate'}
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    <Alert className="border-blue-200 bg-blue-50">
                        <Smartphone className="h-5 w-5 text-blue-600" />
                        <AlertTitle className="text-blue-900 text-lg">Mobile App Required</AlertTitle>
                        <AlertDescription className="text-blue-700">
                            To renew your subscription, please use the mobile app. All subscription renewals are processed through the mobile application for a better and more convenient experience.
                        </AlertDescription>
                    </Alert>

                    <div className="text-center">
                        <h2 className="text-3xl font-bold text-gray-900 mb-4">Renew Your Subscription</h2>
                        <p className="text-lg text-gray-600">View plans below. Use the mobile app to renew.</p>
                    </div>

                    {plans.length === 0 ? (
                        <Card>
                            <CardContent className="flex flex-col items-center justify-center py-12">
                                <p className="text-gray-500 mb-4">No subscription plans available at the moment</p>
                                <p className="text-sm text-gray-400">Please contact support for assistance</p>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {plans.map((plan) => (
                                <Card
                                    key={plan.id}
                                    className={`relative ${plan.discount_percentage > 20 ? 'border-green-500 border-2' : ''}`}
                                >
                                    {plan.discount_percentage > 20 && (
                                        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                                            <Badge className="bg-green-600">Best Value</Badge>
                                        </div>
                                    )}
                                    <CardHeader>
                                        <CardTitle className="text-2xl">{plan.name}</CardTitle>
                                        <CardDescription>
                                            {plan.duration_months} {plan.duration_months === 1 ? 'month' : 'months'}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="mb-6">
                                            <div className="flex items-baseline">
                                                <span className="text-4xl font-bold text-gray-900">
                                                    ₹{plan.price.toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                            {plan.discount_percentage > 0 && (
                                                <div className="mt-2">
                                                    <span className="text-gray-500 line-through text-sm">
                                                        ₹{getOriginalPrice(plan)?.toLocaleString('en-IN')}
                                                    </span>
                                                    <Badge variant="outline" className="ml-2">
                                                        Save {plan.discount_percentage}%
                                                    </Badge>
                                                </div>
                                            )}
                                        </div>

                                        {plan.description && (
                                            <p className="text-sm text-gray-600 mb-6">{plan.description}</p>
                                        )}

                                        <div className="space-y-3 mb-6">
                                            <div className="flex items-center text-sm">
                                                <Check className="h-4 w-4 text-green-600 mr-2" />
                                                <span>Full admin panel access</span>
                                            </div>
                                            <div className="flex items-center text-sm">
                                                <Check className="h-4 w-4 text-green-600 mr-2" />
                                                <span>All features included</span>
                                            </div>
                                            <div className="flex items-center text-sm">
                                                <Check className="h-4 w-4 text-green-600 mr-2" />
                                                <span>Priority support</span>
                                            </div>
                                            <div className="flex items-center text-sm">
                                                <Check className="h-4 w-4 text-green-600 mr-2" />
                                                <span>Auto-renewal option</span>
                                            </div>
                                        </div>

                                        <Button className="w-full" disabled variant="secondary">
                                            <Smartphone className="mr-2 h-4 w-4" />
                                            Use Mobile App
                                        </Button>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}

                    <div className="text-center">
                        <p className="text-sm text-gray-500">
                            Need help?{' '}
                            <a href="https://mashuptech.in/contact" target="_blank" rel="noopener noreferrer" className="text-green-600 hover:text-green-700 font-medium">
                                Contact Support
                            </a>
                        </p>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
