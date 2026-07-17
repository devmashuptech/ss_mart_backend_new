import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Plus, Edit, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

interface SubscriptionPlan {
    id: number;
    name: string;
    duration_months: number;
    price: number;
    discount_percentage: number;
    description: string;
    is_active: boolean;
    sort_order: number;
    created_at: string;
    updated_at: string;
}

interface Props {
    plans: SubscriptionPlan[];
}

export default function Index({ plans }: Props) {
    const handleToggleStatus = (planId: number) => {
        if (confirm('Are you sure you want to toggle this plan status?')) {
            router.post(`/admin/subscription-plans/${planId}/toggle-status`);
        }
    };

    const handleDelete = (planId: number) => {
        if (confirm('Are you sure you want to delete this plan? This action cannot be undone.')) {
            router.delete(`/admin/subscription-plans/${planId}`);
        }
    };

    return (
        <AppLayout>
            <Head title="Subscription Plans" />

            <div className="py-12">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between items-center mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900">Subscription Plans</h2>
                            <p className="mt-1 text-sm text-gray-600">Manage subscription plans for your store</p>
                        </div>
                        <Link href="/admin/subscription-plans/create">
                            <Button>
                                <Plus className="mr-2 h-4 w-4" />
                                Create Plan
                            </Button>
                        </Link>
                    </div>

                    {plans.length === 0 ? (
                        <Card>
                            <CardContent className="flex flex-col items-center justify-center py-12">
                                <p className="text-gray-500 mb-4">No subscription plans found</p>
                                <Link href="/admin/subscription-plans/create">
                                    <Button>
                                        <Plus className="mr-2 h-4 w-4" />
                                        Create Your First Plan
                                    </Button>
                                </Link>
                            </CardContent>
                        </Card>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {plans.map((plan) => (
                                <Card key={plan.id} className={!plan.is_active ? 'opacity-60' : ''}>
                                    <CardHeader>
                                        <div className="flex justify-between items-start">
                                            <div>
                                                <CardTitle className="text-xl">{plan.name}</CardTitle>
                                                <CardDescription className="mt-1">
                                                    {plan.duration_months} {plan.duration_months === 1 ? 'month' : 'months'}
                                                </CardDescription>
                                            </div>
                                            <Badge variant={plan.is_active ? 'default' : 'secondary'}>
                                                {plan.is_active ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="mb-4">
                                            <div className="text-3xl font-bold text-gray-900">
                                                ₹{plan.price.toLocaleString('en-IN')}
                                            </div>
                                            {plan.discount_percentage > 0 && (
                                                <Badge variant="outline" className="mt-2">
                                                    {plan.discount_percentage}% OFF
                                                </Badge>
                                            )}
                                        </div>

                                        {plan.description && (
                                            <p className="text-sm text-gray-600 mb-4">{plan.description}</p>
                                        )}

                                        <div className="flex gap-2 mt-4">
                                            <Link href={`/admin/subscription-plans/${plan.id}/edit`} className="flex-1">
                                                <Button variant="outline" size="sm" className="w-full">
                                                    <Edit className="mr-2 h-4 w-4" />
                                                    Edit
                                                </Button>
                                            </Link>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleToggleStatus(plan.id)}
                                            >
                                                {plan.is_active ? (
                                                    <ToggleRight className="h-4 w-4" />
                                                ) : (
                                                    <ToggleLeft className="h-4 w-4" />
                                                )}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleDelete(plan.id)}
                                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
