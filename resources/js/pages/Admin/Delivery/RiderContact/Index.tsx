import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Headphones, Mail, Phone, Save } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

interface ContactSettings {
    emails: string;
    phones: string;
    store_email: string;
    store_phone: string;
}

interface RiderContactProps {
    contact_settings: ContactSettings;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Rider Contact Us', href: '/admin/rider-contact' },
];

export default function RiderContactIndex({ contact_settings }: RiderContactProps) {
    const [emails, setEmails] = useState(contact_settings.emails ?? '');
    const [phones, setPhones] = useState(contact_settings.phones ?? '');
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const save = async () => {
        setSaving(true);
        setMessage(null);
        setError(null);
        try {
            const res = await axios.post('/admin/rider-contact', {
                emails,
                phones,
            });
            const saved = res.data?.contact_settings;
            if (saved) {
                setEmails(saved.emails ?? '');
                setPhones(saved.phones ?? '');
            }
            setMessage(res.data?.message ?? 'Contact details saved.');
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };
            const validation = err.response?.data?.errors;
            if (validation) {
                const first = Object.values(validation).flat()[0];
                setError(first ?? 'Please check the contact details and try again.');
            } else {
                setError(err.response?.data?.message ?? 'Could not save contact details.');
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Rider Contact Us" />
            <div className="flex flex-col gap-6 p-4">
                <div className="flex items-center gap-3">
                    <Headphones className="h-8 w-8 text-emerald-700" />
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Rider Contact Us</h1>
                        <p className="text-sm text-muted-foreground">
                            Contact details shown in the Delivery Daddy rider app only. The customer storefront is not affected.
                        </p>
                    </div>
                </div>

                {message && (
                    <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
                        {message}
                    </div>
                )}
                {error && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        {error}
                    </div>
                )}

                <Card>
                    <CardHeader>
                        <CardTitle>Rider app support contacts</CardTitle>
                        <CardDescription>
                            Enter comma-separated email addresses and phone numbers. Leave both fields empty to use the store email and phone from Settings.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                        <div className="space-y-2">
                            <Label htmlFor="rider-contact-emails" className="flex items-center gap-2">
                                <Mail className="h-4 w-4" />
                                Support emails
                            </Label>
                            <Input
                                id="rider-contact-emails"
                                value={emails}
                                onChange={(e) => setEmails(e.target.value)}
                                placeholder="support@store.com, payouts@store.com"
                            />
                            <p className="text-xs text-muted-foreground">
                                Separate multiple emails with commas.
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="rider-contact-phones" className="flex items-center gap-2">
                                <Phone className="h-4 w-4" />
                                Support phone numbers
                            </Label>
                            <Input
                                id="rider-contact-phones"
                                value={phones}
                                onChange={(e) => setPhones(e.target.value)}
                                placeholder="+91 98765 43210, +91 91234 56789"
                            />
                            <p className="text-xs text-muted-foreground">
                                Separate multiple numbers with commas.
                            </p>
                        </div>

                        <div className="rounded-md border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
                            <p className="font-medium text-foreground">Store fallback (when fields above are empty)</p>
                            <p className="mt-1">Email: {contact_settings.store_email || '—'}</p>
                            <p>Phone: {contact_settings.store_phone || '—'}</p>
                        </div>

                        <Button type="button" onClick={save} disabled={saving}>
                            <Save className="mr-2 h-4 w-4" />
                            {saving ? 'Saving...' : 'Save contacts'}
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
