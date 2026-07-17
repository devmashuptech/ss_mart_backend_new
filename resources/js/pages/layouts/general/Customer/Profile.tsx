import React, { useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { Button } from '@/components/ui/button';
import { Briefcase, Check, Clock, Copy, CreditCard, Edit2, Gift, Heart, Home, LogOut, MapPin, MapPinned, Package, Plus, RotateCcw, ShoppingBag, Trash2, Truck, User as UserIcon, Wallet, X } from 'lucide-react';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import { toast } from 'sonner';
import axios from 'axios';
import CustomerAddressEntry from '@/components/customer/CustomerAddressEntry';
import OrderDeliveryTrackingMap from '@/components/customer/OrderDeliveryTrackingMap';
import DeliveryPartnerCard from '@/components/customer/DeliveryPartnerCard';
import RiderRatingCard from '@/components/customer/RiderRatingCard';
import FulfillmentTypeBadge, { FulfillmentTypeLabel } from '@/components/customer/FulfillmentTypeBadge';

interface User {
    id: number;
    name: string;
    email: string;
    phone: string;
}

interface Address {
    id: number;
    full_address: string;
    city: string;
    state: string;
    pincode: string;
    landmark: string;
    latitude?: number | null;
    longitude?: number | null;
    is_default: number;
    address_type: string;
    area_name: string;
    delivery_charge: string;
}

const INDIA_STATES = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam',
    'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
    'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
    'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
    'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
    'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

interface OrderItem {
    id: number;
    product_id: number;
    pname: string;
    sname: string;
    pimg: string;
    pgms: string;
    unit?: string;
    quantity: number;
    price: string | number;
}

interface Order {
    id: number;
    order_no: string;
    total_amount: string | number;
    payment_method: string;
    status: string;
    fulfillment_type?: string;
    delivery_charge: string | number;
    delivery_tip_amount?: string | number;
    delivery_notes: string;
    full_address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    landmark?: string;
    latitude?: number | null;
    longitude?: number | null;
    min_time: string;
    max_time: string;
    created_at: string;
    items: OrderItem[];
    cancel_reason?: string;
    cancel_note?: string;
    cancelled_at?: string;
    return_request?: {
        id: number;
        status: string;
        overall_note: string | null;
        admin_note: string | null;
        refund_issued_at: string | null;
        created_at: string;
        items: {
            id: number;
            product_name: string;
            quantity_returned: number;
            unit_price: string;
            return_reason: string;
            return_note: string | null;
        }[];
    } | null;
    delivery_partner?: {
        name: string;
        phone?: string | null;
        avatar_url?: string | null;
        average_rating?: number | null;
        ratings_count?: number;
    } | null;
}

interface WishlistItem {
    id: number;
    pname: string;
    pprice: string;
    sprice: string;
    pimg: string;
    discount: number;
    stock: string;
    pgms?: string;
    unit?: string;
}

interface ProfileProps {
    user: User;
    addresses: Address[];
    orders: Order[];
    wishlist: WishlistItem[];
    cartCount: number;
    delivery_mode: string;
    custom_delivery_charge_mode?: boolean;
    advance_balance: number;
    recent_wallet_credits: Array<{
        id: number;
        type: string;
        credit: string;
        description: string | null;
        transaction_date: string;
    }>;
    referral_code?: string;
    referral_total?: number;
    referral_reward?: number;
    referral_transactions?: Array<{
        referred_name: string;
        reward_type: string;
        reward_value: number;
        awarded_at: string;
    }>;
}

export default function Profile({ user, addresses, orders, wishlist = [], cartCount, delivery_mode = 'pincode', custom_delivery_charge_mode = false, advance_balance = 0, recent_wallet_credits = [], referral_code = '', referral_total = 0, referral_reward = 0, referral_transactions = [] }: ProfileProps) {
    const { googleMapsApiKey } = usePage().props as { googleMapsApiKey?: string };
    const [activeTab, setActiveTab] = useState<'profile' | 'addresses' | 'orders' | 'wishlist' | 'referral'>('profile');
    const [codeCopied, setCodeCopied] = useState(false);
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [isAddingAddress, setIsAddingAddress] = useState(false);
    const [editingAddressId, setEditingAddressId] = useState<number | null>(null);

    const [profileData, setProfileData] = useState({
        name: user.name,
        phone: user.phone,
    });

    const [addressData, setAddressData] = useState({
        full_address: '',
        city: '',
        state: '',
        pincode: '',
        landmark: '',
        address_type: 'home',
        is_default: false,
        latitude: null as number | null,
        longitude: null as number | null,
    });

    const addressQuery = useMemo(
        () => [addressData.full_address, addressData.city, addressData.state, addressData.pincode].filter(Boolean).join(', '),
        [addressData.full_address, addressData.city, addressData.state, addressData.pincode],
    );

    const [pincodeValidation, setPincodeValidation] = useState<{
        valid: boolean;
        area_name?: string;
        delivery_charge?: string;
        message?: string;
    } | null>(null);
    const [addressPinError, setAddressPinError] = useState<string | null>(null);

    const handleProfileSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const response = await axios.post('/customer/profile/update', profileData);
            handleApiResponse(response.data);
            setIsEditingProfile(false);
            router.reload({ only: ['user'] });
        } catch (error) {
            handleApiError(error);
        }
    };

    const validatePincode = async (pincode: string) => {
        if (pincode.length < 6) return;

        try {
            const response = await axios.post('/customer/validate-pincode', { pincode });
            setPincodeValidation(response.data);
        } catch (error) {
            setPincodeValidation({ valid: false, message: 'Invalid pincode' });
        }
    };

    const validateState = async (stateName: string) => {
        if (!stateName) return;

        try {
            const response = await axios.post('/customer/validate-pincode', { state: stateName });
            setPincodeValidation(response.data);
        } catch (error) {
            setPincodeValidation({ valid: false, message: 'Delivery not available in this state' });
        }
    };

    const handleAddressSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (addressData.latitude == null || addressData.longitude == null) {
            setAddressPinError('Please pin your delivery location on the map.');
            return;
        }

        setAddressPinError(null);

        try {
            const url = editingAddressId
                ? `/customer/address/${editingAddressId}/update`
                : '/customer/address/add';

            const response = await axios.post(url, addressData);
            handleApiResponse(response.data);
            setIsAddingAddress(false);
            setEditingAddressId(null);
            resetAddressForm();
            router.reload({ only: ['addresses'] });
        } catch (error) {
            handleApiError(error);
        }
    };

    const handleDeleteAddress = async (id: number) => {
        if (!confirm('Are you sure you want to delete this address?')) return;

        try {
            const response = await axios.delete(`/customer/address/${id}/delete`);
            handleApiResponse(response.data);
            router.reload({ only: ['addresses'] });
        } catch (error) {
            handleApiError(error);
        }
    };

    const handleSetDefault = async (id: number) => {
        try {
            const response = await axios.post(`/customer/address/${id}/set-default`);
            handleApiResponse(response.data);
            router.reload({ only: ['addresses'] });
        } catch (error) {
            handleApiError(error);
        }
    };

    const handleWishlistToggle = async (productId: number) => {
        try {
            const response = await axios.post('/customer/wishlist/toggle', {
                product_id: productId,
            });
            handleApiResponse(response.data);
            router.reload({ only: ['wishlist'] });
        } catch (error) {
            handleApiError(error);
        }
    };

    const resetAddressForm = () => {
        setAddressData({
            full_address: '',
            city: '',
            state: '',
            pincode: '',
            landmark: '',
            address_type: 'home',
            is_default: false,
            latitude: null,
            longitude: null,
        });
        setPincodeValidation(null);
        setAddressPinError(null);
    };

    const startEditAddress = (address: Address) => {
        setAddressData({
            full_address: address.full_address,
            city: address.city,
            state: address.state || '',
            pincode: address.pincode || '',
            landmark: address.landmark,
            address_type: address.address_type,
            is_default: address.is_default === 1,
            latitude: address.latitude != null && address.latitude !== '' ? Number(address.latitude) : null,
            longitude: address.longitude != null && address.longitude !== '' ? Number(address.longitude) : null,
        });
        setEditingAddressId(address.id);
        setIsAddingAddress(true);
        validateState(address.state || '');
        validatePincode(address.pincode || '');
    };

    const getAddressIcon = (type: string) => {
        switch (type) {
            case 'home': return <Home className="h-5 w-5" />;
            case 'work': return <Briefcase className="h-5 w-5" />;
            default: return <MapPinned className="h-5 w-5" />;
        }
    };

    // ── Cancel / Return constants ───────────────────────────────────────────
    const CANCEL_REASONS = [
        'Changed my mind',
        'Ordered by mistake',
        'Found a better price',
        'Delivery time too long',
        'Other',
    ];

    const RETURN_REASONS = [
        'Damaged / defective product',
        'Wrong item delivered',
        'Item missing from order',
        'Quality not as expected',
        'No longer needed',
        'Other',
    ];

    // Cancel modal state
    const [cancelOrder, setCancelOrder] = useState<Order | null>(null);
    const [cancelReason, setCancelReason] = useState('');
    const [cancelNote, setCancelNote] = useState('');
    const [cancelLoading, setCancelLoading] = useState(false);

    const handleCancelOrder = async () => {
        if (!cancelOrder || !cancelReason) return;
        setCancelLoading(true);
        try {
            const response = await axios.patch(`/customer/orders/${cancelOrder.order_no}/cancel`, {
                cancel_reason: cancelReason,
                cancel_note: cancelNote,
            });
            handleApiResponse(response.data);
            setCancelOrder(null);
            setCancelReason('');
            setCancelNote('');
            router.reload({ only: ['orders'] });
        } catch (error) {
            handleApiError(error);
        } finally {
            setCancelLoading(false);
        }
    };

    // Return modal state
    const [returnOrder, setReturnOrder] = useState<Order | null>(null);
    const [returnItems, setReturnItems] = useState<{
        order_item_id: number;
        product_id: number;
        product_name: string;
        quantity_returned: number;
        unit_price: number;
        return_reason: string;
        return_note: string;
        selected: boolean;
        max_qty: number;
    }[]>([]);
    const [returnNote, setReturnNote] = useState('');
    const [returnLoading, setReturnLoading] = useState(false);

    const openReturnModal = (order: Order) => {
        setReturnOrder(order);
        setReturnItems(
            order.items.map((item) => ({
                order_item_id: item.id,
                product_id: item.product_id,
                product_name: item.pname,
                quantity_returned: item.quantity,
                unit_price: parseFloat(String(item.price)),
                return_reason: '',
                return_note: '',
                selected: false,
                max_qty: item.quantity,
            }))
        );
        setReturnNote('');
    };

    const handleReturnRequest = async () => {
        if (!returnOrder) return;
        const selected = returnItems.filter((i) => i.selected);
        if (selected.length === 0) { alert('Please select at least one item to return.'); return; }
        if (selected.some((i) => !i.return_reason)) { alert('Please select a return reason for each selected item.'); return; }
        setReturnLoading(true);
        try {
            const response = await axios.post(`/customer/orders/${returnOrder.order_no}/return`, {
                overall_note: returnNote,
                items: selected.map(({ order_item_id, product_id, product_name, quantity_returned, unit_price, return_reason, return_note }) => ({
                    order_item_id, product_id, product_name,
                    quantity_returned: Math.round(Number(quantity_returned)),
                    unit_price, return_reason, return_note,
                })),
            });
            handleApiResponse(response.data);
            setReturnOrder(null);
            router.reload({ only: ['orders'] });
        } catch (error) {
            handleApiError(error);
        } finally {
            setReturnLoading(false);
        }
    };

    return (
        <>
            <Head title="My Profile" />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    {/* Header */}
                    <div className="bg-card border-b shadow-sm">
                        <div className="container mx-auto px-4 py-6">
                            <h1 className="text-3xl font-bold text-foreground">My Account</h1>
                            <p className="text-muted-foreground mt-1">Manage your profile and addresses</p>
                        </div>
                    </div>

                    <div className="container mx-auto px-4 py-8">
                        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                            {/* Sidebar */}
                            <aside className="lg:col-span-1">
                                <div className="bg-card rounded-lg shadow-sm p-4 space-y-2">
                                    <button
                                        onClick={() => setActiveTab('profile')}
                                        className={`w-full flex items-center px-4 py-3 rounded-lg transition ${activeTab === 'profile'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-muted text-foreground'
                                            }`}
                                    >
                                        <UserIcon className="h-5 w-5 mr-3" />
                                        My Profile
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('orders')}
                                        className={`w-full flex items-center px-4 py-3 rounded-lg transition ${activeTab === 'orders'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-muted text-foreground'
                                            }`}
                                    >
                                        <Package className="h-5 w-5 mr-3" />
                                        My Orders
                                        {orders.length > 0 && (
                                            <span className="ml-auto bg-primary/10 text-primary text-xs font-medium px-2 py-0.5 rounded-full">
                                                {orders.length}
                                            </span>
                                        )}
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('addresses')}
                                        className={`w-full flex items-center px-4 py-3 rounded-lg transition ${activeTab === 'addresses'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-muted text-foreground'
                                            }`}
                                    >
                                        <MapPin className="h-5 w-5 mr-3" />
                                        My Addresses
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('wishlist')}
                                        className={`w-full flex items-center px-4 py-3 rounded-lg transition ${activeTab === 'wishlist'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-muted text-foreground'
                                            }`}
                                    >
                                        <Heart className="h-5 w-5 mr-3" />
                                        Wishlist
                                        {wishlist.length > 0 && (
                                            <span className="ml-auto bg-primary/10 text-primary text-xs font-medium px-2 py-0.5 rounded-full">
                                                {wishlist.length}
                                            </span>
                                        )}
                                    </button>
                                    <button
                                        onClick={() => setActiveTab('referral')}
                                        className={`w-full flex items-center px-4 py-3 rounded-lg transition ${activeTab === 'referral'
                                            ? 'bg-primary text-primary-foreground'
                                            : 'hover:bg-muted text-foreground'
                                            }`}
                                    >
                                        <Gift className="h-5 w-5 mr-3" />
                                        Refer &amp; Earn
                                        {referral_total > 0 && (
                                            <span className="ml-auto bg-green-100 text-green-700 text-xs font-semibold px-2 py-0.5 rounded-full">
                                                {referral_total}
                                            </span>
                                        )}
                                    </button>
                                    <Link
                                        href="/customer/loyalty"
                                        className={`w-full flex items-center px-4 py-3 rounded-lg transition hover:bg-muted text-foreground`}
                                    >
                                        <Wallet className="h-5 w-5 mr-3 text-blue-500" />
                                        Wallet &amp; Loyalty
                                        {advance_balance > 0 && (
                                            <span className="ml-auto bg-blue-100 text-blue-700 text-xs font-semibold px-2 py-0.5 rounded-full">
                                                ₹{Number(advance_balance).toFixed(0)}
                                            </span>
                                        )}
                                    </Link>
                                    <Link
                                        href="/logout"
                                        method="post"
                                        as="button"
                                        onBefore={() => {
                                            // Clear cart count in context before logout
                                            return true;
                                        }}
                                        onSuccess={() => {
                                            // Force full page reload to reset all state
                                            window.location.href = '/';
                                        }}
                                        className="w-full flex items-center px-4 py-3 rounded-lg hover:bg-red-50 text-red-600 transition"
                                    >
                                        <LogOut className="h-5 w-5 mr-3" />
                                        Logout
                                    </Link>
                                </div>
                            </aside>

                            {/* Main Content */}
                            <div className="lg:col-span-3">
                                {/* Wallet credit notification banner */}
                                {recent_wallet_credits.filter(t => t.type === 'refund').length > 0 && (
                                    <div className="mb-4 flex items-start gap-3 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">
                                        <Wallet className="h-5 w-5 text-blue-500 mt-0.5 shrink-0" />
                                        <div>
                                            <p className="text-sm font-semibold text-blue-800">Refund credited to your wallet</p>
                                            {recent_wallet_credits.filter(t => t.type === 'refund').map(t => (
                                                <p key={t.id} className="text-xs text-blue-700 mt-0.5">
                                                    +₹{parseFloat(t.credit).toFixed(2)} — {t.description ?? 'Refund credit'}
                                                    <span className="ml-1 opacity-70">({new Date(t.transaction_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})</span>
                                                </p>
                                            ))}
                                            <Link href="/customer/loyalty" className="text-xs font-medium text-blue-600 underline mt-1 inline-block">View wallet history →</Link>
                                        </div>
                                    </div>
                                )}
                                {activeTab === 'profile' && (
                                    <div className="bg-card rounded-lg shadow-sm p-6">
                                        <div className="flex justify-between items-center mb-6">
                                            <h2 className="text-2xl font-bold text-foreground">Profile Information</h2>
                                            {!isEditingProfile && (
                                                <Button
                                                    onClick={() => setIsEditingProfile(true)}
                                                    variant="outline"
                                                    size="sm"
                                                >
                                                    <Edit2 className="h-4 w-4 mr-2" />
                                                    Edit
                                                </Button>
                                            )}
                                        </div>

                                        {isEditingProfile ? (
                                            <form onSubmit={handleProfileSubmit} className="space-y-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                        Full Name
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={profileData.name}
                                                        onChange={(e) =>
                                                            setProfileData({ ...profileData, name: e.target.value })
                                                        }
                                                        className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                        Phone Number
                                                    </label>
                                                    <input
                                                        type="tel"
                                                        value={profileData.phone}
                                                        onChange={(e) =>
                                                            setProfileData({ ...profileData, phone: e.target.value })
                                                        }
                                                        className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                        Email
                                                    </label>
                                                    <input
                                                        type="email"
                                                        value={user.email}
                                                        disabled
                                                        className="w-full px-4 py-2 border border-border rounded-lg bg-muted text-muted-foreground"
                                                    />
                                                    <p className="text-xs text-muted-foreground mt-1">Email cannot be changed</p>
                                                </div>
                                                <div className="flex gap-3">
                                                    <Button type="submit" className="bg-primary hover:bg-primary/90">
                                                        Save Changes
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setIsEditingProfile(false);
                                                            setProfileData({ name: user.name, phone: user.phone });
                                                        }}
                                                    >
                                                        Cancel
                                                    </Button>
                                                </div>
                                            </form>
                                        ) : (
                                            <div className="space-y-4">
                                                <div>
                                                    <label className="text-sm font-medium text-muted-foreground">Full Name</label>
                                                    <p className="text-lg text-foreground mt-1">{user.name}</p>
                                                </div>
                                                <div>
                                                    <label className="text-sm font-medium text-muted-foreground">Email</label>
                                                    <p className="text-lg text-foreground mt-1">{user.email}</p>
                                                </div>
                                                <div>
                                                    <label className="text-sm font-medium text-muted-foreground">Phone</label>
                                                    <p className="text-lg text-foreground mt-1">{user.phone}</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {activeTab === 'addresses' && (
                                    <div className="space-y-6">
                                        <div className="flex justify-between items-center">
                                            <h2 className="text-2xl font-bold text-foreground">Saved Addresses</h2>
                                            {!isAddingAddress && (
                                                <Button
                                                    onClick={() => {
                                                        setIsAddingAddress(true);
                                                        resetAddressForm();
                                                    }}
                                                    className="bg-primary hover:bg-primary/90"
                                                >
                                                    <Plus className="h-4 w-4 mr-2" />
                                                    Add New Address
                                                </Button>
                                            )}
                                        </div>

                                        {isAddingAddress && (
                                            <div className="bg-card rounded-lg shadow-sm p-6">
                                                <h3 className="text-lg font-semibold mb-4">
                                                    {editingAddressId ? 'Edit Address' : 'Add New Address'}
                                                </h3>
                                                <form onSubmit={handleAddressSubmit} className="space-y-4">
                                                    <CustomerAddressEntry
                                                        apiKey={googleMapsApiKey || ''}
                                                        latitude={addressData.latitude}
                                                        longitude={addressData.longitude}
                                                        addressQuery={addressQuery}
                                                        pinError={addressPinError}
                                                        onAddressChange={(parsed, options) => {
                                                            if (parsed.latitude != null && parsed.longitude != null) {
                                                                setAddressPinError(null);
                                                            }
                                                            setAddressData((prev) => ({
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
                                                            Address Type
                                                        </label>
                                                        <div className="flex gap-3">
                                                            {['home', 'work', 'other'].map((type) => (
                                                                <button
                                                                    key={type}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setAddressData({ ...addressData, address_type: type })
                                                                    }
                                                                    className={`flex items-center px-4 py-2 border rounded-lg capitalize ${addressData.address_type === type
                                                                        ? 'border-primary bg-primary/5 text-primary'
                                                                        : 'border-border text-muted-foreground hover:border-primary'
                                                                        }`}
                                                                >
                                                                    {getAddressIcon(type)}
                                                                    <span className="ml-2">{type}</span>
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                            Full Address *
                                                        </label>
                                                        <textarea
                                                            value={addressData.full_address}
                                                            onChange={(e) =>
                                                                setAddressData({ ...addressData, full_address: e.target.value })
                                                            }
                                                            rows={3}
                                                            className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                            placeholder="House No., Building Name, Street Name"
                                                            required
                                                        />
                                                    </div>

                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                                City *
                                                            </label>
                                                            <input
                                                                type="text"
                                                                value={addressData.city}
                                                                onChange={(e) =>
                                                                    setAddressData({ ...addressData, city: e.target.value })
                                                                }
                                                                className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                                required
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                                State <span className="text-red-500">*</span>
                                                            </label>
                                                            <select
                                                                value={addressData.state}
                                                                onChange={(e) => {
                                                                    const s = e.target.value;
                                                                    setAddressData({ ...addressData, state: s });
                                                                    validateState(s);
                                                                }}
                                                                className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent bg-background"
                                                                required
                                                            >
                                                                <option value="">Select state...</option>
                                                                {INDIA_STATES.map((s) => (
                                                                    <option key={s} value={s}>{s}</option>
                                                                ))}
                                                            </select>
                                                            {delivery_mode === 'state' && pincodeValidation && (
                                                                <p className={`text-sm mt-1 ${pincodeValidation.valid ? 'text-green-600' : 'text-red-600'}`}>
                                                                    {pincodeValidation.valid
                                                                        ? `✓ Delivery available — ₹${pincodeValidation.delivery_charge}`
                                                                        : pincodeValidation.message}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div>
                                                        <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                            Pincode <span className="text-red-500">*</span>
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={addressData.pincode}
                                                            onChange={(e) => {
                                                                const pincode = e.target.value;
                                                                setAddressData({ ...addressData, pincode });
                                                                validatePincode(pincode);
                                                            }}
                                                            className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                            placeholder="6-digit pincode"
                                                            required
                                                        />
                                                        {delivery_mode !== 'state' && pincodeValidation && (
                                                            <p className={`text-sm mt-1 ${pincodeValidation.valid ? 'text-green-600' : 'text-red-600'}`}>
                                                                {pincodeValidation.valid
                                                                    ? `✓ ${pincodeValidation.area_name} - ₹${pincodeValidation.delivery_charge}`
                                                                    : pincodeValidation.message}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                            Landmark
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={addressData.landmark}
                                                            onChange={(e) =>
                                                                setAddressData({ ...addressData, landmark: e.target.value })
                                                            }
                                                            className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
                                                        />
                                                    </div>

                                                    <div>
                                                        <label className="flex items-center">
                                                            <input
                                                                type="checkbox"
                                                                checked={addressData.is_default}
                                                                onChange={(e) =>
                                                                    setAddressData({
                                                                        ...addressData,
                                                                        is_default: e.target.checked,
                                                                    })
                                                                }
                                                                className="w-4 h-4 text-primary focus:ring-ring"
                                                            />
                                                            <span className="ml-2 text-sm text-muted-foreground">
                                                                Set as default address
                                                            </span>
                                                        </label>
                                                    </div>

                                                    <div className="flex gap-3">
                                                        <Button type="submit" className="bg-primary hover:bg-primary/90">
                                                            {editingAddressId ? 'Update Address' : 'Save Address'}
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setIsAddingAddress(false);
                                                                setEditingAddressId(null);
                                                                resetAddressForm();
                                                            }}
                                                        >
                                                            Cancel
                                                        </Button>
                                                    </div>
                                                </form>
                                            </div>
                                        )}

                                        <div className="space-y-4">
                                            {addresses.length > 0 ? (
                                                addresses.map((address) => (
                                                    <div
                                                        key={address.id}
                                                        className="bg-card rounded-lg shadow-sm p-6 relative"
                                                    >
                                                        {address.is_default === 1 && (
                                                            <div className="absolute top-4 right-4">
                                                                <span className="bg-primary/10 text-primary text-xs font-medium px-2.5 py-0.5 rounded flex items-center">
                                                                    <Check className="h-3 w-3 mr-1" />
                                                                    Default
                                                                </span>
                                                            </div>
                                                        )}

                                                        <div className="flex items-start mb-4">
                                                            <div className="text-primary mr-3 mt-1">
                                                                {getAddressIcon(address.address_type)}
                                                            </div>
                                                            <div className="flex-grow">
                                                                <h3 className="text-lg font-semibold text-foreground capitalize mb-1">
                                                                    {address.address_type}
                                                                </h3>
                                                                <p className="text-muted-foreground">{address.full_address}</p>
                                                                <p className="text-muted-foreground">
                                                                    {address.landmark && `${address.landmark}, `}
                                                                    {address.city} - {address.pincode}
                                                                </p>
                                                                <p className="text-sm text-muted-foreground mt-1">
                                                                    Delivery Area: {address.area_name} (₹
                                                                    {parseFloat(address.delivery_charge).toFixed(2)})
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="flex gap-3">
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => startEditAddress(address)}
                                                            >
                                                                <Edit2 className="h-3 w-3 mr-1" />
                                                                Edit
                                                            </Button>
                                                            {address.is_default === 0 && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="outline"
                                                                    onClick={() => handleSetDefault(address.id)}
                                                                >
                                                                    Set as Default
                                                                </Button>
                                                            )}
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => handleDeleteAddress(address.id)}
                                                                className="text-red-600 hover:text-red-700"
                                                            >
                                                                <Trash2 className="h-3 w-3 mr-1" />
                                                                Delete
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ))
                                            ) : (
                                                <div className="bg-card rounded-lg shadow-sm p-12 text-center">
                                                    <MapPin className="h-16 w-16 text-muted mx-auto mb-4" />
                                                    <h3 className="text-xl font-semibold text-foreground mb-2">
                                                        No addresses saved
                                                    </h3>
                                                    <p className="text-muted-foreground mb-6">
                                                        Add an address to make checkout faster
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {activeTab === 'wishlist' && (
                                    <div className="space-y-6">
                                        <div className="flex justify-between items-center">
                                            <h2 className="text-2xl font-bold text-foreground">My Wishlist</h2>
                                        </div>

                                        {wishlist.length > 0 ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                {wishlist.map((item) => (
                                                    <div key={item.id} className="bg-card rounded-lg shadow-sm overflow-hidden">
                                                        <Link href={`/product/${item.id}`} className="block">
                                                            <div className="aspect-square bg-muted">
                                                                <img
                                                                    src={item.pimg}
                                                                    alt={item.pname}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            </div>
                                                            <div className="p-4">
                                                                <h3 className="font-semibold text-sm mb-1 line-clamp-2 text-foreground">
                                                                    {item.pname}
                                                                </h3>
                                                                {item.pgms && (
                                                                    <p className="text-xs text-muted-foreground mb-2">{item.pgms}{item.unit ? ` ${item.unit}` : ''}</p>
                                                                )}
                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-lg font-bold text-primary">
                                                                        ₹{parseFloat(item.sprice).toFixed(2)}
                                                                    </span>
                                                                    {item.discount > 0 && (
                                                                        <span className="text-sm text-muted-foreground line-through">
                                                                            ₹{parseFloat(item.pprice).toFixed(2)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </Link>
                                                        <div className="px-4 pb-4">
                                                            <Button
                                                                variant="outline"
                                                                className="w-full text-red-600 border-red-200 hover:bg-red-50"
                                                                onClick={() => handleWishlistToggle(item.id)}
                                                            >
                                                                Remove
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="bg-card rounded-lg shadow-sm p-12 text-center">
                                                <Heart className="h-16 w-16 text-muted mx-auto mb-4" />
                                                <h3 className="text-xl font-semibold text-foreground mb-2">
                                                    Your wishlist is empty
                                                </h3>
                                                <p className="text-muted-foreground mb-6">
                                                    Save items you love for later
                                                </p>
                                                <Link href="/products">
                                                    <Button className="bg-primary hover:bg-primary/90">
                                                        Browse Products
                                                    </Button>
                                                </Link>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Referral Tab */}
                                {activeTab === 'referral' && (
                                    <div className="space-y-6">
                                        <h2 className="text-2xl font-bold text-foreground">Refer &amp; Earn</h2>

                                        {/* Code box */}
                                        <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 border border-green-200 dark:border-green-800 rounded-xl p-6 text-center">
                                            <p className="text-sm text-muted-foreground mb-2">Your referral code</p>
                                            <div className="flex items-center justify-center gap-3 mb-4">
                                                <span className="text-3xl font-extrabold tracking-widest text-green-700 dark:text-green-300">
                                                    {referral_code || '—'}
                                                </span>
                                                {referral_code && (
                                                    <button
                                                        onClick={() => {
                                                            navigator.clipboard.writeText(referral_code);
                                                            setCodeCopied(true);
                                                            toast.success('Code copied!');
                                                            setTimeout(() => setCodeCopied(false), 2000);
                                                        }}
                                                        className="p-2 rounded-lg bg-white dark:bg-black/30 border border-green-300 hover:bg-green-100 transition"
                                                        title="Copy code"
                                                    >
                                                        {codeCopied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4 text-green-600" />}
                                                    </button>
                                                )}
                                            </div>
                                            {referral_code && (
                                                <div className="flex items-center justify-center gap-2">
                                                    <input
                                                        readOnly
                                                        value={`${window.location.origin}/ref/${referral_code}`}
                                                        className="text-xs text-muted-foreground bg-white dark:bg-black/30 border border-green-200 rounded-lg px-3 py-2 w-64 text-center"
                                                    />
                                                    <button
                                                        onClick={() => {
                                                            navigator.clipboard.writeText(`${window.location.origin}/ref/${referral_code}`);
                                                            toast.success('Link copied!');
                                                        }}
                                                        className="p-2 rounded-lg bg-white dark:bg-black/30 border border-green-300 hover:bg-green-100 transition"
                                                        title="Copy link"
                                                    >
                                                        <Copy className="h-4 w-4 text-green-600" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        {/* Stats */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-card border rounded-xl p-4 text-center">
                                                <p className="text-3xl font-bold text-primary">{referral_total}</p>
                                                <p className="text-sm text-muted-foreground mt-1">Friends Referred</p>
                                            </div>
                                            <div className="bg-card border rounded-xl p-4 text-center">
                                                <p className="text-3xl font-bold text-green-600">₹{referral_reward.toFixed(2)}</p>
                                                <p className="text-sm text-muted-foreground mt-1">Total Rewards Earned</p>
                                            </div>
                                        </div>

                                        {/* History */}
                                        {referral_transactions.length > 0 ? (
                                            <div className="bg-card border rounded-xl overflow-hidden">
                                                <div className="px-5 py-3 border-b">
                                                    <h3 className="font-semibold text-foreground">Referral History</h3>
                                                </div>
                                                <ul className="divide-y">
                                                    {referral_transactions.map((tx, idx) => (
                                                        <li key={idx} className="flex items-center justify-between px-5 py-3">
                                                            <div>
                                                                <p className="font-medium text-sm text-foreground">{tx.referred_name}</p>
                                                                <p className="text-xs text-muted-foreground">
                                                                    {tx.awarded_at ? new Date(tx.awarded_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                                                                </p>
                                                            </div>
                                                            <span className="text-sm font-semibold text-green-600">
                                                                {tx.reward_type === 'wallet' ? `+₹${Number(tx.reward_value).toFixed(2)}` : tx.reward_type}
                                                            </span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        ) : (
                                            <div className="bg-card border rounded-xl p-10 text-center">
                                                <Gift className="h-12 w-12 text-muted mx-auto mb-3" />
                                                <p className="text-muted-foreground">No referrals yet. Share your code to earn rewards!</p>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Orders Tab */}
                                {activeTab === 'orders' && (
                                    <div className="space-y-6">
                                        <div className="flex justify-between items-center">
                                            <h2 className="text-2xl font-bold text-foreground">My Orders</h2>
                                        </div>

                                        {orders.length > 0 ? (
                                            <div className="space-y-4">
                                                {orders.map((order) => {
                                                    const statusColors: Record<string, string> = {
                                                        NEW: 'bg-blue-100 text-blue-800',
                                                        CONFIRMED: 'bg-primary/10 text-primary',
                                                        PROCESSING: 'bg-yellow-100 text-yellow-800',
                                                        OUT_FOR_DELIVERY: 'bg-purple-100 text-purple-800',
                                                        DELIVERED: 'bg-primary/10 text-primary',
                                                        CANCELLED: 'bg-red-100 text-red-800',
                                                        RETURN_PENDING: 'bg-orange-100 text-orange-800',
                                                        RETURN_APPROVED: 'bg-teal-100 text-teal-800',
                                                        RETURN_REJECTED: 'bg-red-100 text-red-800',
                                                        RETURN_REFUND_ISSUED: 'bg-green-100 text-green-800',
                                                    };

                                                    return (
                                                        <div key={order.id} className="bg-card rounded-lg shadow-sm overflow-hidden">
                                                            {/* Order Header */}
                                                            <div className="bg-muted px-6 py-4 border-b">
                                                                <div className="flex flex-wrap items-center justify-between gap-4">
                                                                    <div className="flex items-center gap-4">
                                                                        <div>
                                                                            <p className="text-sm text-muted-foreground">Order Number</p>
                                                                            <p className="font-bold text-lg text-foreground">
                                                                                #{order.order_no}
                                                                            </p>
                                                                        </div>
                                                                        <div className="hidden sm:block h-8 w-px bg-border"></div>
                                                                        <div className="hidden sm:block">
                                                                            <p className="text-sm text-muted-foreground">Order Date</p>
                                                                            <p className="font-medium text-foreground">
                                                                                {new Date(order.created_at).toLocaleDateString('en-IN', {
                                                                                    day: 'numeric',
                                                                                    month: 'short',
                                                                                    year: 'numeric'
                                                                                })}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center gap-3 flex-wrap">
                                                                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusColors[order.status] || 'bg-muted text-foreground'}`}>
                                                                            {order.status.replace(/_/g, ' ')}
                                                                        </span>
                                                                        <FulfillmentTypeBadge type={order.fulfillment_type} />
                                                                        <div className="text-right sm:ml-auto">
                                                                            <p className="text-sm text-muted-foreground">Total Amount</p>
                                                                            <p className="font-bold text-lg text-primary">
                                                                                ₹{parseFloat(order.total_amount).toFixed(2)}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Order Items */}
                                                            <div className="px-6 py-4">
                                                                <OrderDeliveryTrackingMap
                                                                    orderId={order.id}
                                                                    orderStatus={order.status}
                                                                    fulfillmentType={order.fulfillment_type ?? 'courier'}
                                                                    customDeliveryChargeMode={custom_delivery_charge_mode}
                                                                    apiKey={googleMapsApiKey || ''}
                                                                />

                                                                {(order.fulfillment_type ?? 'courier') === 'rider' &&
                                                                    order.delivery_partner?.name &&
                                                                    !(
                                                                        custom_delivery_charge_mode &&
                                                                        ['NEW', 'CONFIRMED', 'PROCESSING', 'RIDER_ASSIGNED', 'ORDER_PICKED_UP', 'OUT_FOR_DELIVERY'].includes(order.status)
                                                                    ) && (
                                                                        <div className="mb-4">
                                                                            <DeliveryPartnerCard partner={order.delivery_partner} />
                                                                        </div>
                                                                    )}

                                                                {(order.fulfillment_type ?? 'courier') === 'rider' && (
                                                                    <RiderRatingCard
                                                                        orderId={order.id}
                                                                        orderStatus={order.status}
                                                                        fulfillmentType={order.fulfillment_type}
                                                                    />
                                                                )}

                                                                <div className="space-y-3">
                                                                    {order.items.map((item) => (
                                                                        <div key={item.id} className="flex gap-4">
                                                                            <img
                                                                                src={item.pimg}
                                                                                alt={item.pname}
                                                                                className="w-16 h-16 object-cover rounded-lg"
                                                                            />
                                                                            <div className="flex-grow">
                                                                                <h4 className="font-medium text-foreground">
                                                                                    {item.pname}
                                                                                </h4>
                                                                                <p className="text-sm text-muted-foreground">
                                                                                    {item.sname} • {item.pgms}{item.unit ? ` ${item.unit}` : ''}
                                                                                </p>
                                                                                <p className="text-sm text-muted-foreground mt-1">
                                                                                    Qty: {item.quantity} × ₹{parseFloat(String(item.price)).toFixed(2)}
                                                                                </p>
                                                                            </div>
                                                                            <div className="text-right">
                                                                                <p className="font-semibold text-foreground">
                                                                                    ₹{(parseFloat(String(item.price)) * item.quantity).toFixed(2)}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                </div>

                                                                {order.full_address && (
                                                                    <div className="mt-4 pt-4 border-t">
                                                                        <div className="flex items-start text-sm">
                                                                            <MapPinned className="h-4 w-4 text-muted-foreground mr-2 mt-0.5 shrink-0" />
                                                                            <div>
                                                                                <span className="text-muted-foreground">Delivery Address:</span>
                                                                                <p className="font-medium text-foreground mt-0.5">
                                                                                    {order.full_address}
                                                                                    {order.city && `, ${order.city}`}
                                                                                    {order.state && `, ${order.state}`}
                                                                                    {order.pincode && ` - ${order.pincode}`}
                                                                                </p>
                                                                                {order.landmark && (
                                                                                    <p className="text-muted-foreground mt-1">
                                                                                        Landmark: {order.landmark}
                                                                                    </p>
                                                                                )}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                )}

                                                                {/* Delivery Info */}
                                                                <div className="mt-4 pt-4 border-t grid grid-cols-1 sm:grid-cols-3 gap-3">
                                                                    <div className="flex items-center text-sm sm:col-span-3">
                                                                        <Truck className="h-4 w-4 text-muted-foreground mr-2 shrink-0" />
                                                                        <div>
                                                                            <span className="text-muted-foreground">Delivery method:</span>
                                                                            <span className="font-medium text-foreground ml-2">
                                                                                <FulfillmentTypeLabel type={order.fulfillment_type} />
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                    {order.min_time && order.max_time && (
                                                                        <div className="flex items-center text-sm">
                                                                            <Clock className="h-4 w-4 text-muted-foreground mr-2" />
                                                                            <div>
                                                                                <span className="text-muted-foreground">Delivery Time:</span>
                                                                                <span className="font-medium text-foreground ml-1">
                                                                                    {order.min_time} - {order.max_time}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                    <div className="flex items-center text-sm">
                                                                        <CreditCard className="h-4 w-4 text-muted-foreground mr-2" />
                                                                        <div>
                                                                            <span className="text-muted-foreground">Payment:</span>
                                                                            <span className="font-medium text-foreground ml-1">
                                                                                {order.payment_method === 'COD' ? 'Cash on Delivery' : 'Online Payment'}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                    {order.delivery_charge > 0 && (
                                                                        <div className="flex items-center text-sm">
                                                                            <ShoppingBag className="h-4 w-4 text-muted-foreground mr-2" />
                                                                            <div>
                                                                                <span className="text-muted-foreground">Delivery Charge:</span>
                                                                                <span className="font-medium text-foreground ml-1">
                                                                                    ₹{parseFloat(order.delivery_charge).toFixed(2)}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                    {Number(order.delivery_tip_amount ?? 0) > 0 && (
                                                                        <div className="flex items-center text-sm">
                                                                            <Gift className="h-4 w-4 text-muted-foreground mr-2" />
                                                                            <div>
                                                                                <span className="text-muted-foreground">Delivery Partner Tip:</span>
                                                                                <span className="font-medium text-foreground ml-1">
                                                                                    ₹{parseFloat(String(order.delivery_tip_amount)).toFixed(2)}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {order.delivery_notes && (
                                                                    <div className="mt-3 p-3 bg-muted rounded-lg">
                                                                        <p className="text-sm text-muted-foreground">
                                                                            <strong>Delivery Notes:</strong> {order.delivery_notes}
                                                                        </p>
                                                                    </div>
                                                                )}

                                                                {/* Cancel reason (if cancelled) */}
                                                                {order.status === 'CANCELLED' && order.cancel_reason && (
                                                                    <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                                                                        <p className="text-sm text-red-700">
                                                                            <strong>Cancellation reason:</strong> {order.cancel_reason}
                                                                        </p>
                                                                        {order.cancel_note && (
                                                                            <p className="text-sm text-red-600 mt-1">{order.cancel_note}</p>
                                                                        )}
                                                                    </div>
                                                                )}

                                                                {/* Return request details */}
                                                                {order.return_request && (() => {
                                                                    const ret = order.return_request;
                                                                    const statusInfo: Record<string, { label: string; bg: string; text: string; border: string }> = {
                                                                        PENDING: { label: 'Pending Review', bg: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200' },
                                                                        APPROVED: { label: 'Approved', bg: 'bg-teal-50', text: 'text-teal-700', border: 'border-teal-200' },
                                                                        REJECTED: { label: 'Rejected', bg: 'bg-red-50', text: 'text-red-700', border: 'border-red-200' },
                                                                        REFUND_ISSUED: { label: 'Refund Issued', bg: 'bg-green-50', text: 'text-green-700', border: 'border-green-200' },
                                                                    };
                                                                    const s = statusInfo[ret.status] ?? statusInfo['PENDING'];
                                                                    const refundTotal = (ret.items ?? []).reduce(
                                                                        (sum, item) => sum + parseFloat(item.unit_price) * item.quantity_returned, 0
                                                                    );
                                                                    return (
                                                                        <div className={`mt-3 rounded-lg border ${s.border} ${s.bg} overflow-hidden`}>
                                                                            {/* Header row */}
                                                                            <div className={`flex items-center justify-between px-4 py-2.5 border-b ${s.border}`}>
                                                                                <div className="flex items-center gap-2">
                                                                                    <RotateCcw className={`h-4 w-4 ${s.text}`} />
                                                                                    <span className={`text-sm font-semibold ${s.text}`}>Return Request</span>
                                                                                </div>
                                                                                <div className="flex items-center gap-3">
                                                                                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${s.bg} ${s.text} border ${s.border}`}>
                                                                                        {s.label}
                                                                                    </span>
                                                                                    <span className="text-xs text-muted-foreground">
                                                                                        {new Date(ret.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                                                    </span>
                                                                                </div>
                                                                            </div>

                                                                            {/* Items */}
                                                                            {(ret.items ?? []).length > 0 && (
                                                                                <div className="px-4 py-3 space-y-2">
                                                                                    {(ret.items ?? []).map((item) => (
                                                                                        <div key={item.id} className="flex items-start justify-between gap-4 text-sm">
                                                                                            <div className="flex-1 min-w-0">
                                                                                                <p className="font-medium text-foreground truncate">{item.product_name}</p>
                                                                                                <p className="text-xs text-muted-foreground mt-0.5">{item.return_reason}</p>
                                                                                                {item.return_note && (
                                                                                                    <p className="text-xs text-muted-foreground italic">{item.return_note}</p>
                                                                                                )}
                                                                                            </div>
                                                                                            <div className="text-right shrink-0">
                                                                                                <p className="text-xs text-muted-foreground">Qty: {item.quantity_returned}</p>
                                                                                                <p className="text-xs font-semibold text-foreground">₹{(parseFloat(item.unit_price) * item.quantity_returned).toFixed(2)}</p>
                                                                                            </div>
                                                                                        </div>
                                                                                    ))}
                                                                                    {(ret.items ?? []).length > 0 && (
                                                                                        <div className={`pt-2 mt-1 border-t ${s.border} flex justify-between text-xs font-semibold ${s.text}`}>
                                                                                            <span>Refund Total</span>
                                                                                            <span>₹{refundTotal.toFixed(2)}</span>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            )}

                                                                            {/* Admin note (rejection reason or approval note) */}
                                                                            {ret.admin_note && (
                                                                                <div className={`px-4 py-2.5 border-t ${s.border}`}>
                                                                                    <p className="text-xs font-medium text-muted-foreground mb-0.5">Admin note</p>
                                                                                    <p className={`text-sm ${s.text}`}>{ret.admin_note}</p>
                                                                                </div>
                                                                            )}

                                                                            {/* Refund issued confirmation */}
                                                                            {ret.status === 'REFUND_ISSUED' && ret.refund_issued_at && (
                                                                                <div className="px-4 py-2.5 border-t border-green-200">
                                                                                    <p className="text-xs text-green-700">
                                                                                        ✓ Refund processed on {new Date(ret.refund_issued_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}. Please allow 2–5 business days.
                                                                                    </p>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })()}

                                                                {/* Action buttons */}
                                                                {(order.status === 'NEW' || ((order.status === 'DELIVERED' || order.status === 'COMPLETED') && !order.return_request)) && (
                                                                    <div className="mt-4 flex gap-3 flex-wrap">
                                                                        {order.status === 'NEW' && (
                                                                            <Button
                                                                                size="sm"
                                                                                variant="outline"
                                                                                className="border-red-300 text-red-600 hover:bg-red-50"
                                                                                onClick={() => { setCancelOrder(order); setCancelReason(''); setCancelNote(''); }}
                                                                            >
                                                                                <X className="h-4 w-4 mr-1" />
                                                                                Cancel Order
                                                                            </Button>
                                                                        )}
                                                                        {(order.status === 'DELIVERED' || order.status === 'COMPLETED') && !order.return_request && (
                                                                            <Button
                                                                                size="sm"
                                                                                variant="outline"
                                                                                className="border-orange-300 text-orange-600 hover:bg-orange-50"
                                                                                onClick={() => openReturnModal(order)}
                                                                            >
                                                                                <RotateCcw className="h-4 w-4 mr-1" />
                                                                                Request Return
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <div className="bg-card rounded-lg shadow-sm p-12 text-center">
                                                <Package className="h-16 w-16 text-muted mx-auto mb-4" />
                                                <h3 className="text-xl font-semibold text-foreground mb-2">
                                                    No orders yet
                                                </h3>
                                                <p className="text-muted-foreground mb-6">
                                                    Start shopping and your orders will appear here
                                                </p>
                                                <Link href="/">
                                                    <Button className="bg-primary hover:bg-primary/90">
                                                        <ShoppingBag className="h-4 w-4 mr-2" />
                                                        Start Shopping
                                                    </Button>
                                                </Link>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </main>

                <Footer />

                {/* ── Cancel Order Modal ─────────────────────────────────────── */}
                {cancelOrder && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-card rounded-xl shadow-xl w-full max-w-md">
                            <div className="flex items-center justify-between px-6 py-4 border-b">
                                <h3 className="text-lg font-bold text-foreground">Cancel Order #{cancelOrder.order_no}</h3>
                                <button onClick={() => setCancelOrder(null)} className="text-muted-foreground hover:text-foreground">
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                            <div className="px-6 py-4 space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">
                                        Reason for cancellation <span className="text-red-500">*</span>
                                    </label>
                                    <select
                                        value={cancelReason}
                                        onChange={(e) => setCancelReason(e.target.value)}
                                        className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                                    >
                                        <option value="">Select a reason...</option>
                                        {CANCEL_REASONS.map((r) => (
                                            <option key={r} value={r}>{r}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">
                                        Additional note (optional)
                                    </label>
                                    <textarea
                                        value={cancelNote}
                                        onChange={(e) => setCancelNote(e.target.value)}
                                        rows={3}
                                        placeholder="Any additional details..."
                                        className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                                    />
                                </div>
                            </div>
                            <div className="px-6 py-4 border-t flex justify-end gap-3">
                                <Button variant="outline" size="sm" onClick={() => setCancelOrder(null)}>
                                    Keep Order
                                </Button>
                                <Button
                                    size="sm"
                                    className="bg-red-600 hover:bg-red-700 text-white"
                                    disabled={!cancelReason || cancelLoading}
                                    onClick={handleCancelOrder}
                                >
                                    {cancelLoading ? 'Cancelling...' : 'Cancel Order'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Return Request Modal ───────────────────────────────────── */}
                {returnOrder && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                        <div className="bg-card rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
                            <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0">
                                <h3 className="text-lg font-bold text-foreground">Return Request — Order #{returnOrder.order_no}</h3>
                                <button onClick={() => setReturnOrder(null)} className="text-muted-foreground hover:text-foreground">
                                    <X className="h-5 w-5" />
                                </button>
                            </div>
                            <div className="overflow-y-auto px-6 py-4 space-y-4 flex-grow">
                                <p className="text-sm text-muted-foreground">Select the items you want to return and provide a reason for each.</p>
                                {returnItems.map((item, idx) => (
                                    <div key={item.order_item_id} className={`border rounded-lg p-4 ${item.selected ? 'border-primary bg-primary/5' : 'border-border'}`}>
                                        <label className="flex items-start gap-3 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={item.selected}
                                                onChange={(e) => {
                                                    const updated = [...returnItems];
                                                    updated[idx] = { ...updated[idx], selected: e.target.checked };
                                                    setReturnItems(updated);
                                                }}
                                                className="mt-1"
                                            />
                                            <span className="font-medium text-foreground text-sm">{item.product_name}</span>
                                        </label>

                                        {item.selected && (
                                            <div className="mt-3 space-y-3 pl-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex-1">
                                                        <label className="block text-xs text-muted-foreground mb-1">Quantity to return</label>
                                                        <input
                                                            type="number"
                                                            min={1}
                                                            max={item.max_qty}
                                                            value={item.quantity_returned}
                                                            onChange={(e) => {
                                                                const updated = [...returnItems];
                                                                updated[idx] = { ...updated[idx], quantity_returned: Math.min(item.max_qty, Math.max(1, parseInt(e.target.value) || 1)) };
                                                                setReturnItems(updated);
                                                            }}
                                                            className="w-24 border border-border rounded-lg px-3 py-1.5 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                                                        />
                                                        <span className="text-xs text-muted-foreground ml-2">of {item.max_qty}</span>
                                                    </div>
                                                </div>
                                                <div>
                                                    <label className="block text-xs text-muted-foreground mb-1">Return reason <span className="text-red-500">*</span></label>
                                                    <select
                                                        value={item.return_reason}
                                                        onChange={(e) => {
                                                            const updated = [...returnItems];
                                                            updated[idx] = { ...updated[idx], return_reason: e.target.value };
                                                            setReturnItems(updated);
                                                        }}
                                                        className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                                                    >
                                                        <option value="">Select reason...</option>
                                                        {RETURN_REASONS.map((r) => (
                                                            <option key={r} value={r}>{r}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div>
                                                    <label className="block text-xs text-muted-foreground mb-1">Note (optional)</label>
                                                    <textarea
                                                        value={item.return_note}
                                                        onChange={(e) => {
                                                            const updated = [...returnItems];
                                                            updated[idx] = { ...updated[idx], return_note: e.target.value };
                                                            setReturnItems(updated);
                                                        }}
                                                        rows={2}
                                                        placeholder="Additional details..."
                                                        className="w-full border border-border rounded-lg px-3 py-1.5 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                                <div>
                                    <label className="block text-sm font-medium text-foreground mb-1">Overall note (optional)</label>
                                    <textarea
                                        value={returnNote}
                                        onChange={(e) => setReturnNote(e.target.value)}
                                        rows={2}
                                        placeholder="Any additional information about the return..."
                                        className="w-full border border-border rounded-lg px-3 py-2 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                                    />
                                </div>
                            </div>
                            <div className="px-6 py-4 border-t flex justify-end gap-3 flex-shrink-0">
                                <Button variant="outline" size="sm" onClick={() => setReturnOrder(null)}>
                                    Cancel
                                </Button>
                                <Button
                                    size="sm"
                                    className="bg-orange-600 hover:bg-orange-700 text-white"
                                    disabled={returnLoading || returnItems.filter(i => i.selected).length === 0}
                                    onClick={handleReturnRequest}
                                >
                                    {returnLoading ? 'Submitting...' : 'Submit Return Request'}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}
