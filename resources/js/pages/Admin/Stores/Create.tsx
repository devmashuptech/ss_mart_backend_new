import AppLayout from '@/layouts/app-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ArrowLeft, Store, User, Settings, CreditCard } from 'lucide-react';
import { useState } from 'react';
import type { BreadcrumbItem } from '@/types';

interface Plan {
    id: number;
    name: string;
    price: number;
    duration_months: number | null;
}

interface Props {
    plans: Plan[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Super Admin', href: '/admin/stores' },
    { title: 'Stores', href: '/admin/stores' },
    { title: 'Create', href: '/admin/stores/create' },
];

const TIMEZONES = [
    'Asia/Kolkata',
    'Asia/Dubai',
    'Asia/Singapore',
    'Asia/Tokyo',
    'Europe/London',
    'Europe/Paris',
    'America/New_York',
    'America/Chicago',
    'America/Los_Angeles',
    'UTC',
];

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD'];

export default function StoresCreate({ plans }: Props) {
    const [autoSlug, setAutoSlug] = useState(true);

    const { data, setData, post, processing, errors } = useForm<{
        // Store
        name: string;
        slug: string;
        tagline: string;
        phone: string;
        email: string;
        address: string;
        city: string;
        state: string;
        pincode: string;
        currency: string;
        timezone: string;
        language: string;
        razorpay_key_id: string;
        razorpay_key_secret: string;
        gstin: string;
        state_code: string;
        supply_type: string;
        instagram_url: string;
        facebook_url: string;
        youtube_url: string;
        whatsapp_number: string;
        min_order_amount: string;
        cod_limit: string;
        delivery_radius_km: string;
        // Admin user
        admin_name: string;
        admin_email: string;
        admin_phone: string;
        admin_password: string;
        admin_password_confirmation: string;
        // Subscription
        plan_id: string;
    }>({
        name: '',
        slug: '',
        tagline: '',
        phone: '',
        email: '',
        address: '',
        city: '',
        state: '',
        pincode: '',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        language: 'en',
        razorpay_key_id: '',
        razorpay_key_secret: '',
        gstin: '',
        state_code: '',
        supply_type: '',
        instagram_url: '',
        facebook_url: '',
        youtube_url: '',
        whatsapp_number: '',
        min_order_amount: '0',
        cod_limit: '0',
        delivery_radius_km: '0',
        admin_name: '',
        admin_email: '',
        admin_phone: '',
        admin_password: '',
        admin_password_confirmation: '',
        plan_id: '',
    });

    const generateSlug = (name: string) =>
        name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');

    const handleNameChange = (value: string) => {
        setData('name', value);
        if (autoSlug) {
            setData('slug', generateSlug(value));
        }
    };

    const handleSlugChange = (value: string) => {
        setAutoSlug(false);
        setData('slug', value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/admin/stores');
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Create Store — Super Admin" />

            <div className="space-y-6 p-6">
                {/* Header */}
                <div className="flex items-center gap-3">
                    <Link href="/admin/stores">
                        <Button variant="ghost" size="icon">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold">Create New Store</h1>
                        <p className="text-sm text-muted-foreground">
                            Set up a new tenant store with an admin user and optional subscription.
                        </p>
                    </div>
                </div>

                <form onSubmit={submit} className="space-y-6">
                    {/* Section 1: Store Details */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Store className="h-4 w-4 text-primary" />
                                <CardTitle>Store Details</CardTitle>
                            </div>
                            <CardDescription>Basic information about the store.</CardDescription>
                        </CardHeader>
                        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {/* Name */}
                            <div className="space-y-1">
                                <Label htmlFor="name">
                                    Store Name <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) => handleNameChange(e.target.value)}
                                    placeholder="e.g. My Awesome Store"
                                />
                                <InputError message={errors.name} />
                            </div>

                            {/* Slug */}
                            <div className="space-y-1">
                                <Label htmlFor="slug">
                                    Slug <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="slug"
                                    value={data.slug}
                                    onChange={(e) => handleSlugChange(e.target.value)}
                                    placeholder="my-awesome-store"
                                />
                                <p className="text-xs text-muted-foreground">
                                    Lowercase letters, numbers, and hyphens only. Auto-generated from name.
                                </p>
                                <InputError message={errors.slug} />
                            </div>

                            {/* Tagline */}
                            <div className="space-y-1 md:col-span-2">
                                <Label htmlFor="tagline">Tagline</Label>
                                <Input
                                    id="tagline"
                                    value={data.tagline}
                                    onChange={(e) => setData('tagline', e.target.value)}
                                    placeholder="e.g. Fresh goods delivered fast"
                                />
                                <InputError message={errors.tagline} />
                            </div>

                            {/* Phone */}
                            <div className="space-y-1">
                                <Label htmlFor="phone">
                                    Phone <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="phone"
                                    value={data.phone}
                                    onChange={(e) => setData('phone', e.target.value)}
                                    placeholder="+91 98765 43210"
                                />
                                <InputError message={errors.phone} />
                            </div>

                            {/* Email */}
                            <div className="space-y-1">
                                <Label htmlFor="email">
                                    Email <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="store@example.com"
                                />
                                <InputError message={errors.email} />
                            </div>

                            {/* Address */}
                            <div className="space-y-1 md:col-span-2">
                                <Label htmlFor="address">Address</Label>
                                <Input
                                    id="address"
                                    value={data.address}
                                    onChange={(e) => setData('address', e.target.value)}
                                    placeholder="Street address"
                                />
                                <InputError message={errors.address} />
                            </div>

                            {/* City */}
                            <div className="space-y-1">
                                <Label htmlFor="city">City</Label>
                                <Input
                                    id="city"
                                    value={data.city}
                                    onChange={(e) => setData('city', e.target.value)}
                                    placeholder="Mumbai"
                                />
                                <InputError message={errors.city} />
                            </div>

                            {/* State */}
                            <div className="space-y-1">
                                <Label htmlFor="state">State</Label>
                                <Input
                                    id="state"
                                    value={data.state}
                                    onChange={(e) => setData('state', e.target.value)}
                                    placeholder="Maharashtra"
                                />
                                <InputError message={errors.state} />
                            </div>

                            {/* Pincode */}
                            <div className="space-y-1">
                                <Label htmlFor="pincode">Pincode</Label>
                                <Input
                                    id="pincode"
                                    value={data.pincode}
                                    onChange={(e) => setData('pincode', e.target.value)}
                                    placeholder="400001"
                                />
                                <InputError message={errors.pincode} />
                            </div>

                            {/* WhatsApp Number */}
                            <div className="space-y-1">
                                <Label htmlFor="whatsapp_number">WhatsApp Number</Label>
                                <Input
                                    id="whatsapp_number"
                                    value={data.whatsapp_number}
                                    onChange={(e) => setData('whatsapp_number', e.target.value)}
                                    placeholder="919876543210"
                                />
                                <InputError message={errors.whatsapp_number} />
                            </div>

                            {/* Currency */}
                            <div className="space-y-1">
                                <Label>Currency</Label>
                                <Select value={data.currency} onValueChange={(v) => setData('currency', v)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {CURRENCIES.map((c) => (
                                            <SelectItem key={c} value={c}>
                                                {c}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.currency} />
                            </div>

                            {/* Timezone */}
                            <div className="space-y-1">
                                <Label>Timezone</Label>
                                <Select value={data.timezone} onValueChange={(v) => setData('timezone', v)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {TIMEZONES.map((tz) => (
                                            <SelectItem key={tz} value={tz}>
                                                {tz}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.timezone} />
                            </div>

                            {/* Min Order Amount */}
                            <div className="space-y-1">
                                <Label htmlFor="min_order_amount">Min Order Amount (₹)</Label>
                                <Input
                                    id="min_order_amount"
                                    type="number"
                                    min="0"
                                    value={data.min_order_amount}
                                    onChange={(e) => setData('min_order_amount', e.target.value)}
                                />
                                <InputError message={errors.min_order_amount} />
                            </div>

                            {/* COD Limit */}
                            <div className="space-y-1">
                                <Label htmlFor="cod_limit">COD Limit (₹)</Label>
                                <Input
                                    id="cod_limit"
                                    type="number"
                                    min="0"
                                    value={data.cod_limit}
                                    onChange={(e) => setData('cod_limit', e.target.value)}
                                />
                                <InputError message={errors.cod_limit} />
                            </div>

                            {/* Delivery Radius */}
                            <div className="space-y-1">
                                <Label htmlFor="delivery_radius_km">Delivery Radius (km)</Label>
                                <Input
                                    id="delivery_radius_km"
                                    type="number"
                                    min="0"
                                    value={data.delivery_radius_km}
                                    onChange={(e) => setData('delivery_radius_km', e.target.value)}
                                />
                                <InputError message={errors.delivery_radius_km} />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Section 2: GST / Tax */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Settings className="h-4 w-4 text-primary" />
                                <CardTitle>GST &amp; Tax Details</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <div className="space-y-1">
                                <Label htmlFor="gstin">GSTIN</Label>
                                <Input
                                    id="gstin"
                                    value={data.gstin}
                                    onChange={(e) => setData('gstin', e.target.value.toUpperCase())}
                                    placeholder="22AAAAA0000A1Z5"
                                    maxLength={15}
                                />
                                <InputError message={errors.gstin} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="state_code">State Code</Label>
                                <Input
                                    id="state_code"
                                    value={data.state_code}
                                    onChange={(e) => setData('state_code', e.target.value)}
                                    placeholder="27"
                                />
                                <InputError message={errors.state_code} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="supply_type">Supply Type</Label>
                                <Select value={data.supply_type} onValueChange={(v) => setData('supply_type', v)}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select…" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="B2B">B2B</SelectItem>
                                        <SelectItem value="B2C">B2C</SelectItem>
                                        <SelectItem value="B2BnB2C">B2B &amp; B2C</SelectItem>
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.supply_type} />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Section 3: Social & Payments */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <CreditCard className="h-4 w-4 text-primary" />
                                <CardTitle>Payments &amp; Social Links</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="space-y-1">
                                <Label htmlFor="razorpay_key_id">Razorpay Key ID</Label>
                                <Input
                                    id="razorpay_key_id"
                                    value={data.razorpay_key_id}
                                    onChange={(e) => setData('razorpay_key_id', e.target.value)}
                                    placeholder="rzp_live_..."
                                />
                                <InputError message={errors.razorpay_key_id} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="razorpay_key_secret">Razorpay Key Secret</Label>
                                <Input
                                    id="razorpay_key_secret"
                                    type="password"
                                    value={data.razorpay_key_secret}
                                    onChange={(e) => setData('razorpay_key_secret', e.target.value)}
                                    placeholder="••••••••••••••••"
                                />
                                <InputError message={errors.razorpay_key_secret} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="instagram_url">Instagram URL</Label>
                                <Input
                                    id="instagram_url"
                                    value={data.instagram_url}
                                    onChange={(e) => setData('instagram_url', e.target.value)}
                                    placeholder="https://instagram.com/yourstore"
                                />
                                <InputError message={errors.instagram_url} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="facebook_url">Facebook URL</Label>
                                <Input
                                    id="facebook_url"
                                    value={data.facebook_url}
                                    onChange={(e) => setData('facebook_url', e.target.value)}
                                    placeholder="https://facebook.com/yourstore"
                                />
                                <InputError message={errors.facebook_url} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="youtube_url">YouTube URL</Label>
                                <Input
                                    id="youtube_url"
                                    value={data.youtube_url}
                                    onChange={(e) => setData('youtube_url', e.target.value)}
                                    placeholder="https://youtube.com/@yourstore"
                                />
                                <InputError message={errors.youtube_url} />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Section 4: Admin User */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <User className="h-4 w-4 text-primary" />
                                <CardTitle>Admin User</CardTitle>
                            </div>
                            <CardDescription>
                                This user will be the admin account for the new store.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div className="space-y-1">
                                <Label htmlFor="admin_name">
                                    Full Name <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="admin_name"
                                    value={data.admin_name}
                                    onChange={(e) => setData('admin_name', e.target.value)}
                                    placeholder="Store Owner"
                                />
                                <InputError message={errors.admin_name} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="admin_phone">
                                    Phone <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="admin_phone"
                                    value={data.admin_phone}
                                    onChange={(e) => setData('admin_phone', e.target.value)}
                                    placeholder="9876543210"
                                />
                                <InputError message={errors.admin_phone} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="admin_email">
                                    Email <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="admin_email"
                                    type="email"
                                    value={data.admin_email}
                                    onChange={(e) => setData('admin_email', e.target.value)}
                                    placeholder="admin@example.com"
                                />
                                <InputError message={errors.admin_email} />
                            </div>
                            <div className="space-y-1">
                                {/* spacer on desktop */}
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="admin_password">
                                    Password <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="admin_password"
                                    type="password"
                                    value={data.admin_password}
                                    onChange={(e) => setData('admin_password', e.target.value)}
                                    placeholder="Min. 8 characters"
                                />
                                <InputError message={errors.admin_password} />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="admin_password_confirmation">
                                    Confirm Password <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="admin_password_confirmation"
                                    type="password"
                                    value={data.admin_password_confirmation}
                                    onChange={(e) => setData('admin_password_confirmation', e.target.value)}
                                    placeholder="Re-enter password"
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Section 5: Subscription */}
                    {plans.length > 0 && (
                        <Card>
                            <CardHeader>
                                <div className="flex items-center gap-2">
                                    <CreditCard className="h-4 w-4 text-primary" />
                                    <CardTitle>Subscription Plan</CardTitle>
                                </div>
                                <CardDescription>
                                    Optionally activate a subscription for this store immediately.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="max-w-sm space-y-1">
                                    <Label>Plan (optional)</Label>
                                    <Select
                                        value={data.plan_id}
                                        onValueChange={(v) => setData('plan_id', v === 'none' ? '' : v)}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="No subscription" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">No subscription for now</SelectItem>
                                            {plans.map((plan) => (
                                                <SelectItem key={plan.id} value={String(plan.id)}>
                                                    {plan.name} — ₹{plan.price}
                                                    {plan.duration_months
                                                        ? ` / ${plan.duration_months} mo`
                                                        : ' (lifetime)'}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.plan_id} />
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Submit */}
                    <div className="flex items-center gap-3">
                        <Button type="submit" disabled={processing}>
                            {processing ? 'Creating…' : 'Create Store'}
                        </Button>
                        <Link href="/admin/stores">
                            <Button type="button" variant="outline">
                                Cancel
                            </Button>
                        </Link>
                    </div>
                </form>
            </div>
        </AppLayout>
    );
}
