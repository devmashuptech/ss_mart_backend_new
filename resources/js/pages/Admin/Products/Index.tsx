import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import ProductTable from '@/components/admin/products/ProductTable';
import ProductFormDialog from '@/components/admin/products/ProductFormDialog';
import { Package, Plus, CheckCircle, XCircle, PackageX, Upload, Download, FileText, AlertCircle, LayoutList, ChevronDown, Maximize2, Layout } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import axios from 'axios';
import { handleApiError } from '@/lib/toast';
import type { BreadcrumbItem } from '@/types';

interface Product {
    id: number;
    pname: string;
    sname: string;
    cid: number;
    sid: number;
    category_name: string;
    subcategory_name: string;
    psdesc: string;
    pgms: string;
    unit?: string;
    pprice: string;
    sprice: string;
    status: number;
    stock: string;
    min_order_qty?: number | string | null;
    max_order_qty?: number | string | null;
    pimg: string;
    discount: number;
    featured: number;
    Barcode: string;
    sku?: string | null;
}

interface Category {
    id: number;
    catname: string;
}

interface Subcategory {
    id: number;
    cat_id: number;
    name: string;
}

interface Brand {
    id: number;
    name: string;
}

interface GstRate {
    id: number;
    name: string;
    rate: number;
    cgst: number;
    sgst: number;
    igst: number;
}

interface ImportResult {
    imported: number;
    skipped: number;
    failed: number;
    errors: string[];
}

interface ProductsIndexProps {
    products: {
        data: Product[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
    };
    categories: Category[];
    subcategories: Subcategory[];
    brands: Brand[];
    gstRates: GstRate[];
    stats: {
        total: number;
        active: number;
        inactive: number;
        out_of_stock: number;
    };
}

const getBreadcrumbs = (): BreadcrumbItem[] => [{ title: 'Products', href: '/admin/products' }];

export default function ProductsIndex({
    products,
    categories,
    subcategories,
    brands,
    gstRates,
    stats,
}: ProductsIndexProps) {
    const [formOpen, setFormOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);
    const [productList, setProductList] = useState<Product[]>(products.data);
    const [totalCount, setTotalCount] = useState(stats.total);
    const [activeCount, setActiveCount] = useState(stats.active);
    const [inactiveCount, setInactiveCount] = useState(stats.inactive);
    const [outOfStockCount, setOutOfStockCount] = useState(stats.out_of_stock);

    // Sync state with prop changes (for pagination, search, etc.)
    useEffect(() => {
        setProductList(products.data);
        setTotalCount(stats.total);
        setActiveCount(stats.active);
        setInactiveCount(stats.inactive);
        setOutOfStockCount(stats.out_of_stock);
    }, [products.data, stats.total, stats.active, stats.inactive, stats.out_of_stock]);

    const handleCreate = () => {
        setEditingProduct(null);
        setFormOpen(true);
    };

    const handleEdit = (product: Product) => {
        setEditingProduct(product);
        setFormOpen(true);
    };

    const handleSuccess = (product: Product, isNew: boolean) => {
        if (isNew) {
            // Add new product to the list
            setProductList((prev) => [product, ...prev]);
            setTotalCount((prev) => prev + 1);
            if (product.status === 1) {
                setActiveCount((prev) => prev + 1);
            } else {
                setInactiveCount((prev) => prev + 1);
            }
            if (product.stock === '0') {
                setOutOfStockCount((prev) => prev + 1);
            }
            toast.success('Product created successfully!');
        } else {
            // Update existing product in the list
            setProductList((prev) => {
                const oldProduct = prev.find((p) => p.id === product.id);
                // Update counts if status changed
                if (oldProduct && oldProduct.status !== product.status) {
                    if (product.status === 1) {
                        setActiveCount((prevActive) => prevActive + 1);
                        setInactiveCount((prevInactive) => prevInactive - 1);
                    } else {
                        setActiveCount((prevActive) => prevActive - 1);
                        setInactiveCount((prevInactive) => prevInactive + 1);
                    }
                }
                // Update out of stock count
                if (oldProduct) {
                    if (oldProduct.stock !== '0' && product.stock === '0') {
                        setOutOfStockCount((prev) => prev + 1);
                    } else if (oldProduct.stock === '0' && product.stock !== '0') {
                        setOutOfStockCount((prev) => prev - 1);
                    }
                }
                return prev.map((p) => (p.id === product.id ? product : p));
            });
            toast.success('Product updated successfully!');
        }
        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleDelete = (productId: number) => {
        // Find the product to check its status
        const deletedProduct = productList.find((p) => p.id === productId);

        // Remove deleted product from the list
        setProductList((prev) => prev.filter((p) => p.id !== productId));
        setTotalCount((prev) => prev - 1);

        // Update status counts
        if (deletedProduct) {
            if (deletedProduct.status === 1) {
                setActiveCount((prev) => prev - 1);
            } else {
                setInactiveCount((prev) => prev - 1);
            }
            if (deletedProduct.stock === '0') {
                setOutOfStockCount((prev) => prev - 1);
            }
        }

        toast.success('Product deleted successfully!');

        // Refresh to update pagination
        router.reload({ preserveScroll: true });
    };

    const handleRefresh = () => {
        router.reload();
    };

    // ── Import / Export ──────────────────────────────────────────────
    const [importOpen, setImportOpen] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState<ImportResult | null>(null);

    const openImportDialog = () => {
        setImportFile(null);
        setImportResult(null);
        setImportOpen(true);
    };

    const handleImport = async () => {
        if (!importFile) return;
        setImporting(true);
        setImportResult(null);
        try {
            const data = new FormData();
            data.append('csv_file', importFile);
            const response = await axios.post('/admin/products/import', data, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setImportResult(response.data.data);
            router.reload({ preserveScroll: true });
        } catch (error) {
            handleApiError(error);
        } finally {
            setImporting(false);
        }
    };

    return (
        <AppLayout breadcrumbs={getBreadcrumbs()}>
            <Head title="Products" />

            <div className="space-y-6">
                {/* Page Title */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Products</h1>
                        <p className="text-muted-foreground mt-2">
                            Manage your product catalog and inventory
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" onClick={() => window.location.href = '/admin/products/export'}>
                            <Download className="mr-2 h-4 w-4" />
                            Export CSV
                        </Button>
                        <Button variant="outline" onClick={() => window.location.href = '/admin/products/import/template'}>
                            <FileText className="mr-2 h-4 w-4" />
                            Template
                        </Button>
                        <Button variant="outline" onClick={openImportDialog}>
                            <Upload className="mr-2 h-4 w-4" />
                            Import CSV
                        </Button>
                        <Button variant="outline" onClick={() => router.visit('/admin/products/bulk-add')}>
                            <LayoutList className="mr-2 h-4 w-4" />
                            Bulk Add
                        </Button>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Add Product
                                    <ChevronDown className="ml-2 h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={handleCreate}>
                                    <Layout className="mr-2 h-4 w-4" />
                                    In Popup
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => router.visit('/admin/products/create')}>
                                    <Maximize2 className="mr-2 h-4 w-4" />
                                    New Page
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Products</CardTitle>
                            <Package className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{totalCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Active Products</CardTitle>
                            <CheckCircle className="h-4 w-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{activeCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Inactive Products</CardTitle>
                            <XCircle className="h-4 w-4 text-gray-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{inactiveCount}</div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Out of Stock</CardTitle>
                            <PackageX className="h-4 w-4 text-red-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold text-red-600">{outOfStockCount}</div>
                        </CardContent>
                    </Card>
                </div>

                {/* Products Table */}
                <ProductTable
                    data={productList}
                    pagination={products}
                    onEdit={handleEdit}
                    onRefresh={handleRefresh}
                    onDelete={handleDelete}
                />

                {/* Product Form Dialog */}
                <ProductFormDialog
                    open={formOpen}
                    onOpenChange={setFormOpen}
                    product={editingProduct}
                    categories={categories}
                    subcategories={subcategories}
                    brands={brands}
                    gstRates={gstRates}
                    onSuccess={handleSuccess}
                />

                {/* Import Dialog */}
                <Dialog open={importOpen} onOpenChange={setImportOpen}>
                    <DialogContent className="max-w-lg">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <Upload className="h-5 w-5" /> Import Products (CSV)
                            </DialogTitle>
                        </DialogHeader>

                        {!importResult ? (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-sm font-medium">CSV File *</label>
                                    <input
                                        type="file"
                                        accept=".csv,text/csv"
                                        onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                                        className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Max 10 MB. Existing products matched by barcode will be updated; new ones created.
                                    </p>
                                </div>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setImportOpen(false)}>Cancel</Button>
                                    <Button onClick={handleImport} disabled={!importFile || importing}>
                                        {importing ? 'Importing…' : 'Start Import'}
                                    </Button>
                                </DialogFooter>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="grid grid-cols-3 gap-3">
                                    <div className="flex items-center gap-2 text-green-700 bg-green-50 rounded-lg p-3">
                                        <CheckCircle className="h-5 w-5 flex-shrink-0" />
                                        <div>
                                            <p className="text-xl font-bold">{importResult.imported}</p>
                                            <p className="text-xs">Imported</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 text-yellow-700 bg-yellow-50 rounded-lg p-3">
                                        <AlertCircle className="h-5 w-5 flex-shrink-0" />
                                        <div>
                                            <p className="text-xl font-bold">{importResult.skipped}</p>
                                            <p className="text-xs">Skipped</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 text-red-700 bg-red-50 rounded-lg p-3">
                                        <XCircle className="h-5 w-5 flex-shrink-0" />
                                        <div>
                                            <p className="text-xl font-bold">{importResult.failed}</p>
                                            <p className="text-xs">Failed</p>
                                        </div>
                                    </div>
                                </div>
                                {importResult.errors.length > 0 && (
                                    <div className="space-y-1 max-h-40 overflow-y-auto">
                                        <p className="text-sm font-semibold text-destructive">Errors:</p>
                                        <ul className="text-sm text-destructive space-y-1">
                                            {importResult.errors.map((err, i) => (
                                                <li key={i} className="flex gap-2"><span>•</span>{err}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => { setImportResult(null); setImportFile(null); }}>
                                        Import Another
                                    </Button>
                                    <Button onClick={() => setImportOpen(false)}>Done</Button>
                                </DialogFooter>
                            </div>
                        )}
                    </DialogContent>
                </Dialog>
            </div>
        </AppLayout>
    );
}
