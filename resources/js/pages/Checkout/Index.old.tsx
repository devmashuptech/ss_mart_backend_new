import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import PhoneInput from '@/components/PhoneInput';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ShoppingBag, MapPin, Clock, CreditCard, Truck, CheckCircle2, User, LogIn, UserPlus } from 'lucide-react';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import axios from 'axios';

interface Product {
    id: number;
    pname: string;
    sname: string;
    pprice: string;
    sprice: string;
    pimg: string;
    pgms: string;
    stock: string;
}

interface CartItem {
    product: Product;
    quantity: number;
    itemTotal: number;
}

interface DeliveryArea {
    id: number;
    name: string;
    delivery_charge: string;
    status: number;
}

interface TimeSlot {
    id: number;
    min_time: string;
    max_time: string;
    status: number;
}

interface SavedAddress {
    id: number;
    full_address: string;
    city: string;
    pincode: string;
    landmark: string;
}

interface User {
    id: number;
    name: string;
    email: string;
    phone: string;
}

interface CheckoutProps {
    cartItems: CartItem[];
    totalAmount: number;
    itemCount: number;
    deliveryAreas: DeliveryArea[];
    timeSlots: TimeSlot[];
    savedAddresses: SavedAddress[];
    cartCount: number;
    user: User | null;
}

export default function Checkout({
    cartItems,
    totalAmount,
    itemCount,
    deliveryAreas,
    timeSlots,
    savedAddresses,
    cartCount,
    user,
}: CheckoutProps) {
    const [showAuthPrompt, setShowAuthPrompt] = useState(!user);
    const [continueAsGuest, setContinueAsGuest] = useState(false);

    const [formData, setFormData] = useState({
        customer_name: user?.name || '',
        customer_phone: user?.phone || '',
        customer_country_code: '+1',
        customer_email: user?.email || '',
        delivery_area_id: '',
        time_slot_id: '',
        full_address: '',
        city: '',
        pincode: '',
        landmark: '',
        payment_method: 'COD',
        notes: '',
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const selectedDeliveryArea = deliveryAreas.find(
        (area) => area.id === parseInt(formData.delivery_area_id)
    );
    const deliveryCharge = selectedDeliveryArea ? parseFloat(selectedDeliveryArea.delivery_charge) : 0;
    const finalTotal = totalAmount + deliveryCharge;

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        // Clear error for this field
        if (errors[name]) {
            setErrors((prev) => ({ ...prev, [name]: '' }));
        }
    };

    const handleAddressSelect = (address: SavedAddress) => {
        setFormData((prev) => ({
            ...prev,
            full_address: address.full_address,
            city: address.city,
            pincode: address.pincode,
            landmark: address.landmark,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        setIsSubmitting(true);

        try {
            const response = await axios.post('/checkout/place-order', formData);
            handleApiResponse(response.data);

            // Redirect to order confirmation page
            setTimeout(() => {
                router.visit(`/order/confirmation/${response.data.order_no}`);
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
            <Head title="Checkout" />

            <div className="min-h-screen flex flex-col bg-gray-50">
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    {/* Header */}
                    <div className="bg-white border-b shadow-sm">
                        <div className="container mx-auto px-4 py-6">
                            <Link
                                href="/cart"
                                className="inline-flex items-center text-green-600 hover:text-green-700 mb-3"
                            >
                                <ArrowLeft className="h-4 w-4 mr-2" />
                                Back to Cart
                            </Link>
                            <h1 className="text-3xl font-bold text-gray-900">Checkout</h1>
                            {user && (
                                <p className="text-gray-600 mt-1">Welcome back, {user.name}!</p>
                            )}
                        </div>
                    </div>

                    {/* Auth Prompt for Guest Users */}
                    {showAuthPrompt && !continueAsGuest ? (
                        <div className="container mx-auto px-4 py-8">
                            <div className="max-w-2xl mx-auto">
                                <div className="bg-white rounded-lg shadow-lg p-8">
                                    <div className="text-center mb-8">
                                        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <User className="h-10 w-10 text-green-600" />
                                        </div>
                                        <h2 className="text-2xl font-bold text-gray-900 mb-2">
                                            Login or Continue as Guest
                                        </h2>
                                        <p className="text-gray-600">
                                            Login to save addresses and enjoy faster checkout
                                        </p>
                                    </div>

                                    <div className="space-y-4">
                                        {/* Login Button */}
                                        <Link
                                            href={`/login?redirect=${encodeURIComponent('/checkout')}`}
                                            className="w-full flex items-center justify-center px-6 py-4 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold"
                                        >
                                            <LogIn className="h-5 w-5 mr-2" />
                                            Login to Your Account
                                        </Link>

                                        {/* Register Button */}
                                        <Link
                                            href={`/register?redirect=${encodeURIComponent('/checkout')}`}
                                            className="w-full flex items-center justify-center px-6 py-4 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold"
                                        >
                                            <UserPlus className="h-5 w-5 mr-2" />
                                            Create New Account
                                        </Link>

                                        <div className="relative">
                                            <div className="absolute inset-0 flex items-center">
                                                <div className="w-full border-t border-gray-300"></div>
                                            </div>
                                            <div className="relative flex justify-center text-sm">
                                                <span className="px-2 bg-white text-gray-500">or</span>
                                            </div>
                                        </div>

                                        {/* Continue as Guest */}
                                        <button
                                            onClick={() => setContinueAsGuest(true)}
                                            className="w-full px-6 py-4 border-2 border-gray-300 text-gray-700 rounded-lg hover:border-green-500 hover:bg-green-50 transition font-semibold"
                                        >
                                            Continue as Guest
                                        </button>
                                    </div>

                                    <div className="mt-6 p-4 bg-blue-50 rounded-lg">
                                        <h3 className="font-semibold text-blue-900 mb-2">Benefits of Creating Account:</h3>
                                        <ul className="text-sm text-blue-800 space-y-1">
                                            <li>✓ Save multiple delivery addresses</li>
                                            <li>✓ Faster checkout with saved details</li>
                                            <li>✓ Track your orders easily</li>
                                            <li>✓ Exclusive offers and deals</li>
                                        </ul>
                                    </div>
                                </div>

                                {/* Order Summary - Preview */}
                                <div className="bg-white rounded-lg shadow-sm p-6 mt-6">
                                    <h2 className="text-xl font-bold text-gray-900 mb-4">Order Summary</h2>
                                    <div className="space-y-2">
                                        <div className="flex justify-between text-gray-700">
                                            <span>Items ({itemCount})</span>
                                            <span className="font-semibold">₹{totalAmount.toFixed(2)}</span>
                                        </div>
                                        <div className="flex justify-between text-gray-700">
                                            <span>Delivery Charge</span>
                                            <span className="text-sm text-gray-600">Based on location</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="container mx-auto px-4 py-8">
                            <form onSubmit={handleSubmit}>
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                                    {/* Main Form */}
                                    <div className="lg:col-span-2 space-y-6">
                                        {/* Customer Information */}
                                        <div className="bg-white rounded-lg shadow-sm p-6">
                                            <div className="flex justify-between items-center mb-4">
                                                <h2 className="text-xl font-bold text-gray-900 flex items-center">
                                                    <div className="w-8 h-8 bg-green-100 text-green-600 rounded-full flex items-center justify-center mr-3 text-sm font-bold">
                                                        1
                                                    </div>
                                                    Customer Information
                                                </h2>
                                                {user && (
                                                    <Link
                                                        href="/customer/profile"
                                                        className="text-sm text-green-600 hover:text-green-700 underline"
                                                    >
                                                        View Profile
                                                    </Link>
                                                )}
                                            </div>
                                            {!user && continueAsGuest && (
                                                <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                                                    <p className="text-sm text-yellow-800">
                                                        <strong>Guest Checkout:</strong> You're checking out as a guest.{' '}
                                                        <Link href={`/login?redirect=${encodeURIComponent('/checkout')}`} className="underline hover:text-yellow-900">
                                                            Login
                                                        </Link>{' '}
                                                        or{' '}
                                                        <Link href={`/register?redirect=${encodeURIComponent('/checkout')}`} className="underline hover:text-yellow-900">
                                                            register
                                                        </Link>{' '}
                                                        to save your details.
                                                    </p>
                                                </div>
                                            )}
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        Full Name *
                                                    </label>
                                                    <input
                                                        type="text"
                                                        name="customer_name"
                                                        value={formData.customer_name}
                                                        onChange={handleInputChange}
                                                        className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent ${errors.customer_name ? 'border-red-500' : 'border-gray-300'
                                                            } ${user ? 'bg-gray-50' : ''}`}
                                                        placeholder="Enter your full name"
                                                        readOnly={!!user}
                                                    />
                                                    {errors.customer_name && (
                                                        <p className="text-red-500 text-sm mt-1">{errors.customer_name}</p>
                                                    )}
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        Phone Number *
                                                    </label>
                                                    {user ? (
                                                        <input
                                                            type="tel"
                                                            name="customer_phone"
                                                            value={formData.customer_phone}
                                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-gray-50"
                                                            readOnly
                                                        />
                                                    ) : (
                                                        <PhoneInput
                                                            value={formData.customer_country_code + formData.customer_phone}
                                                            onChange={(phone, country) => {
                                                                const cleanPhone = phone.replace(country.dialCode, '').trim();
                                                                setFormData({
                                                                    ...formData,
                                                                    customer_phone: cleanPhone,
                                                                    customer_country_code: '+' + country.dialCode,
                                                                });
                                                            }}
                                                            defaultCountry="us"
                                                            error={errors.customer_phone}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Delivery Address */}
                                        <div className="bg-white rounded-lg shadow-sm p-6">
                                            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                                                <div className="w-8 h-8 bg-green-100 text-green-600 rounded-full flex items-center justify-center mr-3 text-sm font-bold">
                                                    2
                                                </div>
                                                Delivery Address
                                            </h2>

                                            {/* Saved Addresses - Only for logged in users */}
                                            {user && savedAddresses.length > 0 && (
                                                <div className="mb-4">
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        <MapPin className="inline h-4 w-4 mr-1" />
                                                        Select Saved Address
                                                    </label>
                                                    <div className="space-y-2">
                                                        {savedAddresses.map((address) => (
                                                            <button
                                                                key={address.id}
                                                                type="button"
                                                                onClick={() => handleAddressSelect(address)}
                                                                className="w-full text-left p-3 border border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition"
                                                            >
                                                                <div className="flex items-start">
                                                                    <MapPin className="h-5 w-5 text-gray-400 mr-2 flex-shrink-0 mt-0.5" />
                                                                    <div className="text-sm">
                                                                        <p className="font-medium text-gray-900">
                                                                            {address.full_address}
                                                                        </p>
                                                                        <p className="text-gray-600">
                                                                            {address.city}, {address.pincode}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </button>
                                                        ))}
                                                    </div>
                                                    <div className="my-4 border-t">
                                                        <p className="text-sm text-gray-600 text-center py-2">Or enter a new address below</p>
                                                    </div>
                                                </div>
                                            )}

                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        Full Address *
                                                    </label>
                                                    <textarea
                                                        name="full_address"
                                                        value={formData.full_address}
                                                        onChange={handleInputChange}
                                                        rows={3}
                                                        className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent ${errors.full_address ? 'border-red-500' : 'border-gray-300'
                                                            }`}
                                                        placeholder="House No., Building Name, Street Name"
                                                    />
                                                    {errors.full_address && (
                                                        <p className="text-red-500 text-sm mt-1">{errors.full_address}</p>
                                                    )}
                                                </div>

                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                                            City *
                                                        </label>
                                                        <input
                                                            type="text"
                                                            name="city"
                                                            value={formData.city}
                                                            onChange={handleInputChange}
                                                            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent ${errors.city ? 'border-red-500' : 'border-gray-300'
                                                                }`}
                                                            placeholder="City"
                                                        />
                                                        {errors.city && (
                                                            <p className="text-red-500 text-sm mt-1">{errors.city}</p>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                                            Pincode *
                                                        </label>
                                                        <input
                                                            type="text"
                                                            name="pincode"
                                                            value={formData.pincode}
                                                            onChange={handleInputChange}
                                                            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent ${errors.pincode ? 'border-red-500' : 'border-gray-300'
                                                                }`}
                                                            placeholder="Pincode"
                                                        />
                                                        {errors.pincode && (
                                                            <p className="text-red-500 text-sm mt-1">{errors.pincode}</p>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                                            Landmark
                                                        </label>
                                                        <input
                                                            type="text"
                                                            name="landmark"
                                                            value={formData.landmark}
                                                            onChange={handleInputChange}
                                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                                            placeholder="Optional"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Delivery Details */}
                                        <div className="bg-white rounded-lg shadow-sm p-6">
                                            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                                                <div className="w-8 h-8 bg-green-100 text-green-600 rounded-full flex items-center justify-center mr-3 text-sm font-bold">
                                                    3
                                                </div>
                                                Delivery Details
                                            </h2>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        <Truck className="inline h-4 w-4 mr-1" />
                                                        Delivery Area *
                                                    </label>
                                                    <select
                                                        name="delivery_area_id"
                                                        value={formData.delivery_area_id}
                                                        onChange={handleInputChange}
                                                        className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent ${errors.delivery_area_id ? 'border-red-500' : 'border-gray-300'
                                                            }`}
                                                    >
                                                        <option value="">Select delivery area</option>
                                                        {deliveryAreas.map((area) => (
                                                            <option key={area.id} value={area.id}>
                                                                {area.name} - ₹{parseFloat(area.delivery_charge).toFixed(2)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    {errors.delivery_area_id && (
                                                        <p className="text-red-500 text-sm mt-1">{errors.delivery_area_id}</p>
                                                    )}
                                                </div>

                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                                        <Clock className="inline h-4 w-4 mr-1" />
                                                        Delivery Time Slot *
                                                    </label>
                                                    <select
                                                        name="time_slot_id"
                                                        value={formData.time_slot_id}
                                                        onChange={handleInputChange}
                                                        className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent ${errors.time_slot_id ? 'border-red-500' : 'border-gray-300'
                                                            }`}
                                                    >
                                                        <option value="">Select time slot</option>
                                                        {timeSlots.map((slot) => (
                                                            <option key={slot.id} value={slot.id}>
                                                                {slot.min_time} - {slot.max_time}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    {errors.time_slot_id && (
                                                        <p className="text-red-500 text-sm mt-1">{errors.time_slot_id}</p>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="mt-4">
                                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                                    Delivery Notes (Optional)
                                                </label>
                                                <textarea
                                                    name="notes"
                                                    value={formData.notes}
                                                    onChange={handleInputChange}
                                                    rows={2}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                                                    placeholder="Any special instructions for delivery"
                                                />
                                            </div>
                                        </div>

                                        {/* Payment Method */}
                                        <div className="bg-white rounded-lg shadow-sm p-6">
                                            <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                                                <div className="w-8 h-8 bg-green-100 text-green-600 rounded-full flex items-center justify-center mr-3 text-sm font-bold">
                                                    4
                                                </div>
                                                Payment Method
                                            </h2>

                                            <div className="space-y-3">
                                                <label className="flex items-center p-4 border-2 border-gray-300 rounded-lg cursor-pointer hover:border-green-500 transition">
                                                    <input
                                                        type="radio"
                                                        name="payment_method"
                                                        value="COD"
                                                        checked={formData.payment_method === 'COD'}
                                                        onChange={handleInputChange}
                                                        className="w-4 h-4 text-green-600 focus:ring-green-500"
                                                    />
                                                    <div className="ml-3 flex-grow">
                                                        <div className="flex items-center">
                                                            <ShoppingBag className="h-5 w-5 text-gray-600 mr-2" />
                                                            <span className="font-medium text-gray-900">Cash on Delivery</span>
                                                        </div>
                                                        <p className="text-sm text-gray-600 mt-1">
                                                            Pay when you receive your order
                                                        </p>
                                                    </div>
                                                </label>

                                                <label className="flex items-center p-4 border-2 border-gray-300 rounded-lg cursor-pointer hover:border-green-500 transition opacity-50">
                                                    <input
                                                        type="radio"
                                                        name="payment_method"
                                                        value="ONLINE"
                                                        checked={formData.payment_method === 'ONLINE'}
                                                        onChange={handleInputChange}
                                                        className="w-4 h-4 text-green-600 focus:ring-green-500"
                                                        disabled
                                                    />
                                                    <div className="ml-3 flex-grow">
                                                        <div className="flex items-center">
                                                            <CreditCard className="h-5 w-5 text-gray-600 mr-2" />
                                                            <span className="font-medium text-gray-900">Online Payment</span>
                                                            <span className="ml-2 text-xs bg-gray-200 text-gray-600 px-2 py-1 rounded">
                                                                Coming Soon
                                                            </span>
                                                        </div>
                                                        <p className="text-sm text-gray-600 mt-1">
                                                            Pay online using UPI, Cards, Net Banking
                                                        </p>
                                                    </div>
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Order Summary */}
                                    <div className="lg:col-span-1">
                                        <div className="bg-white rounded-lg shadow-sm p-6 sticky top-4">
                                            <h2 className="text-xl font-bold text-gray-900 mb-4">Order Summary</h2>

                                            {/* Cart Items */}
                                            <div className="space-y-3 mb-4 max-h-64 overflow-y-auto">
                                                {cartItems.map((item) => (
                                                    <div key={item.product.id} className="flex gap-3">
                                                        <img
                                                            src={item.product.pimg}
                                                            alt={item.product.pname}
                                                            className="w-16 h-16 object-cover rounded-lg"
                                                        />
                                                        <div className="flex-grow">
                                                            <h3 className="text-sm font-medium text-gray-900 line-clamp-1">
                                                                {item.product.pname}
                                                            </h3>
                                                            <p className="text-xs text-gray-600">{item.product.pgms}</p>
                                                            <p className="text-sm font-semibold text-green-600">
                                                                {item.quantity} × ₹{parseFloat(item.product.sprice).toFixed(2)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="border-t pt-4 space-y-3">
                                                <div className="flex justify-between text-gray-700">
                                                    <span>Subtotal ({itemCount} items)</span>
                                                    <span className="font-semibold">₹{totalAmount.toFixed(2)}</span>
                                                </div>
                                                <div className="flex justify-between text-gray-700">
                                                    <span>Delivery Charge</span>
                                                    <span className="font-semibold">
                                                        {deliveryCharge > 0 ? `₹${deliveryCharge.toFixed(2)}` : 'FREE'}
                                                    </span>
                                                </div>
                                                <div className="border-t pt-3">
                                                    <div className="flex justify-between text-lg font-bold text-gray-900">
                                                        <span>Total Amount</span>
                                                        <span className="text-green-600">₹{finalTotal.toFixed(2)}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <Button
                                                type="submit"
                                                disabled={isSubmitting}
                                                className="w-full bg-green-600 hover:bg-green-700 text-white py-6 text-lg mt-6"
                                            >
                                                {isSubmitting ? (
                                                    <>
                                                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                                                        Processing...
                                                    </>
                                                ) : (
                                                    <>
                                                        <CheckCircle2 className="mr-2 h-5 w-5" />
                                                        Place Order
                                                    </>
                                                )}
                                            </Button>

                                            {/* Security Badge */}
                                            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                                                <div className="flex items-center text-sm text-gray-600">
                                                    <svg className="h-5 w-5 text-green-600 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                                    </svg>
                                                    <span>Secure checkout</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                    )}
                </main>

                <Footer />
            </div>
        </>
    );
}
