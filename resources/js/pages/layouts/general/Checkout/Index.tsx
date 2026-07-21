import React, { useState, useEffect, useMemo } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import PhoneInput from '@/components/PhoneInput';
import AddressForm from '../components/AddressForm';
import CustomerAddressEntry from '@/components/customer/CustomerAddressEntry';
import FulfillmentTypeBadge from '@/components/customer/FulfillmentTypeBadge';
import DeliveryTipSelector from '@/components/customer/DeliveryTipSelector';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ShoppingBag, MapPin, Clock, CreditCard, Truck, CheckCircle2, Smartphone, Plus, Edit2, Tag, Gift, Wallet } from 'lucide-react';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import { useCart } from '@/contexts/CartContext';
import axios from 'axios';

// Razorpay / Cashfree types
declare global {
    interface Window {
        Razorpay: any;
        Cashfree: any;
    }
}

interface RazorpayOptions {
    key: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    order_id: string;
    handler: (response: RazorpayResponse) => void;
    prefill: {
        name: string;
        email: string;
        contact: string;
    };
    theme: {
        color: string;
    };
}

interface Product {
    id: number;
    pname: string;
    sname: string;
    pprice: string;
    sprice: string;
    pimg: string;
    pgms: string;
    unit?: string;
    stock: string;
    tax_percentage?: number | string;
}

interface CartItem {
    product: Product;
    quantity: number;       // paid qty
    free_qty: number;       // free units from Buy X Get Y
    total_qty: number;      // dispatch qty (paid + free)
    itemTotal: number;
    deal_price: number | null;
    original_price: number;
    deal_id: number | null;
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
    state: string;
    pincode: string;
    landmark: string;
    latitude?: number | null;
    longitude?: number | null;
    address_type: string;
    is_default: number;
    is_deliverable: boolean;
    delivery_charge: number;
    distance_km?: number | null;
    per_km_fee?: number | null;
    is_delivery_charge_pending?: boolean;
    delivery_area_id: number | null;
    delivery_area_name: string | null;
    fulfillment_type?: 'rider' | 'courier';
    fulfillment_label?: string;
    restricted_products?: { product_id: number; product_name: string; reason: string }[];
}

interface DeliveryPreview {
    delivery_charge: number;
    distance_km: number | null;
    per_km_fee: number | null;
    is_delivery_charge_pending: boolean;
    is_free_delivery: boolean;
    delivery_area_name: string | null;
    fulfillment_type?: 'rider' | 'courier';
    fulfillment_label?: string;
    final_amount?: number;
    delivery_tip_amount?: number;
}

interface User {
    id: number;
    name: string;
    email: string;
    phone: string;
    country_code: string;
}

interface CheckoutProps {
    cartItems: CartItem[];
    totalAmount: number;
    itemCount: number;
    timeSlots: TimeSlot[];
    savedAddresses: SavedAddress[];
    cartCount: number;
    user: User | null;
    delivery_mode: string;
    enable_cod: boolean;
    enable_online_payment: boolean;
    enable_cashfree: boolean;
    enable_ccavenue: boolean;
    enable_wallet: boolean;
    min_order_amount: number;
    max_order_amount: number;
    free_delivery_above: number;
    custom_delivery_charge_mode: boolean;
    per_km_fee?: number;
    loyalty_balance: number;
    advance_balance: number;
    loyalty_rupee_value: number;
    referral_code_prefill?: string;
    delivery_tip_settings?: {
        enabled: boolean;
        presets: number[];
        min: number;
        max: number;
    };
}

interface RazorpayResponse {
    razorpay_payment_id: string;
    razorpay_order_id: string;
    razorpay_signature: string;
}

type CheckoutStep = 'phone' | 'otp' | 'registration' | 'checkout';

export default function Checkout({
    cartItems,
    totalAmount,
    itemCount,
    timeSlots,
    savedAddresses,
    cartCount,
    user,
    delivery_mode = 'pincode',
    enable_cod = true,
    enable_online_payment = true,
    enable_cashfree = false,
    enable_ccavenue = false,
    enable_wallet = false,
    min_order_amount = 0,
    max_order_amount = 0,
    free_delivery_above = 0,
    custom_delivery_charge_mode = false,
    per_km_fee = 0,
    loyalty_balance = 0,
    advance_balance = 0,
    loyalty_rupee_value = 0.25,
    referral_code_prefill = '',
    delivery_tip_settings = { enabled: false, presets: [20, 50, 100], min: 10, max: 500 },
}: CheckoutProps) {
    const { settings, googleMapsApiKey } = usePage().props as { settings?: Record<string, string>; googleMapsApiKey?: string };
    const appName = settings?.app_name || settings?.site_title || 'Store Checkout';
    const [step, setStep] = useState<CheckoutStep>(user ? 'checkout' : 'phone');
    const { resetCart } = useCart();
    const [phoneData, setPhoneData] = useState({
        phone: '',
        country_code: '+91',
    });
    const [userExists, setUserExists] = useState(false);
    const [otp, setOtp] = useState('');
    const [isCheckingPhone, setIsCheckingPhone] = useState(false);
    const [isSendingOTP, setIsSendingOTP] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);

    const [registrationData, setRegistrationData] = useState({
        name: '',
        email: '',
        full_address: '',
        city: '',
        state: '',
        pincode: '',
        landmark: '',
        address_type: 'home',
        referral_code: referral_code_prefill,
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

    const [checkoutData, setCheckoutData] = useState({
        time_slot_id: '',
        // Auto-select first available payment method
        payment_method: enable_cod ? 'COD' : (enable_online_payment ? 'RAZORPAY' : (enable_cashfree ? 'CASHFREE' : (enable_ccavenue ? 'CCAVENUE' : ''))),
        notes: '',
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [registrationPinError, setRegistrationPinError] = useState<string | null>(null);

    // Coupon state
    const [couponCode, setCouponCode] = useState('');
    const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
    const [couponError, setCouponError] = useState('');
    const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

    // Loyalty points state
    const [redeemLoyalty, setRedeemLoyalty] = useState(false);
    const loyaltyDiscount = redeemLoyalty
        ? Math.min(Math.round(loyalty_balance * loyalty_rupee_value * 100) / 100, Math.max(0, totalAmount - (appliedCoupon?.discount ?? 0)))
        : 0;
    const loyaltyPointsToUse = loyalty_rupee_value > 0 ? Math.round(loyaltyDiscount / loyalty_rupee_value * 100) / 100 : 0;

    // Advance / wallet balance state
    const [useAdvance, setUseAdvance] = useState(false);
    const advanceDiscount = useAdvance
        ? Math.min(advance_balance, Math.max(0, totalAmount - (appliedCoupon?.discount ?? 0) - loyaltyDiscount))
        : 0;

    const totalDiscount = (appliedCoupon?.discount ?? 0) + loyaltyDiscount + advanceDiscount;

    // Address management state
    const [showAddressForm, setShowAddressForm] = useState(false);
    const [addressFormMode, setAddressFormMode] = useState<'add' | 'edit'>('add');
    const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(null);
    const [addresses, setAddresses] = useState<SavedAddress[]>(savedAddresses);
    const [deliveryPreview, setDeliveryPreview] = useState<DeliveryPreview | null>(null);
    const [loadingDeliveryPreview, setLoadingDeliveryPreview] = useState(false);
    const [deliveryTip, setDeliveryTip] = useState(0);

    // Debug: Log addresses on load
    useEffect(() => {
        console.log('Saved Addresses:', savedAddresses);
        console.log('Current Addresses State:', addresses);
        console.log('Default Address:', addresses.find(addr => addr.is_default === 1 && addr.is_deliverable));
    }, []);

    // Get default deliverable address
    const defaultAddress = addresses.find(addr => addr.is_default === 1 && addr.is_deliverable);
    const previewIsFreeDelivery = deliveryPreview?.is_free_delivery ?? false;
    const isFreeDelivery = !custom_delivery_charge_mode && (previewIsFreeDelivery || (free_delivery_above > 0 && totalAmount >= free_delivery_above));
    const isDeliveryChargePending = custom_delivery_charge_mode && (deliveryPreview?.is_delivery_charge_pending ?? defaultAddress?.is_delivery_charge_pending ?? false);
    const deliveryCharge = custom_delivery_charge_mode
        ? (isDeliveryChargePending ? 0 : (deliveryPreview?.delivery_charge ?? defaultAddress?.delivery_charge ?? 0))
        : (isFreeDelivery ? 0 : (deliveryPreview?.delivery_charge ?? defaultAddress?.delivery_charge ?? 0));
    const previewDistanceKm = deliveryPreview?.distance_km ?? defaultAddress?.distance_km ?? null;
    const previewPerKmFee = deliveryPreview?.per_km_fee ?? defaultAddress?.per_km_fee ?? per_km_fee;
    const selectedFulfillmentType = deliveryPreview?.fulfillment_type ?? defaultAddress?.fulfillment_type ?? 'courier';
    const selectedFulfillmentLabel =
        deliveryPreview?.fulfillment_label ??
        defaultAddress?.fulfillment_label ??
        (selectedFulfillmentType === 'rider' ? 'Delivery partner' : 'Courier delivery');
    const showDeliveryTip =
        delivery_tip_settings.enabled &&
        selectedFulfillmentType === 'rider' &&
        Boolean(defaultAddress?.is_deliverable);
    const previewTipAmount = deliveryPreview?.delivery_tip_amount ?? deliveryTip;
    const discountedSubtotal = Math.max(0, totalAmount - totalDiscount);
    const finalTotal = deliveryPreview?.final_amount ?? (discountedSubtotal + deliveryCharge + (showDeliveryTip ? deliveryTip : 0));
    const isBelowMinOrder = min_order_amount > 0 && totalAmount < min_order_amount;
    const isAboveMaxOrder = max_order_amount > 0 && totalAmount > max_order_amount;
    const freeDeliveryGap = !custom_delivery_charge_mode && free_delivery_above > 0 && !isFreeDelivery
        ? Math.max(0, free_delivery_above - totalAmount)
        : 0;
    const totalGST = cartItems.reduce((sum, item) => {
        const rate = Number(item.product.tax_percentage ?? 0);
        if (rate === 0) return sum;
        return sum + item.itemTotal * rate / (100 + rate);
    }, 0);

    useEffect(() => {
        if (!showDeliveryTip && deliveryTip !== 0) {
            setDeliveryTip(0);
        }
    }, [showDeliveryTip, deliveryTip]);

    useEffect(() => {
        if (step !== 'checkout' || !defaultAddress?.id) {
            setDeliveryPreview(null);
            return;
        }

        let cancelled = false;

        const loadPreview = async () => {
            setLoadingDeliveryPreview(true);
            try {
                const response = await axios.post('/checkout/preview', {
                    address_id: defaultAddress.id,
                    coupon_code: appliedCoupon?.code ?? null,
                    wallet_amount: useAdvance ? advanceDiscount : 0,
                    loyalty_points: redeemLoyalty ? loyaltyPointsToUse : 0,
                    delivery_tip: showDeliveryTip ? deliveryTip : 0,
                });

                if (!cancelled && response.data.success) {
                    setDeliveryPreview(response.data.data);
                }
            } catch {
                if (!cancelled) {
                    setDeliveryPreview(null);
                }
            } finally {
                if (!cancelled) {
                    setLoadingDeliveryPreview(false);
                }
            }
        };

        loadPreview();

        return () => {
            cancelled = true;
        };
    }, [
        step,
        defaultAddress?.id,
        totalAmount,
        appliedCoupon?.code,
        redeemLoyalty,
        useAdvance,
        advanceDiscount,
        loyaltyPointsToUse,
        deliveryTip,
        showDeliveryTip,
    ]);

    const renderDeliveryChargeLabel = () => {
        if (loadingDeliveryPreview) {
            return <span className="text-sm text-muted-foreground">Calculating...</span>;
        }

        if (custom_delivery_charge_mode) {
            if (isDeliveryChargePending) {
                return (
                    <span className="text-amber-600 text-sm">
                        Pin location on map to calculate fee
                    </span>
                );
            }

            if (deliveryCharge > 0) {
                const distanceLabel =
                    previewDistanceKm != null && previewPerKmFee > 0
                        ? ` (${previewDistanceKm.toFixed(1)} km × ₹${previewPerKmFee.toFixed(2)}/km)`
                        : '';
                return `₹${deliveryCharge.toFixed(2)}${distanceLabel}`;
            }

            return 'FREE';
        }

        return deliveryCharge > 0 ? `₹${deliveryCharge.toFixed(2)}` : 'FREE';
    };

    // Handle address form actions
    const handleAddAddress = () => {
        setAddressFormMode('add');
        setEditingAddress(null);
        setShowAddressForm(true);
    };

    const handleEditAddress = (address: SavedAddress) => {
        setAddressFormMode('edit');
        setEditingAddress(address);
        setShowAddressForm(true);
    };

    const handleAddressSuccess = (newAddress: any) => {
        // Check if there's currently a default deliverable address
        const hasDefaultDeliverable = addresses.some(addr => addr.is_default === 1 && addr.is_deliverable);

        // If no default deliverable address exists and this new address is deliverable, make it default
        let finalAddress = { ...newAddress };
        if (!hasDefaultDeliverable && newAddress.is_deliverable && newAddress.is_default !== 1) {
            finalAddress.is_default = 1;
        }

        // Update addresses list
        if (addressFormMode === 'add') {
            // If this is the first address or marked as default, unset other defaults
            if (finalAddress.is_default === 1) {
                const updatedAddresses = addresses.map(addr => ({
                    ...addr,
                    is_default: 0,
                }));
                setAddresses([...updatedAddresses, finalAddress]);
            } else {
                setAddresses([...addresses, finalAddress]);
            }
        } else {
            // If edited address is marked as default, unset other defaults
            if (finalAddress.is_default === 1) {
                setAddresses(addresses.map(addr =>
                    addr.id === finalAddress.id ? finalAddress : { ...addr, is_default: 0 }
                ));
            } else {
                setAddresses(addresses.map(addr => addr.id === finalAddress.id ? finalAddress : addr));
            }
        }

        setShowAddressForm(false);

        // Show success message with delivery info
        let message = addressFormMode === 'add'
            ? `Address added successfully! ${finalAddress.is_deliverable ? `Delivery charge: ₹${finalAddress.delivery_charge.toFixed(2)}` : delivery_mode === 'state' ? 'Not deliverable to your state' : 'Not deliverable to this pincode'}`
            : `Address updated successfully! ${finalAddress.is_deliverable ? `Delivery charge: ₹${finalAddress.delivery_charge.toFixed(2)}` : delivery_mode === 'state' ? 'Not deliverable to your state' : 'Not deliverable to this pincode'}`;

        // Add note if auto-set as default
        if (!hasDefaultDeliverable && finalAddress.is_deliverable && newAddress.is_default !== 1) {
            message += ' (Set as default)';
        }

        handleApiResponse({
            type: newAddress.is_deliverable ? 'success' : 'warning',
            message: message,
        });
    };

    const handleSetDefaultAddress = async (addressId: number) => {
        try {
            const response = await axios.post(`/address/${addressId}/set-default`);
            handleApiResponse(response.data);

            // Update addresses list
            setAddresses(addresses.map(addr => ({
                ...addr,
                is_default: addr.id === addressId ? 1 : 0,
            })));
        } catch (error: any) {
            handleApiError(error);
        }
    };


    // Step 1: Check if phone exists
    const handlePhoneSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsCheckingPhone(true);
        setErrors({});

        try {
            const response = await axios.post('/checkout/check-phone', phoneData);

            if (response.data.exists) {
                setUserExists(true);
                // Phone exists - send OTP immediately
                await sendOTP();
            } else {
                setUserExists(false);
                // New user - send OTP, then show registration form
                await sendOTP();
            }
        } catch (error: any) {
            handleApiError(error);
        } finally {
            setIsCheckingPhone(false);
        }
    };

    // Send OTP
    const sendOTP = async () => {
        setIsSendingOTP(true);
        try {
            const response = await axios.post('/checkout/send-otp', phoneData);
            handleApiResponse(response.data);
            setStep('otp');
        } catch (error: any) {
            handleApiError(error);
            throw error;
        } finally {
            setIsSendingOTP(false);
        }
    };

    // Step 2a: Verify OTP for existing user
    const handleOTPVerifyExisting = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsVerifying(true);
        setErrors({});

        try {
            const response = await axios.post('/checkout/verify-otp', {
                otp,
                ...phoneData
            });
            handleApiResponse(response.data);

            // User logged in successfully - reload checkout page
            window.location.href = '/checkout';
        } catch (error: any) {
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
            }
            handleApiError(error);
        } finally {
            setIsVerifying(false);
        }
    };

    // Step 2b: Verify OTP and show registration for new user
    const handleOTPVerifyNew = async (e: React.FormEvent) => {
        e.preventDefault();
        setStep('registration');
    };

    // Step 3: Register new user with OTP verification
    const handleRegistration = async (e: React.FormEvent) => {
        e.preventDefault();

        if (registrationData.latitude == null || registrationData.longitude == null) {
            setRegistrationPinError('Please pin your delivery location on the map.');
            return;
        }

        setRegistrationPinError(null);
        setIsVerifying(true);
        setErrors({});

        try {
            const response = await axios.post('/checkout/verify-and-register', {
                otp,
                ...phoneData,
                ...registrationData,
            });
            handleApiResponse(response.data);

            // User registered and logged in successfully - reload checkout page
            window.location.href = '/checkout';
        } catch (error: any) {
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
            }
            handleApiError(error);
        } finally {
            setIsVerifying(false);
        }
    };

    // Apply coupon code
    const handleApplyCoupon = async () => {
        if (!couponCode.trim()) return;
        setIsApplyingCoupon(true);
        setCouponError('');
        try {
            const response = await axios.post('/checkout/apply-coupon', {
                code: couponCode.trim(),
                order_total: totalAmount,
            });
            if (response.data.valid) {
                setAppliedCoupon({ code: couponCode.trim().toUpperCase(), discount: response.data.discount });
                setCouponCode('');
            } else {
                setCouponError(response.data.message || 'Invalid coupon code.');
            }
        } catch (error: any) {
            setCouponError(error.response?.data?.message || 'Failed to apply coupon.');
        } finally {
            setIsApplyingCoupon(false);
        }
    };

    // Step 4: Place order
    const handlePlaceOrder = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        setIsSubmitting(true);

        try {
            // If payment method is Razorpay, initiate payment
            if (checkoutData.payment_method === 'RAZORPAY') {
                await handleRazorpayPayment();
            } else if (checkoutData.payment_method === 'CASHFREE') {
                await handleCashfreePayment();
            } else if (checkoutData.payment_method === 'CCAVENUE') {
                await handleCcavenuePayment();
            } else {
                // COD order
                const response = await axios.post('/checkout/place-order', {
                    ...checkoutData,
                    coupon_code: appliedCoupon?.code ?? null,
                    redeem_loyalty: redeemLoyalty,
                    use_advance: useAdvance,
                    delivery_tip: showDeliveryTip ? deliveryTip : 0,
                });
                handleApiResponse(response.data);

                // Redirect to order confirmation page
                setTimeout(() => {
                    resetCart();
                    router.visit(`/order/confirmation/${response.data.order_no}`);
                }, 1500);
            }
        } catch (error: any) {
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
            }
            handleApiError(error);
        } finally {
            if (checkoutData.payment_method !== 'RAZORPAY' && checkoutData.payment_method !== 'CASHFREE' && checkoutData.payment_method !== 'CCAVENUE') {
                setIsSubmitting(false);
            }
        }
    };

    // Handle Razorpay Payment
    const handleRazorpayPayment = async () => {
        try {
            // Load Razorpay script if not already loaded
            if (!window.Razorpay) {
                const script = document.createElement('script');
                script.src = 'https://checkout.razorpay.com/v1/checkout.js';
                script.async = true;
                document.body.appendChild(script);

                await new Promise((resolve, reject) => {
                    script.onload = resolve;
                    script.onerror = reject;
                });
            }

            // Create Razorpay order
            const orderResponse = await axios.post('/checkout/create-razorpay-order', {
                time_slot_id: checkoutData.time_slot_id,
                notes: checkoutData.notes,
                coupon_code: appliedCoupon?.code ?? null,
                redeem_loyalty: redeemLoyalty,
                use_advance: useAdvance,
                delivery_tip: showDeliveryTip ? deliveryTip : 0,
            });

            const { razorpay_order_id, razorpay_key, amount, order_no, user_name, user_email, user_phone } = orderResponse.data;

            // Razorpay options
            const options: RazorpayOptions = {
                key: razorpay_key,
                amount: amount * 100, // Amount in paise
                currency: 'INR',
                name: appName,
                description: `Order #${order_no}`,
                order_id: razorpay_order_id,
                handler: async (response: RazorpayResponse) => {
                    // Payment successful, verify and place order
                    try {
                        const verifyResponse = await axios.post('/checkout/verify-razorpay-payment', {
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature,
                            time_slot_id: checkoutData.time_slot_id,
                            notes: checkoutData.notes,
                        });

                        handleApiResponse(verifyResponse.data);

                        // Redirect to order confirmation page
                        setTimeout(() => {
                            resetCart();
                            router.visit(`/order/confirmation/${verifyResponse.data.order_no}`);
                        }, 1500);
                    } catch (error: any) {
                        handleApiError(error);
                        setIsSubmitting(false);
                    }
                },
                prefill: {
                    name: user_name,
                    email: user_email,
                    contact: user_phone,
                },
                theme: {
                    color: '#16a34a', // Green color
                },
            };

            const rzp = new window.Razorpay(options);

            rzp.on('payment.failed', function (response: any) {
                handleApiError({
                    response: {
                        data: {
                            message: 'Payment failed. Please try again.'
                        }
                    }
                });
                setIsSubmitting(false);
            });

            rzp.open();
        } catch (error: any) {
            handleApiError(error);
            setIsSubmitting(false);
        }
    };

    // Handle Cashfree Payment
    const handleCashfreePayment = async () => {
        try {
            // Load Cashfree SDK if not already loaded
            if (!window.Cashfree) {
                const script = document.createElement('script');
                script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
                script.async = true;
                document.body.appendChild(script);

                await new Promise((resolve, reject) => {
                    script.onload = resolve;
                    script.onerror = reject;
                });
            }

            // Create Cashfree order on server
            const orderResponse = await axios.post('/checkout/create-cashfree-order', {
                time_slot_id: checkoutData.time_slot_id,
                notes: checkoutData.notes,
                coupon_code: appliedCoupon?.code ?? null,
                redeem_loyalty: redeemLoyalty,
                use_advance: useAdvance,
                delivery_tip: showDeliveryTip ? deliveryTip : 0,
            });

            const { payment_session_id, cashfree_mode } = orderResponse.data;

            // Initialize Cashfree and open checkout
            const cashfree = window.Cashfree({ mode: cashfree_mode === 'sandbox' ? 'sandbox' : 'production' });

            // Cart will be cleared server-side on successful return
            resetCart();

            cashfree.checkout({
                paymentSessionId: payment_session_id,
                returnUrl: window.location.origin + '/checkout/cashfree-return',
            });

        } catch (error: any) {
            handleApiError(error);
            setIsSubmitting(false);
        }
    };

    // Handle CC Avenue Payment (redirect-based)
    const handleCcavenuePayment = async () => {
        try {
            const orderResponse = await axios.post('/checkout/create-ccavenue-order', {
                time_slot_id: checkoutData.time_slot_id,
                notes: checkoutData.notes,
                coupon_code: appliedCoupon?.code ?? null,
                redeem_loyalty: redeemLoyalty,
                use_advance: useAdvance,
                delivery_tip: showDeliveryTip ? deliveryTip : 0,
            });

            const { enc_request, access_code, payment_url } = orderResponse.data;

            // CC Avenue requires an HTML form POST redirect
            const form = document.createElement('form');
            form.method = 'POST';
            form.action = payment_url;

            const encInput = document.createElement('input');
            encInput.type = 'hidden';
            encInput.name = 'encRequest';
            encInput.value = enc_request;
            form.appendChild(encInput);

            const accessInput = document.createElement('input');
            accessInput.type = 'hidden';
            accessInput.name = 'access_code';
            accessInput.value = access_code;
            form.appendChild(accessInput);

            document.body.appendChild(form);
            resetCart();
            form.submit();

        } catch (error: any) {
            handleApiError(error);
            setIsSubmitting(false);
        }
    };

    const handleAddressSelect = (address: SavedAddress) => {
        setCheckoutData((prev) => ({
            ...prev,
            delivery_area_id: '', // Will be set after checking pincode
        }));
        setRegistrationData((prev) => ({
            ...prev,
            full_address: address.full_address,
            city: address.city,
            state: address.state || '',
            pincode: address.pincode || '',
            landmark: address.landmark,
            address_type: address.address_type,
        }));
    };

    return (
        <>
            <Head title="Checkout" />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    {/* Header */}
                    <div className="bg-card border-b shadow-sm">
                        <div className="container mx-auto px-4 py-6">
                            <Link
                                href="/cart"
                                className="inline-flex items-center text-primary hover:text-primary mb-3"
                            >
                                <ArrowLeft className="h-4 w-4 mr-2" />
                                Back to Cart
                            </Link>
                            <h1 className="text-3xl font-bold text-foreground">Checkout</h1>
                            {user && (
                                <p className="text-muted-foreground mt-1">Welcome back, {user.name}!</p>
                            )}
                        </div>
                    </div>

                    <div className="container mx-auto px-4 py-8">
                        {/* Phone Number Entry Step */}
                        {step === 'phone' && (
                            <div className="max-w-md mx-auto">
                                <div className="bg-card rounded-lg shadow-lg p-8">
                                    <div className="text-center mb-8">
                                        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Smartphone className="h-10 w-10 text-primary" />
                                        </div>
                                        <h2 className="text-2xl font-bold text-foreground mb-2">
                                            Enter Your Phone Number
                                        </h2>
                                        <p className="text-muted-foreground">
                                            We'll send you an OTP to verify your number
                                        </p>
                                    </div>

                                    <form onSubmit={handlePhoneSubmit} className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Phone Number *
                                            </label>
                                            <PhoneInput
                                                value={phoneData.country_code + phoneData.phone}
                                                onChange={(phone, country) => {
                                                    const cleanPhone = phone.replace('+' + country.dialCode, '').trim();
                                                    setPhoneData({
                                                        phone: cleanPhone,
                                                        country_code: '+' + country.dialCode,
                                                    });
                                                }}
                                                defaultCountry="in"
                                                error={errors.phone}
                                            />
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={isCheckingPhone || isSendingOTP || !phoneData.phone}
                                            className="w-full bg-primary hover:bg-primary/90 text-white py-6"
                                        >
                                            {isCheckingPhone || isSendingOTP ? (
                                                <>
                                                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                                                    Processing...
                                                </>
                                            ) : (
                                                'Continue'
                                            )}
                                        </Button>
                                    </form>
                                </div>

                                {/* Order Summary Preview */}
                                <div className="bg-card rounded-lg shadow-sm p-6 mt-6">
                                    <h2 className="text-xl font-bold text-foreground mb-4">Order Summary</h2>
                                    <div className="space-y-2">
                                        <div className="flex justify-between text-muted-foreground">
                                            <span>Items ({itemCount})</span>
                                            <span className="font-semibold text-price-text">₹{totalAmount.toFixed(2)}</span>
                                        </div>
                                        {totalGST > 0 && (
                                            <div className="flex justify-between text-xs text-muted-foreground">
                                                <span>GST (incl. in price)</span>
                                                <span>₹{totalGST.toFixed(2)}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* OTP Verification Step */}
                        {step === 'otp' && (
                            <div className="max-w-md mx-auto">
                                <div className="bg-card rounded-lg shadow-lg p-8">
                                    <div className="text-center mb-8">
                                        <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                                            <Smartphone className="h-10 w-10 text-primary" />
                                        </div>
                                        <h2 className="text-2xl font-bold text-foreground mb-2">
                                            Verify OTP
                                        </h2>
                                        <p className="text-muted-foreground">
                                            Enter the 6-digit code sent to {phoneData.country_code} {phoneData.phone}
                                        </p>
                                        <button
                                            onClick={() => setStep('phone')}
                                            className="text-sm text-primary hover:text-primary mt-2"
                                        >
                                            Change number
                                        </button>
                                    </div>

                                    <form onSubmit={userExists ? handleOTPVerifyExisting : handleOTPVerifyNew} className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Enter OTP *
                                            </label>
                                            <div className="flex gap-2 justify-center">
                                                {[0, 1, 2, 3, 4, 5].map((index) => (
                                                    <input
                                                        key={index}
                                                        id={`otp-${index}`}
                                                        type="text"
                                                        maxLength={1}
                                                        value={otp[index] || ''}
                                                        onChange={(e) => {
                                                            const value = e.target.value.replace(/\D/g, '');
                                                            if (value) {
                                                                const newOtp = otp.split('');
                                                                newOtp[index] = value;
                                                                setOtp(newOtp.join(''));

                                                                // Auto-focus next input
                                                                if (index < 5) {
                                                                    document.getElementById(`otp-${index + 1}`)?.focus();
                                                                }
                                                            }
                                                        }}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Backspace' && !otp[index] && index > 0) {
                                                                // Focus previous input on backspace
                                                                document.getElementById(`otp-${index - 1}`)?.focus();
                                                            } else if (e.key === 'Backspace') {
                                                                // Clear current input
                                                                const newOtp = otp.split('');
                                                                newOtp[index] = '';
                                                                setOtp(newOtp.join(''));
                                                            }
                                                        }}
                                                        onPaste={(e) => {
                                                            e.preventDefault();
                                                            const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                                                            setOtp(pastedData);
                                                            // Focus last filled input
                                                            const lastIndex = Math.min(pastedData.length - 1, 5);
                                                            document.getElementById(`otp-${lastIndex}`)?.focus();
                                                        }}
                                                        className={`w-12 h-14 text-center text-2xl font-semibold border-2 rounded-lg focus:ring-2 focus:ring-ring focus:border-primary ${errors.otp ? 'border-red-500' : 'border-border'
                                                            }`}
                                                    />
                                                ))}
                                            </div>
                                            {errors.otp && (
                                                <p className="text-red-500 text-sm mt-2 text-center">{errors.otp}</p>
                                            )}
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={isVerifying || otp.length !== 6}
                                            className="w-full bg-primary hover:bg-primary/90 text-white py-6"
                                        >
                                            {isVerifying ? (
                                                <>
                                                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                                                    Verifying...
                                                </>
                                            ) : (
                                                'Verify OTP'
                                            )}
                                        </Button>

                                        <button
                                            type="button"
                                            onClick={sendOTP}
                                            disabled={isSendingOTP}
                                            className="w-full text-sm text-primary hover:text-primary py-2"
                                        >
                                            {isSendingOTP ? 'Sending...' : 'Resend OTP'}
                                        </button>
                                    </form>
                                </div>
                            </div>
                        )}

                        {/* Registration Form Step (for new users) */}
                        {step === 'registration' && (
                            <div className="max-w-2xl mx-auto">
                                <div className="bg-card rounded-lg shadow-lg p-8">
                                    <h2 className="text-2xl font-bold text-foreground mb-6">Complete Your Registration</h2>

                                    <form onSubmit={handleRegistration} className="space-y-6">
                                        {/* Display Phone Number */}
                                        <div className="bg-primary/5 border border-primary/30 rounded-lg p-4">
                                            <label className="block text-sm font-medium text-muted-foreground mb-1">
                                                Phone Number
                                            </label>
                                            <p className="text-lg font-semibold text-foreground">
                                                {phoneData.country_code} {phoneData.phone}
                                            </p>
                                            <p className="text-xs text-muted-foreground mt-1">
                                                This phone number will be used for your account
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    Full Name *
                                                </label>
                                                <input
                                                    type="text"
                                                    value={registrationData.name}
                                                    onChange={(e) => setRegistrationData({ ...registrationData, name: e.target.value })}
                                                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent ${errors.name ? 'border-red-500' : 'border-border'
                                                        }`}
                                                    placeholder="Enter your name"
                                                />
                                                {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
                                            </div>

                                            <div>
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    Email (Optional)
                                                </label>
                                                <input
                                                    type="email"
                                                    value={registrationData.email}
                                                    onChange={(e) => setRegistrationData({ ...registrationData, email: e.target.value })}
                                                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent ${errors.email ? 'border-red-500' : 'border-border'
                                                        }`}
                                                    placeholder="your@email.com"
                                                />
                                                {errors.email && <p className="text-red-500 text-sm mt-1">{errors.email}</p>}
                                            </div>
                                        </div>

                                        <CustomerAddressEntry
                                            apiKey={googleMapsApiKey || ''}
                                            latitude={registrationData.latitude}
                                            longitude={registrationData.longitude}
                                            addressQuery={registrationAddressQuery}
                                            pinError={registrationPinError}
                                            onAddressChange={(parsed, options) => {
                                                if (parsed.latitude != null && parsed.longitude != null) {
                                                    setRegistrationPinError(null);
                                                }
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
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Full Address *
                                            </label>
                                            <textarea
                                                value={registrationData.full_address}
                                                onChange={(e) => setRegistrationData({ ...registrationData, full_address: e.target.value })}
                                                rows={3}
                                                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent ${errors.full_address ? 'border-red-500' : 'border-border'
                                                    }`}
                                                placeholder="House No., Building Name, Street Name"
                                            />
                                            {errors.full_address && <p className="text-red-500 text-sm mt-1">{errors.full_address}</p>}
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    City *
                                                </label>
                                                <input
                                                    type="text"
                                                    value={registrationData.city}
                                                    onChange={(e) => setRegistrationData({ ...registrationData, city: e.target.value })}
                                                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent ${errors.city ? 'border-red-500' : 'border-border'
                                                        }`}
                                                    placeholder="City"
                                                />
                                                {errors.city && <p className="text-red-500 text-sm mt-1">{errors.city}</p>}
                                            </div>

                                            <div>
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    State <span className="text-red-500">*</span>
                                                </label>
                                                <select
                                                    value={registrationData.state}
                                                    onChange={(e) => setRegistrationData({ ...registrationData, state: e.target.value })}
                                                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent bg-background ${errors.state ? 'border-red-500' : 'border-border'}`}
                                                    required
                                                >
                                                    <option value="">Select state...</option>
                                                    {['Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'].map((s) => (
                                                        <option key={s} value={s}>{s}</option>
                                                    ))}
                                                </select>
                                                {errors.state && <p className="text-red-500 text-sm mt-1">{errors.state}</p>}
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                {delivery_mode === 'pincode' ? 'Pincode *' : 'Pincode (Optional)'}
                                            </label>
                                            <input
                                                type="text"
                                                value={registrationData.pincode}
                                                onChange={(e) => setRegistrationData({ ...registrationData, pincode: e.target.value })}
                                                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent ${errors.pincode ? 'border-red-500' : 'border-border'
                                                    }`}
                                                placeholder={delivery_mode === 'pincode' ? 'Pincode' : 'Pincode (optional)'}
                                                required={delivery_mode === 'pincode'}
                                            />
                                            {errors.pincode && <p className="text-red-500 text-sm mt-1">{errors.pincode}</p>}
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Landmark
                                            </label>
                                            <input
                                                type="text"
                                                value={registrationData.landmark}
                                                onChange={(e) => setRegistrationData({ ...registrationData, landmark: e.target.value })}
                                                className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                placeholder="Optional"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Referral Code (Optional)
                                            </label>
                                            <input
                                                type="text"
                                                value={registrationData.referral_code}
                                                onChange={(e) => setRegistrationData({ ...registrationData, referral_code: e.target.value.toUpperCase() })}
                                                className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                placeholder="Enter referral code if you have one"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                Address Type *
                                            </label>
                                            <div className="flex gap-4">
                                                {['home', 'work', 'other'].map((type) => (
                                                    <label key={type} className="flex items-center cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            name="address_type"
                                                            value={type}
                                                            checked={registrationData.address_type === type}
                                                            onChange={(e) => setRegistrationData({ ...registrationData, address_type: e.target.value })}
                                                            className="w-4 h-4 text-primary focus:ring-ring"
                                                        />
                                                        <span className="ml-2 text-muted-foreground capitalize">{type}</span>
                                                    </label>
                                                ))}
                                            </div>
                                            {errors.address_type && <p className="text-red-500 text-sm mt-1">{errors.address_type}</p>}
                                        </div>

                                        <Button
                                            type="submit"
                                            disabled={isVerifying}
                                            className="w-full bg-primary hover:bg-primary/90 text-white py-6"
                                        >
                                            {isVerifying ? (
                                                <>
                                                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                                                    Creating Account...
                                                </>
                                            ) : (
                                                <>
                                                    <CheckCircle2 className="mr-2 h-5 w-5" />
                                                    Complete Registration
                                                </>
                                            )}
                                        </Button>
                                    </form>
                                </div>
                            </div>
                        )}

                        {/* Checkout Form (for logged in users) */}
                        {step === 'checkout' && user && (
                            <form onSubmit={handlePlaceOrder}>
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                                    {/* Main Form */}
                                    <div className="lg:col-span-2 space-y-6">
                                        {/* Delivery Address */}
                                        <div className="bg-card rounded-lg shadow-sm p-6">
                                            <div className="flex items-center justify-between mb-4">
                                                <h2 className="text-xl font-bold text-foreground flex items-center">
                                                    <MapPin className="h-5 w-5 mr-2 text-primary" />
                                                    Delivery Address
                                                </h2>
                                                <Button
                                                    type="button"
                                                    onClick={handleAddAddress}
                                                    size="sm"
                                                    className="bg-primary hover:bg-primary/90 text-white"
                                                >
                                                    <Plus className="h-4 w-4 mr-1" />
                                                    Add Address
                                                </Button>
                                            </div>

                                            {addresses.length === 0 ? (
                                                <div className="text-center py-8">
                                                    <MapPin className="h-12 w-12 text-muted mx-auto mb-3" />
                                                    <p className="text-muted-foreground mb-4">No delivery addresses saved</p>
                                                    <Button
                                                        type="button"
                                                        onClick={handleAddAddress}
                                                        className="bg-primary hover:bg-primary/90 text-white"
                                                    >
                                                        <Plus className="h-4 w-4 mr-2" />
                                                        Add Your First Address
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div className="space-y-3">
                                                    {addresses.map((address) => (
                                                        <div
                                                            key={address.id}
                                                            className={`p-4 border-2 rounded-lg ${address.is_deliverable
                                                                ? address.is_default === 1
                                                                    ? 'border-green-500 bg-green-50'
                                                                    : 'border-green-500/60 bg-green-50/40'
                                                                : 'border-red-500 bg-red-50'
                                                                }`}
                                                        >
                                                            <div className="flex items-start justify-between">
                                                                <div className="flex items-start flex-grow">
                                                                    <MapPin className="h-5 w-5 text-muted-foreground mr-3 flex-shrink-0 mt-0.5" />
                                                                    <div className="flex-grow">
                                                                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                                            <span className="text-xs font-semibold text-muted-foreground uppercase bg-muted px-2 py-0.5 rounded">
                                                                                {address.address_type}
                                                                            </span>
                                                                            {address.is_default === 1 && (
                                                                                <span className="text-xs font-semibold text-primary bg-primary/20 px-2 py-0.5 rounded">
                                                                                    Default
                                                                                </span>
                                                                            )}
                                                                            {address.is_deliverable ? (
                                                                                <>
                                                                                    <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded flex items-center">
                                                                                        <CheckCircle2 className="h-3 w-3 mr-1" />
                                                                                        Deliverable
                                                                                    </span>
                                                                                    {address.fulfillment_type && (
                                                                                        <FulfillmentTypeBadge type={address.fulfillment_type} />
                                                                                    )}
                                                                                </>
                                                                            ) : (
                                                                                <span className="text-xs font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded">
                                                                                    Not Deliverable
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <p className="font-medium text-foreground">{address.full_address}</p>
                                                                        <p className="text-sm text-muted-foreground">
                                                                            {address.city}
                                                                            {delivery_mode === 'state' && address.state ? `, ${address.state}` : address.pincode ? `, ${address.pincode}` : ''}
                                                                            {address.landmark && ` • ${address.landmark}`}
                                                                        </p>
                                                                        {address.is_deliverable && (
                                                                            <p className="text-sm text-primary font-medium mt-1">
                                                                                {custom_delivery_charge_mode
                                                                                    ? address.is_delivery_charge_pending
                                                                                        ? 'Pin location on map to calculate delivery fee'
                                                                                        : address.distance_km != null && (address.per_km_fee ?? per_km_fee) > 0
                                                                                            ? `Delivery: ₹${address.delivery_charge.toFixed(2)} (${address.distance_km.toFixed(1)} km × ₹${(address.per_km_fee ?? per_km_fee).toFixed(2)}/km)`
                                                                                            : `Delivery Charge: ₹${address.delivery_charge.toFixed(2)}`
                                                                                    : `Delivery Charge: ₹${address.delivery_charge.toFixed(2)}`}
                                                                            </p>
                                                                        )}
                                                                        {!address.is_deliverable && (
                                                                            <div className="mt-2 p-2 bg-red-100 border border-red-300 rounded">
                                                                                <p className="text-sm text-red-800">
                                                                                    <strong>Sorry!</strong>{' '}
                                                                                    {delivery_mode === 'state'
                                                                                        ? `We don't deliver to ${address.state || 'your state'} yet.`
                                                                                        : `We don't deliver to pincode ${address.pincode} yet.`}
                                                                                </p>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                                <div className="flex flex-col gap-2 ml-3">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleEditAddress(address)}
                                                                        className="text-primary hover:text-blue-700 p-1 rounded hover:bg-primary/5"
                                                                        title="Edit Address"
                                                                    >
                                                                        <Edit2 className="h-4 w-4" />
                                                                    </button>
                                                                    {address.is_default === 0 && address.is_deliverable && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => handleSetDefaultAddress(address.id)}
                                                                            className="text-xs text-primary hover:text-primary px-2 py-1 rounded hover:bg-primary/5"
                                                                            title="Set as default"
                                                                        >
                                                                            Set Default
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Delivery Details */}
                                        <div className="bg-card rounded-lg shadow-sm p-6">
                                            <h2 className="text-xl font-bold text-foreground mb-4">Delivery Details</h2>

                                            {defaultAddress?.is_deliverable && (
                                                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 px-4 py-3">
                                                    <div>
                                                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                                            Delivery method
                                                        </p>
                                                        <p className="mt-1 text-sm font-semibold text-foreground">
                                                            {selectedFulfillmentLabel}
                                                        </p>
                                                    </div>
                                                    <FulfillmentTypeBadge type={selectedFulfillmentType} />
                                                </div>
                                            )}

                                            <div className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                        <Clock className="inline h-4 w-4 mr-1" />
                                                        Delivery Time Slot *
                                                    </label>
                                                    <select
                                                        name="time_slot_id"
                                                        value={checkoutData.time_slot_id}
                                                        onChange={(e) => setCheckoutData({ ...checkoutData, time_slot_id: e.target.value })}
                                                        className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent text-foreground bg-card ${errors.time_slot_id ? 'border-red-500' : 'border-border'
                                                            }`}
                                                    >
                                                        <option value="" className="text-foreground">Select time slot</option>
                                                        {timeSlots.map((slot) => (
                                                            <option key={slot.id} value={slot.id} className="text-foreground">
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
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    Delivery Notes (Optional)
                                                </label>
                                                <textarea
                                                    value={checkoutData.notes}
                                                    onChange={(e) => setCheckoutData({ ...checkoutData, notes: e.target.value })}
                                                    rows={2}
                                                    className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent text-foreground bg-card"
                                                    placeholder="Any special instructions for delivery"
                                                />
                                            </div>
                                        </div>

                                        {showDeliveryTip && (
                                            <DeliveryTipSelector
                                                settings={delivery_tip_settings}
                                                value={deliveryTip}
                                                onChange={setDeliveryTip}
                                                disabled={isSubmitting || loadingDeliveryPreview}
                                            />
                                        )}

                                        {/* Payment Method */}
                                        <div className="bg-card rounded-lg shadow-sm p-6">
                                            <h2 className="text-xl font-bold text-foreground mb-4">Payment Method</h2>

                                            <div className="space-y-3">
                                                {enable_cod && (
                                                    <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:border-primary transition">
                                                        <input
                                                            type="radio"
                                                            name="payment_method"
                                                            value="COD"
                                                            checked={checkoutData.payment_method === 'COD'}
                                                            onChange={(e) => setCheckoutData({ ...checkoutData, payment_method: e.target.value })}
                                                            className="w-4 h-4 text-primary focus:ring-ring"
                                                        />
                                                        <div className="ml-3 flex-grow">
                                                            <div className="flex items-center">
                                                                <ShoppingBag className="h-5 w-5 text-muted-foreground mr-2" />
                                                                <span className="font-medium text-foreground">Cash on Delivery</span>
                                                            </div>
                                                            <p className="text-sm text-muted-foreground mt-1">
                                                                Pay when you receive your order
                                                            </p>
                                                        </div>
                                                    </label>
                                                )}

                                                {enable_online_payment && (
                                                    <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:border-primary transition">
                                                        <input
                                                            type="radio"
                                                            name="payment_method"
                                                            value="RAZORPAY"
                                                            checked={checkoutData.payment_method === 'RAZORPAY'}
                                                            onChange={(e) => setCheckoutData({ ...checkoutData, payment_method: e.target.value })}
                                                            className="w-4 h-4 text-primary focus:ring-ring"
                                                        />
                                                        <div className="ml-3 flex-grow">
                                                            <div className="flex items-center">
                                                                <CreditCard className="h-5 w-5 text-muted-foreground mr-2" />
                                                                <span className="font-medium text-foreground">Online Payment (Razorpay)</span>
                                                            </div>
                                                            <p className="text-sm text-muted-foreground mt-1">
                                                                Pay securely using UPI, Cards, Net Banking, Wallets
                                                            </p>
                                                        </div>
                                                    </label>
                                                )}

                                                {enable_cashfree && (
                                                    <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:border-primary transition">
                                                        <input
                                                            type="radio"
                                                            name="payment_method"
                                                            value="CASHFREE"
                                                            checked={checkoutData.payment_method === 'CASHFREE'}
                                                            onChange={(e) => setCheckoutData({ ...checkoutData, payment_method: e.target.value })}
                                                            className="w-4 h-4 text-primary focus:ring-ring"
                                                        />
                                                        <div className="ml-3 flex-grow">
                                                            <div className="flex items-center">
                                                                <CreditCard className="h-5 w-5 text-muted-foreground mr-2" />
                                                                <span className="font-medium text-foreground">Online Payment (Cashfree)</span>
                                                            </div>
                                                            <p className="text-sm text-muted-foreground mt-1">
                                                                Pay securely using UPI, Cards, Net Banking, Wallets
                                                            </p>
                                                        </div>
                                                    </label>
                                                )}

                                                {enable_ccavenue && (
                                                    <label className="flex items-center p-4 border-2 rounded-lg cursor-pointer hover:border-primary transition">
                                                        <input
                                                            type="radio"
                                                            name="payment_method"
                                                            value="CCAVENUE"
                                                            checked={checkoutData.payment_method === 'CCAVENUE'}
                                                            onChange={(e) => setCheckoutData({ ...checkoutData, payment_method: e.target.value })}
                                                            className="w-4 h-4 text-primary focus:ring-ring"
                                                        />
                                                        <div className="ml-3 grow">
                                                            <div className="flex items-center">
                                                                <CreditCard className="h-5 w-5 text-muted-foreground mr-2" />
                                                                <span className="font-medium text-foreground">Online Payment (CC Avenue)</span>
                                                            </div>
                                                            <p className="text-sm text-muted-foreground mt-1">
                                                                Pay securely using Cards, Net Banking, UPI &amp; more
                                                            </p>
                                                        </div>
                                                    </label>
                                                )}

                                                {!enable_cod && !enable_online_payment && !enable_cashfree && !enable_ccavenue && (
                                                    <p className="text-sm text-destructive p-4 border border-destructive/30 rounded-lg bg-destructive/5">
                                                        No payment methods are currently available. Please contact support.
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Savings — Coupon / Loyalty / Advance */}
                                        <div className="bg-card rounded-lg shadow-sm p-6">
                                            <h2 className="text-xl font-bold text-foreground mb-4">Savings & Discounts</h2>

                                            {/* Coupon code */}
                                            <div className="mb-4">
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    <Tag className="inline h-4 w-4 mr-1" />
                                                    Coupon Code
                                                </label>
                                                {appliedCoupon ? (
                                                    <div className="flex items-center justify-between p-3 bg-green-50 border border-green-300 rounded-lg">
                                                        <div>
                                                            <span className="font-semibold text-green-700">{appliedCoupon.code}</span>
                                                            <span className="text-sm text-green-600 ml-2">— ₹{appliedCoupon.discount.toFixed(2)} off</span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => setAppliedCoupon(null)}
                                                            className="text-xs text-red-600 hover:text-red-800 font-medium"
                                                        >
                                                            Remove
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div className="flex gap-2">
                                                        <input
                                                            type="text"
                                                            value={couponCode}
                                                            onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setCouponError(''); }}
                                                            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleApplyCoupon())}
                                                            placeholder="Enter coupon code"
                                                            className="flex-1 px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-ring focus:border-primary"
                                                        />
                                                        <Button
                                                            type="button"
                                                            onClick={handleApplyCoupon}
                                                            disabled={isApplyingCoupon || !couponCode.trim()}
                                                            size="sm"
                                                            className="bg-primary hover:bg-primary/90 text-white"
                                                        >
                                                            {isApplyingCoupon ? '...' : 'Apply'}
                                                        </Button>
                                                    </div>
                                                )}
                                                {couponError && <p className="text-red-500 text-xs mt-1">{couponError}</p>}
                                            </div>

                                            {/* Loyalty points */}
                                            {loyalty_balance > 0 && (
                                                <label className="flex items-start gap-3 p-3 border border-border rounded-lg cursor-pointer hover:border-primary/50 mb-3">
                                                    <input
                                                        type="checkbox"
                                                        checked={redeemLoyalty}
                                                        onChange={(e) => setRedeemLoyalty(e.target.checked)}
                                                        className="mt-0.5 w-4 h-4 text-primary focus:ring-ring"
                                                    />
                                                    <div className="flex-grow">
                                                        <div className="flex items-center justify-between">
                                                            <span className="font-medium text-foreground flex items-center gap-1">
                                                                <Gift className="h-4 w-4 text-amber-500" />
                                                                Use Loyalty Points
                                                            </span>
                                                            {redeemLoyalty && loyaltyDiscount > 0 && (
                                                                <span className="text-sm font-semibold text-green-600">−₹{loyaltyDiscount.toFixed(2)}</span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-muted-foreground mt-0.5">
                                                            You have <strong>{loyalty_balance.toFixed(0)} pts</strong> (worth ₹{(loyalty_balance * loyalty_rupee_value).toFixed(2)})
                                                        </p>
                                                    </div>
                                                </label>
                                            )}

                                            {/* Advance / wallet balance */}
                                            {enable_wallet && advance_balance > 0 && (
                                                <label className="flex items-start gap-3 p-3 border border-border rounded-lg cursor-pointer hover:border-primary/50">
                                                    <input
                                                        type="checkbox"
                                                        checked={useAdvance}
                                                        onChange={(e) => setUseAdvance(e.target.checked)}
                                                        className="mt-0.5 w-4 h-4 text-primary focus:ring-ring"
                                                    />
                                                    <div className="flex-grow">
                                                        <div className="flex items-center justify-between">
                                                            <span className="font-medium text-foreground flex items-center gap-1">
                                                                <Wallet className="h-4 w-4 text-blue-500" />
                                                                Use Wallet Balance
                                                            </span>
                                                            {useAdvance && advanceDiscount > 0 && (
                                                                <span className="text-sm font-semibold text-green-600">−₹{advanceDiscount.toFixed(2)}</span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-muted-foreground mt-0.5">
                                                            Available: <strong>₹{advance_balance.toFixed(2)}</strong>
                                                        </p>
                                                    </div>
                                                </label>
                                            )}

                                            {loyalty_balance === 0 && (!enable_wallet || advance_balance === 0) && !appliedCoupon && (
                                                <p className="text-sm text-muted-foreground">No discounts or balance available.</p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Order Summary */}
                                    <div className="lg:col-span-1">
                                        <div className="bg-card rounded-lg shadow-sm p-6 sticky top-4">
                                            <h2 className="text-xl font-bold text-foreground mb-4">Order Summary</h2>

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
                                                            <h3 className="text-sm font-medium text-foreground line-clamp-1">
                                                                {item.product.pname}
                                                            </h3>
                                                            <p className="text-xs text-muted-foreground">{item.product.pgms}{item.product.unit ? ` ${item.product.unit}` : ''}</p>
                                                            {item.free_qty > 0 ? (
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <p className="text-sm font-semibold text-primary">
                                                                        {item.quantity} × ₹{(item.deal_price ?? item.original_price).toFixed(2)}
                                                                    </p>
                                                                    <span className="text-xs bg-green-100 text-green-700 font-semibold px-1.5 py-0.5 rounded">
                                                                        +{item.free_qty} FREE
                                                                    </span>
                                                                </div>
                                                            ) : (
                                                                <p className="text-sm font-semibold text-primary">
                                                                    {item.quantity} × ₹{(item.deal_price ?? parseFloat(item.product.sprice)).toFixed(2)}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>

                                            <div className="border-t pt-4 space-y-3">
                                                <div className="flex justify-between text-muted-foreground">
                                                    <span>Subtotal ({itemCount} items)</span>
                                                    <span className="font-semibold text-price-text">₹{totalAmount.toFixed(2)}</span>
                                                </div>
                                                {totalGST > 0 && (
                                                    <div className="flex justify-between text-xs text-muted-foreground">
                                                        <span>GST (incl. in price)</span>
                                                        <span>₹{totalGST.toFixed(2)}</span>
                                                    </div>
                                                )}
                                                {appliedCoupon && appliedCoupon.discount > 0 && (
                                                    <div className="flex justify-between text-green-600 text-sm">
                                                        <span>Coupon ({appliedCoupon.code})</span>
                                                        <span>−₹{appliedCoupon.discount.toFixed(2)}</span>
                                                    </div>
                                                )}
                                                {loyaltyDiscount > 0 && (
                                                    <div className="flex justify-between text-green-600 text-sm">
                                                        <span>Loyalty points ({loyaltyPointsToUse.toFixed(0)} pts)</span>
                                                        <span>−₹{loyaltyDiscount.toFixed(2)}</span>
                                                    </div>
                                                )}
                                                {advanceDiscount > 0 && (
                                                    <div className="flex justify-between text-green-600 text-sm">
                                                        <span>Wallet balance</span>
                                                        <span>−₹{advanceDiscount.toFixed(2)}</span>
                                                    </div>
                                                )}
                                                <div className="flex justify-between text-muted-foreground">
                                                    <span>Delivery Charge</span>
                                                    <span className="font-semibold text-price-text">
                                                        {renderDeliveryChargeLabel()}
                                                    </span>
                                                </div>
                                                {defaultAddress?.is_deliverable && (
                                                    <div className="flex justify-between text-sm text-muted-foreground">
                                                        <span>Delivery via</span>
                                                        <FulfillmentTypeBadge type={selectedFulfillmentType} />
                                                    </div>
                                                )}
                                                {previewTipAmount > 0 && (
                                                    <div className="flex justify-between text-muted-foreground">
                                                        <span>Delivery partner tip</span>
                                                        <span className="font-semibold text-price-text">₹{previewTipAmount.toFixed(2)}</span>
                                                    </div>
                                                )}
                                                {freeDeliveryGap > 0 && (
                                                    <div className="text-xs text-primary bg-primary/10 rounded-md px-3 py-2">
                                                        Add ₹{freeDeliveryGap.toFixed(2)} more for <strong>FREE delivery</strong>!
                                                    </div>
                                                )}
                                                <div className="border-t pt-3">
                                                    <div className="flex justify-between text-lg font-bold text-foreground">
                                                        <span>Total Amount</span>
                                                        <span className="text-price-text">₹{finalTotal.toFixed(2)}</span>
                                                    </div>
                                                    {totalDiscount > 0 && (
                                                        <p className="text-xs text-green-600 text-right mt-1">You save ₹{totalDiscount.toFixed(2)}!</p>
                                                    )}
                                                </div>
                                                {isBelowMinOrder && (
                                                    <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                                                        Minimum order is ₹{min_order_amount.toFixed(2)}. Add ₹{(min_order_amount - totalAmount).toFixed(2)} more to place order.
                                                    </div>
                                                )}
                                                {isAboveMaxOrder && (
                                                    <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                                                        Maximum order is ₹{max_order_amount.toFixed(2)}. Reduce by ₹{(totalAmount - max_order_amount).toFixed(2)}.
                                                    </div>
                                                )}
                                                {defaultAddress?.restricted_products && defaultAddress.restricted_products.length > 0 && (
                                                    <div className="text-xs text-red-700 bg-red-50 border border-red-300 rounded-md px-3 py-2 space-y-1">
                                                        <p className="font-semibold">Some items cannot be delivered to your address:</p>
                                                        <ul className="list-disc list-inside space-y-0.5">
                                                            {defaultAddress.restricted_products.map(item => (
                                                                <li key={item.product_id}><span className="font-medium">{item.product_name}</span> — {item.reason}</li>
                                                            ))}
                                                        </ul>
                                                        <p className="mt-1">Please remove the restricted items from your cart or choose a different delivery address.</p>
                                                    </div>
                                                )}
                                            </div>

                                            <Button
                                                type="submit"
                                                disabled={isSubmitting || !defaultAddress?.is_deliverable || isBelowMinOrder || isAboveMaxOrder || (defaultAddress?.restricted_products?.length ?? 0) > 0}
                                                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground py-6 text-lg mt-6 disabled:bg-muted disabled:cursor-not-allowed"
                                            >
                                                {isSubmitting ? (
                                                    <>
                                                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                                                        Processing...
                                                    </>
                                                ) : !defaultAddress?.is_deliverable ? (
                                                    'Address Not Deliverable'
                                                ) : (defaultAddress?.restricted_products?.length ?? 0) > 0 ? (
                                                    'Items Restricted for This Address'
                                                ) : isBelowMinOrder ? (
                                                    `Min. Order ₹${min_order_amount.toFixed(2)}`
                                                ) : isAboveMaxOrder ? (
                                                    `Max. Order ₹${max_order_amount.toFixed(2)}`
                                                ) : checkoutData.payment_method === 'RAZORPAY' || checkoutData.payment_method === 'CASHFREE' ? (
                                                    <>
                                                        <CreditCard className="mr-2 h-5 w-5" />
                                                        Proceed to Payment
                                                    </>
                                                ) : (
                                                    <>
                                                        <CheckCircle2 className="mr-2 h-5 w-5" />
                                                        Place Order
                                                    </>
                                                )}
                                            </Button>

                                            {!defaultAddress?.is_deliverable && (
                                                <p className="text-sm text-red-600 text-center mt-2">
                                                    Please add a deliverable address to continue
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </form>
                        )}
                    </div>
                </main>

                <Footer />

                {/* Address Form Modal */}
                {showAddressForm && (
                    <AddressForm
                        mode={addressFormMode}
                        address={editingAddress}
                        delivery_mode={delivery_mode}
                        onClose={() => setShowAddressForm(false)}
                        onSuccess={handleAddressSuccess}
                    />
                )}
            </div>
        </>
    );
}
