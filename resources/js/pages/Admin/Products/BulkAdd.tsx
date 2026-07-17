import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { ArrowLeft, Plus, Trash2, Save, AlertCircle, CheckCircle2, Layers } from 'lucide-react';
import { useState, useRef, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import type { BreadcrumbItem } from '@/types';
import ProductVariantsPanel from '@/components/admin/products/ProductVariantsPanel';

interface Category {
    id: number;
    catname: string;
}
interface Subcategory {
    id: number;
    cat_id: number;
    name: string;
}

interface BulkAddProps {
    categories: Category[];
    subcategories: Subcategory[];
    gstRates: GstRate[];
}

interface GstRate {
    id: number;
    name: string;
    rate: number;
}

interface Row {
    pname: string;
    cid: string;
    sid: string;
    pprice: string;
    sprice: string;
    stock: string;
    unit: string;
    pgms: string;
    tax_percentage: string;
    Barcode: string;
    sku: string;
    status: string;
}

interface FailedRow {
    row: number;
    reason: string;
}

interface InsertedProduct {
    id: number;
    pname: string;
}

const UNIT_OPTIONS = ['pcs', 'kg', 'g', 'L', 'ml', 'dozen', 'pack', 'box'];

const emptyRow = (): Row => ({
    pname: '',
    cid: '',
    sid: '',
    pprice: '',
    sprice: '',
    stock: '',
    unit: 'pcs',
    pgms: '',
    tax_percentage: '',
    Barcode: '',
    sku: '',
    status: '1',
});

const COLUMNS: { key: keyof Row; label: string; width: string; type: 'text' | 'number' | 'select' | 'textarea'; required?: boolean }[] = [
    { key: 'pname', label: 'Product Name *', width: 'min-w-[200px]', type: 'text', required: true },
    { key: 'sprice', label: 'Selling Price', width: 'min-w-[120px]', type: 'number' },
    { key: 'pprice', label: 'MRP / Cost Price', width: 'min-w-[130px]', type: 'number' },
    { key: 'stock', label: 'Opening Stock', width: 'min-w-[120px]', type: 'number' },
    { key: 'pgms', label: 'Weight (g)', width: 'min-w-[100px]', type: 'number' },
    { key: 'Barcode', label: 'Barcode', width: 'min-w-[140px]', type: 'text' },
    { key: 'sku', label: 'SKU', width: 'min-w-[120px]', type: 'text' },
    { key: 'unit', label: 'Unit', width: 'min-w-[100px]', type: 'select' },
    { key: 'tax_percentage', label: 'Tax %', width: 'min-w-[130px]', type: 'select' },
    { key: 'cid', label: 'Category *', width: 'min-w-[160px]', type: 'select', required: true },
    { key: 'sid', label: 'Subcategory', width: 'min-w-[160px]', type: 'select' },
];

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Products', href: '/admin/products' },
    { title: 'Bulk Add', href: '/admin/products/bulk-add' },
];

const INITIAL_ROWS = 15;

export default function BulkAdd({ categories, subcategories, gstRates }: BulkAddProps) {
    const [rows, setRows] = useState<Row[]>(() => Array.from({ length: INITIAL_ROWS }, emptyRow));
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<{ inserted: number; failed: FailedRow[]; inserted_products: InsertedProduct[] } | null>(null);
    const [variantProduct, setVariantProduct] = useState<InsertedProduct | null>(null);
    const tableRef = useRef<HTMLDivElement>(null);

    const updateCell = useCallback((rowIdx: number, key: keyof Row, value: string) => {
        setRows((prev) => {
            const next = [...prev];
            next[rowIdx] = { ...next[rowIdx], [key]: value };
            return next;
        });
    }, []);

    const addRows = (count = 5) => {
        setRows((prev) => [...prev, ...Array.from({ length: count }, emptyRow)]);
    };

    const deleteRow = (idx: number) => {
        setRows((prev) => prev.filter((_, i) => i !== idx));
    };

    const clearAll = () => {
        setRows(Array.from({ length: INITIAL_ROWS }, emptyRow));
        setResult(null);
    };

    // Tab key navigates to next cell in same column direction
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>, rowIdx: number, colIdx: number) => {
        if (e.key === 'Tab' && !e.shiftKey) {
            // default tab behavior works fine across cells
        }
        if (e.key === 'Enter') {
            e.preventDefault();
            // Move to same column next row
            const nextRow = rowIdx + 1;
            if (nextRow >= rows.length) {
                addRows(1);
            }
            setTimeout(() => {
                const el = tableRef.current?.querySelector<HTMLElement>(
                    `[data-row="${nextRow}"][data-col="${colIdx}"]`
                );
                el?.focus();
            }, 20);
        }
    };

    const handleSubmit = async () => {
        const nonEmpty = rows.filter((r) => r.pname.trim() !== '');
        if (nonEmpty.length === 0) {
            toast.error('Please fill in at least one product row.');
            return;
        }
        const missingCat = nonEmpty.some((r) => !r.cid);
        if (missingCat) {
            toast.error('All rows need a Category selected.');
            return;
        }

        setSubmitting(true);
        setResult(null);
        try {
            const response = await axios.post('/admin/products/bulk-store', { rows: nonEmpty });
            const data = response.data;
            setResult({ inserted: data.inserted, failed: data.failed ?? [], inserted_products: data.inserted_products ?? [] });
            if (data.inserted > 0) {
                toast.success(`${data.inserted} product(s) added!`);
                // Clear successfully-submitted rows
                const failedRowNums = new Set((data.failed ?? []).map((f: FailedRow) => f.row));
                const remaining = nonEmpty.filter((_, i) => failedRowNums.has(i + 1));
                setRows(remaining.length > 0 ? remaining : Array.from({ length: INITIAL_ROWS }, emptyRow));
            } else {
                toast.error(data.message ?? 'No products were added.');
            }
        } catch (err: any) {
            const errors = err.response?.data?.errors;
            if (errors) {
                const messages = Object.values(errors).flat() as string[];
                toast.error(messages[0] ?? 'Validation failed.');
            } else {
                toast.error(err.response?.data?.message ?? 'Something went wrong.');
            }
        } finally {
            setSubmitting(false);
        }
    };

    const filteredSubs = (cid: string) =>
        cid ? subcategories.filter((s) => String(s.cat_id) === cid) : subcategories;

    const renderCell = (row: Row, rowIdx: number, col: typeof COLUMNS[number], colIdx: number) => {
        const val = row[col.key];

        if (col.key === 'cid') {
            return (
                <select
                    data-row={rowIdx}
                    data-col={colIdx}
                    value={val}
                    onChange={(e) => {
                        updateCell(rowIdx, 'cid', e.target.value);
                        updateCell(rowIdx, 'sid', '');
                    }}
                    onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                    className="w-full h-8 px-1.5 text-sm bg-background border-0 focus:ring-1 focus:ring-ring focus:outline-none"
                >
                    <option value="">— select —</option>
                    {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.catname}</option>
                    ))}
                </select>
            );
        }

        if (col.key === 'sid') {
            const subs = filteredSubs(row.cid);
            return (
                <select
                    data-row={rowIdx}
                    data-col={colIdx}
                    value={val}
                    onChange={(e) => updateCell(rowIdx, 'sid', e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                    className="w-full h-8 px-1.5 text-sm bg-background border-0 focus:ring-1 focus:ring-ring focus:outline-none"
                >
                    <option value="">— select —</option>
                    {subs.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                </select>
            );
        }

        if (col.key === 'unit') {
            return (
                <select
                    data-row={rowIdx}
                    data-col={colIdx}
                    value={val}
                    onChange={(e) => updateCell(rowIdx, 'unit', e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                    className="w-full h-8 px-1.5 text-sm bg-background border-0 focus:ring-1 focus:ring-ring focus:outline-none"
                >
                    {UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>{u}</option>
                    ))}
                </select>
            );
        }

        if (col.key === 'status') {
            return (
                <select
                    data-row={rowIdx}
                    data-col={colIdx}
                    value={val}
                    onChange={(e) => updateCell(rowIdx, 'status', e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                    className="w-full h-8 px-1.5 text-sm bg-background border-0 focus:ring-1 focus:ring-ring focus:outline-none"
                >
                    <option value="1">Active</option>
                    <option value="0">Inactive</option>
                </select>
            );
        }

        if (col.key === 'tax_percentage') {
            return (
                <select
                    data-row={rowIdx}
                    data-col={colIdx}
                    value={val}
                    onChange={(e) => updateCell(rowIdx, 'tax_percentage', e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                    className="w-full h-8 px-1.5 text-sm bg-background border-0 focus:ring-1 focus:ring-ring focus:outline-none"
                >
                    <option value="">None (0%)</option>
                    {gstRates.map((g) => (
                        <option key={g.id} value={g.rate}>{g.name} ({g.rate}%)</option>
                    ))}
                </select>
            );
        }

        return (
            <input
                data-row={rowIdx}
                data-col={colIdx}
                type={col.type === 'number' ? 'number' : 'text'}
                min={col.type === 'number' ? 0 : undefined}
                step={col.type === 'number' ? 'any' : undefined}
                value={val}
                onChange={(e) => updateCell(rowIdx, col.key, e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, rowIdx, colIdx)}
                className="w-full h-8 px-1.5 text-sm bg-background border-0 focus:ring-1 focus:ring-ring focus:outline-none"
                placeholder={col.required ? 'required' : ''}
            />
        );
    };

    const nonEmptyCount = rows.filter((r) => r.pname.trim() !== '').length;

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Bulk Add Products" />

            <div className="flex flex-col gap-4 min-w-0 overflow-x-hidden">
                {/* Header */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Bulk Add Products</h1>
                        <p className="text-muted-foreground text-sm mt-1">
                            Fill rows below and submit. Press <kbd className="px-1 py-0.5 text-xs border rounded">Enter</kbd> to move to the next row in the same column.
                        </p>
                    </div>
                </div>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                    <div className="flex items-center gap-2 flex-wrap">
                        <Button variant="outline" size="sm" onClick={() => router.visit('/admin/products')}>
                            <ArrowLeft className="mr-1.5 h-4 w-4" />
                            Back to Products
                        </Button>
                        <Button variant="outline" size="sm" onClick={clearAll}>
                            Clear All
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => addRows(5)}>
                            <Plus className="mr-1.5 h-4 w-4" />
                            Add 5 Rows
                        </Button>
                        <Button
                            size="sm"
                            disabled={submitting || nonEmptyCount === 0}
                            onClick={handleSubmit}
                        >
                            <Save className="mr-1.5 h-4 w-4" />
                            {submitting ? 'Saving…' : `Submit ${nonEmptyCount > 0 ? `(${nonEmptyCount})` : ''}`}
                        </Button>
                    </div>
                </div>
                {/* Result banner */}
                {result && (
                    <div className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${result.inserted > 0 ? 'bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800' : 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800'}`}>
                        {result.inserted > 0
                            ? <CheckCircle2 className="h-5 w-5 text-green-600 shrink-0 mt-0.5" />
                            : <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                        }
                        <div className="space-y-1 flex-1">
                            <p className="font-medium">
                                {result.inserted} product(s) added successfully.
                                {result.failed.length > 0 && ` ${result.failed.length} row(s) failed.`}
                            </p>
                            {result.failed.length > 0 && (
                                <ul className="list-disc list-inside text-red-600 space-y-0.5">
                                    {result.failed.map((f) => (
                                        <li key={f.row}>Row {f.row}: {f.reason}</li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                )}

                {/* Post-submit: manage variants for newly added products */}
                {result && result.inserted_products.length > 0 && (
                    <div className="rounded-lg border">
                        <div className="flex items-center gap-2 px-4 py-3 border-b bg-muted/40">
                            <Layers className="h-4 w-4 text-primary" />
                            <span className="font-medium text-sm">Set up Variants</span>
                            <span className="text-xs text-muted-foreground">— add variants to the products you just created (optional)</span>
                        </div>
                        <div className="divide-y">
                            {result.inserted_products.map((p) => (
                                <div key={p.id} className="flex items-center justify-between px-4 py-3">
                                    <span className="text-sm font-medium">{p.pname}</span>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setVariantProduct(p)}
                                    >
                                        <Layers className="h-3.5 w-3.5 mr-1.5" />
                                        Manage Variants
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Variants Dialog */}
                <Dialog open={variantProduct !== null} onOpenChange={(open) => { if (!open) setVariantProduct(null); }}>
                    <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle>
                                <span className="flex items-center gap-2">
                                    <Layers className="h-4 w-4" />
                                    Variants — {variantProduct?.pname}
                                </span>
                            </DialogTitle>
                        </DialogHeader>
                        {variantProduct && (
                            <ProductVariantsPanel productId={variantProduct.id} />
                        )}
                    </DialogContent>
                </Dialog>

                {/* Spreadsheet */}
                <div ref={tableRef} className="w-full overflow-auto max-h-[calc(100vh-300px)] rounded-lg border border-border">
                    <table className="border-collapse text-sm">
                        <thead className="sticky top-0 z-10">
                            <tr className="bg-muted/60 border-b border-border">
                                <th className="w-10 px-2 py-2.5 text-center text-xs font-semibold text-muted-foreground border-r border-border">#</th>
                                {COLUMNS.map((col) => (
                                    <th
                                        key={col.key}
                                        className={`${col.width} px-2 py-2.5 text-left text-xs font-semibold text-muted-foreground border-r border-border whitespace-nowrap`}
                                    >
                                        {col.label}
                                    </th>
                                ))}
                                <th className="w-10 px-2 py-2.5 text-center text-xs font-semibold text-muted-foreground"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, rowIdx) => {
                                const isEmpty = row.pname.trim() === '';
                                return (
                                    <tr
                                        key={rowIdx}
                                        className={`border-b border-border transition-colors ${isEmpty ? 'bg-background' : 'bg-primary/5'} hover:bg-muted/30`}
                                    >
                                        <td className="w-10 px-2 py-0.5 text-center text-xs text-muted-foreground border-r border-border">
                                            {rowIdx + 1}
                                        </td>
                                        {COLUMNS.map((col, colIdx) => (
                                            <td
                                                key={col.key}
                                                className={`${col.width} border-r border-border py-0.5 px-0`}
                                            >
                                                {renderCell(row, rowIdx, col, colIdx)}
                                            </td>
                                        ))}
                                        <td className="w-10 px-1 py-0.5 text-center">
                                            <button
                                                type="button"
                                                onClick={() => deleteRow(rowIdx)}
                                                disabled={rows.length === 1}
                                                className="p-1 rounded text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-30 transition-colors"
                                                title="Remove row"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Footer actions */}
                <div className="flex items-center justify-between">
                    <Button variant="ghost" size="sm" onClick={() => addRows(10)}>
                        <Plus className="mr-1.5 h-4 w-4" />
                        Add 10 more rows
                    </Button>
                    <p className="text-xs text-muted-foreground">
                        {nonEmptyCount} / {rows.length} rows filled
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
