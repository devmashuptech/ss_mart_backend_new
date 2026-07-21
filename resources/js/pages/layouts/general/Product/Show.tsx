import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, Heart, Minus, Plus, ShoppingCart, X } from 'lucide-react';
import { cartService } from '@/lib/cart';
import { useCart } from '@/contexts/CartContext';
import axios from 'axios';
import { handleApiError, handleApiResponse } from '@/lib/toast';
import ProductCard from '../components/ProductCard';
import { gaViewItem, gaAddToCart } from '@/lib/ga';
import { effectiveMaxQty, effectiveMinQty, maxQtyReachedMessage } from '@/lib/orderLimits';
import { toast } from 'sonner';

interface Product {
    id: number;
    pname: string;
    sname: string;
    cid: number;
    sid: number;
    psdesc: string;
    pgms: string;
    unit?: string;
    pprice: string;
    sprice: string;
    status: number;
    stock: string;
    pimg: string;
    prel: string | null;
    date: string;
    discount: number;
    featured: number;
    Barcode: string;
    tax_percentage?: number | string;
    is_weight_based?: number | boolean;
    weight_unit?: string;
    price_per_unit?: string | number;
    min_order_qty?: number | string | null;
    max_order_qty?: number | string | null;
}

interface Category {
    id: number;
    catname: string;
}

interface Subcategory {
    id: number;
    name: string;
}

interface GalleryImage {
    id: number;
    product_id: number;
    image_path: string;
    sort_order: number;
    is_primary: boolean;
}

interface ProductFeature {
    id: number;
    product_id: number;
    section: string | null;
    feature_name: string;
    feature_value: string;
    sort_order: number;
}

interface AttributeValue {
    id: number;
    attribute_id: number;
    value: string;
    color_code: string | null;
    attribute: {
        id: number;
        name: string;
        type: string; // 'select' | 'color' | 'text'
    };
}

interface VariantImage {
    id: number;
    variant_id: number;
    url: string;
    sort_order: number;
}

interface Variant {
    id: number;
    product_id: number;
    sku: string | null;
    price: number;
    sale_price: number | null;
    stock: number;
    image: string | null;
    status: number;
    attribute_values: AttributeValue[];
    images: VariantImage[];
}

interface Review {
    id: number;
    rating: number;
    review: string | null;
    verified_purchase: boolean;
    created_at: string;
    user_name: string;
}

interface ReviewSummary {
    total: number;
    avg_rating: number;
}

interface ShowProps {
    product: Product;
    category: Category;
    subcategory: Subcategory;
    relatedProducts: Product[];
    galleryImages: GalleryImage[];
    productFeatures: ProductFeature[];
    variants: Variant[];
    cartCount: number;
    isWishlisted?: boolean;
    reviews?: Review[];
    reviewSummary?: ReviewSummary;
    userReviewed?: boolean;
}

/* ── Specs accordion grouped by section ─────────────────────────── */
function ProductSpecsAccordion({ features }: { features: ProductFeature[] }) {
    // Group features by section (null/empty → 'General')
    const grouped = features.reduce<Record<string, ProductFeature[]>>((acc, f) => {
        const key = f.section?.trim() || 'General';
        if (!acc[key]) acc[key] = [];
        acc[key].push(f);
        return acc;
    }, {});

    const sections = Object.keys(grouped);
    const hasSections = sections.length > 1 || (sections.length === 1 && sections[0] !== 'General');

    // If no meaningful sections, just render a flat table
    if (!hasSections) {
        return (
            <dl className="space-y-2 text-sm">
                {features.map((f) => (
                    <div key={f.id} className="flex justify-between py-1 border-b border-border/50 last:border-0">
                        <dt className="text-muted-foreground font-medium">{f.feature_name}:</dt>
                        <dd className="text-foreground">{f.feature_value}</dd>
                    </div>
                ))}
            </dl>
        );
    }

    // Accordion with each section collapsible
    return (
        <div className="space-y-2 text-sm">
            {sections.map((section) => (
                <SectionAccordion key={section} title={section} rows={grouped[section]} />
            ))}
        </div>
    );
}

function SectionAccordion({ title, rows }: { title: string; rows: ProductFeature[] }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="border border-border/60 rounded-md overflow-hidden">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="w-full flex items-center justify-between px-3 py-2 bg-muted/40 hover:bg-muted/70 transition-colors text-left"
            >
                <span className="font-semibold text-foreground">{title}</span>
                <span className="text-muted-foreground text-xs">{open ? '▲' : '▼'}</span>
            </button>
            {open && (
                <dl className="divide-y divide-border/40 px-3">
                    {rows.map((f) => (
                        <div key={f.id} className="flex justify-between py-1.5">
                            <dt className="text-muted-foreground font-medium">{f.feature_name}:</dt>
                            <dd className="text-foreground text-right ml-4">{f.feature_value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </div>
    );
}

export default function Show({
    product,
    category,
    subcategory,
    relatedProducts,
    galleryImages,
    productFeatures,
    variants = [],
    cartCount,
    isWishlisted = false,
    reviews = [],
    reviewSummary = { total: 0, avg_rating: 0 },
    userReviewed = false,
}: ShowProps) {
    const { settings } = usePage().props as any;
    const minQty = effectiveMinQty(product, settings);
    const maxOrderQty = effectiveMaxQty(product, settings);
    const [quantity, setQuantity] = useState(minQty);
    const [weightInput, setWeightInput] = useState('0.5');
    const [selectedImage, setSelectedImage] = useState(product.pimg);
    const [isAddingToCart, setIsAddingToCart] = useState(false);
    const [addedToCart, setAddedToCart] = useState(false);
    const [showZoom, setShowZoom] = useState(false);
    const [zoomPosition, setZoomPosition] = useState({ x: 0, y: 0 });
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [lightboxIndex, setLightboxIndex] = useState(0);
    const [isInWishlist, setIsInWishlist] = useState(isWishlisted);
    const [isTogglingWishlist, setIsTogglingWishlist] = useState(false);
    // Variant selection state
    const [selectedAttrs, setSelectedAttrs] = useState<Record<number, number>>({});
    const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
    const { updateCartCount, cartProductIds, addCartProductId } = useCart();

    // Review form state
    const [reviewRating, setReviewRating] = useState(5);
    const [reviewText, setReviewText] = useState('');
    const [isSubmittingReview, setIsSubmittingReview] = useState(false);
    const [reviewSubmitted, setReviewSubmitted] = useState(userReviewed);

    useEffect(() => {
        setSelectedImage(product.pimg);
        setQuantity(effectiveMinQty(product, settings));
        setIsInWishlist(isWishlisted);
        setShowZoom(false);
        setLightboxOpen(false);
        setLightboxIndex(0);
        setSelectedAttrs({});
        setSelectedVariant(null);
        setAddedToCart(cartProductIds.has(product.id));

        // GA4 — view_item
        gaViewItem({
            item_id: product.id,
            item_name: product.pname,
            price: parseFloat(product.sprice) || parseFloat(product.pprice) || 0,
            item_category: category?.catname,
        });
    }, [product.id, product.pimg, isWishlisted]);

    // Sync addedToCart when cartProductIds loads after mount
    useEffect(() => {
        if (cartProductIds.has(product.id)) {
            setAddedToCart(true);
        }
    }, [cartProductIds, product.id]);

    // Debug: Log productFeatures
    console.log('Product Features:', productFeatures);

    // Variant images (when a variant with images is selected)
    const variantImages: VariantImage[] | null =
        selectedVariant?.images && selectedVariant.images.length > 0
            ? selectedVariant.images
            : null;

    // All images for lightbox — use variant images when available, else product gallery
    const allImages = variantImages
        ? variantImages.map(img => img.url)
        : [product.pimg, ...galleryImages.map(img => img.image_path)];

    // Parse images (pimg is main, prel contains additional images) - DEPRECATED, using galleryImages now
    const productImages = [product.pimg];
    if (product.prel) {
        try {
            const relImages = JSON.parse(product.prel);
            if (Array.isArray(relImages)) {
                productImages.push(...relImages);
            }
        } catch (e) {
            // If prel is not JSON, treat as single image
            if (product.prel) {
                productImages.push(product.prel);
            }
        }
    }

    const handleIncrement = () => {
        const maxStock = selectedVariant ? selectedVariant.stock : parseInt(product.stock as string);
        const cap = maxOrderQty ? Math.min(maxStock, maxOrderQty) : maxStock;
        if (quantity >= cap) {
            toast.warning(maxQtyReachedMessage(maxOrderQty && quantity >= maxOrderQty ? maxOrderQty : null));
            return;
        }
        setQuantity(prev => prev + 1);
    };

    const handleDecrement = () => {
        if (quantity > minQty) {
            setQuantity(prev => prev - 1);
        }
    };

    const handleAddToCart = async () => {
        // If product has variants, a variant must be selected
        if (variants.length > 0 && !selectedVariant) {
            return;
        }
        setIsAddingToCart(true);
        try {
            const qty = isWeightBased ? parseFloat(weightInput) || 0.5 : Math.max(quantity, minQty);
            const { cartCount, quantity: addedQty } = await cartService.addToCart(product.id, qty, selectedVariant?.id ?? null);
            updateCartCount(cartCount);
            if (!isWeightBased) {
                setQuantity(addedQty);
            }
            setAddedToCart(true);
            addCartProductId(product.id);

            // GA4 — add_to_cart
            gaAddToCart({
                item_id: product.id,
                item_name: product.pname,
                price: selectedVariant
                    ? (selectedVariant.sale_price ?? selectedVariant.price)
                    : (parseFloat(product.sprice) || parseFloat(product.pprice) || 0),
                quantity: addedQty,
                item_category: category?.catname,
            });
        } catch (error) {
            // Error handled by cartService
        } finally {
            setIsAddingToCart(false);
        }
    };

    const handleWishlistToggle = async () => {
        if (isTogglingWishlist) return;

        setIsTogglingWishlist(true);
        try {
            const response = await axios.post('/customer/wishlist/toggle', {
                product_id: product.id,
            });
            handleApiResponse(response.data);
            setIsInWishlist(response.data.wishlisted);
        } catch (error) {
            handleApiError(error);
        } finally {
            setIsTogglingWishlist(false);
        }
    };

    // Build groups of attribute → values from all available variants (for the selector UI)
    const attributeGroups = React.useMemo(() => {
        const map = new Map<number, { attribute: AttributeValue['attribute']; values: AttributeValue[] }>();
        variants.forEach(variant => {
            variant.attribute_values.forEach(av => {
                if (!map.has(av.attribute.id)) {
                    map.set(av.attribute.id, { attribute: av.attribute, values: [] });
                }
                const group = map.get(av.attribute.id)!;
                if (!group.values.some(v => v.id === av.id)) {
                    group.values.push(av);
                }
            });
        });
        return Array.from(map.values());
    }, [variants]);

    const findVariant = (attrs: Record<number, number>): Variant | null => {
        const selectedIds = new Set(Object.values(attrs));
        return variants.find(v => {
            const vids = new Set(v.attribute_values.map(av => av.id));
            if (vids.size !== selectedIds.size) return false;
            for (const id of selectedIds) if (!vids.has(id)) return false;
            return true;
        }) || null;
    };

    const handleSelectAttr = (attributeId: number, valueId: number) => {
        const newAttrs = { ...selectedAttrs, [attributeId]: valueId };
        setSelectedAttrs(newAttrs);
        if (Object.keys(newAttrs).length === attributeGroups.length) {
            const found = findVariant(newAttrs);
            setSelectedVariant(found);
            if (found) {
                if (found.images && found.images.length > 0) {
                    setSelectedImage(found.images[0].url);
                } else if (found.image) {
                    setSelectedImage(found.image);
                }
            } else {
                setSelectedImage(product.pimg);
            }
        } else {
            setSelectedVariant(null);
            setSelectedImage(product.pimg);
        }
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - left) / width) * 100;
        const y = ((e.clientY - top) / height) * 100;
        setZoomPosition({ x, y });
    };

    const handleMouseEnter = () => {
        setShowZoom(true);
    };

    const handleMouseLeave = () => {
        setShowZoom(false);
    };

    const openLightbox = (index: number) => {
        setLightboxIndex(index);
        setLightboxOpen(true);
    };

    const closeLightbox = () => {
        setLightboxOpen(false);
    };

    const nextImage = () => {
        setLightboxIndex((prev) => (prev + 1) % allImages.length);
    };

    const prevImage = () => {
        setLightboxIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowRight') nextImage();
        if (e.key === 'ArrowLeft') prevImage();
        if (e.key === 'Escape') closeLightbox();
    };

    const isWeightBased = !!product.is_weight_based;
    const weightUnit = product.weight_unit || 'kg';
    const pricePerUnit = parseFloat(product.price_per_unit as string) || 0;
    const discountedPrice = isWeightBased ? pricePerUnit : parseFloat(product.sprice);
    const originalPrice = parseFloat(product.pprice);
    const savings = isWeightBased ? 0 : originalPrice - discountedPrice;

    // Variant-aware derived values
    const hasVariants = variants.length > 0;
    const allAttrsSelected = hasVariants && Object.keys(selectedAttrs).length === attributeGroups.length;
    const displayPrice = selectedVariant
        ? (selectedVariant.sale_price ?? selectedVariant.price)
        : discountedPrice;
    const displayOriginalPrice = selectedVariant ? selectedVariant.price : originalPrice;
    const displaySavings = displayOriginalPrice - displayPrice;
    const displayStock = selectedVariant ? selectedVariant.stock : parseInt(product.stock as string);
    const isInStock = isWeightBased
        ? true
        : hasVariants
            ? !allAttrsSelected || (selectedVariant !== null && selectedVariant.stock > 0)
            : parseInt(product.stock as string) > 0;

    return (
        <>
            <Head title={product.pname} />

            <div className="min-h-screen flex flex-col bg-background" key={product.id}>
                <Header cartCount={cartCount} />

                <main className="flex-grow">
                    {/* Breadcrumb */}
                    <div className="bg-card border-b">
                        <div className="container mx-auto px-4 py-3">
                            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                                <Link href="/" className="hover:text-primary">
                                    Home
                                </Link>
                                <ChevronRight className="h-4 w-4" />
                                <Link href={`/category/${category?.id}`} className="hover:text-primary">
                                    {category?.catname}
                                </Link>
                                <ChevronRight className="h-4 w-4" />
                                <Link href={`/category/${category?.id}/subcategory/${subcategory?.id}`} className="hover:text-primary">
                                    {subcategory?.name}
                                </Link>
                                <ChevronRight className="h-4 w-4" />
                                <span className="text-foreground font-medium">{product.sname}</span>
                            </div>
                        </div>
                    </div>

                    {/* Product Details */}
                    <div className="container mx-auto px-4 py-8">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 bg-card rounded-lg shadow-sm p-6">
                            {/* Product Images */}
                            <div className="space-y-4">
                                {/* Main Image */}
                                <div
                                    className="relative aspect-square rounded-lg overflow-hidden bg-muted cursor-pointer"
                                    onClick={() => openLightbox(Math.max(0, allImages.indexOf(selectedImage)))}
                                    onMouseMove={handleMouseMove}
                                    onMouseEnter={handleMouseEnter}
                                    onMouseLeave={handleMouseLeave}
                                >
                                    <img
                                        src={selectedImage}
                                        alt={product.pname}
                                        className="w-full h-full object-contain"
                                    />
                                    {product.discount > 0 && (
                                        <Badge className="absolute top-4 left-4 bg-red-500 text-white pointer-events-none">
                                            {product.discount}% OFF
                                        </Badge>
                                    )}
                                    {!isInStock && (
                                        <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center pointer-events-none">
                                            <Badge className="bg-red-600 text-white text-lg px-6 py-2">
                                                Out of Stock
                                            </Badge>
                                        </div>
                                    )}

                                    {/* Zoom Preview */}
                                    {showZoom && isInStock && (
                                        <div
                                            className="absolute inset-0 pointer-events-none"
                                            style={{
                                                backgroundImage: `url(${selectedImage})`,
                                                backgroundPosition: `${zoomPosition.x}% ${zoomPosition.y}%`,
                                                backgroundSize: '200%',
                                                backgroundRepeat: 'no-repeat',
                                                opacity: 0.95,
                                            }}
                                        />
                                    )}
                                </div>

                                {/* Variant Image Thumbnails */}
                                {variantImages && variantImages.length > 0 && (
                                    <div>
                                        <h3 className="text-sm font-semibold text-muted-foreground mb-2">Variant Images</h3>
                                        <div className="grid grid-cols-4 gap-2">
                                            {variantImages.map((image, index) => (
                                                <button
                                                    key={image.id}
                                                    onClick={() => setSelectedImage(image.url)}
                                                    className={`aspect-square rounded-lg overflow-hidden border-2 transition-all hover:shadow-md ${selectedImage === image.url ? 'border-primary' : 'border-border hover:border-primary'}`}
                                                >
                                                    <img
                                                        src={image.url}
                                                        alt={`${product.pname} variant ${index + 1}`}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Gallery Image Thumbnails — shown when no variant with images is selected */}
                                {!variantImages && galleryImages.length > 0 && (
                                    <div>
                                        <h3 className="text-sm font-semibold text-muted-foreground mb-2">Gallery Images</h3>
                                        <div className="grid grid-cols-4 gap-2">
                                            {galleryImages.map((image, index) => (
                                                <button
                                                    key={image.id}
                                                    onClick={() => setSelectedImage(image.image_path)}
                                                    className={`aspect-square rounded-lg overflow-hidden border-2 transition-all hover:shadow-md ${selectedImage === image.image_path ? 'border-primary' : 'border-border hover:border-primary'}`}
                                                >
                                                    <img
                                                        src={image.image_path}
                                                        alt={`${product.pname} gallery ${index + 1}`}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Old Image Thumbnails - DEPRECATED */}
                                {productImages.length > 1 && galleryImages.length === 0 && (
                                    <div className="grid grid-cols-4 gap-2">
                                        {productImages.map((image, index) => (
                                            <button
                                                key={index}
                                                onClick={() => setSelectedImage(image)}
                                                className={`aspect-square rounded-lg overflow-hidden border-2 transition-all ${selectedImage === image
                                                    ? 'border-primary'
                                                    : 'border-border hover:border-border/70'
                                                    }`}
                                            >
                                                <img
                                                    src={image}
                                                    alt={`${product.pname} ${index + 1}`}
                                                    className="w-full h-full object-cover"
                                                />
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Product Info */}
                            <div className="space-y-6">
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <h1 className="text-3xl font-bold text-foreground mb-2">
                                            {product.pname}
                                        </h1>
                                        <p className="text-lg text-muted-foreground">{product.sname}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={handleWishlistToggle}
                                        aria-label={isInWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
                                        className={`mt-1 rounded-full p-2 border transition ${isInWishlist
                                            ? 'border-red-200 bg-red-50 text-red-600'
                                            : 'border-gray-200 text-muted-foreground hover:text-red-500'
                                            } ${isTogglingWishlist ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    >
                                        <Heart className={`h-5 w-5 ${isInWishlist ? 'fill-current' : ''}`} />
                                    </button>
                                </div>

                                {/* Price */}
                                <div className="border-t border-b py-4">
                                    <div className="flex items-baseline space-x-3">
                                        {isWeightBased ? (
                                            <>
                                                <span className="text-4xl font-bold text-price-text">
                                                    ₹{pricePerUnit.toFixed(2)}
                                                </span>
                                                <span className="text-lg text-muted-foreground">
                                                    / {weightUnit}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <span className="text-4xl font-bold text-price-text">
                                                    ₹{displayPrice.toFixed(2)}
                                                </span>
                                                {displaySavings > 0 && (
                                                    <>
                                                        <span className="text-xl text-muted-foreground line-through">
                                                            ₹{displayOriginalPrice.toFixed(2)}
                                                        </span>
                                                        <span className="text-lg text-price-text font-semibold">
                                                            Save ₹{displaySavings.toFixed(2)}
                                                        </span>
                                                    </>
                                                )}
                                            </>
                                        )}
                                    </div>
                                    {!isWeightBased && (
                                        <p className="text-sm text-muted-foreground mt-2">
                                            Price per {product.pgms}{product.unit ? ` ${product.unit}` : ''}
                                        </p>
                                    )}
                                    {Number(product.tax_percentage) > 0 && (() => {
                                        const rate = Number(product.tax_percentage);
                                        const gst = displayPrice * rate / (100 + rate);
                                        return (
                                            <p className="text-sm text-muted-foreground mt-1">
                                                Inclusive of {rate}% GST
                                                <span className="ml-1 text-xs">(GST: ₹{gst.toFixed(2)})</span>
                                            </p>
                                        );
                                    })()}
                                </div>

                                {/* Stock Status */}
                                <div>
                                    {isInStock ? (
                                        <Badge className="bg-green-500/20 text-green-500">
                                            In Stock
                                        </Badge>
                                    ) : hasVariants && !allAttrsSelected ? (
                                        <Badge className="bg-muted text-muted-foreground">
                                            Select options to check availability
                                        </Badge>
                                    ) : (
                                        <Badge className="bg-red-100 text-red-800">
                                            Out of Stock
                                        </Badge>
                                    )}
                                </div>

                                {/* Description */}
                                <div>
                                    <h2 className="text-xl font-semibold mb-2">Description</h2>
                                    <p className="text-muted-foreground whitespace-pre-line">
                                        {product.psdesc}
                                    </p>
                                </div>

                                {/* Variant Selector */}
                                {attributeGroups.length > 0 && (
                                    <div className="space-y-4 border-t pt-4">
                                        {attributeGroups.map(group => (
                                            <div key={group.attribute.id}>
                                                <label className="block text-sm font-medium text-foreground mb-2">
                                                    {group.attribute.name}
                                                    {selectedAttrs[group.attribute.id] !== undefined && (
                                                        <span className="ml-2 text-muted-foreground font-normal">
                                                            — {group.values.find(v => v.id === selectedAttrs[group.attribute.id])?.value}
                                                        </span>
                                                    )}
                                                </label>
                                                <div className="flex flex-wrap gap-2">
                                                    {group.values.map(value => {
                                                        const isSelected = selectedAttrs[group.attribute.id] === value.id;
                                                        if (group.attribute.type === 'color' && value.color_code) {
                                                            return (
                                                                <button
                                                                    key={value.id}
                                                                    type="button"
                                                                    title={value.value}
                                                                    onClick={() => handleSelectAttr(group.attribute.id, value.id)}
                                                                    className={`w-9 h-9 rounded-full border-2 transition-all ${isSelected ? 'border-primary scale-110 shadow-md ring-2 ring-primary ring-offset-1' : 'border-border hover:border-primary/70'}`}
                                                                    style={{ backgroundColor: value.color_code }}
                                                                />
                                                            );
                                                        }
                                                        return (
                                                            <button
                                                                key={value.id}
                                                                type="button"
                                                                onClick={() => handleSelectAttr(group.attribute.id, value.id)}
                                                                className={`px-4 py-1.5 text-sm rounded-full border transition-all ${isSelected ? 'border-primary bg-primary text-primary-foreground font-medium' : 'border-border hover:border-primary/50 text-foreground'}`}
                                                            >
                                                                {value.value}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                        {hasVariants && allAttrsSelected && !selectedVariant && (
                                            <p className="text-sm text-red-500 font-medium">This combination is not available.</p>
                                        )}
                                        {selectedVariant?.sku && (
                                            <p className="text-xs text-muted-foreground">SKU: {selectedVariant.sku}</p>
                                        )}
                                    </div>
                                )}

                                {/* Quantity Selector & Add to Cart */}
                                <div className="space-y-4">
                                    {/* Quantity selector — only shown when in stock */}
                                    {isInStock && (
                                        isWeightBased ? (
                                            <div>
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    Quantity ({weightUnit})
                                                </label>
                                                <div className="flex items-center gap-3">
                                                    <input
                                                        type="number"
                                                        min="0.1"
                                                        step="0.1"
                                                        value={weightInput}
                                                        onChange={e => setWeightInput(e.target.value)}
                                                        className="w-28 border border-border rounded-lg px-3 py-2 text-center font-semibold text-lg focus:outline-none focus:ring-2 focus:ring-primary"
                                                    />
                                                    <span className="text-base font-medium text-muted-foreground">{weightUnit}</span>
                                                    <span className="text-primary font-bold text-lg ml-auto">
                                                        = ₹{(pricePerUnit * (parseFloat(weightInput) || 0)).toFixed(2)}
                                                    </span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div>
                                                <label className="block text-sm font-medium text-muted-foreground mb-2">
                                                    Quantity{minQty > 1 ? ` (min ${minQty})` : ''}
                                                </label>
                                                <div className="flex items-center space-x-4">
                                                    <div className="flex items-center border border-border rounded-lg overflow-hidden">
                                                        <button
                                                            type="button"
                                                            onClick={handleDecrement}
                                                            disabled={quantity <= minQty}
                                                            className="px-4 py-2 hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                        >
                                                            <Minus className="h-4 w-4" />
                                                        </button>
                                                        <span className="px-6 py-2 font-semibold min-w-[60px] text-center border-x border-border">
                                                            {quantity}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={handleIncrement}
                                                            className="px-4 py-2 hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                        >
                                                            <Plus className="h-4 w-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                                <p className="text-xs text-muted-foreground mt-2">
                                                    Minimum quantity: {minQty}
                                                    {maxOrderQty != null && (
                                                        <> · Maximum quantity: {maxOrderQty}</>
                                                    )}
                                                </p>
                                                {maxOrderQty != null && quantity >= maxOrderQty && (
                                                    <p className="text-xs text-amber-600 mt-1 font-medium">
                                                        Maximum quantity of {maxOrderQty} reached
                                                    </p>
                                                )}
                                            </div>
                                        )
                                    )}

                                    {/* Add to Cart / Buy Now button */}
                                    {(!isWeightBased || isInStock) && (
                                        addedToCart ? (
                                            <Button
                                                onClick={() => router.visit('/cart')}
                                                className="w-full bg-green-600 hover:bg-green-700 text-white text-lg py-6"
                                            >
                                                <ShoppingCart className="mr-2 h-5 w-5" />
                                                Buy Now
                                            </Button>
                                        ) : (
                                            <Button
                                                onClick={handleAddToCart}
                                                disabled={
                                                    isAddingToCart
                                                    || (isWeightBased && !parseFloat(weightInput))
                                                    || (!isWeightBased && !isInStock)
                                                    || (hasVariants && !selectedVariant)
                                                }
                                                className="w-full bg-primary hover:bg-primary/90 text-white text-lg py-6 disabled:opacity-50"
                                            >
                                                <ShoppingCart className="mr-2 h-5 w-5" />
                                                {isAddingToCart
                                                    ? 'Adding...'
                                                    : hasVariants && !allAttrsSelected
                                                        ? 'Select options first'
                                                        : hasVariants && allAttrsSelected && !selectedVariant
                                                            ? 'Combination not available'
                                                            : hasVariants && selectedVariant && selectedVariant.stock === 0
                                                                ? 'Out of Stock'
                                                                : isWeightBased
                                                                    ? `Add to Cart — ₹${(pricePerUnit * (parseFloat(weightInput) || 0)).toFixed(2)}`
                                                                    : `Add to Cart - ₹${(displayPrice * quantity).toFixed(2)}`
                                                }
                                            </Button>
                                        )
                                    )}
                                </div>

                                {/* Product Details */}
                                <div className="border-t pt-4">
                                    <h3 className="font-semibold mb-3">Product Details</h3>
                                    <dl className="space-y-2 text-sm">
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">Category:</dt>
                                            <dd className="font-medium">{category?.catname}</dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">Subcategory:</dt>
                                            <dd className="font-medium">{subcategory?.name}</dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">Weight/Size:</dt>
                                            <dd className="font-medium">{product.pgms}{product.unit ? ` ${product.unit}` : ''}</dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-muted-foreground">Barcode:</dt>
                                            <dd className="font-medium">{product.Barcode}</dd>
                                        </div>
                                    </dl>
                                </div>

                                {/* Product Features/Specifications */}
                                {productFeatures && productFeatures.length > 0 && (
                                    <div className="border-t pt-4">
                                        <h3 className="font-semibold mb-3">Product Specifications</h3>
                                        <ProductSpecsAccordion features={productFeatures} />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Customer Reviews */}
                        <div className="mt-12">
                            <div className="flex items-center justify-between mb-6">
                                <h2 className="text-2xl font-bold">Customer Reviews</h2>
                                {reviewSummary.total > 0 && (
                                    <div className="flex items-center gap-2">
                                        <span className="text-3xl font-bold text-foreground">{reviewSummary.avg_rating.toFixed(1)}</span>
                                        <div>
                                            <div className="flex text-amber-400">
                                                {[1, 2, 3, 4, 5].map(s => (
                                                    <span key={s} className={s <= Math.round(reviewSummary.avg_rating) ? 'text-amber-400' : 'text-muted'}>★</span>
                                                ))}
                                            </div>
                                            <p className="text-xs text-muted-foreground">{reviewSummary.total} review{reviewSummary.total !== 1 ? 's' : ''}</p>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Submit review form */}
                            {!reviewSubmitted ? (
                                <div className="bg-card border rounded-lg p-6 mb-6">
                                    <h3 className="font-semibold text-foreground mb-4">Write a Review</h3>
                                    <div className="mb-3">
                                        <label className="block text-sm font-medium text-muted-foreground mb-1">Rating</label>
                                        <div className="flex gap-1">
                                            {[1, 2, 3, 4, 5].map(star => (
                                                <button
                                                    key={star}
                                                    type="button"
                                                    onClick={() => setReviewRating(star)}
                                                    className={`text-2xl ${star <= reviewRating ? 'text-amber-400' : 'text-muted-foreground'} hover:text-amber-400 transition-colors`}
                                                >★</button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="mb-4">
                                        <label className="block text-sm font-medium text-muted-foreground mb-1">Review (Optional)</label>
                                        <textarea
                                            value={reviewText}
                                            onChange={e => setReviewText(e.target.value)}
                                            rows={3}
                                            maxLength={1000}
                                            className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:ring-2 focus:ring-ring focus:border-primary"
                                            placeholder="Share your experience with this product..."
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        disabled={isSubmittingReview}
                                        onClick={async () => {
                                            setIsSubmittingReview(true);
                                            try {
                                                await axios.post(`/products/${product.id}/reviews`, {
                                                    rating: reviewRating,
                                                    review: reviewText,
                                                });
                                                setReviewSubmitted(true);
                                                handleApiResponse({ type: 'success', message: 'Review submitted! It will appear after approval.' });
                                            } catch (err: any) {
                                                handleApiError(err);
                                            } finally {
                                                setIsSubmittingReview(false);
                                            }
                                        }}
                                        className="px-5 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-60"
                                    >
                                        {isSubmittingReview ? 'Submitting...' : 'Submit Review'}
                                    </button>
                                </div>
                            ) : (
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 text-sm text-green-700">
                                    ✓ You have reviewed this product. Thank you!
                                </div>
                            )}

                            {/* Review list */}
                            {reviews.length === 0 ? (
                                <p className="text-muted-foreground text-sm">No approved reviews yet. Be the first!</p>
                            ) : (
                                <div className="space-y-4">
                                    {reviews.map(rev => (
                                        <div key={rev.id} className="border-b border-border pb-4 last:border-0">
                                            <div className="flex items-center justify-between mb-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium text-sm text-foreground">{rev.user_name}</span>
                                                    {rev.verified_purchase && (
                                                        <span className="text-xs text-primary bg-primary/10 px-1.5 py-0.5 rounded font-medium">Verified Purchase</span>
                                                    )}
                                                </div>
                                                <span className="text-xs text-muted-foreground">{new Date(rev.created_at).toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' })}</span>
                                            </div>
                                            <div className="flex text-amber-400 text-sm mb-1">
                                                {[1, 2, 3, 4, 5].map(s => (
                                                    <span key={s} className={s <= rev.rating ? 'text-amber-400' : 'text-muted-foreground'}>★</span>
                                                ))}
                                            </div>
                                            {rev.review && <p className="text-sm text-muted-foreground">{rev.review}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Related Products */}
                        {relatedProducts.length > 0 && (
                            <div className="mt-12">
                                <h2 className="text-2xl font-bold mb-6">Related Products</h2>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                                    {relatedProducts.slice(0, 6).map((relProduct) => (
                                        <ProductCard
                                            key={relProduct.id}
                                            product={relProduct}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </main>

                <Footer />
            </div>

            {/* Lightbox Modal */}
            {lightboxOpen && (
                <div
                    className="fixed inset-0 z-50 bg-black bg-opacity-95 flex items-center justify-center"
                    onClick={closeLightbox}
                    onKeyDown={handleKeyDown}
                    tabIndex={0}
                >
                    {/* Close Button */}
                    <button
                        onClick={closeLightbox}
                        className="absolute top-4 right-4 text-white hover:text-gray-300 transition-colors z-10"
                        aria-label="Close lightbox"
                    >
                        <X className="h-8 w-8" />
                    </button>

                    {/* Previous Button */}
                    {allImages.length > 1 && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                prevImage();
                            }}
                            className="absolute left-4 text-white hover:text-gray-300 transition-colors z-10"
                            aria-label="Previous image"
                        >
                            <ChevronLeft className="h-12 w-12" />
                        </button>
                    )}

                    {/* Image */}
                    <div
                        className="max-w-7xl max-h-[90vh] flex items-center justify-center px-16"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <img
                            src={allImages[lightboxIndex]}
                            alt={`${product.pname} - Image ${lightboxIndex + 1}`}
                            className="max-w-full max-h-[90vh] object-contain"
                        />
                    </div>

                    {/* Next Button */}
                    {allImages.length > 1 && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                nextImage();
                            }}
                            className="absolute right-4 text-white hover:text-gray-300 transition-colors z-10"
                            aria-label="Next image"
                        >
                            <ChevronRight className="h-12 w-12" />
                        </button>
                    )}

                    {/* Image Counter */}
                    <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 text-white text-sm bg-black bg-opacity-50 px-4 py-2 rounded-full">
                        {lightboxIndex + 1} / {allImages.length}
                    </div>
                </div>
            )}
        </>
    );
}
