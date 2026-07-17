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

interface Banner {
    id: number;
    title: string | null;
    image: string;
    link: string | null;
    status: number;
}

interface BannerFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    banner: Banner | null;
    onSuccess: (banner: Banner, isNew: boolean) => void;
}

export default function BannerFormDialog({
    open,
    onOpenChange,
    banner,
    onSuccess,
}: BannerFormDialogProps) {
    const [formData, setFormData] = useState({
        title: banner?.title || '',
        link: banner?.link || '',
        status: banner?.status?.toString() || '1',
    });
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string>(banner?.image || '');
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Update form data when banner changes
    useEffect(() => {
        if (banner) {
            setFormData({
                title: banner.title || '',
                link: banner.link || '',
                status: banner.status.toString(),
            });
            setImagePreview(banner.image);
            setImageFile(null);
        } else {
            setFormData({
                title: '',
                link: '',
                status: '1',
            });
            setImagePreview('');
            setImageFile(null);
        }
        setErrors({});
    }, [banner, open]);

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

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            // Create preview
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);
            // Clear error
            if (errors.image) {
                setErrors((prev) => {
                    const newErrors = { ...prev };
                    delete newErrors.image;
                    return newErrors;
                });
            }
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        try {
            const data = new FormData();
            data.append('title', formData.title);
            data.append('link', formData.link);
            data.append('status', formData.status);

            if (imageFile) {
                data.append('image', imageFile);
            }

            const response = banner
                ? await axios.post(`/admin/banners/${banner.id}`, data, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                })
                : await axios.post('/admin/banners', data, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });

            if (response.data.type === 'success') {
                onSuccess(response.data.data, !banner);
                onOpenChange(false);
                setFormData({ title: '', link: '', status: '1' });
                setImageFile(null);
                setImagePreview('');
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
                    <DialogTitle>{banner ? 'Edit Banner' : 'Add Banner'}</DialogTitle>
                    <DialogDescription>
                        {banner
                            ? 'Update the banner details.'
                            : 'Fill in the details to create a new banner.'}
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
                            <Label htmlFor="title">Banner Title</Label>
                            <Input
                                id="title"
                                value={formData.title}
                                onChange={(e) => handleChange('title', e.target.value)}
                                placeholder="e.g., Summer Sale 2026"
                                disabled={loading}
                            />
                            {errors.title && (
                                <p className="text-sm text-red-500">{errors.title}</p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="image">
                                Banner Image {!banner && <span className="text-red-500">*</span>}
                            </Label>
                            <Input
                                id="image"
                                type="file"
                                accept="image/*"
                                onChange={handleImageChange}
                                disabled={loading}
                            />
                            {errors.image && (
                                <p className="text-sm text-red-500">{errors.image}</p>
                            )}
                            {imagePreview && (
                                <div className="mt-2">
                                    <img
                                        src={imagePreview}
                                        alt="Preview"
                                        className="w-full h-32 rounded-lg object-cover border"
                                        onError={(e) => {
                                            e.currentTarget.style.display = 'none';
                                        }}
                                    />
                                </div>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="link">Banner Link URL</Label>
                            <Input
                                id="link"
                                value={formData.link}
                                onChange={(e) => handleChange('link', e.target.value)}
                                placeholder="https://example.com/sale"
                                disabled={loading}
                            />
                            {errors.link && <p className="text-sm text-red-500">{errors.link}</p>}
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
                            {banner ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
