import { useState, useMemo, useRef, useEffect, useCallback, memo } from 'react';
import { Head, usePage, router } from '@inertiajs/react';
import { Link } from '@inertiajs/react';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import { printReceipt } from '@/lib/printReceipt';
import { printTemplate } from '@/lib/renderTemplate';
import {
    Search, Plus, Minus, Trash2, ShoppingCart, Printer,
    CheckCircle, X, User, Phone,
    Tag, Monitor, Receipt, CreditCard, Banknote, Smartphone, HelpCircle,
    Loader2, UserPlus, Pencil, ChevronLeft, ChevronUp, ChevronDown, ImageIcon, FileText, ArrowLeft, ScanLine, History, PauseCircle, PlayCircle, Download, Copy, PackageX, Ban, AlertTriangle, LayoutTemplate, Sun, Moon
} from 'lucide-react';
import { useAppearance } from '@/hooks/use-appearance';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

// ─── Types ───────────────────────────────────────────────────────────────────

interface Product {
    id: number;
    name: string;
    short_name: string | null;
    original_price: number;
    selling_price: number;
    stock: number;
    image: string | null;
    weight: string | null;
    unit: string | null;
    tax_rate: number;
    barcode: string | null;
    category_id: number;
    category_name: string | null;
    is_weight_based: boolean;
    weight_unit: string;
    price_per_unit: number;
}

interface Category {
    id: number;
    name: string;
    image: string | null;
}

interface CartItem {
    product: Product;
    quantity: number;
    price: number; // can be overridden
}

interface HeldBill {
    id: string;
    timestamp: number;
    reference: string;
    cart: CartItem[];
    customerName: string;
    customerPhone: string;
    discountAmount: string;
    discountType: 'Amount' | 'Percent';
    foundCustomerId?: number | null;
}

interface ReceiptData {
    order_no: string;
    total_amount: number;
    discount_amount: number;
    subtotal: number;
    payment_method: string;
    customer_name: string | null;
    customer_phone: string | null;
    created_at: string;
    items: { name: string; qty: number; price: number; total: number }[];
}

interface PosIndexProps {
    products: Product[];
    categories: Category[];
    defaultTemplates?: Record<string, any>;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const PAYMENT_METHODS = [
    { key: 'cash', label: 'Cash', icon: Banknote },
    { key: 'upi', label: 'UPI', icon: Smartphone },
    { key: 'card', label: 'Card', icon: CreditCard },
    { key: 'other', label: 'Other', icon: HelpCircle },
] as const;

// ─── Receipt Component ────────────────────────────────────────────────────────

function ReceiptModal({
    receipt,
    onNewSale,
    storeName,
    settings,
    defaultTemplates = {},
}: {
    receipt: ReceiptData;
    onNewSale: () => void;
    storeName: string;
    settings: Record<string, string>;
    defaultTemplates?: Record<string, any>;
}) {
    // Adapt POS ReceiptData → printReceipt's ReceiptOrder shape
    const toReceiptOrder = () => ({
        id: 0,
        order_no: receipt.order_no,
        created_at: receipt.created_at,
        status: 'COMPLETED',
        user_name: receipt.customer_name || undefined,
        guest_phone: receipt.customer_phone || null,
        payment_method: receipt.payment_method,
        delivery_charge: '0',
        total_amount: Number(receipt.total_amount).toFixed(2),
        items: receipt.items.map((item, i) => ({
            id: i,
            product_name: item.name,
            quantity: item.qty,
            price: Number(item.price).toFixed(2),
        })),
    });

    const handlePrint = async (variant: 'normal' | 'thermal-80' | 'thermal-58') => {
        const variantsMap: Record<string, string> = {
            'normal': 'A4',
            'thermal-80': '80mm',
            'thermal-58': '58mm',
        };
        const templateKey = variantsMap[variant];

        // Always fetch the latest defaults from the API so we never use stale data
        try {
            const { data: freshDefaults } = await axios.get('/admin/bill-templates-api/defaults');
            const customTpl = freshDefaults?.[templateKey];

            if (customTpl) {
                const parsedElements = typeof customTpl.elements === 'string'
                    ? JSON.parse(customTpl.elements)
                    : (customTpl.elements || []);

                const parsedPage = typeof customTpl.page === 'string'
                    ? JSON.parse(customTpl.page)
                    : (customTpl.page || { width: 210, height: 297 });

                const d = new Date(receipt.created_at);
                let dateStr = receipt.created_at;
                let timeStr = '';

                if (!isNaN(d.getTime())) {
                    dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
                    timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
                } else if (typeof receipt.created_at === 'string' && receipt.created_at.includes(',')) {
                    const parts = receipt.created_at.split(',');
                    dateStr = parts[0].trim();
                    timeStr = parts[1].trim();
                }

                const invoiceData = {
                    // Shop variables — keys must match variable-registry.ts exactly
                    app_name: settings.app_name || 'Retail Store',
                    app_address: settings.app_address || '',
                    app_phone: settings.app_phone || '',
                    gst_number: settings.gst_number || '',
                    currency_symbol: settings.currency_symbol || '₹',

                    // Invoice variables
                    order_no: receipt.order_no,
                    date: dateStr,
                    time: timeStr,
                    status: 'COMPLETED',
                    payment_method: receipt.payment_method,

                    // Customer variables
                    customer_name: receipt.customer_name || 'Guest',
                    customer_phone: receipt.customer_phone || '',
                    customer_email: '',

                    // Totals variables
                    subtotal: Number(receipt.subtotal).toFixed(2),
                    tax_total: '0.00',
                    delivery_charge: '0.00',
                    discount_amount: Number(receipt.discount_amount).toFixed(2),
                    total_amount: Number(receipt.total_amount).toFixed(2),
                    items_count: String(receipt.items.length),

                    // Line items — keys must match InvoiceData.items interface
                    items: receipt.items.map((item, i) => ({
                        id: String(i + 1),
                        product_name: item.name,
                        quantity: String(item.qty),
                        price: Number(item.price).toFixed(2),
                        tax_rate: '0',
                        tax_amount: '0.00',
                        line_total: Number(item.total).toFixed(2),
                    })),
                };

                printTemplate({
                    page: parsedPage,
                    elements: parsedElements,
                    data: invoiceData as any
                });
                return;
            }
        } catch (err) {
            console.warn('Failed to fetch default templates, falling back to legacy print:', err);
        }

        // Fallback to legacy hardcoded printer
        printReceipt(toReceiptOrder(), settings, variant);
    };

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 transition-all duration-200">
            {/* Modal Box */}
            <div className="bg-card border border-border/60 w-full max-w-[440px] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[650px] animate-in zoom-in-95 duration-200 fade-in">

                {/* Standard Minimalist Header */}
                <div className="relative px-6 pt-8 pb-6 border-b border-border/50 text-center bg-muted/10 shrink-0">
                    <p className="text-[11px] font-bold text-emerald-600 tracking-[0.2em] uppercase mb-1 flex items-center justify-center gap-1.5">
                        <CheckCircle size={14} className="text-emerald-500" /> Payment Successful
                    </p>
                    <h2 className="text-[2.5rem] font-medium tracking-tight text-foreground leading-[1] mt-3 mb-2">
                        <span className="text-[1.5rem] font-normal text-muted-foreground align-top mr-1">₹</span>
                        {Number(receipt.total_amount).toFixed(2)}
                    </h2>
                    <p className="text-[13px] text-muted-foreground font-medium font-mono">
                        Order #{receipt.order_no}
                    </p>
                </div>

                {/* Receipt body */}
                <div className="flex-1 overflow-y-auto p-6 bg-card custom-scrollbar">

                    {/* Inner Receipt Ticket */}
                    <div className="bg-background border border-border border-dashed rounded-[16px] p-5 shadow-sm relative">
                        {/* Cutout notches for ticket effect */}
                        <div className="absolute -left-3 top-20 w-6 h-6 bg-card rounded-full border-r border-border border-dashed"></div>
                        <div className="absolute -right-3 top-20 w-6 h-6 bg-card rounded-full border-l border-border border-dashed"></div>

                        {/* Store & Date Info */}
                        <div className="text-center pb-4 border-b border-border/50 border-dashed">
                            <p className="font-extrabold text-xl text-foreground tracking-tight">{storeName}</p>
                            <p className="text-muted-foreground text-[10px] mt-1 font-medium select-all">{receipt.created_at}</p>
                        </div>

                        {/* Customer */}
                        {(receipt.customer_name || receipt.customer_phone) && (
                            <div className="py-4 border-b border-border/50 border-dashed space-y-2">
                                {receipt.customer_name && (
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-bold text-muted-foreground uppercase tracking-widest text-[9px] flex items-center gap-1.5"><User size={12} /> CUSTOMER</span>
                                        <span className="font-semibold text-foreground">{receipt.customer_name}</span>
                                    </div>
                                )}
                                {receipt.customer_phone && (
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-bold text-muted-foreground uppercase tracking-widest text-[9px] flex items-center gap-1.5"><Phone size={12} /> PHONE</span>
                                        <span className="font-semibold text-foreground font-mono tracking-wider">{receipt.customer_phone}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Items */}
                        <div className="py-4 space-y-3">
                            <div className="flex text-[9px] font-bold text-muted-foreground uppercase tracking-widest pb-2 border-b border-border/50">
                                <span className="flex-1">Description</span>
                                <span className="w-12 text-center">Qty</span>
                                <span className="w-20 text-right">Amount</span>
                            </div>
                            {receipt.items.map((item, i) => (
                                <div key={i} className="flex items-start gap-2 group">
                                    <div className="flex-1 min-w-0 flex items-center gap-2">
                                        <p className="truncate font-semibold text-muted-foreground text-[13px] group-hover:text-primary transition-colors leading-tight">{item.name}</p>
                                    </div>
                                    <span className="w-12 text-center text-muted-foreground font-semibold text-xs py-0.5">{item.qty}</span>
                                    <span className="w-20 text-right font-bold text-muted-foreground text-[13px] font-mono leading-tight group-hover:text-primary transition-colors">₹{Number(item.total).toFixed(2)}</span>
                                </div>
                            ))}
                        </div>

                        {/* Totals */}
                        <div className="pt-4 border-t border-border/50 border-dashed space-y-2">
                            <div className="flex justify-between text-muted-foreground font-medium text-xs">
                                <span>Subtotal</span>
                                <span className="text-foreground font-mono">₹{Number(receipt.subtotal).toFixed(2)}</span>
                            </div>
                            {receipt.discount_amount > 0 && (
                                <div className="flex justify-between items-center text-primary/90 font-bold text-xs">
                                    <span className="flex items-center gap-1.5"><Tag size={12} className="text-primary" /> Discount</span>
                                    <span className="font-mono text-primary bg-primary/10 px-2 py-0.5 rounded shadow-inner border border-primary/20">- ₹{Number(receipt.discount_amount).toFixed(2)}</span>
                                </div>
                            )}
                        </div>

                        {/* Grand Total Area */}
                        <div className="mt-4 pt-4 border-t border-border/50 flex items-end justify-between">
                            <div className="shrink-0 space-y-1">
                                <span className="block text-[9px] uppercase tracking-widest font-bold text-muted-foreground">Paid Via</span>
                                <span className="inline-block text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border border-border shadow-inner bg-card text-foreground">
                                    {receipt.payment_method}
                                </span>
                            </div>
                            <div className="text-right">
                                <span className="block text-[9px] uppercase tracking-widest font-bold text-muted-foreground mb-0.5">Grand Total</span>
                                <span className="text-foreground font-black text-2xl tracking-tight font-mono leading-none">₹{Number(receipt.total_amount).toFixed(2)}</span>
                            </div>
                        </div>

                    </div>
                </div>

                {/* Actions / Footer */}
                <div className="px-6 pb-6 pt-4 bg-card border-t border-border/50 shrink-0 flex flex-col gap-4">
                    <div>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 text-center">Print Options</p>
                        <div className="grid grid-cols-3 gap-2">
                            <Button variant="outline" size="sm" className="gap-1.5 h-10 text-[11px] font-bold rounded-xl bg-background hover:bg-muted text-muted-foreground hover:text-foreground border-border transition-all shadow-sm active:scale-95" onClick={() => handlePrint('normal')}>
                                A4 Size
                            </Button>
                            <Button variant="outline" size="sm" className="gap-1.5 h-10 text-[11px] font-bold rounded-xl bg-background hover:bg-muted text-muted-foreground hover:text-foreground border-border transition-all shadow-sm active:scale-95" onClick={() => handlePrint('thermal-80')}>
                                80mm Roll
                            </Button>
                            <Button variant="outline" size="sm" className="gap-1.5 h-10 text-[11px] font-bold rounded-xl bg-background hover:bg-muted text-muted-foreground hover:text-foreground border-border transition-all shadow-sm active:scale-95" onClick={() => handlePrint('thermal-58')}>
                                58mm Roll
                            </Button>
                        </div>
                    </div>

                    <button
                        className="w-full h-[52px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[15px] transition-colors shadow-sm mt-1"
                        onClick={onNewSale}
                    >
                        COMPLETE & NEW SALE
                    </button>
                </div>
            </div>
        </div>
    );
}

// ─── Memoized Sub-components ──────────────────────────────────────────────────

const CartRow = memo(({
    item,
    setQuantity,
    setItemPrice,
    removeFromCart
}: {
    item: CartItem;
    setQuantity: (id: number, qty: number) => void;
    setItemPrice: (id: number, price: string) => void;
    removeFromCart: (id: number) => void;
}) => {
    return (
        <div className="flex text-sm text-foreground border-b border-border/30 hover:bg-muted/30 transition-colors items-center min-h-[52px] py-2">
            <div className="flex-1 min-w-[120px] shrink-0 px-3 font-semibold text-[13px] leading-tight line-clamp-2" title={item.product.name}>{item.product.name}</div>
            <div className="w-[140px] shrink-0 px-2 text-center break-all text-muted-foreground font-mono text-xs hidden min-[1650px]:block">{item.product.barcode || `100${item.product.id}`}</div>
            <div className="w-[110px] shrink-0 px-2 text-center flex justify-center items-center gap-1">
                {item.product.is_weight_based ? (
                    <input
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={item.quantity}
                        onChange={e => {
                            const v = parseFloat(e.target.value);
                            if (!isNaN(v) && v > 0) setQuantity(item.product.id, parseFloat(v.toFixed(3)));
                            else if (e.target.value === '') setQuantity(item.product.id, 0);
                        }}
                        className="w-16 h-8 rounded border border-border bg-transparent text-center text-sm font-semibold outline-none ring-foreground focus:border-foreground transition-all"
                    />
                ) : (
                    <>
                        <button onClick={() => setQuantity(item.product.id, item.quantity - 1)} className="w-7 h-7 rounded text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center transition-colors"><Minus size={14} /></button>
                        <span className="font-bold text-foreground w-8 text-center text-[15px]">{item.quantity}</span>
                        <button onClick={() => setQuantity(item.product.id, item.quantity + 1)} disabled={item.quantity >= item.product.stock} className="w-7 h-7 rounded text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center transition-colors disabled:opacity-30"><Plus size={14} /></button>
                    </>
                )}
            </div>
            <div className="w-[90px] shrink-0 px-2 text-right font-mono text-sm text-muted-foreground font-medium overflow-hidden">
                <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.price}
                    onChange={e => setItemPrice(item.product.id, e.target.value)}
                    className="w-full bg-transparent outline-none text-right border-b border-transparent focus:border-border overflow-hidden text-ellipsis"
                />
            </div>
            <div className="w-[100px] shrink-0 px-3 text-right font-semibold text-foreground text-base tracking-tight overflow-hidden text-ellipsis" title={(item.price * item.quantity).toFixed(2)}>
                {(item.price * item.quantity).toFixed(2)}
            </div>
            <div className="w-[40px] shrink-0 py-2 px-1 text-center flex items-center justify-center">
                <button onClick={() => removeFromCart(item.product.id)} className="p-1.5 text-muted-foreground hover:bg-muted hover:text-rose-500 rounded transition-colors" title="Remove Item">
                    <Trash2 size={16} />
                </button>
            </div>
        </div>
    );
});

const ProductCard = memo(({
    product,
    inCart,
    outOfStock,
    addToCart
}: {
    product: Product;
    inCart: number;
    outOfStock: boolean;
    addToCart: (p: Product) => void;
}) => {
    return (
        <button
            onClick={() => addToCart(product)}
            disabled={outOfStock}
            className={`group relative flex flex-col rounded-[1rem] bg-card text-left transition-all p-2 
            ${outOfStock ? 'opacity-50 cursor-not-allowed ring-1 ring-inset ring-border' : 'cursor-pointer hover:-translate-y-1 hover:bg-muted/50 hover:ring-1 hover:ring-inset hover:ring-primary/50 hover:shadow-[0_8px_30px_rgba(var(--primary),0.15)]'}
            ${inCart > 0 ? 'bg-primary/5 ring-2 ring-inset ring-primary shadow-[0_0_20px_rgba(var(--primary),0.15)]' : 'ring-1 ring-inset ring-border bg-card'}
            `}
        >
            <div className="relative w-full aspect-[4/3] bg-muted/30 rounded-[0.75rem] overflow-hidden mb-2 shadow-inner">
                {product.image ? (
                    <>
                        <img
                            src={product.image}
                            alt={product.name}
                            draggable={false}
                            className="absolute inset-0 z-10 w-full h-full object-cover select-none pointer-events-none group-hover:scale-105 transition-transform duration-300 opacity-80 group-hover:opacity-100"
                            onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                                (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                            }}
                        />
                        <div className="hidden absolute inset-0 z-0 w-full h-full flex flex-col items-center justify-center bg-muted/80">
                            <ImageIcon size={28} className="text-muted-foreground mb-1 opacity-50" />
                            <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest text-center leading-tight opacity-50">Not<br />Found</span>
                        </div>
                    </>
                ) : (
                    <div className="absolute inset-0 w-full h-full flex flex-col items-center justify-center bg-muted/80">
                        <ImageIcon size={28} className="text-muted-foreground mb-1 opacity-50" />
                        <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest text-center leading-tight opacity-50">No<br />Photo</span>
                    </div>
                )}
                {outOfStock && (
                    <div className="absolute inset-0 bg-background/75 backdrop-blur-[2px] flex flex-col items-center justify-center z-20 transition-all pointer-events-none rounded-[0.75rem]">
                        <div className="w-12 h-12 rounded-full border border-border/60 bg-muted/50 flex items-center justify-center mb-2 text-foreground/50 shadow-sm mt-2">
                            <PackageX size={22} strokeWidth={1.5} />
                        </div>
                        <span className="font-black text-[10px] uppercase tracking-[0.25em] text-foreground/60">Out of Stock</span>
                    </div>
                )}
                {!outOfStock && product.stock < 10 && product.stock > 0 && !product.is_weight_based && (
                    <div className="absolute top-2 right-2 z-20">
                        <div className="bg-amber-500/95 backdrop-blur-[2px] text-white shadow-md border border-amber-400 px-2.5 py-1 rounded-lg flex items-center gap-1 animate-in slide-in-from-top-2 duration-300">
                            <AlertTriangle size={10} strokeWidth={3} className="mb-[1px]" />
                            <span className="font-extrabold text-[8.5px] uppercase tracking-widest mt-[1px]">Only {product.stock} Left</span>
                        </div>
                    </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent pointer-events-none z-0"></div>
                {!outOfStock && (
                    <div className="absolute inset-0 bg-background/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all duration-300 z-10 backdrop-blur-[1px]">
                        <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg transform translate-y-2 group-hover:translate-y-0 transition-all duration-300">
                            <Plus size={16} />
                        </div>
                    </div>
                )}
                {inCart > 0 && (
                    <div className="absolute right-1.5 bottom-1.5 z-20 bg-primary text-primary-foreground rounded-full w-8 h-8 flex items-center justify-center text-xs font-bold shadow-md border-2 border-background leading-none shrink-0">
                        <span>{product.is_weight_based ? `${inCart}${product.weight_unit}` : inCart}</span>
                    </div>
                )}
            </div>
            <div className="px-1 flex-1 flex flex-col justify-between relative z-10 mt-2">
                <p className="text-[15px] font-extrabold leading-tight line-clamp-2 text-foreground group-hover:text-primary transition-colors">{product.name}</p>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/80">
                    <div className="flex flex-col min-w-0 pr-2">
                        <span className="text-base font-black text-foreground tracking-tight font-mono truncate" title={`₹${product.is_weight_based ? product.price_per_unit.toFixed(2) : product.selling_price.toFixed(2)}`}>
                            ₹{product.is_weight_based ? product.price_per_unit.toFixed(2) : product.selling_price.toFixed(2)}
                        </span>
                        <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mt-0.5">Price</span>
                    </div>
                    {!product.is_weight_based && (
                        <div className="flex flex-col items-end">
                            {product.stock < 10 && product.stock > 0 ? (
                                <>
                                    <span className="text-xs font-black text-amber-600 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-md shadow-sm flex items-center gap-1">
                                        <AlertTriangle size={10} strokeWidth={2.5} />
                                        {product.stock}
                                    </span>
                                    <span className="text-[10px] text-amber-600 uppercase tracking-widest font-bold mt-1">Low</span>
                                </>
                            ) : (
                                <>
                                    <span className="text-xs font-black text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-md shadow-sm">{product.stock}</span>
                                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mt-1">Stock</span>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </button>
    );
});

// ─── Main POS Component ───────────────────────────────────────────────────────

export default function PosIndex({ products, categories, defaultTemplates = {} }: PosIndexProps) {
    const { settings } = usePage().props as unknown as { settings: Record<string, string> };

    const [localLayout, setLocalLayout] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('pos_layout_preference');
            if (saved) return saved;
        }
        return settings?.pos_layout || 'cart-first';
    });
    const isSidebar = ['product-first', 'category_sidebar', 'sidebar'].includes(localLayout);
    const { resolvedAppearance, updateAppearance } = useAppearance();

    // Product grid state
    const [search, setSearch] = useState('');
    const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
    const [mobileTab, setMobileTab] = useState<'products' | 'cart'>('products');

    // Cart state
    const [cart, setCart] = useState<CartItem[]>([]);

    // Checkout state
    const [customerName, setCustomerName] = useState('');
    const [customerPhone, setCustomerPhone] = useState('');
    const [discountAmount, setDiscountAmount] = useState('');
    const [discountType, setDiscountType] = useState<'Amount' | 'Percent'>('Amount');
    const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'card' | 'other'>('cash');

    // Customer lookup state
    type LookupState = 'idle' | 'loading' | 'found' | 'not_found';
    const [lookupState, setLookupState] = useState<LookupState>('idle');
    const [foundCustomerId, setFoundCustomerId] = useState<number | null>(null);
    const [nameEditable, setNameEditable] = useState(true);
    const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    // UI state
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState<string | null>(null);
    const [receipt, setReceipt] = useState<ReceiptData | null>(null);
    const [showQrModal, setShowQrModal] = useState(false);
    const [showPaymentConfirm, setShowPaymentConfirm] = useState(false);

    // New Additions: Hold, Unhold, Old Bills
    const [showHoldModal, setShowHoldModal] = useState(false);
    const [holdReference, setHoldReference] = useState('');
    const [showUnholdModal, setShowUnholdModal] = useState(false);
    const [heldBills, setHeldBills] = useState<HeldBill[]>([]);

    const [showOldBillsModal, setShowOldBillsModal] = useState(false);
    const [oldBills, setOldBills] = useState<ReceiptData[]>([]);
    const [oldBillsLoading, setOldBillsLoading] = useState(false);

    const searchRef = useRef<HTMLInputElement>(null);

    // Initial load for held bills
    useEffect(() => {
        try {
            const stored = localStorage.getItem('pos_held_bills');
            if (stored) setHeldBills(JSON.parse(stored));
        } catch (e) {
            console.warn('Could not parse held bills', e);
        }
    }, []);

    // Helper functions for Hold/Unhold/OldBills
    const handleHoldBill = () => {
        if (cart.length === 0) return;
        const newHeld: HeldBill = {
            id: Date.now().toString(),
            timestamp: Date.now(),
            reference: holdReference || `Bill ${heldBills.length + 1}`,
            cart,
            customerName,
            customerPhone,
            discountAmount,
            discountType,
            foundCustomerId
        };
        const updated = [newHeld, ...heldBills];
        setHeldBills(updated);
        localStorage.setItem('pos_held_bills', JSON.stringify(updated));

        clearCart();
        setHoldReference('');
        setShowHoldModal(false);
    };

    const handleRemoveHeldBill = (id: string) => {
        const updated = heldBills.filter(b => b.id !== id);
        setHeldBills(updated);
        localStorage.setItem('pos_held_bills', JSON.stringify(updated));
    };

    const handleRestoreBill = (bill: HeldBill) => {
        setCart(bill.cart);
        setCustomerName(bill.customerName);
        setCustomerPhone(bill.customerPhone);
        setDiscountAmount(bill.discountAmount);
        setDiscountType(bill.discountType);
        if (bill.foundCustomerId) {
            setFoundCustomerId(bill.foundCustomerId);
            setNameEditable(false);
            setLookupState('found');
        } else {
            setFoundCustomerId(null);
            setNameEditable(true);
            setLookupState('idle');
        }

        handleRemoveHeldBill(bill.id);
        setShowUnholdModal(false);
    };

    const handleFetchOldBills = async () => {
        setShowOldBillsModal(true);
        setOldBillsLoading(true);
        try {
            const res = await axios.get('/admin/pos/recent-orders');
            setOldBills(res.data.data);
        } catch (err) {
            console.error('Failed to fetch old bills', err);
        } finally {
            setOldBillsLoading(false);
        }
    };

    // Auto-scroll logic for cart & category
    const cartContainerRef = useRef<HTMLDivElement>(null);
    const cartLengthRef = useRef(0);
    const categoryScrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Only scroll if a *new* unique product was added to the cart
        if (cart.length > cartLengthRef.current) {
            setTimeout(() => {
                if (cartContainerRef.current) {
                    cartContainerRef.current.scrollTo({
                        top: cartContainerRef.current.scrollHeight,
                        behavior: 'smooth'
                    });
                }
            }, 50);
        }
        cartLengthRef.current = cart.length;
    }, [cart.length]);

    // ── Derived ──────────────────────────────────────────────────────────────

    const filteredProducts = useMemo(() => {
        return products.filter(p => {
            const matchesSearch = !search ||
                p.name.toLowerCase().includes(search.toLowerCase()) ||
                p.short_name?.toLowerCase().includes(search.toLowerCase()) ||
                p.barcode?.toLowerCase().includes(search.toLowerCase());
            const matchesCategory = activeCategoryId === null || p.category_id === activeCategoryId;
            return matchesSearch && matchesCategory;
        });
    }, [products, search, activeCategoryId]);

    const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.quantity, 0), [cart]);
    const discount = useMemo(() => {
        const rawDiscount = Math.max(0, parseFloat(discountAmount) || 0);
        const calculatedDiscount = discountType === 'Amount' ? rawDiscount : subtotal * (rawDiscount / 100);
        return Math.min(subtotal, calculatedDiscount); // cap discount to subtotal
    }, [subtotal, discountAmount, discountType]);
    const total = useMemo(() => Math.max(0, subtotal - discount), [subtotal, discount]);
    const cartCount = cart.length;
    const posColsNum = parseInt(settings?.pos_cols || '4', 10);
    // Each value is a full responsive string: starts at 2 cols on mobile, scales up to the configured max.
    const GRID_COLS: Record<number, string> = {
        2: 'grid-cols-1 sm:grid-cols-2',
        3: 'grid-cols-2 sm:grid-cols-3',
        4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
        5: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
        6: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6',
        7: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7',
        8: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 2xl:grid-cols-8',
    };
    const gridColsClass = GRID_COLS[posColsNum] ?? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4';

    // ── Cart helpers ─────────────────────────────────────────────────────────

    const addToCart = useCallback((product: Product) => {
        if (!product.is_weight_based && product.stock <= 0) return;
        setCart(prev => {
            const existing = prev.find(i => i.product.id === product.id);
            if (existing) {
                if (!product.is_weight_based && existing.quantity >= product.stock) return prev;
                const increment = product.is_weight_based ? 0.5 : 1;
                return prev.map(i => i.product.id === product.id
                    ? { ...i, quantity: parseFloat((i.quantity + increment).toFixed(3)) }
                    : i
                );
            }
            const initQty = product.is_weight_based ? 0.5 : 1;
            const initPrice = product.is_weight_based ? product.price_per_unit : product.selling_price;
            return [...prev, { product, quantity: initQty, price: initPrice }];
        });
    }, []);

    const setQuantity = useCallback((productId: number, qty: number) => {
        if (qty <= 0) {
            setCart(prev => prev.filter(i => i.product.id !== productId));
            return;
        }
        setCart(prev => prev.map(i => {
            if (i.product.id !== productId) return i;
            const capped = i.product.is_weight_based ? qty : Math.min(qty, i.product.stock);
            return { ...i, quantity: capped };
        }));
    }, []);

    const setItemPrice = useCallback((productId: number, price: string) => {
        const val = parseFloat(price);
        setCart(prev => prev.map(i =>
            i.product.id === productId ? { ...i, price: isNaN(val) || val < 0 ? 0 : val } : i
        ));
    }, []);

    const removeFromCart = useCallback((productId: number) => {
        setCart(prev => prev.filter(i => i.product.id !== productId));
    }, []);

    const clearCart = useCallback(() => {
        setCart([]);
        setDiscountType('Amount');
        setDiscountAmount('');
        setCustomerName('');
        setCustomerPhone('');
        setLookupState('idle');
        setFoundCustomerId(null);
        setNameEditable(true);
    }, []);

    const getCartQty = useCallback((productId: number) => {
        return cart.find(i => i.product.id === productId)?.quantity ?? 0;
    }, [cart]);

    // ── Customer phone lookup ─────────────────────────────────────────────────

    const handlePhoneChange = (value: string) => {
        setCustomerPhone(value);
        setFoundCustomerId(null);

        if (lookupTimer.current) clearTimeout(lookupTimer.current);

        const digits = value.replace(/\D/g, '');
        if (digits.length < 6) {
            setLookupState('idle');
            setNameEditable(true);
            return;
        }

        setLookupState('loading');
        lookupTimer.current = setTimeout(async () => {
            try {
                const res = await axios.get('/admin/pos/customer-lookup', { params: { phone: digits } });
                if (res.data.found) {
                    setCustomerName(res.data.user.name);
                    setFoundCustomerId(res.data.user.id);
                    setNameEditable(false);
                    setLookupState('found');
                } else {
                    setLookupState('not_found');
                    setNameEditable(true);
                }
            } catch {
                setLookupState('idle');
                setNameEditable(true);
            }
        }, 600);
    };

    // ── Place order ───────────────────────────────────────────────────────────

    const handlePlaceOrder = async () => {
        if (cart.length === 0) return;
        setErrors(null);
        setLoading(true);
        try {
            const res = await axios.post('/admin/pos/order', {
                items: cart.map(i => ({
                    product_id: i.product.id,
                    quantity: i.quantity,
                    price: i.price,
                })),
                payment_method: paymentMethod,
                discount_amount: discount || 0,
                customer_name: customerName || null,
                customer_phone: customerPhone || null,
            });
            setReceipt(res.data.data);

            // Re-fetch products to ensure stock details are up-to-date
            router.reload({ only: ['products'] });

            // Update local stock counts (skip weight-based products) for immediate UI response
            setCart(prev => prev.map(item => ({
                ...item,
                product: item.product.is_weight_based ? item.product : {
                    ...item.product,
                    stock: Math.max(0, item.product.stock - Math.round(item.quantity)),
                },
            })));
        } catch (err: any) {
            setErrors(err.response?.data?.message ?? 'Failed to place order. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleNewSale = () => {
        setReceipt(null);
        clearCart();
        searchRef.current?.focus();
    };

    // ─────────────────────────────────────────────────────────────────────────

    return (
        <div className="h-screen w-screen flex flex-col overflow-hidden bg-background text-foreground select-none" style={{ fontFamily: "'Inter', sans-serif" }}>
            <Head>
                <title>POS</title>
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
            </Head>



            {/* Receipt overlay */}
            {receipt && (
                <ReceiptModal
                    receipt={receipt}
                    onNewSale={handleNewSale}
                    storeName={settings?.app_name || 'Store POS'}
                    settings={settings}
                    defaultTemplates={defaultTemplates}
                />
            )}

            <div className="flex flex-col lg:flex-row flex-1 overflow-hidden">
                <style>{`
                    /* Hide number input spinners */
                    input[type="number"]::-webkit-inner-spin-button,
                    input[type="number"]::-webkit-outer-spin-button {
                    -webkit-appearance: none;
                    margin: 0;
                    }
                    input[type="number"] {
                    -moz-appearance: textfield;
                    }
                    /* Allow text selection inside inputs */
                    input {
                        user-select: text !important;
                        -webkit-user-select: text !important;
                    }
                    /* Hide Scrollbars Globally */
                    ::-webkit-scrollbar {
                    display: none;
                    }
                    * {
                    -ms-overflow-style: none;
                    scrollbar-width: none;
                    }
                `}</style>
                {/* ── LEFT PANEL (40%) - CART & BILLING ─────────────────────── */}
                <div className={`${mobileTab === 'cart' ? 'flex' : 'hidden lg:flex'} w-full lg:w-[40%] flex-1 lg:flex-none bg-muted/30 backdrop-blur-xl flex-col shadow-[0_0_40px_rgba(0,0,0,0.03)] z-20 ${isSidebar ? 'order-3 lg:border-l border-border' : 'order-1 lg:border-r border-border'}`}>
                    {/* Top Navigation/Settings Header */}
                    <div className="h-[77px] px-4 border-b border-border flex items-center justify-between bg-background relative z-30 shrink-0">
                        {/* Unified Action Toolbar */}
                        <div className="flex items-center gap-0.5 bg-muted/40 p-1 rounded-xl border border-border/50">
                            <button
                                onClick={clearCart}
                                disabled={cart.length === 0}
                                className="flex items-center gap-1.5 text-muted-foreground hover:text-destructive disabled:opacity-50 transition-all py-1.5 px-3 rounded-lg hover:bg-white hover:shadow-sm border border-transparent dark:hover:bg-neutral-800"
                                title="Clear Cart"
                            >
                                <Trash2 size={15} />
                                <span className="text-[13px] font-bold tracking-wide hidden xl:inline">Clear</span>
                            </button>
                            <button
                                onClick={() => setShowHoldModal(true)}
                                disabled={cart.length === 0}
                                className="flex items-center gap-1.5 text-muted-foreground hover:text-amber-600 disabled:opacity-50 transition-all py-1.5 px-3 rounded-lg hover:bg-white hover:shadow-sm border border-transparent dark:hover:bg-neutral-800"
                                title="Hold Bill"
                            >
                                <PauseCircle size={15} />
                                <span className="text-[13px] font-bold tracking-wide hidden xl:inline">Hold</span>
                            </button>
                            <button
                                onClick={() => setShowUnholdModal(true)}
                                disabled={heldBills.length === 0}
                                className="flex items-center gap-1.5 text-muted-foreground hover:text-primary disabled:opacity-50 transition-all py-1.5 px-3 rounded-lg hover:bg-white hover:shadow-sm border border-transparent dark:hover:bg-neutral-800 relative"
                                title="Unhold Bills"
                            >
                                <PlayCircle size={15} />
                                <span className="text-[13px] font-bold tracking-wide hidden xl:inline">Unhold</span>
                                {heldBills.length > 0 && (
                                    <span className="absolute top-0 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-primary-foreground shadow-sm">
                                        {heldBills.length}
                                    </span>
                                )}
                            </button>
                            <button
                                onClick={handleFetchOldBills}
                                className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-all py-1.5 px-3 rounded-lg hover:bg-white hover:shadow-sm border border-transparent dark:hover:bg-neutral-800"
                                title="Recent Bills"
                            >
                                <History size={15} />
                                <span className="text-[13px] font-bold tracking-wide hidden xl:inline">Bills</span>
                            </button>
                        </div>

                        <Link
                            href="/admin/dashboard"
                            draggable={false}
                            className="flex items-center gap-1.5 py-2 px-3 sm:px-4 rounded-xl bg-muted/40 hover:bg-muted text-foreground transition-all border border-border/50 text-[13px] font-bold shadow-sm select-none shrink-0"
                        >
                            <ChevronLeft size={16} className="group-hover:-translate-x-0.5 transition-transform" />
                            <span className="hidden sm:inline">Dashboard</span>
                        </Link>
                    </div>

                    {/* Cart Table Area */}
                    <div className="flex-1 flex flex-col min-h-0 bg-muted/20 relative shadow-inner overflow-hidden">
                        <div className="absolute inset-0 overflow-x-auto custom-scrollbar flex flex-col">
                            <div className="min-w-[400px] flex flex-col h-full">
                                <div className="flex bg-muted text-foreground/90 text-xs font-black uppercase tracking-wider border-y border-border shadow-sm sticky top-0 z-10 backdrop-blur-sm">
                                    <div className="flex-1 min-w-[120px] shrink-0 py-3 px-3 border-r border-border text-left">Product Name</div>
                                    <div className="w-[140px] shrink-0 py-3 px-2 border-r border-border text-center hidden min-[1650px]:block">Barcode</div>
                                    <div className="w-[110px] shrink-0 py-3 px-2 border-r border-border text-center">Qty</div>
                                    <div className="w-[90px] shrink-0 py-3 px-2 border-r border-border text-right">Rate</div>
                                    <div className="w-[100px] shrink-0 py-3 px-3 border-r border-border text-right text-primary">Total</div>

                                    <div className="w-[40px] shrink-0 py-2.5 px-1 text-center flex items-center justify-center">
                                        <button
                                            onClick={() => { setCart([]); setDiscountAmount(''); }}
                                            className="p-1 text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 rounded transition-colors"
                                            title="Clear Cart"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                                <div className="flex-1 overflow-y-auto custom-scrollbar pb-6" ref={cartContainerRef}>
                                    {cart.length === 0 ? (
                                        <div className="h-full flex flex-col items-center justify-center text-center space-y-1 pb-10">
                                            <div className="relative mb-3">
                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none" className="w-24 h-24 mx-auto text-foreground/20 mb-2 drop-shadow-sm">
                                                    <path d="M25 40L32 75H68L75 40H25Z" fill="currentColor" fillOpacity="0.05" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                                                    <path d="M18 30H82" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                                                    <path d="M35 30V20C35 15 40 12 50 12C60 12 65 20V30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                                                    <circle cx="40" cy="85" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
                                                    <circle cx="60" cy="85" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
                                                    <path d="M42 50H58 M42 58H50" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
                                                </svg>
                                            </div>
                                            <h3 className="text-lg font-extrabold text-foreground/80 tracking-tight drop-shadow-sm">Cart is Empty</h3>
                                            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest max-w-[200px] leading-relaxed mx-auto">Scan barcode or<br />tap products to start</p>
                                        </div>
                                    ) : (
                                        cart.map(item => (
                                            <div key={item.product.id} className="flex text-sm text-foreground border-b border-border/30 hover:bg-muted/30 transition-colors items-center min-h-[52px] py-2">
                                                <div className="flex-1 min-w-[120px] shrink-0 px-3 font-semibold text-[13px] leading-tight line-clamp-2" title={item.product.name}>{item.product.name}</div>
                                                <div className="w-[140px] shrink-0 px-2 text-center break-all text-muted-foreground font-mono text-xs hidden min-[1650px]:block">{item.product.barcode || `100${item.product.id}`}</div>
                                                <div className="w-[110px] shrink-0 px-2 text-center flex justify-center items-center gap-1">
                                                    {item.product.is_weight_based ? (
                                                        <input
                                                            type="number"
                                                            min="0.1"
                                                            step="0.1"
                                                            value={item.quantity}
                                                            onChange={e => {
                                                                const v = parseFloat(e.target.value);
                                                                if (!isNaN(v) && v > 0) setQuantity(item.product.id, parseFloat(v.toFixed(3)));
                                                                else if (e.target.value === '') setQuantity(item.product.id, 0);
                                                            }}
                                                            className="w-16 h-8 rounded border border-border bg-transparent text-center text-sm font-semibold outline-none ring-foreground focus:border-foreground transition-all"
                                                        />
                                                    ) : (
                                                        <>
                                                            <button onClick={() => setQuantity(item.product.id, item.quantity - 1)} className="w-7 h-7 rounded text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center transition-colors"><Minus size={14} /></button>
                                                            <span className="font-bold text-foreground w-8 text-center text-[15px]">{item.quantity}</span>
                                                            <button onClick={() => setQuantity(item.product.id, item.quantity + 1)} disabled={item.quantity >= item.product.stock} className="w-7 h-7 rounded text-muted-foreground hover:bg-muted hover:text-foreground flex items-center justify-center transition-colors disabled:opacity-30"><Plus size={14} /></button>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="w-[90px] shrink-0 px-2 text-right font-mono text-sm text-muted-foreground font-medium overflow-hidden">
                                                    <input
                                                        type="number"
                                                        step="0.01"
                                                        min="0"
                                                        value={item.price}
                                                        onChange={e => setItemPrice(item.product.id, e.target.value)}
                                                        className="w-full bg-transparent outline-none text-right border-b border-transparent focus:border-border overflow-hidden text-ellipsis"
                                                    />
                                                </div>
                                                <div className="w-[100px] shrink-0 px-3 text-right font-semibold text-foreground text-base tracking-tight overflow-hidden text-ellipsis" title={(item.price * item.quantity).toFixed(2)}>
                                                    {(item.price * item.quantity).toFixed(2)}
                                                </div>

                                                <div className="w-[40px] shrink-0 py-2 px-1 text-center flex items-center justify-center">
                                                    <button onClick={() => removeFromCart(item.product.id)} className="p-1.5 text-muted-foreground hover:bg-muted hover:text-rose-500 rounded transition-colors" title="Remove Item">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Summary & Checkout Actions */}
                    <div className="bg-card border-t border-border shadow-[0_-10px_20px_rgba(0,0,0,0.1)] mt-auto mt-auto flex flex-col shrink-0">
                        <div className="flex text-xs font-black text-foreground/90 bg-muted uppercase tracking-wider overflow-hidden">
                            <div className="w-[15%] shrink-0 p-1.5 text-center border-r border-border">ITEMS</div>
                            <div className="w-[15%] shrink-0 p-1.5 text-center border-r border-border">QTY</div>
                            <div className="w-[15%] shrink-0 p-1.5 text-center border-r border-border relative group cursor-help">TAX <span className="absolute -top-8 bg-popover text-popover-foreground hidden group-hover:block px-2 py-1 rounded shadow-lg text-[10px] w-24 left-1/2 -translate-x-1/2 z-50">Tax is already included in product prices</span></div>
                            <div className="w-[25%] shrink-0 py-1.5 pr-2 pl-1.5 text-right border-r border-border">SUBTOTAL</div>
                            <div className="w-[30%] shrink-0 py-1.5 pr-2 pl-1.5 text-right bg-primary/20 text-primary-foreground font-black border-l border-primary/30">TOTAL BILL</div>
                        </div>
                        <div className="flex text-xl font-bold text-foreground bg-card border-b border-border font-mono overflow-hidden">
                            <div className="w-[15%] shrink-0 py-3 px-2 flex items-center justify-center border-r border-border shadow-sm">{cartCount}</div>
                            <div className="w-[15%] shrink-0 py-3 px-2 flex items-center justify-center border-r border-border shadow-sm">{cart.reduce((sum, item) => sum + item.quantity, 0).toFixed(1)}</div>
                            <div className="w-[15%] shrink-0 py-3 px-2 flex items-center justify-center border-r border-border text-muted-foreground/50 shadow-sm">₹0.00</div>
                            <div className="w-[25%] shrink-0 py-3 px-2 flex items-center justify-end border-r border-border text-foreground truncate shadow-sm" title={`₹${subtotal.toFixed(2)}`}>₹{subtotal.toFixed(2)}</div>
                            <div className="w-[30%] shrink-0 py-3 px-3 flex items-center justify-end bg-primary/5 text-primary text-3xl min-[1650px]:text-4xl font-black tracking-tighter border-l border-primary/20 leading-none truncate drop-shadow-sm" title={`₹${total.toFixed(2)}`}>₹{total.toFixed(2)}</div>
                        </div>

                        <div className="p-4 space-y-3">
                            <button
                                onClick={() => cartCount > 0 && setShowPaymentConfirm(true)}
                                disabled={cartCount === 0 || loading}
                                className="w-full h-16 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-lg transition-colors border-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
                            >
                                {loading ? <Loader2 className="animate-spin" /> : <CreditCard size={20} />}
                                Quick Pay
                            </button>
                        </div>

                        <div className="flex bg-muted/80 border-t border-border text-muted-foreground text-[10px] items-center p-1.5 font-medium">
                            <span className="flex-1 pl-2 font-mono">{(new Date()).toLocaleDateString('en-GB')}</span>
                            <span className="flex-[2] text-center uppercase tracking-wider flex items-center justify-center gap-1.5 text-foreground">
                                <FileText size={12} className="text-primary" /> Draft No. : <span className="text-foreground font-mono font-bold">Unsaved</span>
                            </span>
                            <span className="flex-1"></span>
                        </div>
                    </div>
                </div>
                {/* ── MIDDLE PANEL (10%) - CATEGORIES ───────────────────────────── */}
                <div className={`${mobileTab === 'products' ? 'flex' : 'hidden lg:flex'} w-full lg:w-[10%] bg-background lg:border-r border-b lg:border-b-0 border-border flex-col z-10 shadow-lg shrink-0 ${isSidebar ? 'order-1' : 'order-2'}`}>
                    <div className="h-[77px] px-2 border-b border-border hidden lg:flex items-center justify-center sticky top-0 bg-background z-10 shrink-0">
                        <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Categories</span>
                    </div>

                    {/* Desktop Category Scroll Up Arrow */}
                    <button
                        onClick={() => categoryScrollRef.current?.scrollBy({ top: -200, behavior: 'smooth' })}
                        className="hidden lg:flex w-full h-8 shrink-0 items-center justify-center text-muted-foreground hover:text-primary hover:bg-muted/50 transition-colors border-b border-border z-10 bg-background"
                        title="Scroll Up"
                    >
                        <ChevronUp size={20} />
                    </button>

                    <div ref={categoryScrollRef} className="lg:flex-1 w-full overflow-x-auto lg:overflow-y-auto lg:overflow-x-hidden flex flex-row lg:flex-col custom-scrollbar p-2 gap-2 relative">
                        <button
                            onClick={() => setActiveCategoryId(null)}
                            className={`lg:w-full min-w-[76px] lg:min-w-0 text-center py-2 px-1 lg:py-3 lg:px-2 rounded-xl text-[10px] lg:text-xs font-semibold transition-colors flex flex-col items-center justify-center gap-1.5 shrink-0 border ${activeCategoryId === null
                                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/80 text-emerald-800 dark:text-emerald-400 shadow-[0_2px_10px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/20'
                                : 'bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground'
                                }`}
                        >
                            <div className={`w-8 h-8 lg:w-10 lg:h-10 rounded-full flex items-center justify-center mb-0.5 lg:mb-1 ${activeCategoryId === null ? 'bg-emerald-600 text-white shadow-sm' : 'bg-muted text-muted-foreground border border-border'}`}>
                                <Tag className="w-4 h-4 lg:w-5 lg:h-5 drop-shadow-sm" />
                            </div>
                            <span className="text-xs leading-tight text-center line-clamp-2 w-full px-0.5 font-bold">All Items</span>
                        </button>
                        {categories.map(cat => (
                            <button
                                key={cat.id}
                                onClick={() => setActiveCategoryId(prev => prev === cat.id ? null : cat.id)}
                                className={`lg:w-full min-w-[76px] lg:min-w-0 text-center py-2 px-1 lg:py-3 lg:px-2 rounded-xl text-[10px] lg:text-xs font-semibold transition-colors flex flex-col items-center justify-center gap-1.5 shrink-0 border ${activeCategoryId === cat.id
                                    ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500/80 text-emerald-800 dark:text-emerald-400 shadow-[0_2px_10px_rgba(16,185,129,0.15)] ring-1 ring-emerald-500/20'
                                    : 'bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground'
                                    }`}
                            >
                                <div className={`w-8 h-8 lg:w-10 lg:h-10 rounded-full flex items-center justify-center relative overflow-hidden mb-0.5 lg:mb-1 ${activeCategoryId === cat.id ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-background' : 'bg-muted text-muted-foreground border border-border'}`}>
                                    {cat.image ? (
                                        <>
                                            <img
                                                src={cat.image}
                                                alt={cat.name}
                                                draggable={false}
                                                className="w-full h-full object-cover select-none pointer-events-none"
                                                onError={(e) => {
                                                    (e.target as HTMLImageElement).style.display = 'none';
                                                    (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden');
                                                }}
                                            />
                                            <div className="hidden w-full h-full flex items-center justify-center text-emerald-900/50 dark:text-emerald-400/50"><ImageIcon className="w-4 h-4 lg:w-5 lg:h-5 opacity-50" /></div>
                                        </>
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center bg-emerald-100/50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-500"><ImageIcon className="w-4 h-4 lg:w-5 lg:h-5 opacity-80" /></div>
                                    )}
                                </div>
                                <span className="text-xs leading-tight text-center line-clamp-2 w-full px-0.5" title={cat.name}>{cat.name}</span>
                            </button>
                        ))}
                    </div>

                    {/* Desktop Category Scroll Down Arrow */}
                    <button
                        onClick={() => categoryScrollRef.current?.scrollBy({ top: 200, behavior: 'smooth' })}
                        className="hidden lg:flex w-full h-10 shrink-0 items-center justify-center text-muted-foreground hover:text-primary hover:bg-muted/50 transition-colors border-t border-border z-10 bg-background mt-auto"
                        title="Scroll Down"
                    >
                        <ChevronDown size={20} />
                    </button>
                </div>

                {/* ── RIGHT PANEL (50%) - PRODUCT GRID ──────────────────────────── */}
                <div className={`${mobileTab === 'products' ? 'flex' : 'hidden lg:flex'} w-full lg:w-[50%] bg-muted/10 flex-col flex-1 min-w-0 z-0 relative ${isSidebar ? 'order-2 lg:border-r-0 border-border' : 'order-3'}`}>
                    {/* Background subtle decoration */}
                    <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-[120px] pointer-events-none"></div>

                    {/* Top Action Bar */}
                    <div className="h-[77px] px-5 flex items-center gap-3 sticky top-0 z-20 bg-background border-b border-border shrink-0">
                        <div className="relative flex-1 group flex items-center h-[46px] bg-muted/40 rounded-[14px] border border-transparent focus-within:bg-background focus-within:border-border focus-within:shadow-sm transition-all cursor-text" onClick={() => searchRef.current?.focus()}>
                            <Search className="absolute left-4 h-5 w-5 text-muted-foreground group-focus-within:text-foreground transition-colors pointer-events-none" />
                            <input
                                ref={searchRef as any}
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search products or scan barcode..."
                                className="w-full h-full pl-12 pr-10 bg-transparent border-0 outline-none text-[15px] font-semibold text-foreground placeholder:text-muted-foreground/70 placeholder:font-medium"
                            />
                            {search && (
                                <button onClick={(e) => { e.stopPropagation(); setSearch(''); }} className="absolute right-3.5 h-6 w-6 flex items-center justify-center rounded-full bg-muted-foreground/20 hover:bg-muted-foreground/30 text-foreground transition-colors">
                                    <X size={12} strokeWidth={3} />
                                </button>
                            )}
                        </div>

                        {/* Layout & Theme Toggles */}
                        <div className="hidden sm:flex items-center gap-2 shrink-0">
                            <button
                                onClick={() => {
                                    updateAppearance(resolvedAppearance === 'dark' ? 'light' : 'dark');
                                }}
                                className="flex items-center h-[46px] gap-2 px-4 rounded-[14px] bg-muted/40 hover:bg-neutral-800 hover:text-white dark:hover:bg-neutral-200 dark:hover:text-black text-foreground transition-all border border-transparent hover:shadow-sm select-none group"
                                title="Toggle Theme"
                            >
                                {resolvedAppearance === 'dark' ? (
                                    <>
                                        <Sun size={16} className="group-hover:rotate-90 transition-transform" />
                                        <span className="font-bold text-[13px]">Light Mode</span>
                                    </>
                                ) : (
                                    <>
                                        <Moon size={16} className="group-hover:-rotate-12 transition-transform" />
                                        <span className="font-bold text-[13px]">Dark Mode</span>
                                    </>
                                )}
                            </button>
                            <button
                                onClick={() => {
                                    const nextLayout = localLayout === 'cart-first' ? 'sidebar' : 'cart-first';
                                    setLocalLayout(nextLayout);
                                    localStorage.setItem('pos_layout_preference', nextLayout);
                                }}
                                className="flex items-center h-[46px] gap-2 px-4 rounded-[14px] bg-muted/40 hover:bg-primary hover:text-primary-foreground text-foreground transition-all border border-transparent hover:shadow-[0_2px_10px_rgba(var(--primary),0.2)] select-none group"
                                title="Toggle POS Layout"
                            >
                                <LayoutTemplate size={16} className="group-hover:scale-110 transition-transform" />
                                <span className="font-bold text-[13px]">
                                    {localLayout === 'cart-first' ? 'Sidebar Mode' : 'Standard Mode'}
                                </span>
                            </button>
                        </div>

                        <button className="h-[46px] px-6 rounded-[14px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[15px] transition-colors flex items-center justify-center gap-2 shrink-0 shadow-[0_2px_10px_rgba(5,150,105,0.2)]">
                            <ScanLine size={18} /> Scan
                        </button>
                    </div>


                    {/* Product Grid Area */}
                    <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
                        {filteredProducts.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-muted-foreground pb-10">
                                <div className="h-20 w-20 bg-muted rounded-full flex items-center justify-center mb-4 border border-border shadow-inner">
                                    <Search size={32} className="opacity-30" />
                                </div>
                                <p className="text-lg font-bold text-foreground mb-1">No products found</p>
                                <p className="text-sm">Try adjusting your category or search term</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5 min-[2200px]:grid-cols-6 gap-4 pb-6">
                                {filteredProducts.map(product => {
                                    const inCart = getCartQty(product.id);
                                    const outOfStock = !product.is_weight_based && product.stock <= 0;
                                    return (
                                        <ProductCard
                                            key={product.id}
                                            product={product}
                                            inCart={inCart}
                                            outOfStock={outOfStock}
                                            addToCart={addToCart}
                                        />
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Mobile Bottom Navigation ── */}
            <div className="lg:hidden flex h-16 bg-card border-t border-border w-full shrink-0 z-50 shadow-[0_-10px_30px_rgba(0,0,0,0.1)] safe-area-bottom">
                <button
                    onClick={() => setMobileTab('products')}
                    className={`flex-1 flex flex-col items-center justify-center gap-1.5 transition-all ${mobileTab === 'products' ? 'text-primary bg-primary/10 shadow-inner' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'}`}
                >
                    <ScanLine size={22} className={mobileTab === 'products' ? 'drop-shadow-[0_0_8px_rgba(var(--primary),0.5)]' : ''} />
                    <span className="text-[10px] uppercase font-bold tracking-widest">Products</span>
                </button>
                <button
                    onClick={() => setMobileTab('cart')}
                    className={`flex-1 flex flex-col items-center justify-center gap-1.5 relative transition-all ${mobileTab === 'cart' ? 'text-primary bg-primary/10 shadow-inner' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'}`}
                >
                    <ShoppingCart size={22} className={mobileTab === 'cart' ? 'drop-shadow-[0_0_8px_rgba(var(--primary),0.5)]' : ''} />
                    <span className="text-[10px] uppercase font-bold tracking-[0.15em]">Cart {cartCount > 0 && `(${cartCount})`}</span>
                    {cartCount > 0 && (
                        <div className="absolute top-2.5 right-[22%] w-2.5 h-2.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)] animate-pulse"></div>
                    )}
                </button>
            </div>

            {/* ── QR Code Enlarged Modal ─────────────────────────────────────── */}
            {showQrModal && (
                <div
                    className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 transition-all duration-200"
                    onClick={() => setShowQrModal(false)}
                >
                    <div
                        className="bg-card border border-border/60 w-full max-w-[440px] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
                        onClick={e => e.stopPropagation()}
                    >
                        {/* Minimalist Standard Header */}
                        <div className="relative px-6 pt-8 pb-6 border-b border-border/50 text-center bg-muted/10 shrink-0">
                            <button
                                onClick={() => setShowQrModal(false)}
                                className="absolute right-4 top-4 text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-full transition-colors"
                            >
                                <X size={20} />
                            </button>

                            <p className="text-[11px] font-bold text-muted-foreground tracking-[0.2em] uppercase mb-1 flex items-center justify-center gap-1.5">
                                <ScanLine size={14} /> Scan &amp; Pay
                            </p>
                            <h2 className="text-[2.5rem] font-medium tracking-tight text-foreground leading-[1] mt-3 mb-2">
                                <span className="text-[1.5rem] font-normal text-muted-foreground align-top mr-1">₹</span>
                                {total.toFixed(2)}
                            </h2>
                            <p className="text-[13px] text-muted-foreground font-medium">
                                Prompt customer to scan QrCode
                            </p>
                        </div>

                        {/* Body */}
                        <div className="p-6 flex flex-col items-center gap-6 bg-card">
                            <div className="w-full flex flex-col items-center gap-4">
                                {settings?.upi_id ? (
                                    <>
                                        <div
                                            className="relative p-4 rounded-3xl group mx-auto cursor-pointer flex flex-col items-center hover:scale-[1.02] transition-transform"
                                            onClick={() => {
                                                if (settings?.upi_id) {
                                                    navigator.clipboard.writeText(settings.upi_id);
                                                }
                                            }}
                                            title="Click to copy UPI ID"
                                        >
                                            {/* Animated Reticle Corners */}
                                            <div className="absolute top-0 left-0 w-8 h-8 border-t-[3px] border-l-[3px] border-emerald-500 rounded-tl-2xl animate-pulse opacity-80" />
                                            <div className="absolute top-0 right-0 w-8 h-8 border-t-[3px] border-r-[3px] border-emerald-500 rounded-tr-2xl animate-pulse opacity-80" />
                                            <div className="absolute bottom-0 left-0 w-8 h-8 border-b-[3px] border-l-[3px] border-emerald-500 rounded-bl-2xl animate-pulse opacity-80" />
                                            <div className="absolute bottom-0 right-0 w-8 h-8 border-b-[3px] border-r-[3px] border-emerald-500 rounded-br-2xl animate-pulse opacity-80" />

                                            <div className="bg-white p-2 rounded-2xl shadow-lg border border-border/80">
                                                <QRCodeSVG
                                                    value={`upi://pay?pa=${encodeURIComponent(settings.upi_id)}&pn=${encodeURIComponent(settings.app_name || 'Store')}&am=${total.toFixed(2)}&cu=INR&tn=POS+Sale`}
                                                    size={180}
                                                    bgColor="#ffffff"
                                                    fgColor="#000000"
                                                    level="M"
                                                    className="mix-blend-multiply"
                                                />
                                            </div>
                                        </div>
                                        <div className="text-center w-full mt-2">
                                            <div
                                                className="inline-flex items-center gap-2 bg-muted/50 hover:bg-muted border border-border px-4 py-2 rounded-xl mb-6 cursor-pointer transition-colors group/copy"
                                                onClick={() => {
                                                    if (settings?.upi_id) {
                                                        navigator.clipboard.writeText(settings.upi_id);
                                                    }
                                                }}
                                                title="Copy UPI ID"
                                            >
                                                <p className="text-[14px] font-semibold text-foreground tracking-wide">{settings.upi_id}</p>
                                                <Copy size={14} className="text-muted-foreground group-hover/copy:text-foreground transition-colors" />
                                            </div>

                                            <div>
                                                <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mb-3">Supported Apps</p>
                                                <div className="flex items-center justify-center gap-3 grayscale opacity-80">
                                                    <div className="w-[50px] h-[34px] shrink-0 bg-white border border-border rounded flex items-center justify-center shadow-sm">
                                                        <img src="https://upload.wikimedia.org/wikipedia/commons/f/f2/Google_Pay_Logo.svg" alt="GPay" className="h-[14px] max-w-[36px] w-auto object-contain pointer-events-none" />
                                                    </div>
                                                    <div className="w-[50px] h-[34px] shrink-0 bg-white border border-border rounded flex items-center justify-center shadow-sm">
                                                        <img src="https://upload.wikimedia.org/wikipedia/commons/7/71/PhonePe_Logo.svg" alt="PhonePe" className="h-[16px] max-w-[36px] w-auto object-contain pointer-events-none" />
                                                    </div>
                                                    <div className="w-[50px] h-[34px] shrink-0 bg-white border border-border rounded flex items-center justify-center shadow-sm">
                                                        <img src="https://upload.wikimedia.org/wikipedia/commons/2/24/Paytm_Logo_%28standalone%29.svg" alt="Paytm" className="h-[10px] max-w-[36px] w-auto object-contain pointer-events-none" />
                                                    </div>
                                                    <div className="w-[50px] h-[34px] shrink-0 bg-white border border-border rounded flex items-center justify-center shadow-sm">
                                                        <img src="https://upload.wikimedia.org/wikipedia/commons/e/e1/UPI-Logo-vector.svg" alt="UPI" className="h-[12px] max-w-[36px] w-auto object-contain pointer-events-none" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="py-10 text-center text-muted-foreground w-full">
                                        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4 border border-border">
                                            <Smartphone className="w-8 h-8 opacity-50" />
                                        </div>
                                        <p className="font-bold text-[15px] text-foreground">UPI Not Configured</p>
                                        <p className="text-[13px] mt-1">Please update store settings</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Footer Action */}
                        <div className="px-6 pb-6 pt-0 mt-[-8px]">
                            <button
                                onClick={() => setShowQrModal(false)}
                                className="w-full h-[52px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[15px] transition-colors shadow-sm"
                            >
                                Done
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Payment Confirmation Modal ──────────────────────────────── */}
            {showPaymentConfirm && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 transition-all duration-200">
                    <div className="bg-card border border-border/60 w-full max-w-[440px] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">

                        {/* Header & Total Amount (Minimalist) */}
                        <div className="relative px-6 pt-8 pb-6 border-b border-border/50 text-center bg-muted/10">
                            <button
                                onClick={() => setShowPaymentConfirm(false)}
                                className="absolute right-4 top-4 text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-full transition-colors"
                            >
                                <X size={20} />
                            </button>

                            <p className="text-[11px] font-bold text-muted-foreground tracking-[0.2em] uppercase mb-1 flex items-center justify-center gap-1.5">
                                <Receipt size={14} /> Amount to Collect
                            </p>
                            <h2 className="text-[4rem] font-medium tracking-tight text-foreground leading-[1] mb-2">
                                <span className="text-[2rem] font-normal text-muted-foreground align-top align-text-top mr-1">₹</span>
                                {total.toFixed(2)}
                            </h2>
                            <p className="text-[13px] text-muted-foreground font-medium">
                                {cartCount} items • {cart.reduce((sum, item) => sum + item.quantity, 0).toFixed(1)} total qty
                            </p>
                        </div>

                        {/* Body Forms */}
                        <div className="p-6 space-y-6">

                            {/* Customer Information Flat Layout */}
                            <div className="space-y-3">
                                <label className="text-[12px] font-bold text-foreground">Attach Customer Details</label>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                                            <User className="h-4 w-4 text-muted-foreground/60" />
                                        </div>
                                        <input
                                            type="text"
                                            value={customerName}
                                            onChange={e => setCustomerName(e.target.value)}
                                            readOnly={!nameEditable}
                                            placeholder="Customer Name"
                                            className="w-full bg-background border border-border focus:border-ring focus:ring-1 focus:ring-ring rounded-xl pl-9 pr-3 py-2.5 text-[14px] text-foreground outline-none transition-all placeholder:text-muted-foreground"
                                        />
                                    </div>
                                    <div className="relative">
                                        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                                            <Phone className="h-4 w-4 text-muted-foreground/60" />
                                        </div>
                                        <input
                                            type="tel"
                                            value={customerPhone}
                                            onChange={e => handlePhoneChange(e.target.value)}
                                            placeholder="Contact No."
                                            className="w-full bg-background border border-border focus:border-ring focus:ring-1 focus:ring-ring rounded-xl pl-9 pr-3 py-2.5 text-[14px] text-foreground outline-none transition-all placeholder:text-muted-foreground"
                                        />
                                        {lookupState === 'loading' && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-3 w-3 animate-spin text-muted-foreground" />}
                                    </div>
                                </div>
                            </div>

                            {/* Additional Discount */}
                            <div className="space-y-3">
                                <label className="text-[12px] font-bold text-foreground">Additional Discount</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                                        <Tag size={16} className="text-muted-foreground/60" />
                                    </div>
                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={discountAmount}
                                        onChange={(e) => {
                                            setDiscountType('Amount');
                                            let val = e.target.value;
                                            if (val.startsWith('-')) val = val.substring(1);
                                            setDiscountAmount(val);
                                        }}
                                        placeholder="0.00"
                                        className="w-full bg-background border border-border focus:border-ring focus:ring-1 focus:ring-ring rounded-xl pl-10 pr-3 py-3 text-[15px] font-semibold text-foreground outline-none transition-all placeholder:text-muted-foreground"
                                    />
                                </div>
                            </div>

                            {/* Standard Segmented Payment Method */}
                            <div className="space-y-3 pt-2 border-t border-border/50">
                                <label className="text-[12px] font-bold text-foreground">Payment Method</label>
                                <div className="grid grid-cols-4 gap-2">
                                    {PAYMENT_METHODS.map(method => {
                                        const Icon = method.icon;
                                        const isActive = paymentMethod === method.key;
                                        return (
                                            <button
                                                key={method.key}
                                                onClick={() => {
                                                    setPaymentMethod(method.key as any);
                                                    if (method.key === 'upi') setShowQrModal(true);
                                                }}
                                                className={`flex flex-col items-center justify-center p-3 rounded-xl border transition-colors duration-150 ${isActive
                                                    ? 'bg-muted border-muted-foreground/30 text-foreground shadow-sm'
                                                    : 'bg-background text-muted-foreground border-border hover:bg-muted hover:text-foreground'
                                                    }`}
                                            >
                                                <Icon size={20} className={`mb-1.5 ${isActive ? 'text-foreground' : ''}`} />
                                                <span className="text-[11px] font-semibold tracking-wide">{method.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                        </div>

                        {/* Utilitarian Action Button */}
                        <div className="px-6 pb-6 pt-2">
                            <button
                                onClick={() => { setShowPaymentConfirm(false); handlePlaceOrder(); }}
                                disabled={loading}
                                className="w-full h-[56px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[16px] font-bold transition-colors border-0 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm"
                            >
                                {loading ? (
                                    <Loader2 className="animate-spin h-5 w-5" />
                                ) : (
                                    <>
                                        <CheckCircle size={20} />
                                        <span>Charge ₹{total.toFixed(2)}</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Hold Bill Modal ── */}
            {showHoldModal && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4 transition-all duration-200">
                    <div className="bg-card border border-border/60 w-full max-w-[440px] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                        {/* Header & Title (Minimalist) */}
                        <div className="relative px-6 pt-8 pb-6 border-b border-border/50 text-center bg-muted/10">
                            <button
                                onClick={() => setShowHoldModal(false)}
                                className="absolute right-4 top-4 text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-full transition-colors"
                            >
                                <X size={20} />
                            </button>

                            <p className="text-[11px] font-bold text-muted-foreground tracking-[0.2em] uppercase mb-1 flex items-center justify-center gap-1.5">
                                <PauseCircle size={14} /> Hold Current Bill
                            </p>
                            <h2 className="text-[2.5rem] font-medium tracking-tight text-foreground leading-[1] mt-3 mb-2">
                                {cart.length} Items
                            </h2>
                            <p className="text-[13px] text-muted-foreground font-medium">
                                Suspend this transaction to resume it later
                            </p>
                        </div>

                        {/* Body Forms */}
                        <div className="p-6 space-y-6">
                            <div className="space-y-3">
                                <label className="text-[12px] font-bold text-foreground">Reference Note (Optional)</label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                                        <Tag className="h-4 w-4 text-muted-foreground/60" />
                                    </div>
                                    <input
                                        type="text"
                                        value={holdReference}
                                        onChange={e => setHoldReference(e.target.value)}
                                        placeholder="e.g. Customer Name / Forgot Wallet"
                                        className="w-full bg-background border border-border focus:border-ring focus:ring-1 focus:ring-ring rounded-xl pl-9 pr-3 py-2.5 text-[14px] text-foreground outline-none transition-all placeholder:text-muted-foreground"
                                        autoFocus
                                        onKeyDown={(e) => e.key === 'Enter' && handleHoldBill()}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Footer / Action */}
                        <div className="px-6 pb-6 pt-2">
                            <button
                                onClick={handleHoldBill}
                                className="w-full h-[52px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[15px] font-bold transition-colors shadow-sm flex items-center justify-center gap-2"
                            >
                                <PauseCircle size={18} />
                                <span>Confirm & Hold</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Resume Held Bills Side Drawer ── */}
            <div className={`fixed inset-0 z-[60] flex justify-end text-foreground transition-all duration-300 ${showUnholdModal ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
                <div
                    className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300 ${showUnholdModal ? 'opacity-100' : 'opacity-0'}`}
                    onClick={() => setShowUnholdModal(false)}
                ></div>
                <div className={`relative w-[450px] max-w-full h-full bg-muted/40 backdrop-blur-2xl shadow-[-10px_0_40px_rgba(0,0,0,0.3)] flex flex-col z-10 transition-transform duration-300 ease-out border-l border-border/50 ${showUnholdModal ? 'translate-x-0' : 'translate-x-full'}`}>

                    {/* Header */}
                    <div className="relative px-6 pt-10 pb-6 border-b border-border/50 text-center bg-card/60 shrink-0">
                        <button
                            onClick={() => setShowUnholdModal(false)}
                            className="absolute right-4 top-4 text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-full transition-colors"
                        >
                            <X size={20} />
                        </button>

                        <p className="text-[11px] font-bold text-muted-foreground tracking-[0.2em] uppercase mb-1 flex items-center justify-center gap-1.5">
                            <PlayCircle size={14} /> Unhold Bills
                        </p>
                        <h2 className="text-[2rem] font-medium tracking-tight text-foreground leading-[1] mt-2">
                            Saved Carts
                        </h2>
                    </div>

                    {/* Body (List) */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
                        {heldBills.length === 0 ? (
                            <div className="text-center py-10 text-muted-foreground">No held bills found.</div>
                        ) : (
                            heldBills.map((b) => (
                                <div key={b.id} className="flex flex-col p-4 bg-card border border-border/60 hover:border-border/80 hover:shadow-md transition-all rounded-[14px] shadow-sm gap-4 group">
                                    <div className="flex justify-between items-start">
                                        <div className="space-y-1">
                                            <p className="font-semibold text-sm text-foreground group-hover:text-primary transition-colors">{b.reference}</p>
                                            <p className="text-[11px] text-muted-foreground font-mono">{new Date(b.timestamp).toLocaleString()}</p>
                                        </div>
                                        <Badge variant="outline" className="text-[10px] bg-muted border-border text-muted-foreground font-bold shrink-0">{b.cart.length} Items</Badge>
                                    </div>

                                    <div className="w-full h-px bg-border/50"></div>

                                    <div className="flex items-center justify-between">
                                        <div>
                                            <span className="block text-[9px] uppercase font-bold text-muted-foreground tracking-widest mb-0.5">Total Amount</span>
                                            <span className="text-lg font-black text-primary tracking-tight font-mono leading-none">
                                                ₹{b.cart.reduce((s, i) => s + i.price * i.quantity, 0).toFixed(2)}
                                            </span>
                                        </div>
                                        <div className="flex gap-2">
                                            <Button variant="outline" onClick={() => handleRemoveHeldBill(b.id)} className="h-9 w-9 p-0 rounded-xl border-destructive/20 text-destructive hover:bg-destructive/10 hover:text-destructive bg-background shrink-0">
                                                <Trash2 size={16} />
                                            </Button>
                                            <Button onClick={() => handleRestoreBill(b)} className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-2 shadow-sm">
                                                <PlayCircle size={14} /> Unhold
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* ── Old Bills Side Drawer ── */}
            <div className={`fixed inset-0 z-[60] flex justify-end text-foreground transition-all duration-300 ${showOldBillsModal ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}>
                <div
                    className={`absolute inset-0 bg-black/40 backdrop-blur-[2px] transition-opacity duration-300 ${showOldBillsModal ? 'opacity-100' : 'opacity-0'}`}
                    onClick={() => setShowOldBillsModal(false)}
                ></div>
                <div className={`relative w-[450px] max-w-full h-full bg-muted/40 backdrop-blur-2xl shadow-[-10px_0_40px_rgba(0,0,0,0.3)] flex flex-col z-10 transition-transform duration-300 ease-out border-l border-border/50 ${showOldBillsModal ? 'translate-x-0' : 'translate-x-full'}`}>

                    {/* Header */}
                    <div className="relative px-6 pt-10 pb-6 border-b border-border/50 text-center bg-card/60 shrink-0">
                        <button
                            onClick={() => setShowOldBillsModal(false)}
                            className="absolute right-4 top-4 text-muted-foreground hover:text-foreground hover:bg-muted p-1.5 rounded-full transition-colors"
                        >
                            <X size={20} />
                        </button>

                        <p className="text-[11px] font-bold text-muted-foreground tracking-[0.2em] uppercase mb-1 flex items-center justify-center gap-1.5">
                            <History size={14} /> Recent Orders
                        </p>
                        <h2 className="text-[2rem] font-medium tracking-tight text-foreground leading-[1] mt-2">
                            Activity History
                        </h2>
                    </div>

                    {/* Body (List) */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
                        {oldBillsLoading ? (
                            <div className="flex-1 flex items-center justify-center text-primary py-10">
                                <Loader2 className="animate-spin w-8 h-8" />
                            </div>
                        ) : oldBills.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground py-10 space-y-3">
                                <History size={40} className="opacity-20" />
                                <p>No recent orders found</p>
                            </div>
                        ) : (
                            oldBills.map((order) => (
                                <div key={order.order_no} className="flex flex-col p-4 bg-card border border-border/60 hover:border-border/80 hover:shadow-md transition-all rounded-[14px] shadow-sm gap-4 group">

                                    {/* Order Details & Customer */}
                                    <div className="flex justify-between items-start">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono text-sm font-bold text-foreground group-hover:text-primary transition-colors">{order.order_no}</span>
                                            </div>
                                            <p className="text-[11px] text-muted-foreground font-medium font-mono">{order.created_at}</p>
                                        </div>
                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase border shrink-0 shadow-inner bg-card text-foreground border-border break-keep whitespace-nowrap">
                                            {order.payment_method}
                                        </span>
                                    </div>

                                    <div className="w-full h-px bg-border/50"></div>

                                    <div className="min-w-0">
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center shrink-0 border border-border shadow-inner group-hover:border-border">
                                                <User size={14} className="text-muted-foreground group-hover:text-foreground" />
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="font-semibold text-foreground text-sm truncate">{order.customer_name || 'Walk-in Customer'}</span>
                                                {order.customer_phone && (
                                                    <span className="text-[10px] text-muted-foreground font-mono mt-0.5">{order.customer_phone}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Amount & Actions */}
                                    <div className="flex items-center justify-between mt-1">
                                        <div>
                                            <span className="block text-[9px] uppercase font-bold text-muted-foreground tracking-widest mb-0.5">Total Amount</span>
                                            <span className="text-lg font-black text-primary tracking-tight font-mono leading-none">₹{Number(order.total_amount).toFixed(2)}</span>
                                        </div>
                                        <button
                                            className="flex items-center gap-2 h-9 px-4 rounded-xl bg-muted hover:bg-primary/10 text-muted-foreground hover:text-primary border border-border hover:border-primary/40 font-semibold text-xs transition-all shadow-sm active:scale-95"
                                            onClick={() => {
                                                setShowOldBillsModal(false);
                                                setReceipt(order);
                                            }}
                                        >
                                            <Printer size={14} /> Reprint
                                        </button>
                                    </div>

                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
