import { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, Upload, Sparkles, X } from 'lucide-react';

interface Subcategory {
    id: number;
    name: string;
    img: string;
    cat_id: number;
}

interface SubcategoryFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    subcategory?: Subcategory | null;
    categoryId: number;
    categoryName: string;
    onSuccess: (subcategory: Subcategory, isNew: boolean) => void;
}

export default function SubcategoryFormDialog({
    open,
    onOpenChange,
    subcategory,
    categoryId,
    categoryName,
    onSuccess,
}: SubcategoryFormDialogProps) {
    const [loading, setLoading] = useState(false);
    const [generatingImage, setGeneratingImage] = useState(false);
    const [uploadingImage, setUploadingImage] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [formData, setFormData] = useState({
        name: subcategory?.name || '',
        img: subcategory?.img || '',
        cat_id: categoryId,
    });
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string>('');

    // Update form data when subcategory changes
    useEffect(() => {
        if (subcategory) {
            setFormData({
                name: subcategory.name,
                img: subcategory.img,
                cat_id: subcategory.cat_id,
            });
            setImagePreview(subcategory.img || '');
            setImageFile(null);
        } else {
            setFormData({
                name: '',
                img: '',
                cat_id: categoryId,
            });
            setImagePreview('');
            setImageFile(null);
        }
        setErrors({});
    }, [subcategory, open, categoryId]);

    const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);

            if (errors.img) {
                setErrors(prev => {
                    const newErrors = { ...prev };
                    delete newErrors.img;
                    return newErrors;
                });
            }
        }
    };

    const handleUploadImage = async () => {
        if (!imageFile) {
            toast.error('Please select an image file first');
            return;
        }

        setUploadingImage(true);
        try {
            const uploadData = new FormData();
            uploadData.append('image', imageFile);
            uploadData.append('type', 'subcategory');

            const response = await axios.post('/admin/upload-image', uploadData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (response.data.image_url) {
                console.log('Uploaded subcategory image URL:', response.data.image_url);
                setFormData(prev => {
                    const updated = { ...prev, img: response.data.image_url };
                    console.log('Updated subcategory formData after upload:', updated);
                    return updated;
                });
                setImagePreview(response.data.image_url);
                // Clear image error if it exists
                if (errors.img) {
                    setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.img;
                        return newErrors;
                    });
                }
                toast.success('Image uploaded successfully!');
            }
        } catch (error: any) {
            console.error('Subcategory upload error:', error);
            toast.error(error.response?.data?.message || 'Failed to upload image');
        } finally {
            setUploadingImage(false);
        }
    };

    const handleGenerateImage = async () => {
        if (!formData.name) {
            toast.error('Please enter a subcategory name first');
            return;
        }

        setGeneratingImage(true);
        try {
            const response = await axios.post('/admin/subcategories/generate-image', {
                name: formData.name,
                category_name: categoryName,
            });

            if (response.data.image_url) {
                console.log('AI generated subcategory image URL:', response.data.image_url);
                setFormData(prev => {
                    const updated = { ...prev, img: response.data.image_url };
                    console.log('Updated subcategory formData after AI generation:', updated);
                    return updated;
                });
                setImagePreview(response.data.image_url);
                // Clear image error if it exists
                if (errors.img) {
                    setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.img;
                        return newErrors;
                    });
                }
                toast.success('Image generated successfully!');
            }
        } catch (error: any) {
            console.error('Subcategory AI generation error:', error);
            toast.error(error.response?.data?.message || 'Failed to generate image');
        } finally {
            setGeneratingImage(false);
        }
    };

    const handleRemoveImage = () => {
        setImageFile(null);
        setImagePreview('');
        setFormData(prev => ({ ...prev, img: '' }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        console.log('Current formData state:', formData);
        console.log('Image preview:', imagePreview);
        console.log('Image file:', imageFile);

        // Client-side validation - check if we have an image (preview exists means we have something)
        if (!imagePreview && !formData.img && !imageFile) {
            console.error('Validation failed - no image provided');
            setErrors({ img: 'Subcategory image is required' });
            setLoading(false);
            toast.error('Please upload or generate a subcategory image');
            return;
        }

        // If image file is selected but not uploaded yet, upload it first
        if (imageFile) {
            console.log('Auto-uploading selected image file...');
            try {
                const uploadData = new FormData();
                uploadData.append('image', imageFile);
                uploadData.append('type', 'subcategory');

                const uploadResponse = await axios.post('/admin/upload-image', uploadData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });

                if (uploadResponse.data.image_url) {
                    setFormData(prev => ({ ...prev, img: uploadResponse.data.image_url }));
                    formData.img = uploadResponse.data.image_url;
                    console.log('Auto-uploaded image URL:', uploadResponse.data.image_url);
                } else {
                    throw new Error('No URL returned from upload');
                }
            } catch (error: any) {
                console.error('Auto-upload error:', error);
                setErrors({ img: 'Failed to upload image' });
                setLoading(false);
                toast.error('Failed to upload image');
                return;
            }
        }

        console.log('Submitting subcategory with data:', formData);

        try {
            const url = subcategory
                ? `/admin/subcategories/${subcategory.id}`
                : '/admin/subcategories';
            const method = subcategory ? 'put' : 'post';

            console.log('Making request to:', url, 'with method:', method);
            const response = await axios[method](url, formData);

            console.log('Subcategory submission response:', response.data);

            if (response.data.type === 'success') {
                onSuccess(response.data.data, !subcategory);
                onOpenChange(false);
                setFormData({ name: '', img: '', cat_id: categoryId });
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

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                    <DialogTitle>
                        {subcategory ? 'Edit Subcategory' : 'Add Subcategory'}
                    </DialogTitle>
                    <DialogDescription>
                        {subcategory
                            ? `Update the subcategory details for ${categoryName}.`
                            : `Fill in the details to create a new subcategory for ${categoryName}.`}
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
                                Subcategory Name <span className="text-red-500">*</span>
                            </Label>
                            <Input
                                id="name"
                                value={formData.name}
                                onChange={(e) => handleChange('name', e.target.value)}
                                placeholder="e.g., Smartphones, T-Shirts"
                                disabled={loading}
                            />
                            {errors.name && (
                                <p className="text-sm text-red-500">{errors.name}</p>
                            )}
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="img">
                                Subcategory Image <span className="text-red-500">*</span>
                            </Label>

                            {/* Image Preview */}
                            {imagePreview && (
                                <div className="relative w-full h-48 rounded-lg border overflow-hidden mb-2">
                                    <img
                                        src={imagePreview}
                                        alt="Preview"
                                        className="w-full h-full object-cover"
                                    />
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="icon"
                                        className="absolute top-2 right-2"
                                        onClick={handleRemoveImage}
                                    >
                                        <X className="h-4 w-4" />
                                    </Button>
                                </div>
                            )}

                            {/* Upload Section */}
                            <div className="flex gap-2">
                                <div className="flex-1">
                                    <Input
                                        id="img-file"
                                        type="file"
                                        accept="image/*"
                                        onChange={handleImageFileChange}
                                        disabled={loading || uploadingImage || generatingImage}
                                        className="hidden"
                                    />
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="w-full"
                                        onClick={() => document.getElementById('img-file')?.click()}
                                        disabled={loading || uploadingImage || generatingImage}
                                    >
                                        <Upload className="mr-2 h-4 w-4" />
                                        Choose Image
                                    </Button>
                                </div>

                                {imageFile && (
                                    <Button
                                        type="button"
                                        onClick={handleUploadImage}
                                        disabled={loading || uploadingImage || generatingImage}
                                    >
                                        {uploadingImage ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Uploading...
                                            </>
                                        ) : (
                                            <>Upload</>
                                        )}
                                    </Button>
                                )}
                            </div>

                            {/* AI Generate Button */}
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={handleGenerateImage}
                                disabled={loading || generatingImage || uploadingImage || !formData.name}
                            >
                                {generatingImage ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Generating...
                                    </>
                                ) : (
                                    <>
                                        <Sparkles className="mr-2 h-4 w-4" />
                                        Generate with AI
                                    </>
                                )}
                            </Button>

                            {errors.img && (
                                <p className="text-sm text-red-500">{errors.img}</p>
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
                            {loading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    {subcategory ? 'Updating...' : 'Creating...'}
                                </>
                            ) : (
                                <>{subcategory ? 'Update' : 'Create'} Subcategory</>
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
