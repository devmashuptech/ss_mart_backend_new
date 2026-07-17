import AppLayout from '@/layouts/app-layout';
import { Head, router, usePage } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, CreditCard, AlertCircle, Smartphone, Building2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { format } from 'date-fns';
import type { SharedData, SuperAdminStore } from '@/types';

interface SubscriptionPlan {
    id: number;
    name: string;
    duration_months: number | null;
    price: number;
    discount_percentage: number;
    description: string;
    is_active: boolean;
    sort_order: number;
    initial_credits: number;
}

interface CurrentSubscription {
    id: number;
    status: string;
    end_date: string | null;
    plan: { id: number; name: string } | null;
}

interface StoreInfo {
    id: number;
    name: string;
}

interface Props {
    plans: SubscriptionPlan[];
    isSuperAdmin?: boolean;
    targetStoreId?: number;
    storeInfo?: StoreInfo | null;
    currentSubscription?: CurrentSubscription | null;
}

declare global {
    interface Window {
        Razorpay: any;
    }
}

function getCsrf(): string {
    return document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
}

export default function Subscribe({
    plans,
    isSuperAdmin = false,
    targetStoreId,
    storeInfo,
    currentSubscription,
}: Props) {
    const [selectedPlan, setSelectedPlan] = useState<number | null>(null);
    const [processing, setProcessing] = useState(false);
    const { flash, superAdminStores } = usePage<SharedData>().props as any;
    const stores: SuperAdminStore[] = superAdminStores ?? [];

    // Super admin: manual subscription (no payment)
    const handleManualSubscribe = async (planId: number, planName: string) => {
        const action = currentSubscription ? 'extend' : 'subscribe';
        const storeName = storeInfo?.name ?? `Store #${targetStoreId}`;
        if (!confirm(`${action === 'extend' ? 'Extend / renew' : 'Subscribe'} "${storeName}" with plan "${planName}"?`)) return;

        setSelectedPlan(planId);
        setProcessing(true);

        try {
            const res = await fetch('/admin/subscription/manual-subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': getCsrf() },
                body: JSON.stringify({
                    plan_id: planId,
                    store_id: targetStoreId,
                    transaction_type: action === 'extend' ? 'renewal' : 'purchase',
                    payment_method: 'manual',
                    notes: `Manually ${action === 'extend' ? 'renewed' : 'assigned'} by Super Admin`,
                }),
            });

            const data = await res.json();

            if (data.type === 'success') {
                router.visit('/admin/subscriptions');
            } else {
                alert(data.message ?? 'Failed to assign plan. Please try again.');
                setProcessing(false);
                setSelectedPlan(null);
            }
        } catch {
            alert('An error occurred. Please try again.');
            setProcessing(false);
            setSelectedPlan(null);
        }
    };

    // Non-super-admin: Razorpay payment flow
    const handleSubscribe = async (planId: number) => {
        setSelectedPlan(planId);
        setProcessing(true);

        try {
            const res = await fetch('/admin/subscription/create-order', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': getCsrf() },
                body: JSON.stringify({ plan_id: planId }),
            });

            const orderData = await res.json();

            if (!orderData.success) {
                alert(orderData.message ?? 'Failed to create order');
                setProcessing(false);
                return;
            }

            const options = {
                key: orderData.razorpay_key,
                amount: orderData.amount,
                currency: 'INR',
                name: 'Your Store Name',
                description: orderData.plan_name,
                order_id: orderData.order_id,
                handler: async (response: any) => {
                    const verifyRes = await fetch('/admin/subscription/verify-payment', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'X-CSRF-TOKEN': getCsrf() },
                        body: JSON.stringify({
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature,
                            plan_id: planId,
                        }),
                    });

                    const verifyData = await verifyRes.json();

                    if (verifyData.success) {
                        router.visit('/admin/dashboard');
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
                    ondismiss: () => {
                        setProcessing(false);
                        setSelectedPlan(null);
                    },
                },
            };

            const razorpay = new window.Razorpay(options);
            razorpay.open();
        } catch {
            alert('An error occurred. Please try again.');
            setProcessing(false);
        }
    };

    const getOriginalPrice = (plan: SubscriptionPlan) => {
        if (!plan.discount_percentage) return null;
        return plan.price / (1 - plan.discount_percentage / 100);
    };

    const statusColor: Record<string, string> = {
        active: 'bg-green-100 text-green-800',
        trial: 'bg-blue-100 text-blue-800',
        expired: 'bg-red-100 text-red-800',
        cancelled: 'bg-gray-100 text-gray-800',
        suspended: 'bg-yellow-100 text-yellow-800',
    };

    return (
        <AppLayout>
            <Head title={isSuperAdmin ? 'Subscribe Store' : 'Subscribe'} />

            <div className="py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

                    {/* Super Admin: store selector + current subscription status */}
                    {isSuperAdmin && (
                        <div className="mb-8 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
                                <Building2 className="h-5 w-5 text-blue-600 shrink-0" />
                                <div className="flex-1">
                                    <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                                        Subscribing for store:
                                    </p>
                                    {stores.length > 0 ? (
                                        <Select
                                            value={String(targetStoreId)}
                                            onValueChange={(val) =>
                                                router.visit(`/admin/subscribe?store_id=${val}`)
                                            }
                                        >
                                            <SelectTrigger className="w-full sm:w-72 bg-white dark:bg-gray-900">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {stores.map((s) => (
                                                    <SelectItem key={s.id} value={String(s.id)}>
                                                        {s.name}
                                                        {s.is_active === 0 && (
                                                            <span className="ml-2 text-xs text-gray-400">(inactive)</span>
                                                        )}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    ) : (
                                        <p className="font-semibold text-blue-900 dark:text-blue-100">
                                            {storeInfo?.name ?? `Store #${targetStoreId}`}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {currentSubscription ? (
                                <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-950 dark:border-amber-800">
                                    <RefreshCw className="h-4 w-4 text-amber-600" />
                                    <AlertTitle className="text-amber-900 dark:text-amber-100">
                                        Existing Subscription &mdash; selecting a plan will extend it
                                    </AlertTitle>
                                    <AlertDescription className="text-amber-700 dark:text-amber-300">
                                        Plan:{' '}
                                        <strong>{currentSubscription.plan?.name ?? 'Trial'}</strong>
                                        {' \u00b7 '}Status:{' '}
                                        <Badge className={statusColor[currentSubscription.status] ?? ''}>
                                            {currentSubscription.status.toUpperCase()}
                                        </Badge>
                                        {currentSubscription.end_date && (
                                            <>
                                                {' \u00b7 '}Expires:{' '}
                                                <strong>
                                                    {format(new Date(currentSubscription.end_date), 'MMM dd, yyyy')}
                                                </strong>
                                            </>
                                        )}
                                    </AlertDescription>
                                </Alert>
                            ) : (
                                <Alert className="border-green-200 bg-green-50 dark:bg-green-950 dark:border-green-800">
                                    <CreditCard className="h-4 w-4 text-green-600" />
                                    <AlertTitle className="text-green-900 dark:text-green-100">
                                        No active subscription
                                    </AlertTitle>
                                    <AlertDescription className="text-green-700 dark:text-green-300">
                                        Select a plan below to subscribe this store.
                                    </AlertDescription>
                                </Alert>
                            )}
                        </div>
                    )}

                    {/* Non-super-admin notice */}
                    {!isSuperAdmin && (
                        <Alert className="mb-6 border-blue-200 bg-blue-50">
                            <Smartphone className="h-5 w-5 text-blue-600" />
                            <AlertTitle className="text-blue-900 text-lg">Mobile App Required</AlertTitle>
                            <AlertDescription className="text-blue-700">
                                To subscribe to a plan, please use the mobile app. All subscription
                                transactions are processed through the mobile application.
                            </AlertDescription>
                        </Alert>
                    )}

                    {flash?.error && (
                        <Alert variant="destructive" className="mb-6">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>Subscription Required</AlertTitle>
                            <AlertDescription>{flash.error}</AlertDescription>
                        </Alert>
                    )}

                    <div className="text-center mb-12">
                        <h2 className="text-3xl font-bold mb-4">
                            {isSuperAdmin
                                ? currentSubscription
                                    ? `Renew / Extend \u2014 ${storeInfo?.name ?? `Store #${targetStoreId}`}`
                                    : `Subscribe \u2014 ${storeInfo?.name ?? `Store #${targetStoreId}`}`
                                : 'Available Subscription Plans'}
                        </h2>
                        <p className="text-lg text-gray-600 dark:text-gray-400">
                            {isSuperAdmin
                                ? 'Choose a plan to assign. Duration adds on top of any remaining time.'
                                : 'View our plans below. Use the mobile app to subscribe.'}
                        </p>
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
                                            {plan.duration_months
                                                ? `${plan.duration_months} ${plan.duration_months === 1 ? 'month' : 'months'}`
                                                : 'Lifetime'}
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="mb-6">
                                            <div className="flex items-baseline">
                                                <span className="text-4xl font-bold">
                                                    &#x20B9;{plan.price.toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                            {plan.discount_percentage > 0 && (
                                                <div className="mt-2">
                                                    <span className="text-gray-500 line-through text-sm">
                                                        &#x20B9;{getOriginalPrice(plan)?.toLocaleString('en-IN')}
                                                    </span>
                                                    <Badge variant="outline" className="ml-2">
                                                        Save {plan.discount_percentage}%
                                                    </Badge>
                                                </div>
                                            )}
                                        </div>

                                        {plan.description && (
                                            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                                                {plan.description}
                                            </p>
                                        )}

                                        <div className="space-y-2 mb-6">
                                            <div className="flex items-center text-sm">
                                                <Check className="h-4 w-4 text-green-600 mr-2 shrink-0" />
                                                <span>Full admin panel access</span>
                                            </div>
                                            <div className="flex items-center text-sm">
                                                <Check className="h-4 w-4 text-green-600 mr-2 shrink-0" />
                                                <span>All features included</span>
                                            </div>
                                            {plan.initial_credits > 0 && (
                                                <div className="flex items-center text-sm">
                                                    <Check className="h-4 w-4 text-green-600 mr-2 shrink-0" />
                                                    <span>{plan.initial_credits} AI credits included</span>
                                                </div>
                                            )}
                                        </div>

                                        {isSuperAdmin ? (
                                            <Button
                                                className="w-full"
                                                disabled={processing}
                                                onClick={() => handleManualSubscribe(plan.id, plan.name)}
                                            >
                                                {processing && selectedPlan === plan.id ? (
                                                    'Processing...'
                                                ) : currentSubscription ? (
                                                    <>
                                                        <RefreshCw className="mr-2 h-4 w-4" />
                                                        Renew / Extend
                                                    </>
                                                ) : (
                                                    <>
                                                        <CreditCard className="mr-2 h-4 w-4" />
                                                        Assign Plan
                                                    </>
                                                )}
                                            </Button>
                                        ) : (
                                            <Button className="w-full" disabled variant="secondary">
                                                <Smartphone className="mr-2 h-4 w-4" />
                                                Use Mobile App
                                            </Button>
                                        )}
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}

                    {!isSuperAdmin && (
                        <div className="mt-12 text-center">
                            <p className="text-sm text-gray-500">
                                All plans include a 2-day free trial. Cancel anytime.
                            </p>
                            <p className="text-sm text-gray-500 mt-2">
                                Need help?{' '}
                                <a href="/contact" className="text-green-600 hover:text-green-700 font-medium">
                                    Contact Support
                                </a>
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
