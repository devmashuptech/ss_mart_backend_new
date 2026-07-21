import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Bell, Save, Settings as SettingsIcon, Smartphone } from 'lucide-react';
import { useState, FormEvent } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import StoreAddressMapPicker from '@/components/admin/settings/StoreAddressMapPicker';
import type { ParsedAddress } from '@/lib/google-maps-loader';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import {
    Dialog,
    DialogTrigger,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogClose,
} from '@/components/ui/dialog';

interface Props {
    settings: Record<string, string>;
    googleMapsApiKey: string;
}

export default function Index({ settings, googleMapsApiKey }: Props) {
    const [formData, setFormData] = useState({
        site_title: settings.site_title || '',
        app_name: settings.app_name || '',
        app_email: settings.app_email || '',
        app_phone: settings.app_phone || '',
        app_address: settings.app_address || '',
        app_city: settings.app_city || '',
        app_state: settings.app_state || '',
        app_pincode: settings.app_pincode || '',
        store_latitude: settings.store_latitude || '',
        store_longitude: settings.store_longitude || '',
        currency_symbol: settings.currency_symbol || '',
        tax_percentage: settings.tax_percentage || '',
        min_order_amount: settings.min_order_amount || '',
        max_order_amount: settings.max_order_amount || '0',
        min_qty_per_product: settings.min_qty_per_product || '1',
        max_qty_per_product: settings.max_qty_per_product || '0',
        delivery_charge: settings.delivery_charge || '',
        free_delivery_above: settings.free_delivery_above || '',
        whatsapp_number: settings.whatsapp_number || '',
        order_prefix: settings.order_prefix || '',
        enable_cod: settings.enable_cod === '1',
        enable_online_payment: settings.enable_online_payment === '1',
        enable_wallet: settings.enable_wallet === '1',
        razorpay_key: settings.razorpay_key || '',
        razorpay_secret: '',
        enable_cashfree: settings.enable_cashfree === '1',
        cashfree_app_id: settings.cashfree_app_id || '',
        cashfree_secret_key: '',
        cashfree_mode: settings.cashfree_mode || 'production',
        enable_ccavenue: settings.enable_ccavenue === '1',
        ccavenue_merchant_id: settings.ccavenue_merchant_id || '',
        ccavenue_access_code: settings.ccavenue_access_code || '',
        ccavenue_working_key: '',
        ccavenue_mode: settings.ccavenue_mode || 'production',
        upi_id: settings.upi_id || '',
        ios_app_link: settings.ios_app_link || '',
        android_app_link: settings.android_app_link || '',
        gst_number: settings.gst_number || '',
        gst_registered_name: settings.gst_registered_name || '',
        google_analytics_id: settings.google_analytics_id || '',
    });

    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [logoPreview, setLogoPreview] = useState<string>(settings.app_logo || '');
    const [faviconFile, setFaviconFile] = useState<File | null>(null);
    const [faviconPreview, setFaviconPreview] = useState<string>(settings.favicon || '');
    const [isSaving, setIsSaving] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [showMigrationModal, setShowMigrationModal] = useState(false);
    const [migrationStatus, setMigrationStatus] = useState<string>('');
    const [isMigrating, setIsMigrating] = useState(false);

    // App Version state
    const [versionData, setVersionData] = useState({
        web_version: settings.web_version || '1.0.0',
        android_version: settings.android_version || '1.0.0',
        ios_version: settings.ios_version || '1.0.0',
        android_force_update: settings.android_force_update === '1',
        ios_force_update: settings.ios_force_update === '1',
    });
    const [isSavingVersion, setIsSavingVersion] = useState(false);

    // Notify state
    const [notifyTarget, setNotifyTarget] = useState<'all' | 'android' | 'ios' | 'web'>('all');
    const [notifyTitle, setNotifyTitle] = useState('App Update Available');
    const [notifyMessage, setNotifyMessage] = useState('A new version of the app is available. Please update to enjoy the latest features.');
    const [isNotifying, setIsNotifying] = useState(false);
    const [showNotifyDialog, setShowNotifyDialog] = useState(false);

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setLogoFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setLogoPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleFaviconChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setFaviconFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setFaviconPreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        const formDataToSend = new FormData();

        // Append all fields
        Object.entries(formData).forEach(([key, value]) => {
            if (key === 'enable_cod' || key === 'enable_online_payment' || key === 'enable_wallet' || key === 'enable_cashfree' || key === 'enable_ccavenue') {
                formDataToSend.append(key, value ? '1' : '0');
            } else {
                formDataToSend.append(key, value.toString());
            }
        });

        // Append logo file if selected
        if (logoFile) {
            formDataToSend.append('app_logo', logoFile);
        }

        // Append favicon file if selected
        if (faviconFile) {
            formDataToSend.append('favicon', faviconFile);
        }

        try {
            const response = await axios.post('/admin/settings', formDataToSend, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
            });

            handleApiResponse(response);

            if (response.data.type === 'success') {
                // Update logo preview if new logo was uploaded
                if (logoFile && response.data.data?.app_logo) {
                    setLogoPreview(response.data.data.app_logo);
                    setLogoFile(null);
                }

                // Update favicon preview if new favicon was uploaded
                if (faviconFile && response.data.data?.favicon) {
                    setFaviconPreview(response.data.data.favicon);
                    setFaviconFile(null);
                }

                router.reload({ preserveScroll: true });
            }
        } catch (error) {
            handleApiError(error);
        } finally {
            setIsSaving(false);
        }
    };

    const handleMigration = async () => {
        setIsMigrating(true);
        setMigrationStatus('Running migration...');
        try {
            const response = await axios.post('/admin/run-migration');
            setMigrationStatus(response.data.status || 'Migration completed!');
        } catch (error) {
            setMigrationStatus('Migration failed!');
        } finally {
            setIsMigrating(false);
        }
    };

    const handleSaveVersion = async () => {
        setIsSavingVersion(true);
        try {
            const response = await axios.post('/admin/settings/app-version', {
                web_version: versionData.web_version,
                android_version: versionData.android_version,
                ios_version: versionData.ios_version,
                android_force_update: versionData.android_force_update ? 1 : 0,
                ios_force_update: versionData.ios_force_update ? 1 : 0,
            });
            handleApiResponse(response);
        } catch (error) {
            handleApiError(error);
        } finally {
            setIsSavingVersion(false);
        }
    };

    const handleNotifyUpdate = async () => {
        setIsNotifying(true);
        try {
            const response = await axios.post('/admin/settings/notify-update', {
                target: notifyTarget,
                title: notifyTitle,
                message: notifyMessage,
            });
            handleApiResponse(response);
            setShowNotifyDialog(false);
        } catch (error) {
            handleApiError(error);
        } finally {
            setIsNotifying(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Settings" />

            <div className="space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg">
                            <SettingsIcon className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
                            <p className="text-muted-foreground">Manage your application settings</p>
                        </div>
                    </div>
                    <Button
                        variant="outline"
                        onClick={() => setShowConfirm(true)}
                    >
                        Run Migration
                    </Button>
                </div>

                {/* Migration Confirmation Dialog */}
                <Dialog open={showConfirm} onOpenChange={setShowConfirm}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Confirm Migration</DialogTitle>
                            <DialogDescription>
                                Are you sure you want to run php artisan migrate? This will apply all pending migrations.
                            </DialogDescription>
                        </DialogHeader>
                        <DialogFooter>
                            <Button
                                variant="destructive"
                                onClick={() => {
                                    setShowConfirm(false);
                                    setShowMigrationModal(true);
                                    handleMigration();
                                }}
                                disabled={isMigrating}
                            >
                                Yes, Run Migration
                            </Button>
                            <DialogClose asChild>
                                <Button variant="outline">Cancel</Button>
                            </DialogClose>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                {/* Migration Status Modal */}
                <Dialog open={showMigrationModal} onOpenChange={setShowMigrationModal}>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Migration Status</DialogTitle>
                        </DialogHeader>
                        <div className="py-4">
                            <p>{migrationStatus}</p>
                        </div>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button variant="outline">Close</Button>
                            </DialogClose>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                <form onSubmit={handleSubmit}>
                    <div className="grid gap-6">
                        {/* General Settings */}
                        <Card>
                            <CardHeader>
                                <CardTitle>General Settings</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2 md:col-span-2">
                                        <Label htmlFor="site_title">Site Title *</Label>
                                        <Input
                                            id="site_title"
                                            value={formData.site_title}
                                            onChange={(e) => setFormData({ ...formData, site_title: e.target.value })}
                                            required
                                            placeholder="My Awesome Store"
                                        />
                                        <p className="text-sm text-muted-foreground">This will appear in browser tabs and search results</p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="app_name">App Name *</Label>
                                        <Input
                                            id="app_name"
                                            value={formData.app_name}
                                            onChange={(e) => setFormData({ ...formData, app_name: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="app_email">Email *</Label>
                                        <Input
                                            id="app_email"
                                            type="email"
                                            value={formData.app_email}
                                            onChange={(e) => setFormData({ ...formData, app_email: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="app_phone">Phone *</Label>
                                        <Input
                                            id="app_phone"
                                            value={formData.app_phone}
                                            onChange={(e) => setFormData({ ...formData, app_phone: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="whatsapp_number">WhatsApp Number *</Label>
                                        <Input
                                            id="whatsapp_number"
                                            value={formData.whatsapp_number}
                                            onChange={(e) => setFormData({ ...formData, whatsapp_number: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2 md:col-span-2">
                                        <Label htmlFor="app_address">Address *</Label>
                                        <Input
                                            id="app_address"
                                            value={formData.app_address}
                                            onChange={(e) => setFormData({ ...formData, app_address: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2 md:col-span-2">
                                        <Label>Store location on map</Label>
                                        <StoreAddressMapPicker
                                            apiKey={googleMapsApiKey}
                                            latitude={
                                                formData.store_latitude
                                                    ? parseFloat(formData.store_latitude)
                                                    : null
                                            }
                                            longitude={
                                                formData.store_longitude
                                                    ? parseFloat(formData.store_longitude)
                                                    : null
                                            }
                                            addressQuery={[
                                                formData.app_address,
                                                formData.app_city,
                                                formData.app_state,
                                                formData.app_pincode,
                                            ]
                                                .filter(Boolean)
                                                .join(', ')}
                                            onAddressChange={(data: ParsedAddress, options) => {
                                                setFormData((current) => ({
                                                    ...current,
                                                    ...(options?.updateAddressFields === false
                                                        ? {}
                                                        : {
                                                              app_address: data.address || current.app_address,
                                                              app_city: data.city || current.app_city,
                                                              app_state: data.state || current.app_state,
                                                              app_pincode: data.pincode || current.app_pincode,
                                                          }),
                                                    store_latitude: data.latitude.toString(),
                                                    store_longitude: data.longitude.toString(),
                                                }));
                                            }}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="app_city">City</Label>
                                        <Input
                                            id="app_city"
                                            value={formData.app_city}
                                            onChange={(e) => setFormData({ ...formData, app_city: e.target.value })}
                                            placeholder="e.g. Mumbai"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="app_state">State</Label>
                                        <Input
                                            id="app_state"
                                            value={formData.app_state}
                                            onChange={(e) => setFormData({ ...formData, app_state: e.target.value })}
                                            placeholder="e.g. Maharashtra"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="app_pincode">Pincode</Label>
                                        <Input
                                            id="app_pincode"
                                            value={formData.app_pincode}
                                            onChange={(e) => setFormData({ ...formData, app_pincode: e.target.value })}
                                            placeholder="e.g. 400001"
                                            maxLength={10}
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="gst_number">GSTIN (GST Number)</Label>
                                        <Input
                                            id="gst_number"
                                            value={formData.gst_number}
                                            onChange={(e) => setFormData({ ...formData, gst_number: e.target.value.toUpperCase() })}
                                            placeholder="e.g. 22AAAAA0000A1Z5"
                                            maxLength={15}
                                        />
                                        <p className="text-sm text-muted-foreground">Printed on all receipts. Leave blank to hide.</p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="gst_registered_name">GST Registered Name</Label>
                                        <Input
                                            id="gst_registered_name"
                                            value={formData.gst_registered_name}
                                            onChange={(e) => setFormData({ ...formData, gst_registered_name: e.target.value })}
                                            placeholder="Legal business name on GST"
                                        />
                                    </div>
                                </div>

                                {/* Logo Upload */}
                                <div className="space-y-2">
                                    <Label htmlFor="app_logo">App Logo</Label>
                                    <div className="flex items-center gap-4">
                                        {logoPreview && (
                                            <img
                                                src={logoPreview}
                                                alt="Logo preview"
                                                className="h-16 w-16 object-contain border rounded"
                                            />
                                        )}
                                        <Input
                                            id="app_logo"
                                            type="file"
                                            accept="image/*"
                                            onChange={handleLogoChange}
                                        />
                                    </div>
                                </div>

                                {/* Favicon Upload */}
                                <div className="space-y-2">
                                    <Label htmlFor="favicon">Favicon</Label>
                                    <div className="flex items-center gap-4">
                                        {faviconPreview && (
                                            <img
                                                src={faviconPreview}
                                                alt="Favicon preview"
                                                className="h-8 w-8 object-contain border rounded"
                                            />
                                        )}
                                        <Input
                                            id="favicon"
                                            type="file"
                                            accept="image/x-icon,image/png,image/svg+xml"
                                            onChange={handleFaviconChange}
                                        />
                                    </div>
                                    <p className="text-sm text-muted-foreground">Recommended: 32x32px or 16x16px (.ico, .png, or .svg)</p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Order Settings */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Order Settings</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="currency_symbol">Currency Symbol *</Label>
                                        <Input
                                            id="currency_symbol"
                                            value={formData.currency_symbol}
                                            onChange={(e) => setFormData({ ...formData, currency_symbol: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="order_prefix">Order Prefix *</Label>
                                        <Input
                                            id="order_prefix"
                                            value={formData.order_prefix}
                                            onChange={(e) => setFormData({ ...formData, order_prefix: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="tax_percentage">Tax Percentage (%)</Label>
                                        <Input
                                            id="tax_percentage"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            max="100"
                                            value={formData.tax_percentage}
                                            onChange={(e) => setFormData({ ...formData, tax_percentage: e.target.value })}
                                            disabled
                                        />
                                        <p className="text-xs text-amber-600">
                                            ⚠️ Deprecated — tax is now set per product. Edit each product to assign its GST slab.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="min_order_amount">Minimum Order Amount *</Label>
                                        <Input
                                            id="min_order_amount"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={formData.min_order_amount}
                                            onChange={(e) => setFormData({ ...formData, min_order_amount: e.target.value })}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="max_order_amount">Maximum Order Amount</Label>
                                        <Input
                                            id="max_order_amount"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={formData.max_order_amount}
                                            onChange={(e) => setFormData({ ...formData, max_order_amount: e.target.value })}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Set to <strong>0</strong> for no maximum order value limit.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="min_qty_per_product">Default Min Qty / Product</Label>
                                        <Input
                                            id="min_qty_per_product"
                                            type="number"
                                            step="1"
                                            min="1"
                                            value={formData.min_qty_per_product}
                                            onChange={(e) => setFormData({ ...formData, min_qty_per_product: e.target.value })}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Used when a product has no product-specific min quantity.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="max_qty_per_product">Default Max Qty / Product</Label>
                                        <Input
                                            id="max_qty_per_product"
                                            type="number"
                                            step="1"
                                            min="0"
                                            value={formData.max_qty_per_product}
                                            onChange={(e) => setFormData({ ...formData, max_qty_per_product: e.target.value })}
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Set to <strong>0</strong> for no default max. Overridden by product-specific max when set.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="delivery_charge">Delivery Charge (Legacy)</Label>
                                        <Input
                                            id="delivery_charge"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={formData.delivery_charge}
                                            onChange={(e) => setFormData({ ...formData, delivery_charge: e.target.value })}
                                            disabled
                                        />
                                        <p className="text-xs text-amber-600">
                                            ⚠️ Deprecated — delivery charges are now set per pincode/state in Delivery Zones settings.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="free_delivery_above">Free Delivery Above *</Label>
                                        <Input
                                            id="free_delivery_above"
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={formData.free_delivery_above}
                                            onChange={(e) => setFormData({ ...formData, free_delivery_above: e.target.value })}
                                            required
                                        />
                                        <p className="text-xs text-muted-foreground">
                                            Set to <strong>0</strong> to disable the free delivery threshold — delivery charges will always apply.
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Payment Settings */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Payment Settings</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">

                                {/* General toggles */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <label htmlFor="enable_cod" className="flex items-center gap-3 rounded-lg border px-4 py-3 cursor-pointer hover:bg-muted/40 transition-colors">
                                        <input
                                            type="checkbox"
                                            id="enable_cod"
                                            checked={formData.enable_cod}
                                            onChange={(e) => setFormData({ ...formData, enable_cod: e.target.checked })}
                                            className="h-4 w-4 accent-primary"
                                        />
                                        <span className="text-sm font-medium">Cash on Delivery</span>
                                    </label>
                                    <label htmlFor="enable_online_payment" className="flex items-center gap-3 rounded-lg border px-4 py-3 cursor-pointer hover:bg-muted/40 transition-colors">
                                        <input
                                            type="checkbox"
                                            id="enable_online_payment"
                                            checked={formData.enable_online_payment}
                                            onChange={(e) => setFormData({ ...formData, enable_online_payment: e.target.checked })}
                                            className="h-4 w-4 accent-primary"
                                        />
                                        <span className="text-sm font-medium">Online Payment (Razorpay)</span>
                                    </label>
                                    <label htmlFor="enable_wallet" className="flex items-center gap-3 rounded-lg border px-4 py-3 cursor-pointer hover:bg-muted/40 transition-colors">
                                        <input
                                            type="checkbox"
                                            id="enable_wallet"
                                            checked={formData.enable_wallet}
                                            onChange={(e) => setFormData({ ...formData, enable_wallet: e.target.checked })}
                                            className="h-4 w-4 accent-primary"
                                        />
                                        <span className="text-sm font-medium">Wallet Balance</span>
                                    </label>
                                </div>

                                {/* Razorpay */}
                                <div className="rounded-lg border p-4 space-y-4">
                                    <p className="text-sm font-semibold">Razorpay</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="razorpay_key">Key ID</Label>
                                            <Input
                                                id="razorpay_key"
                                                value={formData.razorpay_key}
                                                onChange={(e) => setFormData({ ...formData, razorpay_key: e.target.value })}
                                                placeholder="rzp_live_..."
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="razorpay_secret">Key Secret</Label>
                                            <Input
                                                id="razorpay_secret"
                                                type="password"
                                                value={formData.razorpay_secret}
                                                onChange={(e) => setFormData({ ...formData, razorpay_secret: e.target.value })}
                                                placeholder={settings.razorpay_secret_set === 'true' ? '••••••••  (already set — leave blank to keep)' : 'Enter Razorpay Secret'}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Cashfree */}
                                <div className="rounded-lg border p-4 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-semibold">Cashfree</p>
                                        <label htmlFor="enable_cashfree" className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                id="enable_cashfree"
                                                checked={formData.enable_cashfree}
                                                onChange={(e) => setFormData({ ...formData, enable_cashfree: e.target.checked })}
                                                className="h-4 w-4 accent-primary"
                                            />
                                            <span className="text-sm text-muted-foreground">Enable</span>
                                        </label>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="cashfree_mode">Mode</Label>
                                            <Select
                                                value={formData.cashfree_mode}
                                                onValueChange={(val) => setFormData({ ...formData, cashfree_mode: val })}
                                            >
                                                <SelectTrigger id="cashfree_mode">
                                                    <SelectValue placeholder="Select mode" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="production">Production</SelectItem>
                                                    <SelectItem value="sandbox">Sandbox (Test)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="cashfree_app_id">App ID</Label>
                                            <Input
                                                id="cashfree_app_id"
                                                value={formData.cashfree_app_id}
                                                onChange={(e) => setFormData({ ...formData, cashfree_app_id: e.target.value })}
                                                placeholder="Enter Cashfree App ID"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="cashfree_secret_key">Secret Key</Label>
                                            <Input
                                                id="cashfree_secret_key"
                                                type="password"
                                                value={formData.cashfree_secret_key}
                                                onChange={(e) => setFormData({ ...formData, cashfree_secret_key: e.target.value })}
                                                placeholder={settings.cashfree_secret_key_set === 'true' ? '••••••••  (already set — leave blank to keep)' : 'Enter Cashfree Secret Key'}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* CC Avenue */}
                                <div className="rounded-lg border p-4 space-y-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-semibold">CC Avenue</p>
                                        <label htmlFor="enable_ccavenue" className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                id="enable_ccavenue"
                                                checked={formData.enable_ccavenue}
                                                onChange={(e) => setFormData({ ...formData, enable_ccavenue: e.target.checked })}
                                                className="h-4 w-4 accent-primary"
                                            />
                                            <span className="text-sm text-muted-foreground">Enable</span>
                                        </label>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="ccavenue_mode">Mode</Label>
                                            <Select
                                                value={formData.ccavenue_mode}
                                                onValueChange={(val) => setFormData({ ...formData, ccavenue_mode: val })}
                                            >
                                                <SelectTrigger id="ccavenue_mode">
                                                    <SelectValue placeholder="Select mode" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="production">Production</SelectItem>
                                                    <SelectItem value="test">Test</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="ccavenue_merchant_id">Merchant ID</Label>
                                            <Input
                                                id="ccavenue_merchant_id"
                                                value={formData.ccavenue_merchant_id}
                                                onChange={(e) => setFormData({ ...formData, ccavenue_merchant_id: e.target.value })}
                                                placeholder="Enter Merchant ID"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="ccavenue_access_code">Access Code</Label>
                                            <Input
                                                id="ccavenue_access_code"
                                                value={formData.ccavenue_access_code}
                                                onChange={(e) => setFormData({ ...formData, ccavenue_access_code: e.target.value })}
                                                placeholder="Enter Access Code"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="ccavenue_working_key">Working Key <span className="text-xs text-muted-foreground font-normal">(AES Encryption Key)</span></Label>
                                        <Input
                                            id="ccavenue_working_key"
                                            type="password"
                                            value={formData.ccavenue_working_key}
                                            onChange={(e) => setFormData({ ...formData, ccavenue_working_key: e.target.value })}
                                            placeholder={settings.ccavenue_working_key_set === 'true' ? '••••••••  (already set — leave blank to keep)' : 'Enter Working Key'}
                                        />
                                    </div>
                                </div>

                                {/* UPI */}
                                <div className="space-y-2">
                                    <Label htmlFor="upi_id">UPI ID <span className="text-xs text-muted-foreground font-normal">(for POS QR Code)</span></Label>
                                    <Input
                                        id="upi_id"
                                        value={formData.upi_id}
                                        onChange={(e) => setFormData({ ...formData, upi_id: e.target.value })}
                                        placeholder="e.g. merchant@upi or 9876543210@paytm"
                                        className="max-w-sm"
                                    />
                                </div>

                            </CardContent>
                        </Card>

                        {/* Mobile App Links */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Mobile App Links</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="ios_app_link">iOS App Link (App Store)</Label>
                                        <Input
                                            id="ios_app_link"
                                            type="url"
                                            value={formData.ios_app_link}
                                            onChange={(e) => setFormData({ ...formData, ios_app_link: e.target.value })}
                                            placeholder="https://apps.apple.com/..."
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="android_app_link">Android App Link (Play Store)</Label>
                                        <Input
                                            id="android_app_link"
                                            type="url"
                                            value={formData.android_app_link}
                                            onChange={(e) => setFormData({ ...formData, android_app_link: e.target.value })}
                                            placeholder="https://play.google.com/store/apps/..."
                                        />
                                    </div>
                                </div>
                                <p className="text-sm text-muted-foreground">Leave blank to hide the download buttons in the website footer.</p>
                            </CardContent>
                        </Card>

                        {/* Analytics */}
                        <Card>
                            <CardHeader>
                                <CardTitle>Analytics</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="google_analytics_id">Google Analytics 4 Measurement ID</Label>
                                    <Input
                                        id="google_analytics_id"
                                        value={formData.google_analytics_id}
                                        onChange={(e) => setFormData({ ...formData, google_analytics_id: e.target.value })}
                                        placeholder="G-XXXXXXXXXX"
                                        maxLength={50}
                                    />
                                    <p className="text-sm text-muted-foreground">
                                        Create a GA4 property at{' '}
                                        <a href="https://analytics.google.com" target="_blank" rel="noopener noreferrer" className="underline">
                                            analytics.google.com
                                        </a>{' '}
                                        and paste your Measurement ID here. Leave blank to disable analytics.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Submit Button */}
                        <div className="flex justify-end">
                            <Button type="submit" disabled={isSaving}>
                                <Save className="mr-2 h-4 w-4" />
                                {isSaving ? 'Saving...' : 'Save Settings'}
                            </Button>
                        </div>
                    </div>
                </form>

                {/* App Version & Update Notifications */}
                <Card>
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <Smartphone className="h-5 w-5 text-primary" />
                            <CardTitle>App Version &amp; Update Notifications</CardTitle>
                        </div>
                        <p className="text-sm text-muted-foreground">
                            Manage current app versions and push update notifications to users by platform.
                        </p>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {/* Web Version */}
                            <div className="space-y-2">
                                <Label htmlFor="web_version">Web Version</Label>
                                <Input
                                    id="web_version"
                                    value={versionData.web_version}
                                    onChange={(e) => setVersionData({ ...versionData, web_version: e.target.value })}
                                    placeholder="1.0.0"
                                />
                            </div>

                            {/* Android Version */}
                            <div className="space-y-2">
                                <Label htmlFor="android_version">Android Version</Label>
                                <Input
                                    id="android_version"
                                    value={versionData.android_version}
                                    onChange={(e) => setVersionData({ ...versionData, android_version: e.target.value })}
                                    placeholder="1.0.0"
                                />
                                <div className="flex items-center gap-2 pt-1">
                                    <input
                                        type="checkbox"
                                        id="android_force_update"
                                        checked={versionData.android_force_update}
                                        onChange={(e) => setVersionData({ ...versionData, android_force_update: e.target.checked })}
                                        className="h-4 w-4"
                                    />
                                    <Label htmlFor="android_force_update" className="text-sm font-normal cursor-pointer">
                                        Force update (Android)
                                    </Label>
                                </div>
                            </div>

                            {/* iOS Version */}
                            <div className="space-y-2">
                                <Label htmlFor="ios_version">iOS Version</Label>
                                <Input
                                    id="ios_version"
                                    value={versionData.ios_version}
                                    onChange={(e) => setVersionData({ ...versionData, ios_version: e.target.value })}
                                    placeholder="1.0.0"
                                />
                                <div className="flex items-center gap-2 pt-1">
                                    <input
                                        type="checkbox"
                                        id="ios_force_update"
                                        checked={versionData.ios_force_update}
                                        onChange={(e) => setVersionData({ ...versionData, ios_force_update: e.target.checked })}
                                        className="h-4 w-4"
                                    />
                                    <Label htmlFor="ios_force_update" className="text-sm font-normal cursor-pointer">
                                        Force update (iOS)
                                    </Label>
                                </div>
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap gap-3 pt-2">
                            <Button onClick={handleSaveVersion} disabled={isSavingVersion}>
                                <Save className="mr-2 h-4 w-4" />
                                {isSavingVersion ? 'Saving...' : 'Save Versions'}
                            </Button>

                            <Dialog open={showNotifyDialog} onOpenChange={setShowNotifyDialog}>
                                <DialogTrigger asChild>
                                    <Button variant="outline">
                                        <Bell className="mr-2 h-4 w-4" />
                                        Notify Users
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="sm:max-w-md">
                                    <DialogHeader>
                                        <DialogTitle>Send Update Notification</DialogTitle>
                                        <DialogDescription>
                                            Push an update notification to users. Choose a platform or send to all devices.
                                        </DialogDescription>
                                    </DialogHeader>

                                    <div className="space-y-4 py-2">
                                        {/* Target platform */}
                                        <div className="space-y-2">
                                            <Label>Target Platform</Label>
                                            <Select
                                                value={notifyTarget}
                                                onValueChange={(v) => setNotifyTarget(v as typeof notifyTarget)}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="all">All Devices</SelectItem>
                                                    <SelectItem value="android">Android Only</SelectItem>
                                                    <SelectItem value="ios">iOS Only</SelectItem>
                                                    <SelectItem value="web">Web Only</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        {/* Notification Title */}
                                        <div className="space-y-2">
                                            <Label htmlFor="notify_title">Notification Title</Label>
                                            <Input
                                                id="notify_title"
                                                value={notifyTitle}
                                                onChange={(e) => setNotifyTitle(e.target.value)}
                                                placeholder="App Update Available"
                                            />
                                        </div>

                                        {/* Notification Message */}
                                        <div className="space-y-2">
                                            <Label htmlFor="notify_message">Message</Label>
                                            <textarea
                                                id="notify_message"
                                                value={notifyMessage}
                                                onChange={(e) => setNotifyMessage(e.target.value)}
                                                rows={3}
                                                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
                                                placeholder="A new version is available. Please update now."
                                            />
                                        </div>
                                    </div>

                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button variant="outline" disabled={isNotifying}>Cancel</Button>
                                        </DialogClose>
                                        <Button onClick={handleNotifyUpdate} disabled={isNotifying}>
                                            <Bell className="mr-2 h-4 w-4" />
                                            {isNotifying ? 'Sending...' : 'Send Notification'}
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
