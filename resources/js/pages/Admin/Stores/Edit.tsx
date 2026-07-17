import AppLayout from '@/layouts/app-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import InputError from '@/components/input-error';
import { Switch } from '@/components/ui/switch';
import { ArrowLeft, Store } from 'lucide-react';
import type { BreadcrumbItem } from '@/types';

interface StoreData {
    id: number;
    name: string;
    slug: string;
    is_active: number;
}

interface Props {
    store: StoreData;
}

export default function StoresEdit({ store }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Super Admin', href: '/admin/stores' },
        { title: 'Stores', href: '/admin/stores' },
        { title: store.name, href: `/admin/stores/${store.id}/edit` },
    ];

    const { data, setData, put, processing, errors } = useForm({
        name: store.name,
        slug: store.slug,
        is_active: Boolean(store.is_active),
    });

    const generateSlug = (name: string) =>
        name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/admin/stores/${store.id}`);
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={`Edit ${store.name} — Super Admin`} />

            <div className="space-y-6 p-6">
                {/* Header */}
                <div className="flex items-center gap-3">
                    <Link href="/admin/stores">
                        <Button variant="ghost" size="icon">
                            <ArrowLeft className="h-4 w-4" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className="text-2xl font-bold">Edit Store</h1>
                        <p className="text-sm text-muted-foreground">
                            Update basic information for{' '}
                            <span className="font-medium">{store.name}</span>
                        </p>
                    </div>
                </div>

                <form onSubmit={submit}>
                    <Card className="max-w-xl">
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <Store className="h-4 w-4 text-primary" />
                                <CardTitle>Store Details</CardTitle>
                            </div>
                            <CardDescription>
                                Changes are applied immediately.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {/* Name */}
                            <div className="space-y-1">
                                <Label htmlFor="name">
                                    Store Name <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    onChange={(e) => {
                                        setData('name', e.target.value);
                                    }}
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
                                    onChange={(e) =>
                                        setData('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
                                    }
                                />
                                <p className="text-xs text-muted-foreground">
                                    Changing the slug may break existing storefront URLs.
                                </p>
                                <InputError message={errors.slug} />
                            </div>

                            {/* Active toggle */}
                            <div className="flex items-center justify-between rounded-lg border p-4">
                                <div>
                                    <p className="font-medium">Store Active</p>
                                    <p className="text-sm text-muted-foreground">
                                        Inactive stores cannot be accessed by customers or staff.
                                    </p>
                                </div>
                                <Switch
                                    checked={data.is_active}
                                    onCheckedChange={(v) => setData('is_active', v)}
                                />
                            </div>

                            <div className="flex items-center gap-3 pt-2">
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Saving…' : 'Save Changes'}
                                </Button>
                                <Link href="/admin/stores">
                                    <Button type="button" variant="outline">
                                        Cancel
                                    </Button>
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                </form>
            </div>
        </AppLayout>
    );
}
