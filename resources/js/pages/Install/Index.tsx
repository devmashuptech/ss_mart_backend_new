"use no memo";
import { Head } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { CheckCircle, XCircle, Loader2, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import axios from 'axios';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import { ModulesSelector } from '@/pages/Admin/Subscriptions/Plans/ModulesSelector';
import { REQUIRED_MODULE_KEYS } from '@/pages/Admin/Subscriptions/Plans/module-list';

interface Requirement {
    name: string;
    met: boolean;
    current?: string;
    message?: string;
}

interface Props {
    requirements: Record<string, Requirement>;
}

export default function Install({ requirements }: Props) {
    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [superAdminCreated, setSuperAdminCreated] = useState(false);
    const [defaultCredentials, setDefaultCredentials] = useState({ email: '', password: '' });

    // Login form
    const [loginForm, setLoginForm] = useState({
        email: '',
        password: '',
    });

    // Settings form
    const [settingsForm, setSettingsForm] = useState({
        app_name: 'Retail Daddy',
        app_email: 'support@retaildaddy.com',
        app_phone: '+91 1234567890',
        app_address: '',
        app_city: '',
        app_state: '',
        app_pincode: '',
        currency_symbol: '₹',
        tax_percentage: '18',
        min_order_amount: '0',
        delivery_charge: '50',
        free_delivery_above: '500',
        whatsapp_number: '',
        order_prefix: 'ORD',
        cod_active: true,
        razorpay_active: false,
        razorpay_key: '',
        razorpay_secret: '',
    });

    const [seedResults, setSeedResults] = useState<any[]>([]);
    const [plans, setPlans] = useState<any[]>([]);
    const [selectedPlanType, setSelectedPlanType] = useState<'trial' | 'plan' | null>(null);
    const [moduleKeys, setModuleKeys] = useState<string[]>([]);
    const [adminData, setAdminData] = useState<any>(null);
    const [credentials, setCredentials] = useState<any>(null);

    // Admin form (non-super admin)
    const [adminForm, setAdminForm] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        password_confirmation: '',
    });

    const allRequirementsMet = Object.values(requirements).every(req => req.met);

    const handleStartInstallation = async () => {
        if (!allRequirementsMet) return;

        setLoading(true);
        try {
            const response = await axios.post('/install/super-admin-seeder');
            handleApiResponse(response.data);
            setSuperAdminCreated(true);
            if (response.data.data) {
                setDefaultCredentials(response.data.data);
            }
            setCurrentStep(2);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const response = await axios.post('/install/login', loginForm);
            handleApiResponse(response.data);

            // Fetch settings from database and populate the form
            const settingsResponse = await axios.get('/install/settings');
            if (settingsResponse.data.data) {
                setSettingsForm(settingsResponse.data.data);
            }

            setCurrentStep(3);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const response = await axios.post('/install/update-settings', settingsForm);
            handleApiResponse(response.data);
            setCurrentStep(4);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleRunSeeders = async () => {
        setLoading(true);
        try {
            const response = await axios.post('/install/seeders');
            handleApiResponse(response.data);
            setSeedResults(response.data.data || []);
            setCurrentStep(5);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleLoadPlans = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/install/plans');
            setPlans(response.data.data || []);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleSelectPlan = async (type: 'trial' | 'plan', planId?: number) => {
        setLoading(true);
        try {
            const response = await axios.post('/install/subscription', {
                type,
                plan_id: planId,
            });
            handleApiResponse(response.data);
            setSelectedPlanType(type);
            setCurrentStep(6);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleSaveModules = async () => {
        setLoading(true);
        try {
            await axios.post('/install/plan-modules', { modules: [...REQUIRED_MODULE_KEYS, ...moduleKeys] });
            setCurrentStep(7);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateAdmin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const response = await axios.post('/install/create-admin', adminForm);
            handleApiResponse(response.data);
            if (response.data.data) {
                setAdminData(response.data.data);
            }
            setCurrentStep(8);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    const handleComplete = async () => {
        setLoading(true);
        try {
            const response = await axios.post('/install/complete');
            handleApiResponse(response.data);
            setCredentials(response.data.data);
        } catch (error) {
            handleApiError(error);
        } finally {
            setLoading(false);
        }
    };

    // Load plans when reaching step 5
    if (currentStep === 5 && plans.length === 0 && !loading) {
        handleLoadPlans();
    }
    return (
        <>
            <Head title="Install Application" />

            <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center p-4">
                <div className="w-full max-w-4xl">
                    {/* Header */}
                    <div className="text-center mb-8">
                        <h1 className="text-4xl font-bold text-gray-900 mb-2">
                            Welcome to Retail Daddy
                        </h1>
                        <p className="text-gray-600">
                            Let's get your eCommerce platform ready in just a few steps
                        </p>
                    </div>

                    {/* Progress Steps */}
                    <div className="flex items-center justify-center mb-8 gap-2 overflow-x-auto pb-2">
                        {[1, 2, 3, 4, 5, 6, 7, 8].map((step) => (
                            <div key={step} className="flex items-center flex-shrink-0">
                                <div
                                    className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm ${currentStep >= step
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-gray-200 text-gray-600'
                                        }`}
                                >
                                    {step}
                                </div>
                                {step < 8 && (
                                    <div
                                        className={`w-12 h-1 ${currentStep > step ? 'bg-blue-600' : 'bg-gray-200'
                                            }`}
                                    />
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Step 1: Requirements Check */}
                    {currentStep === 1 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>System Requirements</CardTitle>
                                <CardDescription>
                                    Checking if your server meets all requirements
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-blue-900 mb-2">What happens next:</h3>
                                    <ul className="text-sm text-blue-800 space-y-1">
                                        <li>✓ Verify PHP version (&gt;= 8.2)</li>
                                        <li>✓ Check database connection</li>
                                        <li>✓ Verify storage directory permissions</li>
                                        <li>✓ Create super admin account (admin@retaildaddy.com)</li>
                                        <li>✓ Create default application settings</li>
                                    </ul>
                                </div>

                                {Object.entries(requirements).map(([key, req]) => (
                                    <div key={key} className="flex items-center justify-between p-3 border rounded-lg">
                                        <div>
                                            <p className="font-medium">{req.name}</p>
                                            {req.current && (
                                                <p className="text-sm text-gray-500">Current: {req.current}</p>
                                            )}
                                            {req.message && (
                                                <p className="text-sm text-gray-500">{req.message}</p>
                                            )}
                                        </div>
                                        {req.met ? (
                                            <CheckCircle className="h-6 w-6 text-green-600" />
                                        ) : (
                                            <XCircle className="h-6 w-6 text-red-600" />
                                        )}
                                    </div>
                                ))}

                                <Button
                                    onClick={handleStartInstallation}
                                    disabled={!allRequirementsMet || loading}
                                    className="w-full mt-6"
                                    size="lg"
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Creating Super Admin...
                                        </>
                                    ) : allRequirementsMet ? (
                                        <>
                                            Start Installation <ArrowRight className="ml-2 h-4 w-4" />
                                        </>
                                    ) : (
                                        'Fix Requirements First'
                                    )}
                                </Button>
                            </CardContent>
                        </Card>
                    )}

                    {/* Step 2: Super Admin Login */}
                    {currentStep === 2 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Super Admin Login</CardTitle>
                                <CardDescription>
                                    Login with the default super admin credentials to continue installation
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-green-900 mb-2">✓ Completed - Step 1:</h3>
                                    <ul className="text-sm text-green-800 space-y-1">
                                        <li>• System requirements verified</li>
                                        <li>• Super Admin account created</li>
                                        <li>• Default application settings seeded</li>
                                    </ul>
                                </div>

                                {defaultCredentials.email && (
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                                        <h3 className="font-semibold text-blue-900 mb-2">Default Credentials</h3>
                                        <div className="space-y-1 font-mono text-sm text-blue-800">
                                            <p><strong>Email:</strong> {defaultCredentials.email}</p>
                                            <p><strong>Password:</strong> {defaultCredentials.password}</p>
                                        </div>
                                        <p className="text-xs text-blue-700 mt-3">
                                            💡 You can change these credentials from the admin panel after installation
                                        </p>
                                    </div>
                                )}

                                <form onSubmit={handleLogin} className="space-y-4">
                                    <div>
                                        <Label htmlFor="login_email">Email Address</Label>
                                        <Input
                                            id="login_email"
                                            type="email"
                                            value={loginForm.email}
                                            onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                                            required
                                            disabled={loading}
                                            placeholder="admin@retaildaddy.com"
                                        />
                                    </div>

                                    <div>
                                        <Label htmlFor="login_password">Password</Label>
                                        <Input
                                            id="login_password"
                                            type="password"
                                            value={loginForm.password}
                                            onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                                            required
                                            disabled={loading}
                                            placeholder="Enter your password"
                                        />
                                    </div>

                                    <Button type="submit" disabled={loading} className="w-full" size="lg">
                                        {loading ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Authenticating...
                                            </>
                                        ) : (
                                            <>
                                                Login & Continue <ArrowRight className="ml-2 h-4 w-4" />
                                            </>
                                        )}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}

                    {/* Step 3: Application Settings */}
                    {currentStep === 3 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Application Settings</CardTitle>
                                <CardDescription>
                                    Configure your store settings
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="max-h-[600px] overflow-y-auto">
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-green-900 mb-2">✓ Completed - Step 2:</h3>
                                    <ul className="text-sm text-green-800 space-y-1">
                                        <li>• Super admin authentication verified</li>
                                        <li>• Default settings loaded from database</li>
                                    </ul>
                                </div>

                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-blue-900 mb-2">Review & Edit Settings:</h3>
                                    <p className="text-sm text-blue-800 mb-2">
                                        The form below is pre-filled with default settings. You can review and modify them as needed:
                                    </p>
                                    <ul className="text-sm text-blue-800 space-y-1">
                                        <li>• Application Information (Name, Email, Phone, Address)</li>
                                        <li>• Financial Settings (Currency, Tax)</li>
                                        <li>• Order Configuration (Min Amount, Prefix)</li>
                                        <li>• Delivery Settings (Charges, Free Delivery Threshold)</li>
                                        <li>• Payment Methods (COD, Razorpay)</li>
                                        <li>• Contact Information (WhatsApp)</li>
                                    </ul>
                                </div>

                                <form onSubmit={handleUpdateSettings} className="space-y-6">
                                    {/* Basic Info */}
                                    <div>
                                        <h3 className="font-semibold mb-3">Basic Information</h3>
                                        <div className="grid md:grid-cols-2 gap-4">
                                            <div>
                                                <Label htmlFor="app_name">Store Name *</Label>
                                                <Input
                                                    id="app_name"
                                                    value={settingsForm.app_name}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, app_name: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="app_email">Store Email *</Label>
                                                <Input
                                                    id="app_email"
                                                    type="email"
                                                    value={settingsForm.app_email}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, app_email: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="app_phone">Store Phone *</Label>
                                                <Input
                                                    id="app_phone"
                                                    value={settingsForm.app_phone}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, app_phone: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="whatsapp_number">WhatsApp Number</Label>
                                                <Input
                                                    id="whatsapp_number"
                                                    value={settingsForm.whatsapp_number}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp_number: e.target.value })}
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div className="md:col-span-2">
                                                <Label htmlFor="app_address">Store Address</Label>
                                                <Input
                                                    id="app_address"
                                                    value={settingsForm.app_address}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, app_address: e.target.value })}
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="app_city">City</Label>
                                                <Input
                                                    id="app_city"
                                                    value={settingsForm.app_city}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, app_city: e.target.value })}
                                                    placeholder="e.g. Mumbai"
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="app_state">State</Label>
                                                <Input
                                                    id="app_state"
                                                    value={settingsForm.app_state}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, app_state: e.target.value })}
                                                    placeholder="e.g. Maharashtra"
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="app_pincode">Pincode</Label>
                                                <Input
                                                    id="app_pincode"
                                                    value={settingsForm.app_pincode}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, app_pincode: e.target.value })}
                                                    placeholder="e.g. 400001"
                                                    maxLength={10}
                                                    disabled={loading}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Pricing & Delivery */}
                                    <div>
                                        <h3 className="font-semibold mb-3">Pricing & Delivery</h3>
                                        <div className="grid md:grid-cols-3 gap-4">
                                            <div>
                                                <Label htmlFor="currency_symbol">Currency Symbol *</Label>
                                                <Input
                                                    id="currency_symbol"
                                                    value={settingsForm.currency_symbol}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, currency_symbol: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="tax_percentage">Tax % *</Label>
                                                <Input
                                                    id="tax_percentage"
                                                    type="number"
                                                    step="0.01"
                                                    value={settingsForm.tax_percentage}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, tax_percentage: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="order_prefix">Order Prefix *</Label>
                                                <Input
                                                    id="order_prefix"
                                                    value={settingsForm.order_prefix}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, order_prefix: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="min_order_amount">Min Order Amount *</Label>
                                                <Input
                                                    id="min_order_amount"
                                                    type="number"
                                                    step="0.01"
                                                    value={settingsForm.min_order_amount}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, min_order_amount: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="delivery_charge">Delivery Charge *</Label>
                                                <Input
                                                    id="delivery_charge"
                                                    type="number"
                                                    step="0.01"
                                                    value={settingsForm.delivery_charge}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, delivery_charge: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="free_delivery_above">Free Delivery Above *</Label>
                                                <Input
                                                    id="free_delivery_above"
                                                    type="number"
                                                    step="0.01"
                                                    value={settingsForm.free_delivery_above}
                                                    onChange={(e) => setSettingsForm({ ...settingsForm, free_delivery_above: e.target.value })}
                                                    required
                                                    disabled={loading}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Payment Settings */}
                                    <div>
                                        <h3 className="font-semibold mb-3">Payment Methods</h3>
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between p-3 border rounded-lg">
                                                <div>
                                                    <Label htmlFor="cod_active" className="cursor-pointer">Cash on Delivery (COD)</Label>
                                                    <p className="text-sm text-gray-500">Allow customers to pay on delivery</p>
                                                </div>
                                                <Switch
                                                    id="cod_active"
                                                    checked={settingsForm.cod_active}
                                                    onCheckedChange={(checked) => setSettingsForm({ ...settingsForm, cod_active: checked })}
                                                    disabled={loading}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between p-3 border rounded-lg">
                                                <div>
                                                    <Label htmlFor="razorpay_active" className="cursor-pointer">Razorpay Online Payment</Label>
                                                    <p className="text-sm text-gray-500">Accept online payments via Razorpay</p>
                                                </div>
                                                <Switch
                                                    id="razorpay_active"
                                                    checked={settingsForm.razorpay_active}
                                                    onCheckedChange={(checked) => setSettingsForm({ ...settingsForm, razorpay_active: checked })}
                                                    disabled={loading}
                                                />
                                            </div>
                                            {settingsForm.razorpay_active && (
                                                <div className="grid md:grid-cols-2 gap-4 pl-4 border-l-2 border-blue-200">
                                                    <div>
                                                        <Label htmlFor="razorpay_key">Razorpay Key</Label>
                                                        <Input
                                                            id="razorpay_key"
                                                            value={settingsForm.razorpay_key}
                                                            onChange={(e) => setSettingsForm({ ...settingsForm, razorpay_key: e.target.value })}
                                                            disabled={loading}
                                                            placeholder="rzp_test_xxxxx"
                                                        />
                                                    </div>
                                                    <div>
                                                        <Label htmlFor="razorpay_secret">Razorpay Secret</Label>
                                                        <Input
                                                            id="razorpay_secret"
                                                            type="password"
                                                            value={settingsForm.razorpay_secret}
                                                            onChange={(e) => setSettingsForm({ ...settingsForm, razorpay_secret: e.target.value })}
                                                            disabled={loading}
                                                            placeholder="Enter secret key"
                                                        />
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <Button type="submit" disabled={loading} className="w-full sticky bottom-0 bg-white" size="lg">
                                        {loading ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Saving Settings...
                                            </>
                                        ) : (
                                            <>
                                                Save Settings <ArrowRight className="ml-2 h-4 w-4" />
                                            </>
                                        )}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}

                    {/* Step 4: Run Seeders */}
                    {currentStep === 4 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Initialize Database</CardTitle>
                                <CardDescription>
                                    Setting up initial data for your application
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-green-900 mb-2">✓ Completed - Step 3:</h3>
                                    <ul className="text-sm text-green-800 space-y-1">
                                        <li>• Application settings configured</li>
                                        <li>• Settings seeded to database</li>
                                    </ul>
                                </div>

                                {seedResults.length === 0 ? (
                                    <div className="space-y-4">
                                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                            <h3 className="font-semibold text-blue-900 mb-2">Database Seeding:</h3>
                                            <ul className="text-sm text-blue-800 space-y-1">
                                                <li>• Create test customer account</li>
                                                <li>• Initialize subscription plans</li>
                                                <li>• Setup web content (About, Privacy Policy, Terms, etc.)</li>
                                                <li>• Populate default categories and settings</li>
                                            </ul>
                                        </div>
                                        <div className="text-center py-4">
                                            <Button
                                                onClick={handleRunSeeders}
                                                disabled={loading}
                                                size="lg"
                                            >
                                                {loading ? (
                                                    <>
                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                        Running Seeders...
                                                    </>
                                                ) : (
                                                    <>
                                                        Initialize Database <ArrowRight className="ml-2 h-4 w-4" />
                                                    </>
                                                )}
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {seedResults.map((result, index) => (
                                            <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                                                <span>{result.name}</span>
                                                {result.status === 'completed' && (
                                                    <CheckCircle className="h-5 w-5 text-green-600" />
                                                )}
                                                {result.status === 'running' && (
                                                    <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {/* Step 5: Choose Subscription */}
                    {currentStep === 5 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Choose Your Subscription</CardTitle>
                                <CardDescription>
                                    Select a plan to get started or begin with a 2-day trial
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-green-900 mb-2">✓ Completed - Step 4:</h3>
                                    <ul className="text-sm text-green-800 space-y-1">
                                        <li>• Test customer created</li>
                                        <li>• Subscription plans initialized</li>
                                        <li>• Web content populated (7 pages)</li>
                                        <li>• Default settings configured</li>
                                    </ul>
                                </div>

                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-blue-900 mb-2">Choose Your Plan:</h3>
                                    <p className="text-sm text-blue-800">
                                        Select a subscription plan to start using the platform. You can upgrade or change plans later from the admin panel.
                                    </p>
                                </div>

                                <div className="grid md:grid-cols-2 gap-4 mb-6">
                                    {/* Trial Option */}
                                    <Card className="border-2 border-blue-200 hover:border-blue-400 cursor-pointer transition-colors"
                                        onClick={() => !loading && handleSelectPlan('trial')}>
                                        <CardHeader>
                                            <CardTitle className="text-blue-600">2-Day Free Trial</CardTitle>
                                            <CardDescription>Perfect to get started</CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            <ul className="space-y-2 text-sm">
                                                <li className="flex items-center">
                                                    <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                                                    2 days full access
                                                </li>
                                                <li className="flex items-center">
                                                    <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                                                    20 free credits
                                                </li>
                                                <li className="flex items-center">
                                                    <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                                                    No payment required
                                                </li>
                                            </ul>
                                            <Button className="w-full mt-4" disabled={loading}>
                                                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Start Trial'}
                                            </Button>
                                        </CardContent>
                                    </Card>

                                    {/* Paid Plans */}
                                    {plans.map((plan) => (
                                        <Card key={plan.id} className="border-2 hover:border-purple-400 cursor-pointer transition-colors"
                                            onClick={() => !loading && handleSelectPlan('plan', plan.id)}>
                                            <CardHeader>
                                                <CardTitle>{plan.name}</CardTitle>
                                                <CardDescription>
                                                    ₹{plan.price.toLocaleString('en-IN')} / {plan.duration_months} months
                                                </CardDescription>
                                            </CardHeader>
                                            <CardContent>
                                                <ul className="space-y-2 text-sm mb-4">
                                                    <li className="flex items-center">
                                                        <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                                                        {plan.initial_credits} credits included
                                                    </li>
                                                    {plan.features && plan.features.map((feature: string, idx: number) => (
                                                        <li key={idx} className="flex items-center">
                                                            <CheckCircle className="h-4 w-4 text-green-600 mr-2" />
                                                            {feature}
                                                        </li>
                                                    ))}
                                                </ul>
                                                <Button className="w-full" disabled={loading}>
                                                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Select Plan'}
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Step 6: Configure Modules */}
                    {currentStep === 6 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Configure Modules</CardTitle>
                                <CardDescription>
                                    Choose which features to enable for this installation
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-green-900 mb-2">✓ Completed - Step 5:</h3>
                                    <ul className="text-sm text-green-800 space-y-1">
                                        <li>• Subscription plan selected and activated</li>
                                        <li>• Credits allocated to account</li>
                                    </ul>
                                </div>

                                {selectedPlanType === 'trial' ? (
                                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
                                        <p className="text-sm text-amber-800">
                                            <strong>Trial mode:</strong> All modules are accessible during your trial. You can configure module restrictions from <strong>My Subscription</strong> after installation.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                                        <p className="text-sm text-blue-800">
                                            Select which optional features to enable. Required modules are always on and cannot be disabled.
                                        </p>
                                    </div>
                                )}

                                <div className="mb-6">
                                    <ModulesSelector value={moduleKeys} onChange={setModuleKeys} />
                                </div>

                                <Button onClick={handleSaveModules} disabled={loading} className="w-full" size="lg">
                                    {loading ? (
                                        <>
                                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            Save & Continue <ArrowRight className="ml-2 h-4 w-4" />
                                        </>
                                    )}
                                </Button>
                            </CardContent>
                        </Card>
                    )}

                    {/* Step 7: Create Admin User */}
                    {currentStep === 7 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Create Admin Account</CardTitle>
                                <CardDescription>
                                    Create a regular admin account for day-to-day operations
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-green-900 mb-2">✓ Completed - Step 6:</h3>
                                    <ul className="text-sm text-green-800 space-y-1">
                                        <li>• Module configuration saved</li>
                                    </ul>
                                </div>

                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-blue-900 mb-2">Creating Admin Account:</h3>
                                    <ul className="text-sm text-blue-800 space-y-1">
                                        <li>• This will be a regular admin (not super admin)</li>
                                        <li>• Can manage products, orders, and customers</li>
                                        <li>• Cannot access super admin features</li>
                                        <li>• You can create more admins later from the admin panel</li>
                                    </ul>
                                </div>

                                <form onSubmit={handleCreateAdmin} className="space-y-4">
                                    <div className="grid md:grid-cols-2 gap-4">
                                        <div>
                                            <Label htmlFor="admin_name">Full Name *</Label>
                                            <Input
                                                id="admin_name"
                                                value={adminForm.name}
                                                onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                                                required
                                                disabled={loading}
                                                placeholder="John Doe"
                                            />
                                        </div>
                                        <div>
                                            <Label htmlFor="admin_email">Email *</Label>
                                            <Input
                                                id="admin_email"
                                                type="email"
                                                value={adminForm.email}
                                                onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                                                required
                                                disabled={loading}
                                                placeholder="admin@example.com"
                                            />
                                        </div>
                                        <div>
                                            <Label htmlFor="admin_phone">Phone Number *</Label>
                                            <Input
                                                id="admin_phone"
                                                value={adminForm.phone}
                                                onChange={(e) => setAdminForm({ ...adminForm, phone: e.target.value })}
                                                required
                                                disabled={loading}
                                                placeholder="+91 9876543210"
                                            />
                                        </div>
                                        <div>
                                            <Label htmlFor="admin_password">Password *</Label>
                                            <Input
                                                id="admin_password"
                                                type="password"
                                                value={adminForm.password}
                                                onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                                                required
                                                minLength={8}
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="md:col-span-2">
                                            <Label htmlFor="admin_password_confirmation">Confirm Password *</Label>
                                            <Input
                                                id="admin_password_confirmation"
                                                type="password"
                                                value={adminForm.password_confirmation}
                                                onChange={(e) => setAdminForm({ ...adminForm, password_confirmation: e.target.value })}
                                                required
                                                minLength={8}
                                                disabled={loading}
                                            />
                                        </div>
                                    </div>

                                    <Button type="submit" disabled={loading} className="w-full" size="lg">
                                        {loading ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Creating Admin...
                                            </>
                                        ) : (
                                            <>
                                                Create Admin <ArrowRight className="ml-2 h-4 w-4" />
                                            </>
                                        )}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}

                    {/* Step 8: Complete */}
                    {currentStep === 8 && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Installation Complete! 🎉</CardTitle>
                                <CardDescription>
                                    Your application is ready to use
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                                    <h3 className="font-semibold text-green-900 mb-2">✓ Completed - Step 7:</h3>
                                    <ul className="text-sm text-green-800 space-y-1">
                                        <li>• Admin account created successfully</li>
                                        {adminData && <li>• Admin: {adminData.name} ({adminData.email})</li>}
                                    </ul>
                                </div>

                                {!credentials ? (
                                    <div className="space-y-4">
                                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                            <h3 className="font-semibold text-blue-900 mb-2">Finalizing Installation:</h3>
                                            <ul className="text-sm text-blue-800 space-y-1">
                                                <li>• Creating installation flag file</li>
                                                <li>• Activating middleware protection</li>
                                                <li>• Preparing admin dashboard</li>
                                            </ul>
                                        </div>
                                        <div className="text-center py-4">
                                            <Button onClick={handleComplete} disabled={loading} size="lg">
                                                {loading ? (
                                                    <>
                                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                        Finalizing...
                                                    </>
                                                ) : (
                                                    'Complete Installation'
                                                )}
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        <div className="bg-gradient-to-r from-green-50 to-blue-50 border-2 border-green-300 rounded-lg p-6">
                                            <h3 className="font-bold text-green-900 mb-3 text-lg">🎉 Installation Summary:</h3>
                                            <div className="grid md:grid-cols-2 gap-4 mb-4">
                                                <div>
                                                    <h4 className="font-semibold text-gray-800 mb-2">Completed Tasks:</h4>
                                                    <ul className="text-sm text-gray-700 space-y-1">
                                                        <li>✓ System requirements verified</li>
                                                        <li>✓ Super admin created</li>
                                                        <li>✓ Database migrations executed</li>
                                                        <li>✓ Application settings configured</li>
                                                        <li>✓ Initial data seeded</li>
                                                        <li>✓ Subscription activated</li>
                                                        <li>✓ Installation completed</li>
                                                    </ul>
                                                </div>
                                                <div>
                                                    <h4 className="font-semibold text-gray-800 mb-2">What's Ready:</h4>
                                                    <ul className="text-sm text-gray-700 space-y-1">
                                                        <li>• Admin Dashboard</li>
                                                        <li>• Product Management</li>
                                                        <li>• Order Processing</li>
                                                        <li>• Customer Accounts</li>
                                                        <li>• Payment Integration</li>
                                                        <li>• Web Content Pages</li>
                                                        <li>• Subscription System</li>
                                                    </ul>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                                            <h3 className="font-semibold text-green-900 mb-4">
                                                Your Admin Login Credentials
                                            </h3>

                                            <div className="space-y-4">
                                                <div>
                                                    <p className="text-sm font-semibold text-green-800 mb-2">Super Admin (Full Access):</p>
                                                    <div className="space-y-1 font-mono text-sm bg-white p-3 rounded border border-green-200">
                                                        <p><strong>Email:</strong> {credentials.super_admin?.email || 'admin@retaildaddy.com'}</p>
                                                        <p><strong>Password:</strong> {credentials.super_admin?.password || 'password'}</p>
                                                    </div>
                                                </div>

                                                {adminData && (
                                                    <div>
                                                        <p className="text-sm font-semibold text-green-800 mb-2">Regular Admin:</p>
                                                        <div className="space-y-1 font-mono text-sm bg-white p-3 rounded border border-green-200">
                                                            <p><strong>Name:</strong> {adminData.name}</p>
                                                            <p><strong>Email:</strong> {adminData.email}</p>
                                                            <p><strong>Password:</strong> {adminData.password}</p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            <p className="text-sm text-green-700 mt-4">
                                                ⚠️ Please save these credentials securely and change them after logging in
                                            </p>
                                        </div>

                                        <Button
                                            asChild
                                            size="lg"
                                            className="w-full"
                                        >
                                            <a href={credentials.login_url}>
                                                Go to Admin Login <ArrowRight className="ml-2 h-4 w-4" />
                                            </a>
                                        </Button>
                                    </div>
                                )
                                }
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </>
    );
}
