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
import { Textarea } from '@/components/ui/textarea';

interface CourierService {
    id: number;
    name: string;
    tracking_url: string | null;
    contact_number: string | null;
    contact_email: string | null;
    notes: string | null;
    status: number;
}

interface CourierServiceFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    courier: CourierService | null;
    onSuccess: (courier: CourierService, isNew: boolean) => void;
}

export default function CourierServiceFormDialog({
    open,
    onOpenChange,
    courier,
    onSuccess,
}: CourierServiceFormDialogProps) {
    const [formData, setFormData] = useState({
        name: courier?.name || '',
        tracking_url: courier?.tracking_url || '',
        contact_number: courier?.contact_number || '',
        contact_email: courier?.contact_email || '',
        notes: courier?.notes || '',
        status: courier?.status?.toString() || '1',
    });
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Update form data when courier changes
    useEffect(() => {
        if (courier) {
            setFormData({
                name: courier.name,
                tracking_url: courier.tracking_url || '',
                contact_number: courier.contact_number || '',
                contact_email: courier.contact_email || '',
                notes: courier.notes || '',
                status: courier.status.toString(),
            });
        } else {
            setFormData({
                name: '',
                tracking_url: '',
                contact_number: '',
                contact_email: '',
                notes: '',
                status: '1',
            });
        }
        setErrors({});
    }, [courier, open]);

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
                name: formData.name,
                tracking_url: formData.tracking_url || null,
                contact_number: formData.contact_number || null,
                contact_email: formData.contact_email || null,
                notes: formData.notes || null,
                status: parseInt(formData.status),
            };

            const response = courier
                ? await axios.put(`/admin/courier-services/${courier.id}`, data)
                : await axios.post('/admin/courier-services', data);

            if (response.data.success) {
                onSuccess(response.data.data, !courier);
                onOpenChange(false);
                setFormData({
                    name: '',
                    tracking_url: '',
                    contact_number: '',
                    contact_email: '',
                    notes: '',
                    status: '1',
                });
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
            <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>
                        {courier ? 'Edit Courier Service' : 'Add Courier Service'}
                    </DialogTitle>
                    <DialogDescription>
                        {courier
                            ? 'Update the courier service details.'
                            : 'Fill in the details to add a new courier partner.'}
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
                                Courier Name <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="name"
                                placeholder="e.g., Delhivery, Blue Dart"
                                value={formData.name}
                                onChange={(e) => handleChange('name', e.target.value)}
                                disabled={loading}
                            />
                            {errors.name && (
                                <p className="text-sm text-red-500">{errors.name}</p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="tracking_url">Tracking URL</Label>
                            <Input
                                id="tracking_url"
                                placeholder="https://example.com/track/{tracking_number}"
                                value={formData.tracking_url}
                                onChange={(e) => handleChange('tracking_url', e.target.value)}
                                disabled={loading}
                            />
                            <p className="text-xs text-gray-500">
                                Use {'{tracking_number}'} as placeholder
                            </p>
                            {errors.tracking_url && (
                                <p className="text-sm text-red-500">{errors.tracking_url}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label htmlFor="contact_number">Contact Number</Label>
                                <Input
                                    id="contact_number"
                                    placeholder="+91 1234567890"
                                    value={formData.contact_number}
                                    onChange={(e) => handleChange('contact_number', e.target.value)}
                                    disabled={loading}
                                />
                                {errors.contact_number && (
                                    <p className="text-sm text-red-500">{errors.contact_number}</p>
                                )}
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="contact_email">Contact Email</Label>
                                <Input
                                    id="contact_email"
                                    type="email"
                                    placeholder="support@courier.com"
                                    value={formData.contact_email}
                                    onChange={(e) => handleChange('contact_email', e.target.value)}
                                    disabled={loading}
                                />
                                {errors.contact_email && (
                                    <p className="text-sm text-red-500">{errors.contact_email}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="notes">Notes</Label>
                            <Textarea
                                id="notes"
                                placeholder="Additional information about this courier..."
                                value={formData.notes}
                                onChange={(e) => handleChange('notes', e.target.value)}
                                disabled={loading}
                                rows={3}
                            />
                            {errors.notes && (
                                <p className="text-sm text-red-500">{errors.notes}</p>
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
                                <SelectTrigger>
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
                            {courier ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
