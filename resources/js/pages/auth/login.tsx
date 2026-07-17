import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import PhoneInput from '@/components/PhoneInput';
import CustomerAddressMapPicker from '@/components/customer/CustomerAddressMapPicker';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { ShoppingBag, Lock, Smartphone, ArrowRight, CheckCircle2, MessageSquare, Gift, ChevronDown, ChevronUp } from 'lucide-react';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';

const INDIA_STATES = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam',
    'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
    'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
    'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
    'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
    'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

type Step = 'phone' | 'otp' | 'registration';

type Props = {
    status?: string;
    canResetPassword: boolean;
    canRegister: boolean;
};

export default function Login({
    status,
    canResetPassword,
    canRegister,
}: Props) {
    const { settings, googleMapsApiKey } = usePage().props as {
        settings: Record<string, string>;
        googleMapsApiKey?: string;
    };
    const delivery_mode = settings?.delivery_mode ?? 'pincode';

    const [step, setStep] = useState<Step>('phone');
    const [phoneData, setPhoneData] = useState({
        phone: '',
        country_code: '+91',
    });
    const [otp, setOtp] = useState('');
    const [userExists, setUserExists] = useState(false);
    const [userName, setUserName] = useState('');
    const [isCheckingPhone, setIsCheckingPhone] = useState(false);
    const [isSendingOTP, setIsSendingOTP] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const [isRegistering, setIsRegistering] = useState(false);
    const [error, setError] = useState('');
    const [showReferralField, setShowReferralField] = useState(false);
    const [registrationData, setRegistrationData] = useState({
        name: '',
        email: '',
        full_address: '',
        city: '',
        state: '',
        pincode: '',
        landmark: '',
        address_type: 'home' as 'home' | 'work' | 'other',
        referral_code: '',
        latitude: null as number | null,
        longitude: null as number | null,
    });

    const registrationAddressQuery = useMemo(
        () =>
            [
                registrationData.full_address,
                registrationData.city,
                registrationData.state,
                registrationData.pincode,
            ]
                .filter(Boolean)
                .join(', '),
        [
            registrationData.full_address,
            registrationData.city,
            registrationData.state,
            registrationData.pincode,
        ],
    );

    // OTP input refs for PIN layout
    const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

    const handleOTPChange = (index: number, value: string) => {
        if (!/^\d*$/.test(value)) return; // Only allow digits

        const newOtp = otp.split('');
        newOtp[index] = value;
        const updatedOtp = newOtp.join('');
        setOtp(updatedOtp);
        setError('');

        // Auto-focus next input
        if (value && index < 5) {
            otpInputRefs.current[index + 1]?.focus();
        }
    };

    const handleOTPKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            // Move to previous input on backspace if current is empty
            otpInputRefs.current[index - 1]?.focus();
        }
    };

    const handleOTPPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        setOtp(pastedData.padEnd(6, ''));
        setError('');

        // Focus the last filled input or the first empty one
        const nextIndex = Math.min(pastedData.length, 5);
        otpInputRefs.current[nextIndex]?.focus();
    };

    const handlePhoneSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!phoneData.phone || phoneData.phone.length < 10) {
            setError('Please enter a valid 10-digit phone number');
            return;
        }

        setIsCheckingPhone(true);

        try {
            // Ensure country_code is a string
            const payload = {
                phone: String(phoneData.phone),
                country_code: String(phoneData.country_code),
            };

            // Check if phone exists
            const checkResponse = await axios.post('/checkout/check-phone', payload);
            setUserExists(checkResponse.data.exists);
            if (checkResponse.data.user) {
                setUserName(checkResponse.data.user.name);
            }

            // Send OTP
            setIsSendingOTP(true);
            const otpResponse = await axios.post('/checkout/send-otp', payload);
            handleApiResponse(otpResponse.data);
            setStep('otp');
        } catch (error: any) {
            setError(error.response?.data?.message || 'Failed to send OTP. Please try again.');
        } finally {
            setIsCheckingPhone(false);
            setIsSendingOTP(false);
        }
    };

    const handleOTPVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (otp.length !== 6) {
            setError('Please enter a valid 6-digit OTP');
            return;
        }

        setIsVerifying(true);

        try {
            const response = await axios.post('/checkout/verify-otp', {
                otp: String(otp),
                phone: String(phoneData.phone),
                country_code: String(phoneData.country_code),
            });

            handleApiResponse(response.data);

            // Check if user needs to complete registration
            if (response.data.needs_registration) {
                setStep('registration');
                setIsVerifying(false);
                return;
            }

            // Redirect for existing users
            if (response.data.redirect) {
                window.location.href = response.data.redirect;
            } else {
                router.visit('/');
            }
        } catch (error: any) {
            setError(error.response?.data?.message || 'Invalid OTP. Please try again.');
        } finally {
            setIsVerifying(false);
        }
    };

    const handleRegistrationSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        // Validate required fields
        if (!registrationData.name || !registrationData.full_address || !registrationData.city ||
            !registrationData.state || !registrationData.pincode) {
            setError('Please fill in all required fields');
            return;
        }

        setIsRegistering(true);

        try {
            const response = await axios.post('/checkout/complete-registration', {
                ...phoneData,
                ...registrationData,
                referral_code: registrationData.referral_code.trim() || undefined,
            });

            handleApiResponse(response.data);

            // Redirect to home after successful registration
            if (response.data.redirect) {
                window.location.href = response.data.redirect;
            } else {
                router.visit('/');
            }
        } catch (error: any) {
            setError(error.response?.data?.message || 'Registration failed. Please try again.');
        } finally {
            setIsRegistering(false);
        }
    };

    const handleResendOTP = async () => {
        setError('');
        setIsSendingOTP(true);

        try {
            const payload = {
                phone: String(phoneData.phone),
                country_code: String(phoneData.country_code),
            };
            const response = await axios.post('/checkout/send-otp', payload);
            handleApiResponse(response.data);
        } catch (error: any) {
            setError(error.response?.data?.message || 'Failed to resend OTP');
        } finally {
            setIsSendingOTP(false);
        }
    };

    const handleBackToPhone = () => {
        setStep('phone');
        setOtp('');
        setError('');
    };

    return (
        <>
            <Head title="Log in" />

            <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 flex items-center justify-center p-4">
                {/* Background Pattern */}
                <div className="absolute inset-0 opacity-5">
                    <div className="absolute inset-0" style={{
                        backgroundImage: 'radial-gradient(circle at 2px 2px, rgb(34, 197, 94) 1px, transparent 0)',
                        backgroundSize: '40px 40px'
                    }}></div>
                </div>

                <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-8 items-center relative z-10">
                    {/* Left Side - Branding & Info */}
                    <div className="hidden lg:flex flex-col justify-center px-12">
                        <Link href="/" className="flex items-center gap-3 mb-8">
                            {settings.app_logo ? (
                                <img
                                    src={settings.app_logo}
                                    alt={settings.app_name || 'Logo'}
                                    className="h-12 w-auto object-contain"
                                />
                            ) : (
                                <ShoppingBag className="h-12 w-12 text-green-600" />
                            )}
                            <span className="text-3xl font-bold text-gray-900">
                                {settings.app_name || 'RetailDaddy'}
                            </span>
                        </Link>

                        <h1 className="text-4xl font-bold text-gray-900 mb-4">
                            Welcome Back!
                        </h1>
                        <p className="text-xl text-gray-600 mb-8">
                            Log in quickly with your phone number and receive an instant OTP on WhatsApp.
                        </p>

                        <div className="space-y-4">
                            <div className="flex items-start gap-4">
                                <div className="bg-green-100 p-3 rounded-full">
                                    <Smartphone className="h-6 w-6 text-green-600" />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-gray-900 mb-1">Quick OTP Login</h3>
                                    <p className="text-gray-600">Secure WhatsApp verification in seconds</p>
                                </div>
                            </div>
                            <div className="flex items-start gap-4">
                                <div className="bg-blue-100 p-3 rounded-full">
                                    <ShoppingBag className="h-6 w-6 text-blue-600" />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-gray-900 mb-1">Shop Fresh Products</h3>
                                    <p className="text-gray-600">Access thousands of quality products</p>
                                </div>
                            </div>
                            <div className="flex items-start gap-4">
                                <div className="bg-purple-100 p-3 rounded-full">
                                    <Lock className="h-6 w-6 text-purple-600" />
                                </div>
                                <div>
                                    <h3 className="font-semibold text-gray-900 mb-1">Secure & Safe</h3>
                                    <p className="text-gray-600">Your data is protected and encrypted</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Right Side - Login Form */}
                    <div className="w-full max-w-md mx-auto">
                        <div className="bg-white rounded-2xl shadow-2xl p-8 border border-gray-100">
                            {/* Mobile Logo */}
                            <div className="lg:hidden flex justify-center mb-6">
                                <Link href="/" className="flex items-center gap-2">
                                    {settings.app_logo ? (
                                        <img
                                            src={settings.app_logo}
                                            alt={settings.app_name || 'Logo'}
                                            className="h-10 w-auto object-contain"
                                        />
                                    ) : (
                                        <ShoppingBag className="h-10 w-10 text-green-600" />
                                    )}
                                    <span className="text-2xl font-bold text-gray-900">
                                        {settings.app_name || 'RetailDaddy'}
                                    </span>
                                </Link>
                            </div>

                            <div className="mb-6">
                                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                                    {step === 'phone' && 'Log in to your account'}
                                    {step === 'otp' && 'Verify OTP'}
                                    {step === 'registration' && 'Complete Your Registration'}
                                </h2>
                                <p className="text-gray-600">
                                    {step === 'phone' && 'Enter your phone number to receive an OTP'}
                                    {step === 'otp' && `We've sent a 6-digit OTP to ${phoneData.country_code} ${phoneData.phone}`}
                                    {step === 'registration' && 'Please provide your details to complete registration'}
                                </p>
                            </div>

                            {status && (
                                <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                                    <p className="text-sm font-medium text-green-800 text-center">
                                        {status}
                                    </p>
                                </div>
                            )}

                            {error && (
                                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                                    <p className="text-sm font-medium text-red-800 text-center">
                                        {error}
                                    </p>
                                </div>
                            )}

                            {/* Phone Number Step */}
                            {step === 'phone' && (
                                <form onSubmit={handlePhoneSubmit} className="space-y-5">
                                    <div>
                                        <Label htmlFor="phone" className="text-gray-700 font-medium mb-2 block">
                                            Phone Number
                                        </Label>
                                        <PhoneInput
                                            value={phoneData.country_code + phoneData.phone}
                                            onChange={(phone, country) => {
                                                // Remove country code (with +) from phone
                                                const cleanPhone = phone.replace('+' + country.dialCode, '').trim();
                                                setPhoneData({
                                                    phone: cleanPhone,
                                                    country_code: '+' + country.dialCode,
                                                });
                                                setError('');
                                            }}
                                            defaultCountry="in"
                                            error=""
                                            className="h-12"
                                        />
                                        <p className="text-sm text-gray-500 mt-2 flex items-center gap-1">
                                            <MessageSquare className="h-4 w-4" />
                                            We'll send you an OTP on WhatsApp to verify your number
                                        </p>
                                    </div>

                                    <Button
                                        type="submit"
                                        className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold text-base shadow-lg hover:shadow-xl transition-all duration-200"
                                        disabled={isCheckingPhone || isSendingOTP}
                                    >
                                        {isCheckingPhone || isSendingOTP ? (
                                            <>
                                                <Spinner />
                                                <span className="ml-2">Sending OTP...</span>
                                            </>
                                        ) : (
                                            <>
                                                <span>Send OTP</span>
                                                <MessageSquare className="ml-2 h-5 w-5" />
                                            </>
                                        )}
                                    </Button>

                                    <div className="text-center pt-4">
                                        <Link
                                            href="/"
                                            className="text-sm text-gray-600 hover:text-green-600 font-medium inline-flex items-center gap-1"
                                        >
                                            ← Back to Home
                                        </Link>
                                    </div>
                                </form>
                            )}

                            {/* OTP Verification Step */}
                            {step === 'otp' && (
                                <form onSubmit={handleOTPVerify} className="space-y-5">
                                    {userExists && userName && (
                                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
                                            <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                                            <div>
                                                <p className="text-sm font-medium text-green-900">
                                                    Welcome back, {userName}!
                                                </p>
                                                <p className="text-xs text-green-700">
                                                    Verify the OTP to continue
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <Label htmlFor="otp-0" className="text-gray-700 font-medium mb-3 block text-center">
                                            Enter OTP
                                        </Label>
                                        <div className="flex justify-center gap-2 mb-3">
                                            {[0, 1, 2, 3, 4, 5].map((index) => (
                                                <input
                                                    key={index}
                                                    id={`otp-${index}`}
                                                    ref={(el) => (otpInputRefs.current[index] = el)}
                                                    type="text"
                                                    inputMode="numeric"
                                                    maxLength={1}
                                                    value={otp[index] || ''}
                                                    onChange={(e) => handleOTPChange(index, e.target.value)}
                                                    onKeyDown={(e) => handleOTPKeyDown(index, e)}
                                                    onPaste={handleOTPPaste}
                                                    className="w-12 h-14 text-center text-2xl font-bold border-2 border-gray-300 rounded-lg focus:border-green-500 focus:ring-2 focus:ring-green-500 focus:outline-none transition-all"
                                                    autoFocus={index === 0}
                                                />
                                            ))}
                                        </div>
                                        <p className="text-sm text-gray-500 text-center">
                                            Enter the 6-digit code sent to your WhatsApp
                                        </p>
                                    </div>

                                    <Button
                                        type="submit"
                                        className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold text-base shadow-lg hover:shadow-xl transition-all duration-200"
                                        disabled={isVerifying || otp.length !== 6}
                                    >
                                        {isVerifying ? (
                                            <>
                                                <Spinner />
                                                <span className="ml-2">Verifying...</span>
                                            </>
                                        ) : (
                                            <>
                                                <span>Verify & Continue</span>
                                                <ArrowRight className="ml-2 h-5 w-5" />
                                            </>
                                        )}
                                    </Button>

                                    <div className="flex items-center justify-between pt-4 border-t">
                                        <button
                                            type="button"
                                            onClick={handleBackToPhone}
                                            className="text-sm text-gray-600 hover:text-green-600 font-medium"
                                        >
                                            ← Change number
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleResendOTP}
                                            disabled={isSendingOTP}
                                            className="text-sm text-green-600 hover:text-green-700 font-medium disabled:opacity-50"
                                        >
                                            {isSendingOTP ? 'Sending...' : 'Resend OTP'}
                                        </button>
                                    </div>
                                </form>
                            )}

                            {/* Registration Step */}
                            {step === 'registration' && (
                                <form onSubmit={handleRegistrationSubmit} className="space-y-5">
                                    <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-3 mb-4">
                                        <CheckCircle2 className="h-5 w-5 text-blue-600 flex-shrink-0" />
                                        <div className="flex-grow">
                                            <p className="text-sm font-medium text-blue-900">
                                                Phone Verified Successfully!
                                            </p>
                                            <p className="text-xs text-blue-700">
                                                {phoneData.country_code} {phoneData.phone}
                                            </p>
                                        </div>
                                    </div>

                                    <div>
                                        <Label htmlFor="name" className="text-gray-700 font-medium mb-2 block">
                                            Full Name <span className="text-red-500">*</span>
                                        </Label>
                                        <Input
                                            id="name"
                                            type="text"
                                            value={registrationData.name}
                                            onChange={(e) => setRegistrationData({ ...registrationData, name: e.target.value })}
                                            placeholder="Enter your full name"
                                            className="h-11"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <Label htmlFor="email" className="text-gray-700 font-medium mb-2 block">
                                            Email (Optional)
                                        </Label>
                                        <Input
                                            id="email"
                                            type="email"
                                            value={registrationData.email}
                                            onChange={(e) => setRegistrationData({ ...registrationData, email: e.target.value })}
                                            placeholder="your.email@example.com"
                                            className="h-11"
                                        />
                                    </div>

                                    <CustomerAddressMapPicker
                                        apiKey={googleMapsApiKey || ''}
                                        latitude={registrationData.latitude}
                                        longitude={registrationData.longitude}
                                        addressQuery={registrationAddressQuery}
                                        onAddressChange={(parsed, options) => {
                                            setRegistrationData((prev) => ({
                                                ...prev,
                                                latitude: parsed.latitude,
                                                longitude: parsed.longitude,
                                                ...(options?.updateAddressFields !== false
                                                    ? {
                                                          full_address: parsed.address || prev.full_address,
                                                          city: parsed.city || prev.city,
                                                          state: parsed.state || prev.state,
                                                          pincode: parsed.pincode || prev.pincode,
                                                      }
                                                    : {}),
                                            }));
                                        }}
                                    />

                                    <div>
                                        <Label htmlFor="full_address" className="text-gray-700 font-medium mb-2 block">
                                            Full Address <span className="text-red-500">*</span>
                                        </Label>
                                        <textarea
                                            id="full_address"
                                            value={registrationData.full_address}
                                            onChange={(e) => setRegistrationData({ ...registrationData, full_address: e.target.value })}
                                            placeholder="House/Flat No., Street, Area"
                                            className="w-full min-h-[80px] px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
                                            required
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <Label htmlFor="city" className="text-gray-700 font-medium mb-2 block">
                                                City <span className="text-red-500">*</span>
                                            </Label>
                                            <Input
                                                id="city"
                                                type="text"
                                                value={registrationData.city}
                                                onChange={(e) => setRegistrationData({ ...registrationData, city: e.target.value })}
                                                placeholder="City"
                                                className="h-11"
                                                required
                                            />
                                        </div>

                                        <div>
                                            <Label htmlFor="state" className="text-gray-700 font-medium mb-2 block">
                                                State <span className="text-red-500">*</span>
                                            </Label>
                                            <select
                                                id="state"
                                                value={registrationData.state}
                                                onChange={(e) => setRegistrationData({ ...registrationData, state: e.target.value })}
                                                className="w-full h-11 px-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 bg-white text-gray-900"
                                                required
                                            >
                                                <option value="">Select state...</option>
                                                {INDIA_STATES.map((s) => (
                                                    <option key={s} value={s}>{s}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>

                                    <div>
                                        <Label htmlFor="pincode" className="text-gray-700 font-medium mb-2 block">
                                            Pincode <span className="text-red-500">*</span>
                                        </Label>
                                        <Input
                                            id="pincode"
                                            type="text"
                                            value={registrationData.pincode}
                                            onChange={(e) => setRegistrationData({ ...registrationData, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                                            placeholder="000000"
                                            maxLength={6}
                                            className="h-11"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <Label htmlFor="landmark" className="text-gray-700 font-medium mb-2 block">
                                            Landmark (Optional)
                                        </Label>
                                        <Input
                                            id="landmark"
                                            type="text"
                                            value={registrationData.landmark}
                                            onChange={(e) => setRegistrationData({ ...registrationData, landmark: e.target.value })}
                                            placeholder="Near..."
                                            className="h-11"
                                        />
                                    </div>

                                    <div>
                                        <Label className="text-gray-700 font-medium mb-2 block">
                                            Address Type <span className="text-red-500">*</span>
                                        </Label>
                                        <div className="flex gap-3">
                                            {(['home', 'work', 'other'] as const).map((type) => (
                                                <button
                                                    key={type}
                                                    type="button"
                                                    onClick={() => setRegistrationData({ ...registrationData, address_type: type })}
                                                    className={`flex-1 py-2 px-4 rounded-lg border-2 font-medium capitalize transition-all ${registrationData.address_type === type
                                                        ? 'border-green-600 bg-green-50 text-green-700'
                                                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                                                        }`}
                                                >
                                                    {type}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Referral Code */}
                                    <div>
                                        <button
                                            type="button"
                                            onClick={() => setShowReferralField(!showReferralField)}
                                            className="flex items-center gap-2 text-sm text-green-700 font-medium hover:text-green-800 transition-colors"
                                        >
                                            <Gift className="h-4 w-4" />
                                            Have a referral code?
                                            {showReferralField
                                                ? <ChevronUp className="h-3.5 w-3.5" />
                                                : <ChevronDown className="h-3.5 w-3.5" />}
                                        </button>

                                        {showReferralField && (
                                            <div className="mt-2">
                                                <Input
                                                    id="referral_code"
                                                    type="text"
                                                    value={registrationData.referral_code}
                                                    onChange={(e) => setRegistrationData({ ...registrationData, referral_code: e.target.value.toUpperCase() })}
                                                    placeholder="e.g. ABC123"
                                                    className="h-11 tracking-widest font-mono uppercase"
                                                    maxLength={20}
                                                    autoFocus
                                                />
                                                <p className="text-xs text-gray-500 mt-1">
                                                    Your referrer gets rewarded when you sign up.
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    <Button
                                        type="submit"
                                        className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold text-base shadow-lg hover:shadow-xl transition-all duration-200"
                                        disabled={isRegistering}
                                    >
                                        {isRegistering ? (
                                            <>
                                                <Spinner />
                                                <span className="ml-2">Creating Account...</span>
                                            </>
                                        ) : (
                                            <>
                                                <span>Complete Registration</span>
                                                <ArrowRight className="ml-2 h-5 w-5" />
                                            </>
                                        )}
                                    </Button>
                                </form>
                            )}
                        </div>

                        <p className="text-center text-sm text-gray-500 mt-6">
                            By logging in, you agree to our Terms of Service and Privacy Policy
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
