import AppLayout from '@/layouts/app-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft } from 'lucide-react';
import InputError from '@/components/input-error';
import { ModulesSelector } from './ModulesSelector';

interface SubscriptionPlan {
    id: number;
    name: string;
    duration_months: number;
    price: number;
    initial_credits: number;
    discount_percentage: number;
    description: string;
    is_active: boolean;
    sort_order: number;
    modules: string[] | null;
}

interface Props {
    plan: SubscriptionPlan;
}

export default function Edit({ plan }: Props) {
    const { data, setData, put, processing, errors } = useForm({
        name: plan.name,
        duration_months: plan.duration_months,
        price: plan.price.toString(),
        initial_credits: plan.initial_credits || 0,
        discount_percentage: plan.discount_percentage,
        description: plan.description || '',
        is_active: plan.is_active,
        sort_order: plan.sort_order || 0,
        modules: plan.modules ?? [] as string[],
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/admin/subscription-plans/${plan.id}`);
    };

    return (
        <AppLayout>
            <Head title={`Edit ${plan.name}`} />

            <div className="py-12">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="mb-6">
                        <Link href="/admin/subscription-plans">
                            <Button variant="ghost" size="sm">
                                <ArrowLeft className="mr-2 h-4 w-4" />
                                Back to Plans
                            </Button>
                        </Link>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Edit Subscription Plan</CardTitle>
                            <CardDescription>Update {plan.name} plan details</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={submit} className="space-y-6">
                                <div>
                                    <Label htmlFor="name">Plan Name *</Label>
                                    <Input
                                        id="name"
                                        type="text"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder="e.g., Monthly, Quarterly, Annual"
                                        required
                                    />
                                    <InputError message={errors.name} />
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <Label htmlFor="duration_months">Duration (Months) *</Label>
                                        <Input
                                            id="duration_months"
                                            type="number"
                                            min="1"
                                            value={data.duration_months}
                                            onChange={(e) => setData('duration_months', parseInt(e.target.value))}
                                            required
                                        />
                                        <InputError message={errors.duration_months} />
                                    </div>

                                    <div>
                                        <Label htmlFor="price">Price (₹) *</Label>
                                        <Input
                                            id="price"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={data.price}
                                            onChange={(e) => setData('price', e.target.value)}
                                            placeholder="999.00"
                                            required
                                        />
                                        <InputError message={errors.price} />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <Label htmlFor="initial_credits">Initial Credits</Label>
                                        <Input
                                            id="initial_credits"
                                            type="number"
                                            min="0"
                                            value={data.initial_credits}
                                            onChange={(e) => setData('initial_credits', parseInt(e.target.value) || 0)}
                                            placeholder="100"
                                        />
                                        <InputError message={errors.initial_credits} />
                                        <p className="text-xs text-gray-500 mt-1">Credits given when subscribing to this plan</p>
                                    </div>

                                    <div>
                                        <Label htmlFor="discount_percentage">Discount (%)</Label>
                                        <Input
                                            id="discount_percentage"
                                            type="number"
                                            min="0"
                                            max="100"
                                            step="0.01"
                                            value={data.discount_percentage}
                                            onChange={(e) => setData('discount_percentage', parseFloat(e.target.value) || 0)}
                                            placeholder="0"
                                        />
                                        <InputError message={errors.discount_percentage} />
                                    </div>
                                </div>

                                <div>
                                    <Label htmlFor="sort_order">Sort Order</Label>
                                    <Input
                                        id="sort_order"
                                        type="number"
                                        value={data.sort_order}
                                        onChange={(e) => setData('sort_order', parseInt(e.target.value) || 0)}
                                        placeholder="0"
                                    />
                                    <InputError message={errors.sort_order} />
                                </div>

                                <div>
                                    <Label htmlFor="description">Description</Label>
                                    <Textarea
                                        id="description"
                                        value={data.description}
                                        onChange={(e) => setData('description', e.target.value)}
                                        placeholder="Describe what makes this plan special..."
                                        rows={3}
                                    />
                                    <InputError message={errors.description} />
                                </div>

                                <div className="flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        id="is_active"
                                        checked={data.is_active}
                                        onChange={(e) => setData('is_active', e.target.checked)}
                                        className="rounded border-gray-300 text-green-600 shadow-sm focus:border-green-300 focus:ring focus:ring-green-200 focus:ring-opacity-50"
                                    />
                                    <Label htmlFor="is_active" className="cursor-pointer">
                                        Active (available for purchase)
                                    </Label>
                                </div>

                                <div>
                                    <Label className="text-base font-medium">Included Modules</Label>
                                    <p className="text-xs text-muted-foreground mb-3">Select which features are available to subscribers on this plan.</p>
                                    <ModulesSelector
                                        value={data.modules}
                                        onChange={(keys) => setData('modules', keys)}
                                    />
                                </div>

                                <div className="flex justify-end gap-4">
                                    <Link href="/admin/subscription-plans">
                                        <Button type="button" variant="outline">
                                            Cancel
                                        </Button>
                                    </Link>
                                    <Button type="submit" disabled={processing}>
                                        {processing ? 'Updating...' : 'Update Plan'}
                                    </Button>
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
