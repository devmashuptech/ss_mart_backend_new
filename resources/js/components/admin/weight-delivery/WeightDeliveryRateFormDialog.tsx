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

export interface WeightDeliveryRate {
    id: number;
    state_name: string | null;
    rate_per_kg: number;
    is_default: number;
    status: number;
}

interface WeightDeliveryRateFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    rate: WeightDeliveryRate | null;
    onSuccess: (rate: WeightDeliveryRate, isNew: boolean) => void;
}

const DEFAULT_SENTINEL = '__default__';

export default function WeightDeliveryRateFormDialog({
    open,
    onOpenChange,
    rate,
    onSuccess,
}: WeightDeliveryRateFormDialogProps) {
    const isDefault = rate ? rate.is_default === 1 : false;

    const [formData, setFormData] = useState({
        state_value: rate ? (rate.is_default ? DEFAULT_SENTINEL : (rate.state_name ?? '')) : '',
        rate_per_kg: rate?.rate_per_kg?.toString() || '',
        status: rate?.status?.toString() || '1',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (rate) {
            setFormData({
                state_value: rate.is_default ? DEFAULT_SENTINEL : (rate.state_name ?? ''),
                rate_per_kg: rate.rate_per_kg.toString(),
                status: rate.status.toString(),
            });
        } else {
            setFormData({ state_value: '', rate_per_kg: '', status: '1' });
        }
        setErrors({});
    }, [rate, open]);

    const handleChange = (field: string, value: string) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        if (errors[field]) {
            setErrors((prev) => { const n = { ...prev }; delete n[field]; return n; });
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        const isDefaultRow = formData.state_value === DEFAULT_SENTINEL;
        const data = {
            state_name: isDefaultRow ? null : formData.state_value,
            rate_per_kg: parseFloat(formData.rate_per_kg),
            is_default: isDefaultRow ? 1 : 0,
            status: parseInt(formData.status),
        };

        try {
            const response = rate
                ? await axios.put(`/admin/weight-delivery-rates/${rate.id}`, data)
                : await axios.post('/admin/weight-delivery-rates', data);

            if (response.data.type === 'success') {
                onSuccess(response.data.data, !rate);
                onOpenChange(false);
                setFormData({ state_value: '', rate_per_kg: '', status: '1' });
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
                        {rate ? 'Edit Weight Rate' : 'Add Weight Rate'}
                    </DialogTitle>
                    <DialogDescription>
                        Charge = <strong>⌈order weight in kg⌉ × rate per kg</strong>.
                        E.g. 1.1 kg at ₹40/kg = ₹80 (ceiling of 2).
                        Select <em>"All Other States"</em> as a catch-all fallback rate.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit}>
                    <div className="grid gap-4 py-4">
                        {errors.general && (
                            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                                {errors.general}
                            </div>
                        )}

                        {/* State selector */}
                        <div className="grid gap-2">
                            <Label htmlFor="state_value">
                                State / UT <span className="text-red-500">*</span>
                            </Label>
                            <Select
                                value={formData.state_value}
                                onValueChange={(v) => handleChange('state_value', v)}
                                disabled={loading}
                            >
                                <SelectTrigger id="state_value">
                                    <SelectValue placeholder="Select a state…" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={DEFAULT_SENTINEL}>
                                        🌐 All Other States (Default fallback)
                                    </SelectItem>
                                    {INDIA_STATES.map((s) => (
                                        <SelectItem key={s} value={s}>{s}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {errors.state_name && (
                                <p className="text-sm text-red-500">{errors.state_name}</p>
                            )}
                        </div>

                        {/* Rate per kg */}
                        <div className="grid gap-2">
                            <Label htmlFor="rate_per_kg">
                                Rate per kg (₹) <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="rate_per_kg"
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="e.g. 40"
                                value={formData.rate_per_kg}
                                onChange={(e) => handleChange('rate_per_kg', e.target.value)}
                                disabled={loading}
                            />
                            <p className="text-xs text-muted-foreground">
                                0–1 kg → 1×rate, 1.01–2 kg → 2×rate, and so on.
                            </p>
                            {errors.rate_per_kg && (
                                <p className="text-sm text-red-500">{errors.rate_per_kg}</p>
                            )}
                        </div>

                        {/* Status */}
                        <div className="grid gap-2">
                            <Label htmlFor="status">Status</Label>
                            <Select
                                value={formData.status}
                                onValueChange={(v) => handleChange('status', v)}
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
                            disabled={loading}
                            onClick={() => onOpenChange(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {rate ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
