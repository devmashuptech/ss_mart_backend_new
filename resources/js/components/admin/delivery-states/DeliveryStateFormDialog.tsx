import { useEffect, useState } from 'react';
import axios from 'axios';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

const INDIA_STATES = [
    'Andaman and Nicobar Islands',
    'Andhra Pradesh',
    'Arunachal Pradesh',
    'Assam',
    'Bihar',
    'Chandigarh',
    'Chhattisgarh',
    'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi',
    'Goa',
    'Gujarat',
    'Haryana',
    'Himachal Pradesh',
    'Jammu and Kashmir',
    'Jharkhand',
    'Karnataka',
    'Kerala',
    'Ladakh',
    'Lakshadweep',
    'Madhya Pradesh',
    'Maharashtra',
    'Manipur',
    'Meghalaya',
    'Mizoram',
    'Nagaland',
    'Odisha',
    'Puducherry',
    'Punjab',
    'Rajasthan',
    'Sikkim',
    'Tamil Nadu',
    'Telangana',
    'Tripura',
    'Uttar Pradesh',
    'Uttarakhand',
    'West Bengal',
];

export interface DeliveryState {
    id: number;
    state_name: string;
    delivery_charge: number;
    courier_service_id?: number | null;
    courier_name?: string | null;
    status: number;
}

interface CourierService {
    id: number;
    name: string;
}

interface DeliveryStateFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    state: DeliveryState | null;
    onSuccess: (state: DeliveryState, isNew: boolean) => void;
    couriers?: CourierService[];
}

export default function DeliveryStateFormDialog({
    open,
    onOpenChange,
    state,
    onSuccess,
    couriers = [],
}: DeliveryStateFormDialogProps) {
    const [formData, setFormData] = useState({
        state_name: state?.state_name || '',
        delivery_charge: state?.delivery_charge?.toString() || '',
        courier_service_id: state?.courier_service_id?.toString() || '',
        status: state?.status?.toString() || '1',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (state) {
            setFormData({
                state_name: state.state_name,
                delivery_charge: state.delivery_charge.toString(),
                courier_service_id: state.courier_service_id?.toString() || '',
                status: state.status.toString(),
            });
        } else {
            setFormData({
                state_name: '',
                delivery_charge: '',
                courier_service_id: '',
                status: '1',
            });
        }
        setErrors({});
    }, [state, open]);

    const handleChange = (field: string, value: string) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        if (errors[field]) {
            setErrors((prev) => {
                const newErrors = { ...prev };
                delete newErrors[field];
                return newErrors;
            });
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        try {
            const data = {
                state_name: formData.state_name,
                delivery_charge: parseFloat(formData.delivery_charge),
                courier_service_id: formData.courier_service_id ? parseInt(formData.courier_service_id) : null,
                status: parseInt(formData.status),
            };

            const response = state
                ? await axios.put(`/admin/delivery-states/${state.id}`, data)
                : await axios.post('/admin/delivery-states', data);

            if (response.data.type === 'success') {
                onSuccess(response.data.data, !state);
                onOpenChange(false);
                setFormData({ state_name: '', delivery_charge: '', courier_service_id: '', status: '1' });
            }
        } catch (error: any) {
            if (error.response?.data?.errors) {
                const raw = error.response.data.errors;
                const flat: Record<string, string> = {};
                Object.keys(raw).forEach((key) => {
                    flat[key] = Array.isArray(raw[key]) ? raw[key][0] : raw[key];
                });
                setErrors(flat);
            } else {
                setErrors({ general: error.response?.data?.message || 'An error occurred' });
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>
                        {state ? 'Edit Delivery State' : 'Add Delivery State'}
                    </DialogTitle>
                    <DialogDescription>
                        {state
                            ? 'Update the delivery state details.'
                            : 'Fill in the details to create a new delivery state.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit}>
                    <div className="grid gap-4 py-4">
                        {errors.general && (
                            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                                {errors.general}
                            </div>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="state_name">
                                State / UT <span className="text-red-500">*</span>
                            </Label>
                            <Select
                                value={formData.state_name}
                                onValueChange={(value) => handleChange('state_name', value)}
                                disabled={loading}
                            >
                                <SelectTrigger id="state_name">
                                    <SelectValue placeholder="Select a state..." />
                                </SelectTrigger>
                                <SelectContent>
                                    {INDIA_STATES.map((s) => (
                                        <SelectItem key={s} value={s}>
                                            {s}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.state_name && (
                                <p className="text-sm text-red-500">{errors.state_name}</p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="delivery_charge">
                                Delivery Charge (₹) <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="delivery_charge"
                                type="number"
                                step="0.01"
                                value={formData.delivery_charge}
                                onChange={(e) => handleChange('delivery_charge', e.target.value)}
                                placeholder="e.g., 50.00"
                                disabled={loading}
                            />
                            {errors.delivery_charge && (
                                <p className="text-sm text-red-500">{errors.delivery_charge}</p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="courier_service_id">Courier Service</Label>
                            {couriers.length === 0 ? (
                                <p className="text-xs text-muted-foreground">
                                    No courier services configured.{' '}
                                    <a href="/admin/courier-services" className="underline text-primary">
                                        Create one first.
                                    </a>
                                </p>
                            ) : (
                                <Select
                                    value={formData.courier_service_id || 'none'}
                                    onValueChange={(value) =>
                                        handleChange('courier_service_id', value === 'none' ? '' : value)
                                    }
                                    disabled={loading}
                                >
                                    <SelectTrigger id="courier_service_id">
                                        <SelectValue placeholder="None (unassigned)" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="none">None (unassigned)</SelectItem>
                                        {couriers.map((c) => (
                                            <SelectItem key={c.id} value={c.id.toString()}>
                                                {c.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                            {errors.courier_service_id && (
                                <p className="text-sm text-red-500">{errors.courier_service_id}</p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="status">Status</Label>
                            <Select
                                value={formData.status}
                                onValueChange={(value) => handleChange('status', value)}
                                disabled={loading}
                            >
                                <SelectTrigger id="status">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1">Active</SelectItem>
                                    <SelectItem value="0">Inactive</SelectItem>
                                </SelectContent>
                            </Select>
                            {errors.status && (
                                <p className="text-sm text-red-500">{errors.status}</p>
                            )}
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={loading}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {state ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
