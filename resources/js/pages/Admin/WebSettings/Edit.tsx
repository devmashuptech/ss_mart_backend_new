import AppLayout from '@/layouts/app-layout';
import { Head, Link, useForm } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowLeft, Code2, Eye, Sparkles } from 'lucide-react';
import InputError from '@/components/input-error';
import { useState } from 'react';
import TiptapEditor from '@/components/tiptap-editor';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

interface WebSetting {
    id: number;
    key: string;
    title: string;
    content: string;
    slug: string;
    is_active: boolean;
    sort_order: number;
    show_in_header: boolean;
    show_in_footer: boolean;
}

interface Props {
    setting: WebSetting;
}

export default function Edit({ setting }: Props) {
    const { data, setData, put, processing, errors } = useForm({
        key: setting.key,
        title: setting.title,
        content: setting.content,
        slug: setting.slug,
        is_active: setting.is_active,
        sort_order: setting.sort_order || 0,
        show_in_header: setting.show_in_header ?? false,
        show_in_footer: setting.show_in_footer ?? false,
    });

    const [useCustomSlug, setUseCustomSlug] = useState(true);
    const [editorMode, setEditorMode] = useState<'visual' | 'html'>('visual');
    const [aiDialogOpen, setAiDialogOpen] = useState(false);
    const [aiGenerating, setAiGenerating] = useState(false);
    const [aiForm, setAiForm] = useState({
        page_type: '',
        business_name: '',
        business_type: '',
        additional_info: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/admin/web-settings/${setting.id}`);
    };

    const generateSlug = (title: string) => {
        return title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
    };

    const handleTitleChange = (value: string) => {
        setData('title', value);
        if (!useCustomSlug) {
            setData('slug', generateSlug(value));
        }
    };

    const handleKeyChange = (value: string) => {
        const key = value
            .toLowerCase()
            .replace(/[^a-z0-9_]+/g, '_')
            .replace(/^_+|_+$/g, '');
        setData('key', key);
    };

    const handleAiGenerate = async () => {
        if (!aiForm.page_type) {
            alert('Please select a page type');
            return;
        }

        setAiGenerating(true);

        try {
            const csrfToken = document.head.querySelector('meta[name="csrf-token"]')?.getAttribute('content');

            const response = await fetch('/admin/web-settings/generate-content', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'Accept': 'application/json',
                },
                credentials: 'same-origin',
                body: JSON.stringify(aiForm),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to generate content');
            }

            const result = await response.json();

            if (result.success && result.content) {
                setData('content', result.content);
                setAiDialogOpen(false);
                setAiForm({ page_type: '', business_name: '', business_type: '', additional_info: '' });
            } else {
                throw new Error(result.error || 'Failed to generate content');
            }
        } catch (error) {
            console.error('AI Generation Error:', error);
            alert(error instanceof Error ? error.message : 'Failed to generate content. Please try again.');
        } finally {
            setAiGenerating(false);
        }
    };

    return (
        <AppLayout>
            <Head title={`Edit ${setting.title}`} />

            <div className="space-y-4 max-w-3xl">
                <div className="mb-6">
                    <Link href="/admin/web-settings">
                        <Button variant="ghost" size="sm">
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Back to Web Settings
                        </Button>
                    </Link>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle>Edit Web Setting</CardTitle>
                        <CardDescription>Update {setting.title}</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-6">
                            <div>
                                <Label htmlFor="title">Page Title *</Label>
                                <Input
                                    id="title"
                                    type="text"
                                    value={data.title}
                                    onChange={(e) => handleTitleChange(e.target.value)}
                                    placeholder="e.g., About Us, Privacy Policy"
                                    required
                                />
                                <InputError message={errors.title} />
                            </div>

                            <div>
                                <Label htmlFor="key">Key (Unique Identifier) *</Label>
                                <Input
                                    id="key"
                                    type="text"
                                    value={data.key}
                                    onChange={(e) => handleKeyChange(e.target.value)}
                                    placeholder="e.g., about_us, privacy_policy"
                                    required
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Used to identify this page programmatically. Use lowercase letters, numbers, and underscores only.
                                </p>
                                <InputError message={errors.key} />
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <Label htmlFor="slug">URL Slug</Label>
                                    <label className="flex items-center text-xs text-gray-600">
                                        <input
                                            type="checkbox"
                                            checked={useCustomSlug}
                                            onChange={(e) => setUseCustomSlug(e.target.checked)}
                                            className="mr-2"
                                        />
                                        Custom slug
                                    </label>
                                </div>
                                <Input
                                    id="slug"
                                    type="text"
                                    value={data.slug}
                                    onChange={(e) => setData('slug', e.target.value)}
                                    placeholder="Auto-generated from title"
                                    disabled={!useCustomSlug}
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    URL path: /{data.slug || 'your-slug'}
                                </p>
                                <InputError message={errors.slug} />
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <Label htmlFor="content">Content *</Label>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setEditorMode(editorMode === 'visual' ? 'html' : 'visual')}
                                            title={editorMode === 'visual' ? 'Switch to HTML source' : 'Switch to visual editor'}
                                        >
                                            {editorMode === 'visual' ? (
                                                <><Code2 className="mr-2 h-4 w-4" />HTML Source</>
                                            ) : (
                                                <><Eye className="mr-2 h-4 w-4" />Visual Editor</>
                                            )}
                                        </Button>
                                        <Dialog open={aiDialogOpen} onOpenChange={setAiDialogOpen}>
                                            <DialogTrigger asChild>
                                                <Button type="button" variant="outline" size="sm">
                                                    <Sparkles className="mr-2 h-4 w-4" />
                                                    AI Generate
                                                </Button>
                                            </DialogTrigger>
                                            <DialogContent className="max-w-2xl">
                                                <DialogHeader>
                                                    <DialogTitle>Generate Content with AI</DialogTitle>
                                                    <DialogDescription>
                                                        Provide some details about your business and we'll generate professional content for your page.
                                                    </DialogDescription>
                                                </DialogHeader>

                                                <div className="space-y-4 py-4">
                                                    <div>
                                                        <Label htmlFor="page_type">Page Type *</Label>
                                                        <Select
                                                            value={aiForm.page_type}
                                                            onValueChange={(value) => setAiForm({ ...aiForm, page_type: value })}
                                                        >
                                                            <SelectTrigger>
                                                                <SelectValue placeholder="Select page type" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="about_us">About Us</SelectItem>
                                                                <SelectItem value="privacy_policy">Privacy Policy</SelectItem>
                                                                <SelectItem value="terms_conditions">Terms & Conditions</SelectItem>
                                                                <SelectItem value="refund_policy">Refund Policy</SelectItem>
                                                                <SelectItem value="cancellation_policy">Cancellation Policy</SelectItem>
                                                                <SelectItem value="contact_us">Contact Us</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>

                                                    <div>
                                                        <Label htmlFor="business_name">Business Name</Label>
                                                        <Input
                                                            id="business_name"
                                                            value={aiForm.business_name}
                                                            onChange={(e) => setAiForm({ ...aiForm, business_name: e.target.value })}
                                                            placeholder="e.g., Acme Store"
                                                        />
                                                    </div>

                                                    <div>
                                                        <Label htmlFor="business_type">Business Type</Label>
                                                        <Input
                                                            id="business_type"
                                                            value={aiForm.business_type}
                                                            onChange={(e) => setAiForm({ ...aiForm, business_type: e.target.value })}
                                                            placeholder="e.g., Electronics Retailer, Fashion Store"
                                                        />
                                                    </div>

                                                    <div>
                                                        <Label htmlFor="additional_info">Additional Information</Label>
                                                        <Textarea
                                                            id="additional_info"
                                                            value={aiForm.additional_info}
                                                            onChange={(e) => setAiForm({ ...aiForm, additional_info: e.target.value })}
                                                            placeholder="Any specific details you'd like to include..."
                                                            rows={4}
                                                        />
                                                    </div>
                                                </div>

                                                <DialogFooter>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => setAiDialogOpen(false)}
                                                        disabled={aiGenerating}
                                                    >
                                                        Cancel
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        onClick={handleAiGenerate}
                                                        disabled={aiGenerating}
                                                    >
                                                        {aiGenerating ? (
                                                            <>
                                                                <Sparkles className="mr-2 h-4 w-4 animate-spin" />
                                                                Generating...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Sparkles className="mr-2 h-4 w-4" />
                                                                Generate Content
                                                            </>
                                                        )}
                                                    </Button>
                                                </DialogFooter>
                                            </DialogContent>
                                        </Dialog>
                                    </div>
                                </div>
                                {editorMode === 'visual' ? (
                                    <TiptapEditor
                                        key={`visual-${editorMode}`}
                                        content={data.content}
                                        onChange={(content) => setData('content', content)}
                                    />
                                ) : (
                                    <textarea
                                        value={data.content}
                                        onChange={(e) => setData('content', e.target.value)}
                                        rows={20}
                                        className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-y"
                                        placeholder="<h1>Your HTML here</h1>&#10;<p>You can use any HTML tags and Tailwind classes.</p>"
                                        spellCheck={false}
                                    />
                                )}
                                <p className="text-xs text-gray-500 mt-1">
                                    {editorMode === 'visual'
                                        ? 'Use the editor to format your content visually'
                                        : 'Write raw HTML — all tags and classes are preserved as-is on the frontend'}
                                </p>
                                <InputError message={errors.content} />
                            </div>

                            <div>
                                <Label htmlFor="sort_order">Sort Order</Label>
                                <Input
                                    id="sort_order"
                                    type="number"
                                    value={data.sort_order}
                                    onChange={(e) => setData('sort_order', parseInt(e.target.value) || 0)}
                                    placeholder="0"
                                />
                                <p className="text-xs text-gray-500 mt-1">
                                    Controls the display order (lower numbers appear first)
                                </p>
                                <InputError message={errors.sort_order} />
                            </div>

                            <div className="space-y-3 p-4 rounded-md border border-border bg-muted/30">
                                <p className="text-sm font-medium text-foreground">Menu Placement</p>
                                <div className="flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        id="show_in_header"
                                        checked={data.show_in_header}
                                        onChange={(e) => setData('show_in_header', e.target.checked)}
                                        className="rounded border-gray-300 text-blue-600 shadow-sm focus:ring-blue-200"
                                    />
                                    <Label htmlFor="show_in_header" className="cursor-pointer">
                                        Show in Header navigation
                                    </Label>
                                </div>
                                <div className="flex items-center space-x-2">
                                    <input
                                        type="checkbox"
                                        id="show_in_footer"
                                        checked={data.show_in_footer}
                                        onChange={(e) => setData('show_in_footer', e.target.checked)}
                                        className="rounded border-gray-300 text-blue-600 shadow-sm focus:ring-blue-200"
                                    />
                                    <Label htmlFor="show_in_footer" className="cursor-pointer">
                                        Show in Footer navigation
                                    </Label>
                                </div>
                            </div>

                            <div className="flex items-center space-x-2">
                                <input
                                    type="checkbox"
                                    id="is_active"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                    className="rounded border-gray-300 text-green-600 shadow-sm focus:border-green-300 focus:ring focus:ring-green-200 focus:ring-opacity-50"
                                />
                                <Label htmlFor="is_active" className="cursor-pointer">
                                    Active (publicly visible)
                                </Label>
                            </div>

                            <div className="flex justify-end gap-4">
                                <Link href="/admin/web-settings">
                                    <Button type="button" variant="outline">
                                        Cancel
                                    </Button>
                                </Link>
                                <Button type="submit" disabled={processing}>
                                    {processing ? 'Updating...' : 'Update Page'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
