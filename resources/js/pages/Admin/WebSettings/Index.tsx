import AppLayout from '@/layouts/app-layout';
import { Head, Link, router } from '@inertiajs/react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Pencil, Trash2, Plus, Upload, Copy, Check, Download, QrCode, Link2, Image as ImageIcon, Loader2 } from 'lucide-react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useRef, useState } from 'react';
import axios from 'axios';
import QRCode from 'qrcode';

interface WebSetting {
    id: number;
    key: string;
    title: string;
    slug: string;
    is_active: boolean;
    sort_order: number;
    created_at: string;
    updated_at: string;
}

interface Props {
    pages: WebSetting[];
}

export default function Index({ pages }: Props) {
    const handleDelete = (id: number) => {
        router.delete(`/admin/web-settings/${id}`, {
            preserveScroll: true,
        });
    };

    const toggleStatus = (id: number) => {
        router.post(`/admin/web-settings/${id}/toggle-status`, {}, {
            preserveScroll: true,
        });
    };

    // ── Image URL Generator state ──────────────────────────────────────────
    const [imgUploading, setImgUploading] = useState(false);
    const [imgUrl, setImgUrl] = useState('');
    const [imgPreview, setImgPreview] = useState('');
    const [imgCopied, setImgCopied] = useState(false);
    const imgInputRef = useRef<HTMLInputElement>(null);

    const handleImageUpload = async (file: File) => {
        setImgUploading(true);
        setImgUrl('');
        setImgPreview(URL.createObjectURL(file));
        try {
            const form = new FormData();
            form.append('image', file);
            form.append('type', 'web');
            const { data } = await axios.post('/admin/upload-image', form);
            if (data.success) setImgUrl(data.image_url);
        } catch {
            setImgPreview('');
        } finally {
            setImgUploading(false);
        }
    };

    const copyImgUrl = () => {
        if (!imgUrl) return;
        navigator.clipboard.writeText(imgUrl);
        setImgCopied(true);
        setTimeout(() => setImgCopied(false), 2000);
    };

    // ── QR Code Generator state ────────────────────────────────────────────
    const [qrInput, setQrInput] = useState('');
    const [qrDataUrl, setQrDataUrl] = useState('');
    const [qrGenerating, setQrGenerating] = useState(false);
    const [qrError, setQrError] = useState('');
    const [qrImgUploading, setQrImgUploading] = useState(false);
    const qrImgInputRef = useRef<HTMLInputElement>(null);

    const generateQr = async (value = qrInput) => {
        if (!value.trim()) return;
        setQrGenerating(true);
        setQrError('');
        try {
            const url = await QRCode.toDataURL(value.trim(), {
                width: 400,
                margin: 2,
                color: { dark: '#000000', light: '#ffffff' },
            });
            setQrDataUrl(url);
        } catch {
            setQrError('Failed to generate QR code.');
        } finally {
            setQrGenerating(false);
        }
    };

    const handleQrImageUpload = async (file: File) => {
        setQrImgUploading(true);
        setQrError('');
        try {
            const form = new FormData();
            form.append('image', file);
            form.append('type', 'web');
            const { data } = await axios.post('/admin/upload-image', form);
            if (data.success) {
                setQrInput(data.image_url);
                generateQr(data.image_url);
            }
        } catch {
            setQrError('Image upload failed.');
        } finally {
            setQrImgUploading(false);
        }
    };

    const downloadQr = () => {
        if (!qrDataUrl) return;
        const a = document.createElement('a');
        a.href = qrDataUrl;
        a.download = 'qrcode.png';
        a.click();
    };

    return (
        <AppLayout>
            <Head title="Web Settings" />

            <div className="space-y-6">
                <Card>
                    <CardHeader>
                        <div className="flex justify-between items-center">
                            <div>
                                <CardTitle>Web Settings</CardTitle>
                                <CardDescription>Manage your website pages and content</CardDescription>
                            </div>
                            <Link href="/admin/web-settings/create">
                                <Button>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Add New Page
                                </Button>
                            </Link>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {pages.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-gray-500 mb-4">No web settings found.</p>
                                <Link href="/admin/web-settings/create">
                                    <Button>
                                        <Plus className="mr-2 h-4 w-4" />
                                        Create First Page
                                    </Button>
                                </Link>
                            </div>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Title</TableHead>
                                        <TableHead>Key</TableHead>
                                        <TableHead>Slug</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Sort Order</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {pages.map((setting) => (
                                        <TableRow key={setting.id}>
                                            <TableCell className="font-medium">{setting.title}</TableCell>
                                            <TableCell>
                                                <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                                                    {setting.key}
                                                </code>
                                            </TableCell>
                                            <TableCell>
                                                <code className="text-xs text-gray-600">/{setting.slug}</code>
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={setting.is_active ? 'default' : 'secondary'}
                                                    className="cursor-pointer"
                                                    onClick={() => toggleStatus(setting.id)}
                                                >
                                                    {setting.is_active ? 'Active' : 'Inactive'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>{setting.sort_order}</TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Link href={`/admin/web-settings/${setting.id}/edit`}>
                                                        <Button variant="outline" size="sm">
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                    </Link>
                                                    <AlertDialog>
                                                        <AlertDialogTrigger asChild>
                                                            <Button variant="destructive" size="sm">
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </AlertDialogTrigger>
                                                        <AlertDialogContent>
                                                            <AlertDialogHeader>
                                                                <AlertDialogTitle>
                                                                    Are you sure?
                                                                </AlertDialogTitle>
                                                                <AlertDialogDescription>
                                                                    This will permanently delete "{setting.title}". This action cannot be undone.
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>
                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                                <AlertDialogAction
                                                                    onClick={() => handleDelete(setting.id)}
                                                                    className="bg-red-600 hover:bg-red-700"
                                                                >
                                                                    Delete
                                                                </AlertDialogAction>
                                                            </AlertDialogFooter>
                                                        </AlertDialogContent>
                                                    </AlertDialog>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>

                {/* ── Tools Row ────────────────────────────────────── */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">

                    {/* Image URL Generator */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <ImageIcon className="h-5 w-5 text-primary" />
                                <div>
                                    <CardTitle>Image URL Generator</CardTitle>
                                    <CardDescription>Upload an image and get a public URL to use in your pages</CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div
                                className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition"
                                onClick={() => imgInputRef.current?.click()}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    const file = e.dataTransfer.files[0];
                                    if (file) handleImageUpload(file);
                                }}
                            >
                                {imgPreview ? (
                                    <img src={imgPreview} alt="Preview" className="max-h-40 mx-auto rounded object-contain" />
                                ) : (
                                    <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                        <Upload className="h-8 w-8" />
                                        <p className="text-sm font-medium">Click or drag & drop an image</p>
                                        <p className="text-xs">JPEG, PNG, GIF, WebP — max 5MB</p>
                                    </div>
                                )}
                            </div>
                            <input
                                ref={imgInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImageUpload(f); e.target.value = ''; }}
                            />

                            {imgUploading && (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Uploading...
                                </div>
                            )}

                            {imgUrl && (
                                <div className="space-y-2">
                                    <Label>Image URL</Label>
                                    <div className="flex gap-2">
                                        <Input value={imgUrl} readOnly className="font-mono text-xs" />
                                        <Button type="button" size="sm" variant="outline" onClick={copyImgUrl} className="flex-shrink-0">
                                            {imgCopied ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
                                        </Button>
                                    </div>
                                    {imgCopied && <p className="text-xs text-green-600 font-medium">Copied to clipboard!</p>}
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        className="w-full"
                                        onClick={() => { setImgUrl(''); setImgPreview(''); }}
                                    >
                                        Upload another image
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* QR Code Generator */}
                    <Card>
                        <CardHeader>
                            <div className="flex items-center gap-2">
                                <QrCode className="h-5 w-5 text-primary" />
                                <div>
                                    <CardTitle>QR Code Generator</CardTitle>
                                    <CardDescription>Generate a QR code from a URL or upload an image to get its QR</CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label>URL or text</Label>
                                <div className="flex gap-2">
                                    <div className="relative flex-1">
                                        <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            className="pl-9"
                                            placeholder="https://example.com/page"
                                            value={qrInput}
                                            onChange={(e) => setQrInput(e.target.value)}
                                            onKeyDown={(e) => e.key === 'Enter' && generateQr()}
                                        />
                                    </div>
                                    <Button type="button" onClick={() => generateQr()} disabled={!qrInput.trim() || qrGenerating} className="flex-shrink-0">
                                        {qrGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Generate'}
                                    </Button>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <div className="h-px flex-1 bg-border" />
                                <span className="text-xs text-muted-foreground">or upload image to get its URL as QR</span>
                                <div className="h-px flex-1 bg-border" />
                            </div>

                            <Button
                                type="button"
                                variant="outline"
                                className="w-full"
                                disabled={qrImgUploading}
                                onClick={() => qrImgInputRef.current?.click()}
                            >
                                {qrImgUploading
                                    ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading image...</>
                                    : <><Upload className="h-4 w-4 mr-2" />Upload image → generate QR of its URL</>
                                }
                            </Button>
                            <input
                                ref={qrImgInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleQrImageUpload(f); e.target.value = ''; }}
                            />

                            {qrError && <p className="text-xs text-red-500">{qrError}</p>}

                            {qrDataUrl && (
                                <div className="space-y-3">
                                    <div className="flex justify-center">
                                        <img src={qrDataUrl} alt="QR Code" className="w-48 h-48 border border-border rounded-lg" />
                                    </div>
                                    <Button type="button" className="w-full" onClick={downloadQr}>
                                        <Download className="h-4 w-4 mr-2" />
                                        Download QR Code (PNG)
                                    </Button>
                                    <Button type="button" variant="outline" className="w-full" onClick={() => { setQrDataUrl(''); setQrInput(''); }}>
                                        Reset
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                </div>
            </div>
        </AppLayout>
    );
}
