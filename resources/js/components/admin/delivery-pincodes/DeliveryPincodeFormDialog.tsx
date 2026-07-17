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

interface DeliveryPincode {
    id: number;
    pincode: string;
    area_name: string;
    delivery_charge: number;
    courier_service_id?: number | null;
    courier_name?: string | null;
    status: number;
}

interface CourierService {
    id: number;
    name: string;
}

interface DeliveryPincodeFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    pincode: DeliveryPincode | null;
    onSuccess: (pincode: DeliveryPincode, isNew: boolean) => void;
    couriers?: CourierService[];
}

export default function DeliveryPincodeFormDialog({
    open,
    onOpenChange,
    pincode,
    onSuccess,
    couriers = [],
}: DeliveryPincodeFormDialogProps) {
    const [formData, setFormData] = useState({
        pincode: pincode?.pincode || '',
        area_name: pincode?.area_name || '',
        delivery_charge: pincode?.delivery_charge?.toString() || '',
        courier_service_id: pincode?.courier_service_id?.toString() || '',
        status: pincode?.status?.toString() || '1',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Update form data when pincode changes
    useEffect(() => {
        if (pincode) {
            setFormData({
                pincode: pincode.pincode,
                area_name: pincode.area_name,
                delivery_charge: pincode.delivery_charge.toString(),
                courier_service_id: pincode.courier_service_id?.toString() || '',
                status: pincode.status.toString(),
            });
        } else {
            setFormData({
                pincode: '',
                area_name: '',
                delivery_charge: '',
                courier_service_id: '',
                status: '1',
            });
        }
        setErrors({});
    }, [pincode, open]);

    const handleChange = (field: string, value: string) => {
        setFormData((prev) => ({ ...prev, [field]: value }));
        // Clear error for this field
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
                pincode: formData.pincode,
                area_name: formData.area_name,
                delivery_charge: parseFloat(formData.delivery_charge),
                courier_service_id: formData.courier_service_id ? parseInt(formData.courier_service_id) : null,
                status: parseInt(formData.status),
            };

            const response = pincode
                ? await axios.put(`/admin/delivery-pincodes/${pincode.id}`, data)
                : await axios.post('/admin/delivery-pincodes', data);

            if (response.data.type === 'success') {
                onSuccess(response.data.data, !pincode);
                onOpenChange(false);
                setFormData({ pincode: '', area_name: '', delivery_charge: '', courier_service_id: '', status: '1' });
            }
        } catch (error: any) {
            if (error.response?.data?.errors) {
                setErrors(error.response.data.errors);
            } else {
                setErrors({
                    general: error.response?.data?.message || 'An error occurred',
                });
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
                        {pincode ? 'Edit Delivery Pincode' : 'Add Delivery Pincode'}
                    </DialogTitle>
                    <DialogDescription>
                        {pincode
                            ? 'Update the delivery pincode details.'
                            : 'Fill in the details to create a new delivery pincode.'}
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
                            <Label htmlFor="pincode">
                                Pincode <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="pincode"
                                value={formData.pincode}
                                onChange={(e) => handleChange('pincode', e.target.value)}
                                placeholder="e.g., 110001"
                                disabled={loading}
                                maxLength={10}
                            />
                            {errors.pincode && (
                                <p className="text-sm text-red-500">{errors.pincode}</p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="area_name">
                                Area Name <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="area_name"
                                value={formData.area_name}
                                onChange={(e) => handleChange('area_name', e.target.value)}
                                placeholder="e.g., Central Delhi"
                                disabled={loading}
                            />
                            {errors.area_name && (
                                <p className="text-sm text-red-500">{errors.area_name}</p>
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
                                <SelectTrigger>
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
                            {pincode ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
