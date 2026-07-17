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

interface DeliveryArea {
    id: number;
    name: string;
    delivery_charge: string;
    status: number;
}

interface DeliveryAreaFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    area: DeliveryArea | null;
    onSuccess: (area: DeliveryArea, isNew: boolean) => void;
}

export default function DeliveryAreaFormDialog({
    open,
    onOpenChange,
    area,
    onSuccess,
}: DeliveryAreaFormDialogProps) {
    const [formData, setFormData] = useState({
        name: area?.name || '',
        delivery_charge: area?.delivery_charge || '',
        status: area?.status?.toString() || '1',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Update form data when area changes
    useEffect(() => {
        if (area) {
            setFormData({
                name: area.name,
                delivery_charge: area.delivery_charge,
                status: area.status.toString(),
            });
        } else {
            setFormData({
                name: '',
                delivery_charge: '',
                status: '1',
            });
        }
        setErrors({});
    }, [area, open]);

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
            const response = area
                ? await axios.put(`/admin/delivery-areas/${area.id}`, {
                    ...formData,
                    status: parseInt(formData.status),
                    delivery_charge: parseFloat(formData.delivery_charge),
                })
                : await axios.post('/admin/delivery-areas', {
                    ...formData,
                    status: parseInt(formData.status),
                    delivery_charge: parseFloat(formData.delivery_charge),
                });

            if (response.data.type === 'success') {
                onSuccess(response.data.data, !area);
                onOpenChange(false);
                setFormData({ name: '', delivery_charge: '', status: '1' });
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
                        {area ? 'Edit Delivery Area' : 'Add Delivery Area'}
                    </DialogTitle>
                    <DialogDescription>
                        {area
                            ? 'Update the delivery area details.'
                            : 'Fill in the details to create a new delivery area.'}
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
                            <Label htmlFor="name">
                                Pin Code <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="name"
                                value={formData.name}
                                onChange={(e) => handleChange('name', e.target.value)}
                                placeholder="e.g., 110001"
                                disabled={loading}
                            />
                            {errors.name && <p className="text-sm text-red-500">{errors.name}</p>}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="delivery_charge">
                                Delivery Charge (₹) <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="delivery_charge"
                                type="number"
                                step="0.01"
                                min="0"
                                max="9999.99"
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
                            <Label htmlFor="status">
                                Status <span className="text-red-500">*</span>
                            </Label>
                            <Select
                                value={formData.status}
                                onValueChange={(value) => handleChange('status', value)}
                                disabled={loading}
                            >
                                <SelectTrigger id="status">
                                    <SelectValue placeholder="Select status" />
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
                            {area ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
