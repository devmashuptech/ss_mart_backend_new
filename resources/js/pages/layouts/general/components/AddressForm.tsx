import React, { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { MapPin, X } from 'lucide-react';
import axios from 'axios';
import { handleApiError } from '@/lib/toast';
import { usePage } from '@inertiajs/react';
import CustomerAddressEntry from '@/components/customer/CustomerAddressEntry';

const INDIA_STATES = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam',
    'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir',
    'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh',
    'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
    'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana',
    'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

interface DeliveryPincode {
    pincode: string;
    label: string;
    area_name: string;
    delivery_charge: number;
}

interface AddressFormData {
    full_address: string;
    city: string;
    state: string;
    pincode: string;
    landmark: string;
    address_type: 'home' | 'work' | 'other';
    is_default?: boolean;
    latitude?: number | null;
    longitude?: number | null;
}

interface AddressFormProps {
    mode: 'add' | 'edit';
    address?: any;
    delivery_mode?: string;
    onClose: () => void;
    onSuccess: (address: any) => void;
}

export default function AddressForm({ mode, address, delivery_mode = 'pincode', onClose, onSuccess }: AddressFormProps) {
    const { googleMapsApiKey } = usePage().props as { googleMapsApiKey?: string };
    const [formData, setFormData] = useState<AddressFormData>({
        full_address: address?.full_address || '',
        city: address?.city || '',
        state: address?.state || '',
        pincode: address?.pincode || '',
        landmark: address?.landmark || '',
        address_type: address?.address_type || 'home',
        is_default: address?.is_default === 1 || false,
        latitude: address?.latitude ?? null,
        longitude: address?.longitude ?? null,
    });

    const addressQuery = useMemo(
        () => [formData.full_address, formData.city, formData.state, formData.pincode].filter(Boolean).join(', '),
        [formData.full_address, formData.city, formData.state, formData.pincode],
    );

    const [deliveryPincodes, setDeliveryPincodes] = useState<DeliveryPincode[]>([]);
    const [isLoadingPincodes, setIsLoadingPincodes] = useState(delivery_mode === 'pincode');
    const [isSaving, setIsSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [pinError, setPinError] = useState<string | null>(null);

    // Load delivery pincodes for pincode mode
    useEffect(() => {
        if (delivery_mode === 'pincode') {
            loadDeliveryPincodes();
        }
    }, [delivery_mode]);

    const loadDeliveryPincodes = async () => {
        try {
            const response = await axios.get('/api/delivery-pincodes');
            setDeliveryPincodes(response.data.pincodes);
        } catch (error: any) {
            console.error('Failed to load pincodes:', error);
        } finally {
            setIsLoadingPincodes(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (formData.latitude == null || formData.longitude == null) {
            setPinError('Please pin your delivery location on the map.');
            return;
        }

        setPinError(null);
        setIsSaving(true);
        setErrors({});

        try {
            let response;
            if (mode === 'add') {
                response = await axios.post('/address/add', formData);
            } else {
                response = await axios.post(`/address/${address.id}/update`, formData);
            }

            onSuccess(response.data.address);
        } catch (error: any) {
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
            }
            handleApiError(error);
        } finally {
            setIsSaving(false);
        }
    };

    const handlePincodeChange = (pincode: string) => {
        // Auto-fill city from pincode selection
        const selectedPincode = deliveryPincodes.find(p => p.pincode === pincode);
        if (selectedPincode) {
            setFormData({
                ...formData,
                pincode,
                city: selectedPincode.area_name,
            });
        } else {
            setFormData({ ...formData, pincode });
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-card rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                <div className="sticky top-0 bg-card border-b px-6 py-4 flex items-center justify-between">
                    <h2 className="text-xl font-bold text-foreground flex items-center">
                        <MapPin className="h-5 w-5 mr-2 text-primary" />
                        {mode === 'add' ? 'Add New Address' : 'Edit Address'}
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-muted-foreground hover:text-foreground"
                    >
                        <X className="h-6 w-6" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                    <CustomerAddressEntry
                        apiKey={googleMapsApiKey || ''}
                        latitude={formData.latitude ?? null}
                        longitude={formData.longitude ?? null}
                        addressQuery={addressQuery}
                        pinError={pinError}
                        onAddressChange={(parsed, options) => {
                            if (parsed.latitude != null && parsed.longitude != null) {
                                setPinError(null);
                            }
                            setFormData((prev) => ({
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
                            value={formData.full_address}
                            onChange={(e) => setFormData({ ...formData, full_address: e.target.value })}
                            rows={3}
                            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent text-foreground bg-card ${errors.full_address ? 'border-red-500' : 'border-border'
                                }`}
                            placeholder="House No., Building Name, Street Name"
                            required
                        />
                        {errors.full_address && <p className="text-red-500 text-sm mt-1">{errors.full_address}</p>}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                State <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={formData.state}
                                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent text-foreground bg-card ${errors.state ? 'border-red-500' : 'border-border'}`}
                                required
                            >
                                <option value="">Select State / UT</option>
                                {INDIA_STATES.map((s) => (
                                    <option key={s} value={s} className="text-foreground">{s}</option>
                                ))}
                            </select>
                            {errors.state && <p className="text-red-500 text-sm mt-1">{errors.state}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-muted-foreground mb-2">
                                City *
                            </label>
                            <input
                                type="text"
                                value={formData.city}
                                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent text-foreground bg-card ${errors.city ? 'border-red-500' : 'border-border'
                                    }`}
                                placeholder="City"
                                required
                            />
                            {errors.city && <p className="text-red-500 text-sm mt-1">{errors.city}</p>}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-muted-foreground mb-2">
                            Pincode {delivery_mode === 'pincode' ? '*' : '(Optional)'} {isLoadingPincodes && <span className="text-xs text-muted-foreground">(Loading...)</span>}
                        </label>
                        {delivery_mode === 'pincode' ? (
                            <>
                                <select
                                    value={formData.pincode}
                                    onChange={(e) => handlePincodeChange(e.target.value)}
                                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent text-foreground bg-card ${errors.pincode ? 'border-red-500' : 'border-border'}`}
                                    required
                                    disabled={isLoadingPincodes}
                                >
                                    <option value="" className="text-foreground">Select Pincode</option>
                                    {deliveryPincodes.map((pc) => (
                                        <option key={pc.pincode} value={pc.pincode} className="text-foreground">
                                            {pc.label}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-xs text-muted-foreground mt-1">
                                    Only pincodes available for delivery are shown
                                </p>
                            </>
                        ) : (
                            <input
                                type="text"
                                value={formData.pincode}
                                onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                                className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent text-foreground bg-card ${errors.pincode ? 'border-red-500' : 'border-border'}`}
                                placeholder="6-digit pincode (optional)"
                            />
                        )}
                        {errors.pincode && <p className="text-red-500 text-sm mt-1">{errors.pincode}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-muted-foreground mb-2">
                            Landmark (Optional)
                        </label>
                        <input
                            type="text"
                            value={formData.landmark}
                            onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                            className="w-full px-4 py-2 border border-border rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent text-foreground bg-card"
                            placeholder="Nearby landmark"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-muted-foreground mb-2">
                            Address Type *
                        </label>
                        <div className="flex gap-4">
                            {(['home', 'work', 'other'] as const).map((type) => (
                                <label key={type} className="flex items-center cursor-pointer">
                                    <input
                                        type="radio"
                                        name="address_type"
                                        value={type}
                                        checked={formData.address_type === type}
                                        onChange={(e) => setFormData({ ...formData, address_type: e.target.value as any })}
                                        className="w-4 h-4 border-2 border-border focus:ring-ring"
                                        style={{ accentColor: 'var(--color-primary)', backgroundColor: 'var(--color-card)' }}
                                    />
                                    <span className="ml-2 text-muted-foreground capitalize">{type}</span>
                                </label>
                            ))}
                        </div>
                        {errors.address_type && <p className="text-red-500 text-sm mt-1">{errors.address_type}</p>}
                    </div>

                    <div>
                        <label className="flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                checked={formData.is_default || false}
                                onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                                className="w-4 h-4 border-2 border-border rounded focus:ring-ring"
                                style={{ accentColor: 'var(--color-primary)', backgroundColor: 'var(--color-card)' }}
                            />
                            <span className="ml-2 text-sm text-muted-foreground">
                                Set as default delivery address
                            </span>
                        </label>
                    </div>

                    <div className="flex gap-3 pt-4 border-t">
                        <Button
                            type="button"
                            onClick={onClose}
                            variant="outline"
                            className="flex-1 bg-card text-foreground border-border hover:bg-muted/40"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={isSaving || isLoadingPincodes}
                            className="flex-1 bg-primary hover:bg-primary/90 text-white"
                        >
                            {isSaving ? (
                                <>
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2"></div>
                                    Saving...
                                </>
                            ) : (
                                mode === 'add' ? 'Add Address' : 'Update Address'
                            )}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
