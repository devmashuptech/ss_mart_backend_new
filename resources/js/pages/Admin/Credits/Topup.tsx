import AppLayout from '@/layouts/app-layout';
import { Head, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Coins, Minus, Plus, CreditCard, AlertCircle, Smartphone, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';

type PaymentMode = 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'neft_rtgs';

const today = new Date().toISOString().split('T')[0];

const defaultDetails: Record<PaymentMode, Record<string, string>> = {
    cash: { note: 'Cash payment' },
    upi: { transaction_id: '', upi_id: '' },
    bank_transfer: { bank_name: '', reference_number: '', transfer_date: today },
    cheque: { cheque_number: '', bank_name: '', cheque_date: today },
    neft_rtgs: { reference_number: '', bank_name: '', date: today },
};

const paymentModeLabels: Record<PaymentMode, string> = {
    cash: 'Cash',
    upi: 'UPI',
    bank_transfer: 'Bank Transfer',
    cheque: 'Cheque',
    neft_rtgs: 'NEFT / RTGS',
};

interface Props {
    balance: number;
    pricePerCredit: number;
    isSuperAdmin: boolean;
}

export default function Topup({ balance, pricePerCredit, isSuperAdmin }: Props) {
    const [credits, setCredits] = useState(100);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [paymentMode, setPaymentMode] = useState<PaymentMode>('cash');
    const [paymentDetails, setPaymentDetails] = useState<Record<string, string>>(defaultDetails.cash);

    const price = credits * pricePerCredit;

    const incrementCredits = () => setCredits((c) => c + 100);
    const decrementCredits = () => setCredits((c) => (c > 100 ? c - 100 : c));

    const handleModeChange = (mode: PaymentMode) => {
        setPaymentMode(mode);
        setPaymentDetails({ ...defaultDetails[mode] });
        setError('');
    };

    const updateDetail = (key: string, value: string) => {
        setPaymentDetails((prev) => ({ ...prev, [key]: value }));
    };

    const handleManualTopup = async () => {
        if (credits % 100 !== 0) {
            setError('Credits must be in multiples of 100');
            return;
        }

        if (paymentMode === 'upi' && !paymentDetails.transaction_id.trim()) {
            setError('UPI Transaction ID is required');
            return;
        }
        if (paymentMode === 'bank_transfer' && (!paymentDetails.bank_name.trim() || !paymentDetails.reference_number.trim())) {
            setError('Bank name and reference number are required');
            return;
        }
        if (paymentMode === 'cheque' && (!paymentDetails.cheque_number.trim() || !paymentDetails.bank_name.trim())) {
            setError('Cheque number and bank name are required');
            return;
        }
        if (paymentMode === 'neft_rtgs' && (!paymentDetails.reference_number.trim() || !paymentDetails.bank_name.trim())) {
            setError('Reference number and bank name are required');
            return;
        }

        setError('');
        setLoading(true);

        try {
            const response = await fetch('/admin/credits/manual-topup', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ credits, payment_mode: paymentMode, payment_details: paymentDetails }),
            });

            const data = await response.json();

            if (data.success) {
                setSuccess(data.message || `${credits} credits added successfully!`);
                setCredits(100);
                setPaymentMode('cash');
                setPaymentDetails({ ...defaultDetails.cash });
                setTimeout(() => router.visit('/admin/credits'), 1500);
            } else {
                setError(data.message || 'Failed to add credits');
            }
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Top-up Credits" />

            <div className="py-12">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
                    {!isSuperAdmin && (
                        <Alert className="mb-6 border-blue-200 bg-blue-50">
                            <Smartphone className="h-5 w-5 text-blue-600" />
                            <AlertTitle className="text-blue-900 text-lg">Mobile App Required</AlertTitle>
                            <AlertDescription className="text-blue-700">
                                To top-up credits, please use the mobile app. All credit purchases are processed through the mobile application for a better and more convenient experience.
                            </AlertDescription>
                        </Alert>
                    )}

                    <div className="mb-6">
                        <h2 className="text-2xl font-bold text-gray-900">Credit Top-up</h2>
                        <p className="mt-1 text-sm text-gray-600">
                            {isSuperAdmin
                                ? 'Manually add credits by selecting a payment mode and entering the payment details.'
                                : 'View your balance and pricing. Use the mobile app to purchase credits.'}
                        </p>
                    </div>

                    {error && (
                        <Alert className="mb-6 border-red-200 bg-red-50">
                            <AlertCircle className="h-4 w-4 text-red-600" />
                            <AlertDescription className="text-red-800">{error}</AlertDescription>
                        </Alert>
                    )}

                    {success && (
                        <Alert className="mb-6 border-green-200 bg-green-50">
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                            <AlertDescription className="text-green-800">{success}</AlertDescription>
                        </Alert>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Coins className="h-5 w-5 text-yellow-600" />
                                    Current Balance
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="text-3xl font-bold text-gray-900">{balance}</p>
                                <p className="text-sm text-gray-500">credits</p>
                            </CardContent>
                        </Card>

                        <Card className="md:col-span-2">
                            <CardHeader>
                                <CardTitle>Credit Pricing</CardTitle>
                                <CardDescription>1 credit = ₹{pricePerCredit}</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-3 gap-4 text-sm">
                                    <div>
                                        <p className="text-gray-500">OTP</p>
                                        <p className="font-medium">1 credit</p>
                                    </div>
                                    <div>
                                        <p className="text-gray-500">WhatsApp</p>
                                        <p className="font-medium">4 credits</p>
                                    </div>
                                    <div>
                                        <p className="text-gray-500">AI Image</p>
                                        <p className="font-medium">8 credits</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {isSuperAdmin ? (
                        <Card>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <CreditCard className="h-5 w-5" />
                                    Manual Top-up
                                </CardTitle>
                                <CardDescription>Add credits directly by recording the offline payment details</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">

                                {/* Credits selector */}
                                <div className="space-y-2">
                                    <Label htmlFor="credits">Number of Credits</Label>
                                    <div className="flex items-center gap-3">
                                        <Button type="button" variant="outline" size="icon" onClick={decrementCredits} disabled={credits <= 100 || loading}>
                                            <Minus className="h-4 w-4" />
                                        </Button>
                                        <Input
                                            id="credits"
                                            type="number"
                                            value={credits}
                                            onChange={(e) => {
                                                const val = parseInt(e.target.value);
                                                if (!isNaN(val) && val >= 100) setCredits(val);
                                            }}
                                            className="text-center text-lg font-semibold w-36"
                                            min={100}
                                            step={100}
                                            disabled={loading}
                                        />
                                        <Button type="button" variant="outline" size="icon" onClick={incrementCredits} disabled={loading}>
                                            <Plus className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <p className="text-xs text-gray-500">Must be in multiples of 100</p>
                                </div>

                                {/* Payment mode */}
                                <div className="space-y-2">
                                    <Label>Payment Mode</Label>
                                    <Select value={paymentMode} onValueChange={(v) => handleModeChange(v as PaymentMode)} disabled={loading}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select payment mode" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(Object.keys(paymentModeLabels) as PaymentMode[]).map((mode) => (
                                                <SelectItem key={mode} value={mode}>
                                                    {paymentModeLabels[mode]}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Dynamic fields per payment mode */}
                                {paymentMode === 'cash' && (
                                    <div className="space-y-2">
                                        <Label htmlFor="note">Note (optional)</Label>
                                        <Textarea
                                            id="note"
                                            value={paymentDetails.note}
                                            onChange={(e) => updateDetail('note', e.target.value)}
                                            placeholder="Cash payment"
                                            rows={2}
                                            disabled={loading}
                                        />
                                    </div>
                                )}

                                {paymentMode === 'upi' && (
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="transaction_id">UPI Transaction ID <span className="text-red-500">*</span></Label>
                                            <Input
                                                id="transaction_id"
                                                value={paymentDetails.transaction_id}
                                                onChange={(e) => updateDetail('transaction_id', e.target.value)}
                                                placeholder="e.g. 316745892345"
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="upi_id">Payer UPI ID (optional)</Label>
                                            <Input
                                                id="upi_id"
                                                value={paymentDetails.upi_id}
                                                onChange={(e) => updateDetail('upi_id', e.target.value)}
                                                placeholder="e.g. name@upi"
                                                disabled={loading}
                                            />
                                        </div>
                                    </div>
                                )}

                                {paymentMode === 'bank_transfer' && (
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="bank_name">Bank Name <span className="text-red-500">*</span></Label>
                                            <Input
                                                id="bank_name"
                                                value={paymentDetails.bank_name}
                                                onChange={(e) => updateDetail('bank_name', e.target.value)}
                                                placeholder="e.g. HDFC Bank"
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="reference_number">Reference / UTR Number <span className="text-red-500">*</span></Label>
                                            <Input
                                                id="reference_number"
                                                value={paymentDetails.reference_number}
                                                onChange={(e) => updateDetail('reference_number', e.target.value)}
                                                placeholder="e.g. HDFC0012345678"
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="transfer_date">Transfer Date</Label>
                                            <Input
                                                id="transfer_date"
                                                type="date"
                                                value={paymentDetails.transfer_date}
                                                onChange={(e) => updateDetail('transfer_date', e.target.value)}
                                                disabled={loading}
                                            />
                                        </div>
                                    </div>
                                )}

                                {paymentMode === 'cheque' && (
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="cheque_number">Cheque Number <span className="text-red-500">*</span></Label>
                                            <Input
                                                id="cheque_number"
                                                value={paymentDetails.cheque_number}
                                                onChange={(e) => updateDetail('cheque_number', e.target.value)}
                                                placeholder="e.g. 123456"
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="bank_name_cheque">Bank Name <span className="text-red-500">*</span></Label>
                                            <Input
                                                id="bank_name_cheque"
                                                value={paymentDetails.bank_name}
                                                onChange={(e) => updateDetail('bank_name', e.target.value)}
                                                placeholder="e.g. SBI"
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="cheque_date">Cheque Date</Label>
                                            <Input
                                                id="cheque_date"
                                                type="date"
                                                value={paymentDetails.cheque_date}
                                                onChange={(e) => updateDetail('cheque_date', e.target.value)}
                                                disabled={loading}
                                            />
                                        </div>
                                    </div>
                                )}

                                {paymentMode === 'neft_rtgs' && (
                                    <div className="space-y-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="reference_number_neft">Reference Number <span className="text-red-500">*</span></Label>
                                            <Input
                                                id="reference_number_neft"
                                                value={paymentDetails.reference_number}
                                                onChange={(e) => updateDetail('reference_number', e.target.value)}
                                                placeholder="e.g. N123456789012345"
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="bank_name_neft">Bank Name <span className="text-red-500">*</span></Label>
                                            <Input
                                                id="bank_name_neft"
                                                value={paymentDetails.bank_name}
                                                onChange={(e) => updateDetail('bank_name', e.target.value)}
                                                placeholder="e.g. Axis Bank"
                                                disabled={loading}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="date_neft">Transaction Date</Label>
                                            <Input
                                                id="date_neft"
                                                type="date"
                                                value={paymentDetails.date}
                                                onChange={(e) => updateDetail('date', e.target.value)}
                                                disabled={loading}
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Summary */}
                                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Credits:</span>
                                        <span className="font-medium">{credits}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Payment Mode:</span>
                                        <span className="font-medium">{paymentModeLabels[paymentMode]}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Price per credit:</span>
                                        <span className="font-medium">₹{pricePerCredit}</span>
                                    </div>
                                    <div className="border-t pt-2 flex justify-between">
                                        <span className="font-semibold text-gray-900">Total Amount:</span>
                                        <span className="text-xl font-bold text-gray-900">₹{price.toFixed(2)}</span>
                                    </div>
                                </div>

                                <Button onClick={handleManualTopup} disabled={loading} className="w-full" size="lg">
                                    <CreditCard className="mr-2 h-5 w-5" />
                                    {loading ? 'Adding Credits...' : `Add ${credits} Credits`}
                                </Button>
                            </CardContent>
                        </Card>
                    ) : (
                        <Card>
                            <CardHeader>
                                <CardTitle>Pricing Reference</CardTitle>
                                <CardDescription>Use the mobile app to purchase credits in multiples of 100</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Minimum Purchase:</span>
                                        <span className="font-medium">100 credits</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">Price per credit:</span>
                                        <span className="font-medium">₹{pricePerCredit}</span>
                                    </div>
                                    <div className="border-t pt-2 flex justify-between">
                                        <span className="font-semibold text-gray-900">100 Credits:</span>
                                        <span className="text-xl font-bold text-gray-900">₹{(100 * pricePerCredit).toFixed(2)}</span>
                                    </div>
                                </div>

                                <Button disabled={true} variant="secondary" className="w-full" size="lg">
                                    <Smartphone className="mr-2 h-5 w-5" />
                                    Use Mobile App to Purchase
                                </Button>

                                <p className="text-xs text-gray-500 text-center">
                                    Credits can be purchased in multiples of 100 via the mobile application
                                </p>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
