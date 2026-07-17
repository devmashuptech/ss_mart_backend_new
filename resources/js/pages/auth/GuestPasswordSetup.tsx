import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import PhoneInput from '@/components/PhoneInput';
import { Lock, Smartphone, Eye, EyeOff } from 'lucide-react';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import axios from 'axios';

export default function GuestPasswordSetup() {
    const [step, setStep] = useState<'phone' | 'otp'>('phone');
    const [phoneData, setPhoneData] = useState({
        phone: '',
        country_code: '+1',
    });
    const [otpData, setOtpData] = useState({
        otp: '',
        password: '',
        password_confirmation: '',
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handlePhoneChange = (phone: string, country: any) => {
        const cleanPhone = phone.replace(country.dialCode, '').trim();
        setPhoneData({
            phone: cleanPhone,
            country_code: '+' + country.dialCode,
        });
    };

    const handleSendOTP = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        setIsSubmitting(true);

        try {
            const response = await axios.post('/guest/send-otp', phoneData);
            handleApiResponse(response.data);
            setStep('otp');
        } catch (error: any) {
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
            }
            handleApiError(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyOTPAndSetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        setIsSubmitting(true);

        try {
            const response = await axios.post('/guest/verify-otp-set-password', otpData);
            handleApiResponse(response.data);

            // Redirect to profile after successful password setup
            setTimeout(() => {
                router.visit('/customer/profile');
            }, 1500);
        } catch (error: any) {
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
            }
            handleApiError(error);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <>
            <Head title="Setup Account Password" />
            <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8">
                    <div className="text-center mb-8">
                        <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                            {step === 'phone' ? (
                                <Smartphone className="w-8 h-8 text-blue-600" />
                            ) : (
                                <Lock className="w-8 h-8 text-blue-600" />
                            )}
                        </div>
                        <h1 className="text-3xl font-bold text-gray-900 mb-2">
                            {step === 'phone' ? 'Access Your Orders' : 'Verify & Set Password'}
                        </h1>
                        <p className="text-gray-600">
                            {step === 'phone'
                                ? 'Enter your phone number to receive an OTP'
                                : 'Enter the OTP and create your password'}
                        </p>
                    </div>

                    {step === 'phone' ? (
                        <form onSubmit={handleSendOTP} className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Phone Number
                                </label>
                                <PhoneInput
                                    value={phoneData.country_code + phoneData.phone}
                                    onChange={handlePhoneChange}
                                    defaultCountry="us"
                                    error={errors.phone}
                                />
                            </div>

                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold transition-colors"
                            >
                                {isSubmitting ? 'Sending OTP...' : 'Send OTP'}
                            </Button>

                            <div className="text-center">
                                <a href="/login" className="text-sm text-blue-600 hover:text-blue-700">
                                    Back to Login
                                </a>
                            </div>
                        </form>
                    ) : (
                        <form onSubmit={handleVerifyOTPAndSetPassword} className="space-y-6">
                            <div>
                                <label htmlFor="otp" className="block text-sm font-medium text-gray-700 mb-2">
                                    OTP Code
                                </label>
                                <input
                                    type="text"
                                    id="otp"
                                    value={otpData.otp}
                                    onChange={(e) => setOtpData({ ...otpData, otp: e.target.value })}
                                    className={`w-full px-4 py-3 border ${errors.otp ? 'border-red-500' : 'border-gray-300'
                                        } rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-center text-2xl tracking-widest`}
                                    placeholder="000000"
                                    maxLength={6}
                                />
                                {errors.otp && <p className="mt-1 text-sm text-red-600">{errors.otp}</p>}
                            </div>

                            <div>
                                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                                    New Password
                                </label>
                                <div className="relative">
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        id="password"
                                        value={otpData.password}
                                        onChange={(e) => setOtpData({ ...otpData, password: e.target.value })}
                                        className={`w-full px-4 py-3 pr-12 border ${errors.password ? 'border-red-500' : 'border-gray-300'
                                            } rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                                        placeholder="Enter your password"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                    >
                                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                    </button>
                                </div>
                                {errors.password && <p className="mt-1 text-sm text-red-600">{errors.password}</p>}
                            </div>

                            <div>
                                <label htmlFor="password_confirmation" className="block text-sm font-medium text-gray-700 mb-2">
                                    Confirm Password
                                </label>
                                <div className="relative">
                                    <input
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        id="password_confirmation"
                                        value={otpData.password_confirmation}
                                        onChange={(e) =>
                                            setOtpData({ ...otpData, password_confirmation: e.target.value })
                                        }
                                        className={`w-full px-4 py-3 pr-12 border ${errors.password_confirmation ? 'border-red-500' : 'border-gray-300'
                                            } rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent`}
                                        placeholder="Confirm your password"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                    >
                                        {showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                                    </button>
                                </div>
                                {errors.password_confirmation && (
                                    <p className="mt-1 text-sm text-red-600">{errors.password_confirmation}</p>
                                )}
                            </div>

                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-semibold transition-colors"
                            >
                                {isSubmitting ? 'Verifying...' : 'Verify & Set Password'}
                            </Button>

                            <div className="text-center">
                                <button
                                    type="button"
                                    onClick={() => setStep('phone')}
                                    className="text-sm text-blue-600 hover:text-blue-700"
                                >
                                    Resend OTP
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </>
    );
}
