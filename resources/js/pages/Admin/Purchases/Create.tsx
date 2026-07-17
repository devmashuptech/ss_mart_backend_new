import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { toast } from 'sonner';
import { AlertCircle, ArrowLeft, CheckCircle2, FileUp, PackagePlus, Plus, Sparkles, Trash2, UserPlus, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Purchases', href: '/admin/purchases' },
    { title: 'New Purchase', href: '/admin/purchases/create' },
];

interface Party { id: number; name: string; type: string; }
interface Category { id: number; name: string; }
interface ProductSuggestion {
    id: number; name: string; barcode: string | null; unit: string | null;
    sprice: number; stock: number;
    has_variants: boolean;
}
interface VariantOption {
    id: number; sku: string | null; price: number; sale_price: number | null;
    stock: number; label: string;
}
interface AiScanResult {
    supplier?: { name?: string; phone?: string; email?: string; gstin?: string; address?: string };
    invoice_number?: string;
    invoice_date?: string;
    items?: Array<{
        product_name: string; sku?: string; quantity?: number; unit?: string;
        mrp?: number; purchase_price?: number; discount_percent?: number; tax_percent?: number;
    }>;
    notes?: string;
}

const SUPPLIER_TYPES = ['wholesaler', 'retailer', 'dealer', 'distributor', 'manufacturer'] as const;
const EMPTY_SUPPLIER = { name: '', type: 'wholesaler' as string, phone: '', email: '', gstin: '' };

const UNITS = ['pcs', 'kg', 'g', 'mg', 'ton', 'l', 'ml', 'box', 'pack', 'dozen', 'meter', 'sqft', 'sqm', 'roll', 'bundle', 'set'] as const;
const GST_RATES = ['0', '0.25', '3', '5', '12', '18', '28'] as const;
const IS_WEIGHT_UNIT = new Set(['kg', 'g', 'mg', 'ton']);
const EMPTY_PRODUCT = { pname: '', Barcode: '', unit: 'pcs', cid: '', pprice: '', sprice: '', stock: '0', tax_percentage: '0' };

const EMPTY_ITEM = {
    product_id: '', variant_id: '', product_name: '', sku: '', hsn_code: '', quantity: '', unit: 'pcs',
    mrp: '', purchase_price: '', selling_price: '', margin: '10', discount_percent: '0', tax_percent: '0',
    weight_per_unit: '', weight_unit: 'kg',
};

export default function PurchaseCreate({ parties: initialParties, categories, warehouses }: { parties: Party[], categories: Category[], warehouses: { id: number; name: string }[] }) {
    const [parties, setParties] = useState<Party[]>(initialParties);
    const [showSupplierModal, setShowSupplierModal] = useState(false);
    const [supplierForm, setSupplierForm] = useState({ ...EMPTY_SUPPLIER });
    const [savingSupplier, setSavingSupplier] = useState(false);
    const [showProductModal, setShowProductModal] = useState<number | null>(null);
    const [productForm, setProductForm] = useState({ ...EMPTY_PRODUCT });
    const [savingProduct, setSavingProduct] = useState(false);
    const [form, setForm] = useState({
        party_id: '',
        warehouse_id: '',
        purchase_date: new Date().toISOString().slice(0, 10),
        supplier_invoice_no: '',
        supplier_invoice_date: '',
        discount_amount: '',
        amount_paid: '',
        payment_method: 'cash',
        notes: '',
        items: [{ ...EMPTY_ITEM }],
    });
    const [saving, setSaving] = useState(false);
    const [suggestions, setSuggestions] = useState<Record<number, ProductSuggestion[]>>({});
    const [rowVariants, setRowVariants] = useState<Record<number, VariantOption[]>>({});
    const searchTimers = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
    const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});
    const scanInputRef = useRef<HTMLInputElement | null>(null);

    // AI bill scan state
    const [showScanModal, setShowScanModal] = useState(false);
    const [scanFile, setScanFile] = useState<File | null>(null);
    const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
    const [scanning, setScanning] = useState(false);
    const [aiSupplierDraft, setAiSupplierDraft] = useState<{ name: string; phone: string; email: string; gstin: string; address: string } | null>(null);
    const [aiItemStatus, setAiItemStatus] = useState<Record<number, 'matched' | 'unmatched'>>({});

    /* ── save supplier ───────────────────────────────────────────────────────── */
    const saveSupplier = async () => {
        if (!supplierForm.name.trim()) { toast.error('Supplier name is required.'); return; }
        setSavingSupplier(true);
        try {
            const { data } = await axios.post('/admin/parties/quick', supplierForm);
            const newParty: Party = { id: data.id, name: data.name, type: data.type };
            setParties(prev => [...prev, newParty].sort((a, b) => a.name.localeCompare(b.name)));
            setField('party_id', String(newParty.id));
            setShowSupplierModal(false);
            setSupplierForm({ ...EMPTY_SUPPLIER });
            toast.success(`Supplier "${supplierForm.name}" added.`);
        } catch (err: any) {
            const errors = err.response?.data?.errors;
            if (errors) Object.values(errors).flat().forEach((m: any) => toast.error(m));
            else toast.error(err.response?.data?.message ?? 'Failed to add supplier.');
        } finally {
            setSavingSupplier(false);
        }
    };

    /* ── save product ────────────────────────────────────────────────────── */
    const openProductModal = (rowIdx: number) => {
        setProductForm({
            ...EMPTY_PRODUCT,
            pname: form.items[rowIdx].product_name,
            pprice: form.items[rowIdx].purchase_price,
            sprice: form.items[rowIdx].selling_price,
            unit: form.items[rowIdx].unit || 'pcs',
        });
        setShowProductModal(rowIdx);
    };

    const saveProduct = async () => {
        if (!productForm.pname.trim()) { toast.error('Product name is required.'); return; }
        setSavingProduct(true);
        try {
            const { data } = await axios.post('/admin/products/quick', productForm);
            if (showProductModal !== null) selectProduct(showProductModal, data);
            setShowProductModal(null);
            setProductForm({ ...EMPTY_PRODUCT });
            toast.success(`Product "${productForm.pname}" added.`);
        } catch (err: any) {
            const errors = err.response?.data?.errors;
            if (errors) Object.values(errors).flat().forEach((m: any) => toast.error(m));
            else toast.error(err.response?.data?.message ?? 'Failed to add product.');
        } finally {
            setSavingProduct(false);
        }
    };

    /* ── helpers ──────────────────────────────────────────────────────────── */
    const setField = (field: string, val: string) =>
        setForm(f => ({ ...f, [field]: val }));

    const addItem = () =>
        setForm(f => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }));

    const removeItem = (i: number) => {
        setForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
        setSuggestions(s => { const n = { ...s }; delete n[i]; return n; });
        setRowVariants(s => { const n = { ...s }; delete n[i]; return n; });
    };

    const updateItem = (i: number, field: string, val: string) =>
        setForm(f => {
            const items = [...f.items];
            const cur = items[i];
            const updated = { ...cur, [field]: val };

            if (field === 'purchase_price') {
                const price = parseFloat(val) || 0;
                const margin = parseFloat(cur.margin) || 0;
                if (price > 0) {
                    updated.selling_price = String(Math.round(price * (1 + margin / 100) * 100) / 100);
                }
            } else if (field === 'margin') {
                const price = parseFloat(cur.purchase_price) || 0;
                const margin = parseFloat(val) || 0;
                if (price > 0) {
                    updated.selling_price = String(Math.round(price * (1 + margin / 100) * 100) / 100);
                }
            }

            items[i] = updated;
            return { ...f, items };
        });

    const searchProduct = (rowIdx: number, query: string) => {
        updateItem(rowIdx, 'product_name', query);
        updateItem(rowIdx, 'product_id', '');
        updateItem(rowIdx, 'variant_id', '');
        setRowVariants(s => ({ ...s, [rowIdx]: [] }));
        if (searchTimers.current[rowIdx]) clearTimeout(searchTimers.current[rowIdx]);
        if (query.length < 2) {
            setSuggestions(s => ({ ...s, [rowIdx]: [] }));
            return;
        }
        searchTimers.current[rowIdx] = setTimeout(async () => {
            try {
                const { data } = await axios.get('/admin/products/search-for-purchase', { params: { q: query } });
                setSuggestions(s => ({ ...s, [rowIdx]: data }));
            } catch { /* ignore */ }
        }, 300);
    };

    const selectProduct = async (rowIdx: number, product: ProductSuggestion) => {
        setForm(f => {
            const items = [...f.items];
            items[rowIdx] = {
                ...items[rowIdx],
                product_id: String(product.id),
                variant_id: '',
                product_name: product.name,
                sku: product.barcode ?? '',
                unit: product.unit ?? 'pcs',
                selling_price: String(product.sprice),
            };
            return { ...f, items };
        });
        setSuggestions(s => ({ ...s, [rowIdx]: [] }));
        if (product.has_variants) {
            try {
                const { data } = await axios.get(`/admin/products/${product.id}/variants-for-purchase`);
                setRowVariants(s => ({ ...s, [rowIdx]: data }));
            } catch { /* ignore */ }
        } else {
            setRowVariants(s => ({ ...s, [rowIdx]: [] }));
        }
    };

    const selectVariant = (rowIdx: number, variant: VariantOption) => {
        setForm(f => {
            const items = [...f.items];
            items[rowIdx] = {
                ...items[rowIdx],
                variant_id: String(variant.id),
                sku: variant.sku ?? items[rowIdx].sku,
                selling_price: String(variant.sale_price ?? variant.price),
            };
            return { ...f, items };
        });
    };

    /* ── totals ───────────────────────────────────────────────────────────── */
    const lineTotal = (item: typeof EMPTY_ITEM) => {
        const qty = parseFloat(item.quantity) || 0;
        const price = parseFloat(item.purchase_price) || 0;
        const disc = parseFloat(item.discount_percent) || 0;
        const tax = parseFloat(item.tax_percent) || 0;
        const base = qty * price;
        return base + (base * tax / 100) - (base * disc / 100);
    };

    const itemWeightKg = (item: typeof EMPTY_ITEM): number => {
        const qty = parseFloat(item.quantity) || 0;
        if (item.unit === 'kg') return qty;
        if (item.unit === 'ton') return qty * 1000;
        if (item.unit === 'g') return qty / 1000;
        if (item.unit === 'mg') return qty / 1_000_000;
        const wpu = parseFloat(item.weight_per_unit) || 0;
        if (!wpu) return 0;
        if (item.weight_unit === 'ton') return qty * wpu * 1000;
        if (item.weight_unit === 'g') return qty * wpu / 1000;
        return qty * wpu; // kg default
    };

    const subtotal = form.items.reduce((s, it) => s + lineTotal(it), 0);
    const totalWeightKg = form.items.reduce((s, it) => s + itemWeightKg(it), 0);
    const discountAmount = parseFloat(form.discount_amount) || 0;
    const grandTotal = subtotal - discountAmount;
    const balanceDue = grandTotal - (parseFloat(form.amount_paid) || 0);

    /* ── scan bill ────────────────────────────────────────────────────────── */
    const handleScanFileSelect = (file: File) => {
        setScanFile(file);
        if (file.type.startsWith('image/')) {
            const url = URL.createObjectURL(file);
            setScanPreviewUrl(url);
        } else {
            setScanPreviewUrl(null);
        }
    };

    const applyAiResult = async (result: AiScanResult) => {
        // Invoice header fields
        if (result.invoice_number) setField('supplier_invoice_no', result.invoice_number);
        if (result.invoice_date) setField('supplier_invoice_date', result.invoice_date);

        // Supplier matching
        if (result.supplier?.name) {
            const needle = result.supplier.name.toLowerCase().trim();
            const match = parties.find(p =>
                p.name.toLowerCase().includes(needle) || needle.includes(p.name.toLowerCase())
            );
            if (match) {
                setField('party_id', String(match.id));
                toast.success(`Supplier "${match.name}" matched.`);
            } else {
                setAiSupplierDraft({
                    name: result.supplier.name ?? '',
                    phone: result.supplier.phone ?? '',
                    email: result.supplier.email ?? '',
                    gstin: result.supplier.gstin ?? '',
                    address: result.supplier.address ?? '',
                });
            }
        }

        // Fill items
        const rawItems = result.items ?? [];
        if (rawItems.length > 0) {
            const newItems = rawItems.map(item => ({
                ...EMPTY_ITEM,
                product_name: item.product_name ?? '',
                sku: '',
                hsn_code: item.sku ?? '',
                quantity: String(item.quantity ?? ''),
                unit: item.unit ?? 'pcs',
                mrp: item.mrp ? String(item.mrp) : '',
                purchase_price: String(item.purchase_price ?? ''),
                selling_price: item.purchase_price
                    ? String(Math.round(item.purchase_price * 1.1 * 100) / 100)
                    : '',
                discount_percent: String(item.discount_percent ?? '0'),
                tax_percent: String(item.tax_percent ?? '0'),
            }));

            setForm(f => ({ ...f, items: newItems }));
            setAiItemStatus({});
            setSuggestions({});
            setRowVariants({});

            // Auto-match products by SKU or name
            const newStatuses: Record<number, 'matched' | 'unmatched'> = {};
            await Promise.all(
                newItems.map(async (item, idx) => {
                    const q = item.sku || item.product_name;
                    if (!q || q.length < 2) { newStatuses[idx] = 'unmatched'; return; }
                    try {
                        const { data } = await axios.get('/admin/products/search-for-purchase', { params: { q } });
                        if ((data as ProductSuggestion[]).length === 0) { newStatuses[idx] = 'unmatched'; return; }
                        const exact = item.sku
                            ? (data as ProductSuggestion[]).find(p => p.barcode === item.sku)
                            : null;
                        if (exact) {
                            setForm(f => {
                                const items = [...f.items];
                                items[idx] = { ...items[idx], product_id: String(exact.id) };
                                return { ...f, items };
                            });
                            newStatuses[idx] = 'matched';
                            if (exact.has_variants) {
                                const { data: variants } = await axios.get(`/admin/products/${exact.id}/variants-for-purchase`);
                                setRowVariants(s => ({ ...s, [idx]: variants }));
                            }
                        } else {
                            setSuggestions(s => ({ ...s, [idx]: (data as ProductSuggestion[]).slice(0, 5) }));
                            newStatuses[idx] = 'unmatched';
                        }
                    } catch {
                        newStatuses[idx] = 'unmatched';
                    }
                })
            );
            setAiItemStatus(newStatuses);
        }

        setShowScanModal(false);
        toast.success('Bill scanned! Review details and adjust as needed.');
    };

    const submitScan = async () => {
        if (!scanFile) return;
        setScanning(true);
        try {
            const fd = new FormData();
            fd.append('file', scanFile);
            const { data } = await axios.post('/admin/purchases/scan-bill', fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (data.success) {
                await applyAiResult(data.data as AiScanResult);
            } else {
                toast.error(data.message ?? 'Scan failed.');
            }
        } catch (err: any) {
            toast.error(err.response?.data?.message ?? 'Failed to scan bill.');
        } finally {
            setScanning(false);
        }
    };

    /* ── submit ───────────────────────────────────────────────────────────── */
    const save = async () => {
        setSaving(true);
        try {
            await axios.post('/admin/purchases', form);
            toast.success('Purchase created successfully.');
            router.visit('/admin/purchases');
        } catch (err: any) {
            const errors = err.response?.data?.errors;
            if (errors) Object.values(errors).flat().forEach((m: any) => toast.error(m));
            else toast.error(err.response?.data?.message ?? 'Failed to save purchase.');
        } finally {
            setSaving(false);
        }
    };

    /* ── render ───────────────────────────────────────────────────────────── */
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="New Purchase" />
            <div className="p-6 space-y-6 mx-auto">

                {/* Page header */}
                <div className="flex items-center gap-4 flex-wrap">
                    <Button variant="outline" size="sm" onClick={() => router.visit('/admin/purchases')}>
                        <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <div className="flex-1 min-w-0">
                        <h1 className="text-2xl font-bold tracking-tight">New Purchase</h1>
                        <p className="text-muted-foreground text-sm">Record a supplier purchase invoice</p>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => { setScanFile(null); setScanPreviewUrl(null); setShowScanModal(true); }}
                        className="border-purple-300 text-purple-700 hover:bg-purple-50 shrink-0"
                    >
                        <Sparkles className="h-4 w-4 mr-1.5" /> Scan Bill (AI)
                    </Button>
                </div>

                {/* AI Supplier Not Found Banner */}
                {aiSupplierDraft && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start justify-between gap-4">
                        <div className="flex gap-3 min-w-0">
                            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-amber-800">
                                    Supplier not found: "{aiSupplierDraft.name}"
                                </p>
                                <p className="text-xs text-amber-700 mt-0.5">
                                    AI extracted this supplier but it doesn't exist yet. Create it now with the extracted details, or select one manually above.
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                            <Button
                                size="sm"
                                variant="outline"
                                className="border-amber-300 text-amber-800 hover:bg-amber-100"
                                onClick={() => {
                                    setSupplierForm({
                                        name: aiSupplierDraft.name,
                                        type: 'wholesaler',
                                        phone: aiSupplierDraft.phone,
                                        email: aiSupplierDraft.email,
                                        gstin: aiSupplierDraft.gstin,
                                    });
                                    setShowSupplierModal(true);
                                }}
                            >
                                <UserPlus className="h-3.5 w-3.5 mr-1" /> Create Supplier
                            </Button>
                            <Button size="sm" variant="ghost" className="text-amber-600 h-8 w-8 p-0"
                                onClick={() => setAiSupplierDraft(null)}>
                                <X className="h-3.5 w-3.5" />
                            </Button>
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
                    {/* ── LEFT: main form ──────────────────────────────────────── */}
                    <div className="xl:col-span-3 space-y-6">

                        {/* Supplier & invoice details */}
                        <Card>
                            <CardHeader><CardTitle>Invoice Details</CardTitle></CardHeader>
                            <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                <div className="sm:col-span-2 lg:col-span-1">
                                    <label className="text-sm font-medium mb-1 block">Supplier *</label>
                                    <div className="flex gap-2">
                                        <select
                                            className="flex-1 min-w-0 border rounded-md px-3 py-2 text-sm bg-background"
                                            value={form.party_id}
                                            onChange={e => setField('party_id', e.target.value)}
                                        >
                                            <option value="">Select supplier…</option>
                                            {parties.map(p => (
                                                <option key={p.id} value={p.id}>{p.name} ({p.type})</option>
                                            ))}
                                        </select>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon"
                                            className="shrink-0 h-9 w-9"
                                            title="Add new supplier"
                                            onClick={() => setShowSupplierModal(true)}
                                        >
                                            <UserPlus className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-sm font-medium mb-1 block">Purchase Date *</label>
                                    <Input type="date" value={form.purchase_date}
                                        onChange={e => setField('purchase_date', e.target.value)} />
                                </div>

                                <div>
                                    <label className="text-sm font-medium mb-1 block">Supplier Invoice #</label>
                                    <Input value={form.supplier_invoice_no} placeholder="Optional"
                                        onChange={e => setField('supplier_invoice_no', e.target.value)} />
                                </div>

                                <div>
                                    <label className="text-sm font-medium mb-1 block">Supplier Invoice Date</label>
                                    <Input type="date" value={form.supplier_invoice_date}
                                        onChange={e => setField('supplier_invoice_date', e.target.value)} />
                                </div>

                                {warehouses.length > 0 && (
                                    <div>
                                        <label className="text-sm font-medium mb-1 block">Receiving Warehouse</label>
                                        <select
                                            className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                                            value={form.warehouse_id}
                                            onChange={e => setField('warehouse_id', e.target.value)}
                                        >
                                            <option value="">No warehouse / untracked</option>
                                            {warehouses.map(wh => (
                                                <option key={wh.id} value={wh.id}>{wh.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Items table */}
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <CardTitle>Items</CardTitle>
                                    <Button size="sm" variant="outline" onClick={addItem}>
                                        <Plus className="h-3.5 w-3.5 mr-1" /> Add Item
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-muted/50 border-b">
                                            <tr>
                                                <th className="px-4 py-3 text-left font-medium text-muted-foreground w-56">Product</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-28">HSN Code</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-20">Qty *</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-20">Unit</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-28">Buy Price *</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-24">Margin %</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-24">MRP</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-20">Disc%</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-20">GST%</th>
                                                <th className="px-3 py-3 text-left font-medium text-muted-foreground w-36">Weight</th>
                                                <th className="px-3 py-3 text-right font-medium text-muted-foreground w-24">Line Total</th>
                                                <th className="px-3 py-3 w-10" />
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y">
                                            {form.items.map((item, i) => (
                                                <tr key={i} className="hover:bg-muted/20">
                                                    {/* Product autocomplete */}
                                                    <td className="px-4 py-2">
                                                        <div className="flex gap-1">
                                                            <div className="relative flex-1 min-w-0">
                                                                <Input
                                                                    ref={el => { inputRefs.current[i] = el; }}
                                                                    className="h-9 pr-6"
                                                                    placeholder="Search product…"
                                                                    value={item.product_name}
                                                                    onChange={e => searchProduct(i, e.target.value)}
                                                                    onBlur={() =>
                                                                        setTimeout(() => setSuggestions(s => ({ ...s, [i]: [] })), 150)
                                                                    }
                                                                    autoComplete="off"
                                                                />
                                                                {item.product_id && (
                                                                    <span className="absolute right-2 top-2 text-green-600 text-xs font-bold pointer-events-none">✓</span>
                                                                )}
                                                            </div>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="icon"
                                                                className="h-9 w-8 shrink-0"
                                                                title="Add new product"
                                                                onClick={() => openProductModal(i)}
                                                            >
                                                                <PackagePlus className="h-3.5 w-3.5" />
                                                            </Button>
                                                        </div>
                                                        {(suggestions[i] ?? []).length > 0 && inputRefs.current[i] && createPortal(
                                                            (() => {
                                                                const rect = inputRefs.current[i]!.getBoundingClientRect();
                                                                return (
                                                                    <ul
                                                                        style={{
                                                                            position: 'fixed',
                                                                            top: rect.bottom + 4,
                                                                            left: rect.left,
                                                                            width: 288,
                                                                            zIndex: 9999,
                                                                        }}
                                                                        className="bg-white border border-gray-200 rounded-md shadow-lg text-sm max-h-52 overflow-y-auto"
                                                                    >
                                                                        {suggestions[i].map(p => (
                                                                            <li
                                                                                key={p.id}
                                                                                className="px-3 py-2 cursor-pointer hover:bg-blue-50 flex justify-between gap-3"
                                                                                onMouseDown={() => selectProduct(i, p)}
                                                                            >
                                                                                <div className="truncate">
                                                                                    <span className="font-medium">{p.name}</span>
                                                                                    {p.barcode && <span className="text-xs text-gray-400 ml-1">· {p.barcode}</span>}
                                                                                    {p.has_variants && <span className="ml-1 text-xs text-purple-500">• variants</span>}
                                                                                </div>
                                                                                <div className="shrink-0 text-right">
                                                                                    <div className="font-medium">₹{p.sprice}</div>
                                                                                    <div className="text-xs text-gray-400">Stock: {p.stock}</div>
                                                                                </div>
                                                                            </li>
                                                                        ))}
                                                                    </ul>
                                                                );
                                                            })()
                                                            , document.body
                                                        )}
                                                        {/* Variant selector */}
                                                        {(rowVariants[i] ?? []).length > 0 && (
                                                            <select
                                                                className="mt-1 h-8 w-full border rounded-md px-2 text-xs bg-background text-purple-700 font-medium"
                                                                value={item.variant_id}
                                                                onChange={e => {
                                                                    const v = rowVariants[i].find(x => String(x.id) === e.target.value);
                                                                    if (v) selectVariant(i, v);
                                                                    else updateItem(i, 'variant_id', '');
                                                                }}
                                                            >
                                                                <option value="">— Select variant —</option>
                                                                {rowVariants[i].map(v => (
                                                                    <option key={v.id} value={v.id}>
                                                                        {v.label}{v.sku ? ` [${v.sku}]` : ''} • ₹{v.sale_price ?? v.price} • Stock: {v.stock}
                                                                    </option>
                                                                ))}
                                                            </select>
                                                        )}
                                                        {aiItemStatus[i] === 'matched' && (
                                                            <span className="text-xs text-green-600 flex items-center gap-0.5 mt-0.5 font-medium">
                                                                <CheckCircle2 className="h-3 w-3" /> Mapped
                                                            </span>
                                                        )}
                                                        {aiItemStatus[i] === 'unmatched' && !item.product_id && (
                                                            <span className="text-xs text-amber-600 mt-0.5 font-medium block">⚠ Search to map product</span>
                                                        )}
                                                    </td>

                                                    {/* HSN Code */}
                                                    <td className="px-3 py-2">
                                                        <Input className="h-9" placeholder="—" value={item.hsn_code}
                                                            onChange={e => updateItem(i, 'hsn_code', e.target.value)} />
                                                    </td>

                                                    {/* Qty */}
                                                    <td className="px-3 py-2">
                                                        <Input className="h-9" type="number" min="0" step="0.001"
                                                            value={item.quantity}
                                                            onChange={e => updateItem(i, 'quantity', e.target.value)} />
                                                    </td>

                                                    {/* Unit */}
                                                    <td className="px-3 py-2">
                                                        <select
                                                            className="h-9 w-full border rounded-md px-2 text-sm bg-background"
                                                            value={item.unit}
                                                            onChange={e => updateItem(i, 'unit', e.target.value)}
                                                        >
                                                            {/* Always show the product's native unit first if not in standard list */}
                                                            {item.unit && !(UNITS as readonly string[]).includes(item.unit) && (
                                                                <option value={item.unit}>{item.unit}</option>
                                                            )}
                                                            {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                                                        </select>
                                                    </td>

                                                    {/* Buy price */}
                                                    <td className="px-3 py-2">
                                                        <Input className="h-9" type="number" min="0" step="0.01"
                                                            value={item.purchase_price}
                                                            onChange={e => updateItem(i, 'purchase_price', e.target.value)} />
                                                    </td>

                                                    {/* Margin % + Selling price */}
                                                    <td className="px-3 py-2">
                                                        <Input className="h-9" type="number" min="0" step="0.1"
                                                            value={item.margin}
                                                            onChange={e => updateItem(i, 'margin', e.target.value)} />
                                                        {item.selling_price && (
                                                            <div className="text-xs text-muted-foreground mt-0.5 whitespace-nowrap">
                                                                Sell: ₹{parseFloat(item.selling_price).toFixed(2)}
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* MRP */}
                                                    <td className="px-3 py-2">
                                                        <Input className="h-9" type="number" min="0" step="0.01"
                                                            placeholder="—"
                                                            value={item.mrp}
                                                            onChange={e => updateItem(i, 'mrp', e.target.value)} />
                                                    </td>

                                                    {/* Disc% */}
                                                    <td className="px-3 py-2">
                                                        <Input className="h-9" type="number" min="0" max="100" step="0.1"
                                                            value={item.discount_percent}
                                                            onChange={e => updateItem(i, 'discount_percent', e.target.value)} />
                                                    </td>

                                                    {/* Tax% */}
                                                    <td className="px-3 py-2">
                                                        <select
                                                            className="h-9 w-full border rounded-md px-2 text-sm bg-background"
                                                            value={item.tax_percent}
                                                            onChange={e => updateItem(i, 'tax_percent', e.target.value)}
                                                        >
                                                            {/* Show current value if it's not a standard rate */}
                                                            {!(GST_RATES as readonly string[]).includes(item.tax_percent) && item.tax_percent !== '' && (
                                                                <option value={item.tax_percent}>{item.tax_percent}%</option>
                                                            )}
                                                            {GST_RATES.map(r => (
                                                                <option key={r} value={r}>{r}%</option>
                                                            ))}
                                                        </select>
                                                    </td>

                                                    {/* Weight */}
                                                    <td className="px-3 py-2">
                                                        {IS_WEIGHT_UNIT.has(item.unit) ? (
                                                            <span className="text-xs text-muted-foreground whitespace-nowrap">
                                                                {itemWeightKg(item) >= 1000
                                                                    ? `${(itemWeightKg(item) / 1000).toFixed(2)} t`
                                                                    : `${itemWeightKg(item).toFixed(3)} kg`}
                                                            </span>
                                                        ) : (
                                                            <div className="flex items-center gap-1">
                                                                <Input
                                                                    className="h-9 w-16 text-xs"
                                                                    type="number" min="0" step="0.001"
                                                                    placeholder="0"
                                                                    value={item.weight_per_unit}
                                                                    onChange={e => updateItem(i, 'weight_per_unit', e.target.value)}
                                                                />
                                                                <span className="text-xs text-muted-foreground shrink-0">kg/{item.unit || 'pc'}</span>
                                                            </div>
                                                        )}
                                                    </td>

                                                    {/* Line total */}
                                                    <td className="px-3 py-2 text-right font-medium">
                                                        ₹{lineTotal(item).toFixed(2)}
                                                    </td>

                                                    {/* Remove */}
                                                    <td className="px-3 py-2">
                                                        {form.items.length > 1 && (
                                                            <Button size="icon" variant="ghost"
                                                                className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                                                                onClick={() => removeItem(i)}
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </Button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Notes */}
                        <Card>
                            <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
                            <CardContent>
                                <textarea
                                    className="w-full border rounded-md px-3 py-2 text-sm bg-background min-h-20 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                                    placeholder="Internal notes (optional)…"
                                    value={form.notes}
                                    onChange={e => setField('notes', e.target.value)}
                                />
                            </CardContent>
                        </Card>
                    </div>

                    {/* ── RIGHT: payment & summary ─────────────────────────────── */}
                    <div className="space-y-6">

                        {/* Payment */}
                        <Card>
                            <CardHeader><CardTitle>Payment</CardTitle></CardHeader>
                            <CardContent className="space-y-4">
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Discount (₹)</label>
                                    <Input type="number" min="0" step="0.01"
                                        value={form.discount_amount} placeholder="0"
                                        onChange={e => setField('discount_amount', e.target.value)} />
                                </div>
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Amount Paid (₹)</label>
                                    <Input type="number" min="0" step="0.01"
                                        value={form.amount_paid} placeholder="0"
                                        onChange={e => setField('amount_paid', e.target.value)} />
                                </div>
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Payment Method</label>
                                    <select
                                        className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                                        value={form.payment_method}
                                        onChange={e => setField('payment_method', e.target.value)}
                                    >
                                        {['cash', 'bank', 'upi', 'cheque'].map(m => (
                                            <option key={m} value={m}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
                                        ))}
                                    </select>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Order summary */}
                        <Card>
                            <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
                            <CardContent className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Subtotal</span>
                                    <span className="font-medium">₹{subtotal.toFixed(2)}</span>
                                </div>
                                {discountAmount > 0 && (
                                    <div className="flex justify-between text-green-700">
                                        <span>Discount</span>
                                        <span>− ₹{discountAmount.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between border-t pt-2 font-semibold text-base">
                                    <span>Grand Total</span>
                                    <span>₹{grandTotal.toFixed(2)}</span>
                                </div>
                                <div className="flex justify-between text-green-700">
                                    <span>Amount Paid</span>
                                    <span>₹{(parseFloat(form.amount_paid) || 0).toFixed(2)}</span>
                                </div>
                                <div className={`flex justify-between font-semibold ${balanceDue > 0 ? 'text-red-600' : 'text-green-700'}`}>
                                    <span>Balance Due</span>
                                    <span>₹{Math.max(0, balanceDue).toFixed(2)}</span>
                                </div>
                                {totalWeightKg > 0 && (
                                    <div className="flex justify-between border-t pt-2 text-blue-700 text-xs">
                                        <span>Total Weight</span>
                                        <span>{totalWeightKg >= 1000 ? `${(totalWeightKg / 1000).toFixed(2)} ton` : `${totalWeightKg.toFixed(2)} kg`}</span>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Actions */}
                        <div className="flex flex-col gap-2">
                            <Button onClick={save} disabled={saving} className="w-full" size="lg">
                                {saving ? 'Saving…' : 'Create Purchase'}
                            </Button>
                            <Button variant="outline" className="w-full" onClick={() => router.visit('/admin/purchases')}>
                                Cancel
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
            {/* ── Add Supplier Modal ───────────────────────────────────────────── */}
            {showSupplierModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl w-full max-w-md shadow-xl">
                        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b">
                            <h2 className="text-lg font-semibold">Add New Supplier</h2>
                            <Button size="icon" variant="ghost" onClick={() => setShowSupplierModal(false)}>
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                        <div className="px-6 py-4 space-y-4">
                            <div>
                                <label className="text-sm font-medium mb-1 block">Name *</label>
                                <Input
                                    placeholder="Supplier name"
                                    value={supplierForm.name}
                                    onChange={e => setSupplierForm(f => ({ ...f, name: e.target.value }))}
                                    autoFocus
                                    onKeyDown={e => e.key === 'Enter' && saveSupplier()}
                                />
                            </div>
                            <div>
                                <label className="text-sm font-medium mb-1 block">Type *</label>
                                <select
                                    className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                                    value={supplierForm.type}
                                    onChange={e => setSupplierForm(f => ({ ...f, type: e.target.value }))}
                                >
                                    {SUPPLIER_TYPES.map(t => (
                                        <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Phone</label>
                                    <Input
                                        placeholder="Optional"
                                        value={supplierForm.phone}
                                        onChange={e => setSupplierForm(f => ({ ...f, phone: e.target.value }))}
                                    />
                                </div>
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Email</label>
                                    <Input
                                        type="email"
                                        placeholder="Optional"
                                        value={supplierForm.email}
                                        onChange={e => setSupplierForm(f => ({ ...f, email: e.target.value }))}
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="text-sm font-medium mb-1 block">GSTIN</label>
                                <Input
                                    placeholder="Optional"
                                    value={supplierForm.gstin}
                                    onChange={e => setSupplierForm(f => ({ ...f, gstin: e.target.value }))}
                                />
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end px-6 pb-5">
                            <Button variant="outline" onClick={() => setShowSupplierModal(false)}>Cancel</Button>
                            <Button onClick={saveSupplier} disabled={savingSupplier}>
                                {savingSupplier ? 'Saving…' : 'Add Supplier'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Add Product Modal ───────────────────────────────────────────── */}
            {showProductModal !== null && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl w-full max-w-md shadow-xl">
                        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b">
                            <h2 className="text-lg font-semibold">Add New Product</h2>
                            <Button size="icon" variant="ghost" onClick={() => setShowProductModal(null)}>
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                        <div className="px-6 py-4 space-y-4">
                            <div>
                                <label className="text-sm font-medium mb-1 block">Product Name *</label>
                                <Input
                                    placeholder="Product name"
                                    value={productForm.pname}
                                    onChange={e => setProductForm(f => ({ ...f, pname: e.target.value }))}
                                    autoFocus
                                    onKeyDown={e => e.key === 'Enter' && saveProduct()}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Barcode / SKU</label>
                                    <Input placeholder="Auto-generated if blank"
                                        value={productForm.Barcode}
                                        onChange={e => setProductForm(f => ({ ...f, Barcode: e.target.value }))} />
                                </div>
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Unit</label>
                                    <select
                                        className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                                        value={productForm.unit}
                                        onChange={e => setProductForm(f => ({ ...f, unit: e.target.value }))}
                                    >
                                        {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="text-sm font-medium mb-1 block">Category</label>
                                <select
                                    className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                                    value={productForm.cid}
                                    onChange={e => setProductForm(f => ({ ...f, cid: e.target.value }))}
                                >
                                    <option value="">— Uncategorized —</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Purchase Price (₹)</label>
                                    <Input type="number" min="0" step="0.01" placeholder="0"
                                        value={productForm.pprice}
                                        onChange={e => setProductForm(f => ({ ...f, pprice: e.target.value }))} />
                                </div>
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Selling Price (₹)</label>
                                    <Input type="number" min="0" step="0.01" placeholder="0"
                                        value={productForm.sprice}
                                        onChange={e => setProductForm(f => ({ ...f, sprice: e.target.value }))} />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-sm font-medium mb-1 block">Initial Stock</label>
                                    <Input type="number" min="0" step="1" placeholder="0"
                                        value={productForm.stock}
                                        onChange={e => setProductForm(f => ({ ...f, stock: e.target.value }))} />
                                </div>
                                <div>
                                    <label className="text-sm font-medium mb-1 block">GST %</label>
                                    <select
                                        className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                                        value={productForm.tax_percentage}
                                        onChange={e => setProductForm(f => ({ ...f, tax_percentage: e.target.value }))}
                                    >
                                        {GST_RATES.map(r => (
                                            <option key={r} value={r}>{r}%</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>
                        <div className="flex gap-3 justify-end px-6 pb-5">
                            <Button variant="outline" onClick={() => setShowProductModal(null)}>Cancel</Button>
                            <Button onClick={saveProduct} disabled={savingProduct}>
                                {savingProduct ? 'Saving…' : 'Add Product'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Scan Bill Modal ─────────────────────────────────────────────── */}
            {showScanModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl w-full max-w-lg shadow-xl">
                        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b">
                            <div className="flex items-center gap-2">
                                <Sparkles className="h-5 w-5 text-purple-600" />
                                <h2 className="text-lg font-semibold">Scan Purchase Bill with AI</h2>
                            </div>
                            <Button size="icon" variant="ghost" onClick={() => setShowScanModal(false)}>
                                <X className="h-4 w-4" />
                            </Button>
                        </div>
                        <div className="px-6 py-4 space-y-3">
                            {/* Drop zone */}
                            <div
                                onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
                                onDrop={e => {
                                    e.preventDefault();
                                    const file = e.dataTransfer.files[0];
                                    if (file) handleScanFileSelect(file);
                                }}
                                onClick={() => scanInputRef.current?.click()}
                                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-purple-400 hover:bg-purple-50/40 transition-colors"
                            >
                                {scanFile ? (
                                    <div className="space-y-2">
                                        {scanPreviewUrl && (
                                            <img src={scanPreviewUrl} className="max-h-48 mx-auto rounded object-contain" alt="Bill preview" />
                                        )}
                                        {!scanPreviewUrl && (
                                            <FileUp className="h-10 w-10 text-purple-400 mx-auto" />
                                        )}
                                        <p className="text-sm font-medium text-gray-700">{scanFile.name}</p>
                                        <p className="text-xs text-gray-400">{(scanFile.size / 1024).toFixed(1)} KB · Click to change</p>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <FileUp className="h-10 w-10 text-gray-300 mx-auto" />
                                        <p className="text-sm font-medium text-gray-600">Drop bill image or PDF here, or click to browse</p>
                                        <p className="text-xs text-gray-400">JPG · PNG · WEBP · PDF &nbsp;·&nbsp; Max 10 MB &nbsp;·&nbsp; Costs 40 credits</p>
                                    </div>
                                )}
                            </div>
                            <input
                                ref={scanInputRef}
                                type="file"
                                accept="image/*,.pdf"
                                className="hidden"
                                onChange={e => { const f = e.target.files?.[0]; if (f) handleScanFileSelect(f); }}
                            />
                            <p className="text-xs text-muted-foreground">
                                AI will extract supplier details, invoice number, date, and all line items (with MRP, price, qty, GST). Products will be auto-matched by SKU where possible.
                            </p>
                        </div>
                        <div className="flex gap-3 justify-end px-6 pb-5">
                            <Button variant="outline" onClick={() => setShowScanModal(false)}>Cancel</Button>
                            <Button
                                onClick={submitScan}
                                disabled={!scanFile || scanning}
                                className="bg-purple-600 hover:bg-purple-700 text-white"
                            >
                                {scanning
                                    ? <><span className="animate-spin mr-2 inline-block">⟳</span> Scanning…</>
                                    : <><Sparkles className="h-4 w-4 mr-1.5" /> Extract with AI</>
                                }
                            </Button>
                        </div>
                    </div>
                </div>
            )}

        </AppLayout>
    );
}
