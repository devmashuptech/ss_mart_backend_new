import { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import axios from 'axios';
import { Loader2, MapPin, Truck } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

interface LocationItem {
    id: number;
    label: string;
    courier_name: string | null;
}

interface AvailableLocations {
    delivery_mode: 'pincode' | 'state';
    locations: {
        pincodes?: { id: number; pincode: string; area_name: string; courier_name: string | null }[];
        states?: { id: number; state_name: string; courier_name: string | null }[];
    };
}

interface ExistingRestrictions {
    has_restrictions: boolean;
    restriction_type: 'allow' | 'deny' | null;
    restrictions: {
        pincodes: { id: number }[];
        states: { id: number }[];
    };
}

export interface ProductDeliveryRestrictionsPanelRef {
    save: (productId: number) => Promise<void>;
}

interface ProductDeliveryRestrictionsPanelProps {
    productId?: number | null;
    disabled?: boolean;
}

const ProductDeliveryRestrictionsPanel = forwardRef<
    ProductDeliveryRestrictionsPanelRef,
    ProductDeliveryRestrictionsPanelProps
>(({ productId, disabled = false }, ref) => {
    const [loadingLocations, setLoadingLocations] = useState(false);
    const [loadingExisting, setLoadingExisting] = useState(false);
    const [hasRestrictions, setHasRestrictions] = useState(false);
    const [restrictionType, setRestrictionType] = useState<'allow' | 'deny'>('allow');
    const [selectedIds, setSelectedIds] = useState<number[]>([]);
    const [availableLocations, setAvailableLocations] = useState<LocationItem[]>([]);
    const [deliveryMode, setDeliveryMode] = useState<'pincode' | 'state'>('pincode');

    // Load available delivery locations
    useEffect(() => {
        setLoadingLocations(true);
        axios
            .get('/admin/products/delivery-locations')
            .then((res) => {
                if (res.data.success) {
                    const data: AvailableLocations = res.data.data;
                    setDeliveryMode(data.delivery_mode);
                    if (data.delivery_mode === 'pincode' && data.locations.pincodes) {
                        setAvailableLocations(
                            data.locations.pincodes.map((p) => ({
                                id: p.id,
                                label: `${p.pincode} — ${p.area_name}`,
                                courier_name: p.courier_name,
                            }))
                        );
                    } else if (data.locations.states) {
                        setAvailableLocations(
                            data.locations.states.map((s) => ({
                                id: s.id,
                                label: s.state_name,
                                courier_name: s.courier_name,
                            }))
                        );
                    }
                }
            })
            .catch(() => { }) // non-critical
            .finally(() => setLoadingLocations(false));
    }, []);

    // Load existing restrictions if editing
    useEffect(() => {
        if (!productId) return;
        setLoadingExisting(true);
        axios
            .get(`/admin/products/${productId}/delivery-restrictions`)
            .then((res) => {
                if (res.data.success) {
                    const data: ExistingRestrictions = res.data.data;
                    setHasRestrictions(data.has_restrictions);
                    if (data.restriction_type) setRestrictionType(data.restriction_type);
                    const ids = [
                        ...data.restrictions.pincodes.map((p) => p.id),
                        ...data.restrictions.states.map((s) => s.id),
                    ];
                    setSelectedIds(ids);
                }
            })
            .catch(() => { })
            .finally(() => setLoadingExisting(false));
    }, [productId]);

    // Expose save() via ref
    useImperativeHandle(ref, () => ({
        save: async (pid: number) => {
            await axios.put(`/admin/products/${pid}/delivery-restrictions`, {
                has_restrictions: hasRestrictions,
                restriction_type: hasRestrictions ? restrictionType : 'allow',
                pincodes: deliveryMode === 'pincode' ? selectedIds : [],
                states: deliveryMode === 'state' ? selectedIds : [],
            });
        },
    }));

    const toggleLocation = (id: number) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
    };

    const selectAll = () => setSelectedIds(availableLocations.map((l) => l.id));
    const clearAll = () => setSelectedIds([]);

    if (loadingLocations || loadingExisting) {
        return (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading delivery options...
            </div>
        );
    }

    if (availableLocations.length === 0) {
        return (
            <p className="text-xs text-muted-foreground py-2">
                No active delivery {deliveryMode === 'pincode' ? 'pincodes' : 'states'} configured.
                Add them first in the Delivery settings.
            </p>
        );
    }

    return (
        <div className="space-y-4">
            {/* Toggle */}
            <label
                className="flex items-center gap-3 cursor-pointer select-none w-fit"
            >
                <div
                    onClick={() => {
                        if (!disabled) {
                            setHasRestrictions((prev) => !prev);
                            if (!hasRestrictions) setSelectedIds([]);
                        }
                    }}
                    className={`relative w-10 h-5.5 rounded-full transition-colors ${hasRestrictions ? 'bg-primary' : 'bg-muted-foreground/30'
                        } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                >
                    <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${hasRestrictions ? 'translate-x-4.5' : ''
                            }`}
                    />
                </div>
                <span className="text-sm font-medium">Restrict delivery to specific locations</span>
            </label>

            {hasRestrictions && (
                <>
                    {/* Restriction type */}
                    <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Restriction type</Label>
                        <div className="flex gap-4">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="radio"
                                    name="restriction_type"
                                    value="allow"
                                    checked={restrictionType === 'allow'}
                                    onChange={() => setRestrictionType('allow')}
                                    disabled={disabled}
                                    className="accent-primary"
                                />
                                <span className="text-sm text-green-700 font-medium">
                                    Allow only selected
                                </span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="radio"
                                    name="restriction_type"
                                    value="deny"
                                    checked={restrictionType === 'deny'}
                                    onChange={() => setRestrictionType('deny')}
                                    disabled={disabled}
                                    className="accent-primary"
                                />
                                <span className="text-sm text-red-700 font-medium">
                                    Block selected
                                </span>
                            </label>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {restrictionType === 'allow'
                                ? 'Product will only be deliverable to the selected locations.'
                                : 'Product will be blocked for the selected locations.'}
                        </p>
                    </div>

                    {/* Location multi-select */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs text-muted-foreground flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {deliveryMode === 'pincode' ? 'Pincodes' : 'States'}
                                <Badge variant="secondary" className="ml-1 text-xs h-4 px-1">
                                    {selectedIds.length}/{availableLocations.length}
                                </Badge>
                            </Label>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={selectAll}
                                    disabled={disabled}
                                    className="text-xs text-primary hover:underline disabled:opacity-50"
                                >
                                    All
                                </button>
                                <button
                                    type="button"
                                    onClick={clearAll}
                                    disabled={disabled}
                                    className="text-xs text-muted-foreground hover:underline disabled:opacity-50"
                                >
                                    Clear
                                </button>
                            </div>
                        </div>

                        <div className="border rounded-lg max-h-48 overflow-y-auto divide-y">
                            {availableLocations.map((loc) => (
                                <label
                                    key={loc.id}
                                    className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/40 transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : ''
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={selectedIds.includes(loc.id)}
                                        onChange={() => !disabled && toggleLocation(loc.id)}
                                        disabled={disabled}
                                        className="accent-primary h-4 w-4 rounded"
                                    />
                                    <span className="text-sm flex-1 min-w-0 truncate">{loc.label}</span>
                                    {loc.courier_name && (
                                        <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                                            <Truck className="h-3 w-3" />
                                            {loc.courier_name}
                                        </span>
                                    )}
                                </label>
                            ))}
                        </div>
                    </div>
                </>
            )}
        </div>
    );
});

ProductDeliveryRestrictionsPanel.displayName = 'ProductDeliveryRestrictionsPanel';

export default ProductDeliveryRestrictionsPanel;
