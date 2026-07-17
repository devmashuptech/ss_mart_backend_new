import InputError from '@/components/input-error';
import PhoneInput from '@/components/PhoneInput';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { handleApiResponse } from '@/lib/toast';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import {
    ArrowLeft, CheckCircle2, ChevronDown, ChevronUp,
    Eye, EyeOff, Gift, Lock, MessageSquare, ShoppingBag,
    Smartphone, Star, UserPlus,
} from 'lucide-react';
import { useRef, useState } from 'react';

type Step = 'phone' | 'otp' | 'form';

export default function Register() {
    const redirectParam = new URLSearchParams(window.location.search).get('redirect');
    const loginUrl = redirectParam ? `/login?redirect=${encodeURIComponent(redirectParam)}` : '/login';
    const { settings } = usePage().props as { settings: Record<string, string> };

    // ── Step state ────────────────────────────────────────────────
    const [step, setStep] = useState<Step>('phone');
    const [phoneData, setPhoneData] = useState({ phone: '', country_code: '+91' });
    const [otp, setOtp] = useState('');
    const [apiError, setApiError] = useState('');
    const [isSendingOTP, setIsSendingOTP] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);

    // ── Form step state ───────────────────────────────────────────
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [showReferral, setShowReferral] = useState(false);

    // Inertia form for final Fortify submission
    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        phone: '',
        country_code: '+91',
        referral_code: '',
    });

    // ── OTP box refs ──────────────────────────────────────────────
    const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

    const handleOTPChange = (index: number, value: string) => {
        if (!/^\d*$/.test(value)) return;
        const chars = otp.split('');
        chars[index] = value;
        setOtp(chars.join(''));
        setApiError('');
        if (value && index < 5) otpRefs.current[index + 1]?.focus();
    };

    const handleOTPKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            otpRefs.current[index - 1]?.focus();
        }
    };

    const handleOTPPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        setOtp(pasted.padEnd(6, ''));
        setApiError('');
        otpRefs.current[Math.min(pasted.length, 5)]?.focus();
    };

    // ── Step 1: send OTP ──────────────────────────────────────────
    const handlePhoneSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setApiError('');
        if (!phoneData.phone || phoneData.phone.length < 5) {
            setApiError('Please enter a valid phone number');
            return;
        }
        setIsSendingOTP(true);
        try {
            const res = await axios.post('/checkout/send-otp', {
                phone: phoneData.phone,
                country_code: phoneData.country_code,
            });
            handleApiResponse(res.data);
            setStep('otp');
        } catch (err: any) {
            setApiError(err.response?.data?.message || 'Failed to send OTP. Please try again.');
        } finally {
            setIsSendingOTP(false);
        }
    };

    // ── Step 2: verify OTP ────────────────────────────────────────
    const handleOTPVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        setApiError('');
        if (otp.replace(/\s/g, '').length !== 6) {
            setApiError('Please enter the 6-digit OTP');
            return;
        }
        setIsVerifying(true);
        try {
            const res = await axios.post('/checkout/verify-otp', {
                otp,
                phone: phoneData.phone,
                country_code: phoneData.country_code,
            });
            handleApiResponse(res.data);
            if (res.data.needs_registration) {
                setData(prev => ({ ...prev, phone: phoneData.phone, country_code: phoneData.country_code }));
                setStep('form');
            } else {
                // Phone already registered — redirect to home (logged in)
                window.location.href = res.data.redirect ?? '/';
            }
        } catch (err: any) {
            setApiError(err.response?.data?.message || 'Invalid OTP. Please try again.');
        } finally {
            setIsVerifying(false);
        }
    };

    const handleResendOTP = async () => {
        setApiError('');
        setIsSendingOTP(true);
        try {
            const res = await axios.post('/checkout/send-otp', {
                phone: phoneData.phone,
                country_code: phoneData.country_code,
            });
            handleApiResponse(res.data);
        } catch (err: any) {
            setApiError(err.response?.data?.message || 'Failed to resend OTP');
        } finally {
            setIsSendingOTP(false);
        }
    };

    // ── Step 3: Fortify form submit ───────────────────────────────
    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const url = redirectParam ? `/register?redirect=${encodeURIComponent(redirectParam)}` : '/register';
        post(url, { onSuccess: () => reset('password', 'password_confirmation') });
    };

    // ── Shared layout wrapper ─────────────────────────────────────
    const renderLayout = (children: React.ReactNode) => (
        <>
            <Head title="Create Account" />
            <div className="min-h-screen bg-gradient-to-br from-green-50 via-white to-blue-50 flex items-center justify-center p-4">
                <div className="absolute inset-0 opacity-5 pointer-events-none">
                    <div className="absolute inset-0" style={{
                        backgroundImage: 'radial-gradient(circle at 2px 2px, rgb(34, 197, 94) 1px, transparent 0)',
                        backgroundSize: '40px 40px',
                    }} />
                </div>
                <div className="w-full max-w-6xl grid lg:grid-cols-2 gap-8 items-center relative z-10">

                    {/* ── Left branding panel ── */}
                    <div className="hidden lg:flex flex-col justify-center px-12">
                        <Link href="/" className="flex items-center gap-3 mb-8">
                            {settings?.app_logo
                                ? <img src={settings.app_logo} alt={settings.app_name || 'Logo'} className="h-12 w-auto object-contain" />
                                : <ShoppingBag className="h-12 w-12 text-green-600" />}
                            <span className="text-3xl font-bold text-gray-900">{settings?.app_name || 'RetailDaddy'}</span>
                        </Link>
                        <h1 className="text-4xl font-bold text-gray-900 mb-4">Join Us Today!</h1>
                        <p className="text-xl text-gray-600 mb-8">
                            Create your account and start shopping fresh products delivered right to your door.
                        </p>
                        <div className="space-y-4">
                            {[
                                { icon: <UserPlus className="h-6 w-6 text-green-600" />, bg: 'bg-green-100', title: 'Quick Sign Up', desc: 'Create your account in under a minute' },
                                { icon: <Star className="h-6 w-6 text-blue-600" />, bg: 'bg-blue-100', title: 'Exclusive Benefits', desc: 'Access deals, track orders, earn rewards' },
                                { icon: <Lock className="h-6 w-6 text-purple-600" />, bg: 'bg-purple-100', title: 'Secure & Private', desc: 'Your data is protected and encrypted' },
                            ].map(({ icon, bg, title, desc }) => (
                                <div key={title} className="flex items-start gap-4">
                                    <div className={`${bg} p-3 rounded-full shrink-0`}>{icon}</div>
                                    <div>
                                        <h3 className="font-semibold text-gray-900 mb-1">{title}</h3>
                                        <p className="text-gray-600">{desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {children}
                </div>
            </div>
        </>
    );

    // ── Mobile logo helper ────────────────────────────────────────
    const MobileLogo = () => (
        <div className="lg:hidden flex justify-center mb-6">
            <Link href="/" className="flex items-center gap-2">
                {settings?.app_logo
                    ? <img src={settings.app_logo} alt="" className="h-10 w-auto object-contain" />
                    : <ShoppingBag className="h-10 w-10 text-green-600" />}
                <span className="text-2xl font-bold text-gray-900">{settings?.app_name || 'RetailDaddy'}</span>
            </Link>
        </div>
    );

    // ── STEP 1: Phone ─────────────────────────────────────────────
    if (step === 'phone') return renderLayout(
        <div className="w-full max-w-md mx-auto">
            <div className="bg-white rounded-2xl shadow-2xl p-8 border border-gray-100">
                <MobileLogo />

                <div className="flex items-center justify-center mb-5">
                    <div className="bg-green-100 p-4 rounded-full">
                        <Smartphone className="h-8 w-8 text-green-600" />
                    </div>
                </div>

                <div className="mb-6 text-center">
                    <h2 className="text-2xl font-bold text-gray-900 mb-1">Create Account</h2>
                    <p className="text-gray-500 text-sm">Enter your mobile number to get started with OTP verification</p>
                </div>

                {apiError && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 text-center">
                        {apiError}
                    </div>
                )}

                <form onSubmit={handlePhoneSubmit} className="space-y-5">
                    <div>
                        <Label className="text-gray-700 font-medium mb-2 block">
                            Mobile Number <span className="text-red-500">*</span>
                        </Label>
                        <PhoneInput
                            defaultCountry="in"
                            value={phoneData.country_code + phoneData.phone}
                            onChange={(phone, country) => {
                                const dialCode = '+' + country.dialCode;
                                const raw = phone.replace(dialCode, '').replace(/\s/g, '');
                                setPhoneData({ phone: raw, country_code: dialCode });
                                setApiError('');
                            }}
                        />
                        <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                            <MessageSquare className="h-3.5 w-3.5" />
                            We'll send a 6-digit OTP via WhatsApp
                        </p>
                    </div>

                    <Button
                        type="submit"
                        disabled={isSendingOTP}
                        className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold text-base shadow-lg"
                    >
                        {isSendingOTP ? <><Spinner /><span className="ml-2">Sending OTP…</span></> : 'Send OTP'}
                    </Button>

                    <p className="text-center text-sm text-gray-500">
                        Already have an account?{' '}
                        <Link href={loginUrl} className="text-green-600 hover:text-green-700 font-medium">Log in</Link>
                    </p>
                </form>
            </div>
        </div>
    );

    // ── STEP 2: OTP ───────────────────────────────────────────────
    if (step === 'otp') return renderLayout(
        <div className="w-full max-w-md mx-auto">
            <div className="bg-white rounded-2xl shadow-2xl p-8 border border-gray-100">
                <button
                    type="button"
                    onClick={() => { setStep('phone'); setOtp(''); setApiError(''); }}
                    className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6"
                >
                    <ArrowLeft className="h-4 w-4" /> Back
                </button>

                <div className="flex items-center justify-center mb-5">
                    <div className="bg-green-100 p-4 rounded-full">
                        <CheckCircle2 className="h-8 w-8 text-green-600" />
                    </div>
                </div>

                <div className="mb-6 text-center">
                    <h2 className="text-2xl font-bold text-gray-900 mb-1">Verify Your Number</h2>
                    <p className="text-gray-500 text-sm">
                        OTP sent to{' '}
                        <span className="font-semibold text-gray-800">{phoneData.country_code} {phoneData.phone}</span>
                    </p>
                </div>

                {apiError && (
                    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 text-center">
                        {apiError}
                    </div>
                )}

                <form onSubmit={handleOTPVerify} className="space-y-5">
                    {/* 6-digit PIN boxes */}
                    <div className="flex justify-center gap-2.5">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <input
                                key={i}
                                ref={(el) => { otpRefs.current[i] = el; }}
                                type="text"
                                inputMode="numeric"
                                maxLength={1}
                                value={otp[i] || ''}
                                onChange={(e) => handleOTPChange(i, e.target.value)}
                                onKeyDown={(e) => handleOTPKeyDown(i, e)}
                                onPaste={i === 0 ? handleOTPPaste : undefined}
                                autoFocus={i === 0}
                                className="w-11 h-14 text-center text-xl font-bold border-2 border-gray-200 rounded-xl focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-200 transition-all"
                            />
                        ))}
                    </div>

                    <Button
                        type="submit"
                        disabled={isVerifying || otp.replace(/\s/g, '').length < 6}
                        className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold text-base shadow-lg"
                    >
                        {isVerifying ? <><Spinner /><span className="ml-2">Verifying…</span></> : 'Verify OTP'}
                    </Button>

                    <p className="text-center text-sm text-gray-500">
                        Didn't receive it?{' '}
                        <button
                            type="button"
                            onClick={handleResendOTP}
                            disabled={isSendingOTP}
                            className="text-green-600 hover:text-green-700 font-medium disabled:opacity-50"
                        >
                            {isSendingOTP ? 'Resending…' : 'Resend OTP'}
                        </button>
                    </p>
                </form>
            </div>
        </div>
    );

    // ── STEP 3: Registration form ─────────────────────────────────
    return renderLayout(
        <div className="w-full max-w-md mx-auto">
            <div className="bg-white rounded-2xl shadow-2xl p-8 border border-gray-100">
                <MobileLogo />

                {/* Phone verified badge */}
                <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2 mb-5 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                    <span className="text-green-700 font-medium">
                        {phoneData.country_code} {phoneData.phone} — verified
                    </span>
                </div>

                <div className="mb-5">
                    <h2 className="text-2xl font-bold text-gray-900 mb-1">Complete Registration</h2>
                    <p className="text-gray-500 text-sm">Fill in your details to finish creating your account</p>
                </div>

                <form onSubmit={handleFormSubmit} className="space-y-4">
                    {/* Hidden phone fields passed to Fortify */}
                    <input type="hidden" name="phone" value={data.phone} />
                    <input type="hidden" name="country_code" value={data.country_code} />

                    {/* Name */}
                    <div>
                        <Label htmlFor="name" className="text-gray-700 font-medium mb-1.5 block">
                            Full Name <span className="text-red-500">*</span>
                        </Label>
                        <Input
                            id="name" type="text" required autoFocus
                            value={data.name} onChange={e => setData('name', e.target.value)}
                            placeholder="Your full name" className="h-11"
                        />
                        <InputError message={errors.name} className="mt-1" />
                    </div>

                    {/* Email */}
                    <div>
                        <Label htmlFor="email" className="text-gray-700 font-medium mb-1.5 block">
                            Email Address <span className="text-gray-400 text-xs font-normal">(optional)</span>
                        </Label>
                        <Input
                            id="email" type="email"
                            value={data.email} onChange={e => setData('email', e.target.value)}
                            placeholder="email@example.com" className="h-11"
                        />
                        <InputError message={errors.email} className="mt-1" />
                    </div>

                    {/* Password */}
                    <div>
                        <Label htmlFor="password" className="text-gray-700 font-medium mb-1.5 block">
                            Password <span className="text-red-500">*</span>
                        </Label>
                        <div className="relative">
                            <Input
                                id="password" type={showPassword ? 'text' : 'password'} required
                                value={data.password} onChange={e => setData('password', e.target.value)}
                                placeholder="Create a password" className="h-11 pr-10"
                            />
                            <button type="button" tabIndex={-1}
                                onClick={() => setShowPassword(v => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                        <InputError message={errors.password} className="mt-1" />
                    </div>

                    {/* Confirm Password */}
                    <div>
                        <Label htmlFor="password_confirmation" className="text-gray-700 font-medium mb-1.5 block">
                            Confirm Password <span className="text-red-500">*</span>
                        </Label>
                        <div className="relative">
                            <Input
                                id="password_confirmation" type={showConfirm ? 'text' : 'password'} required
                                value={data.password_confirmation} onChange={e => setData('password_confirmation', e.target.value)}
                                placeholder="Repeat your password" className="h-11 pr-10"
                            />
                            <button type="button" tabIndex={-1}
                                onClick={() => setShowConfirm(v => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                        <InputError message={errors.password_confirmation} className="mt-1" />
                    </div>

                    {/* Referral code (collapsible) */}
                    <div>
                        <button
                            type="button"
                            onClick={() => setShowReferral(v => !v)}
                            className="flex items-center gap-2 text-sm text-green-700 font-medium hover:text-green-800 transition-colors"
                        >
                            <Gift className="h-4 w-4" />
                            Have a referral code?
                            {showReferral ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        </button>
                        {showReferral && (
                            <div className="mt-2">
                                <Input
                                    value={data.referral_code}
                                    onChange={e => setData('referral_code', e.target.value.toUpperCase())}
                                    placeholder="e.g. ABC123"
                                    className="h-11 tracking-widest font-mono uppercase"
                                    maxLength={20}
                                    autoFocus
                                />
                                <p className="text-xs text-gray-500 mt-1">Your referrer gets rewarded when you sign up.</p>
                            </div>
                        )}
                    </div>

                    <Button
                        type="submit"
                        disabled={processing}
                        data-test="register-user-button"
                        className="w-full h-12 bg-green-600 hover:bg-green-700 text-white font-semibold text-base shadow-lg mt-2"
                    >
                        {processing ? <><Spinner /><span className="ml-2">Creating account…</span></> : 'Create Account'}
                    </Button>

                    <p className="text-center text-sm text-gray-500">
                        Already have an account?{' '}
                        <Link href={loginUrl} className="text-green-600 hover:text-green-700 font-medium">Log in</Link>
                    </p>
                </form>
            </div>

            <p className="text-center text-xs text-gray-400 mt-6">
                By creating an account you agree to our Terms of Service and Privacy Policy
            </p>
        </div>
    );
}

