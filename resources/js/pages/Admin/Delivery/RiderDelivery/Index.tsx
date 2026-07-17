import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Truck, ToggleLeft, ToggleRight, MapPin, Scale, Info, Banknote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useEffect, useState } from 'react';
import axios from 'axios';
import type { BreadcrumbItem } from '@/types';

interface ServiceablePincode {
    id: number;
    pincode: string;
    area_name: string;
    delivery_charge: number;
    is_rider_zone: boolean;
}

interface ServiceableState {
    id: number;
    state_name: string;
    delivery_charge: number;
    rider_coverage: 'none' | 'full' | 'partial';
}

interface WeightRate {
    id: number;
    state_name: string;
    rate_per_kg: number;
    is_rider_zone: boolean;
}

interface RiderZonePincode {
    id: number;
    pincode: string;
    state_name: string | null;
    area_name: string | null;
}

interface RiderDeliveryProps {
    delivery_mode: string;
    custom_delivery_charge_mode: boolean;
    delivery_fee_per_km: number;
    delivery_partner_fee_percent: number;
    rider_zone_method: string;
    rider_zone_radius_km: number;
    serviceable_pincodes: ServiceablePincode[];
    serviceable_states: ServiceableState[];
    weight_rates: WeightRate[];
    rider_zone_pincodes: RiderZonePincode[];
    stats: Record<string, number>;
    delivery_tip_settings: {
        enabled: boolean;
        presets: number[];
        min: number;
        max: number;
    };
    delivery_dispatch_settings?: {
        enable_addon_batch: boolean;
        batch_max_detour_km: number;
        batch_max_address_distance_km: number;
        max_orders_per_rider: number;
        enable_cannot_complete_delivery: boolean;
    };
    rider_weekly_incentive_settings: {
        enabled: boolean;
        rating_bonus_enabled: boolean;
        tiers: { deliveries: number; base_bonus: number; rating_extra: number; bonus?: number }[];
        min_rating: number;
        min_ratings: number;
    };
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Rider Delivery', href: '/admin/rider-delivery' },
];

export default function RiderDeliveryIndex({
    delivery_mode,
    custom_delivery_charge_mode,
    delivery_fee_per_km,
    delivery_partner_fee_percent,
    rider_zone_method,
    rider_zone_radius_km,
    serviceable_pincodes,
    serviceable_states,
    weight_rates,
    rider_zone_pincodes,
    stats,
    delivery_tip_settings,
    delivery_dispatch_settings,
    rider_weekly_incentive_settings,
}: RiderDeliveryProps) {
    const [customOn, setCustomOn] = useState(custom_delivery_charge_mode);
    const [togglingCustom, setTogglingCustom] = useState(false);
    const [perKm, setPerKm] = useState(String(delivery_fee_per_km ?? 0));
    const [partnerPct, setPartnerPct] = useState(String(delivery_partner_fee_percent ?? 100));
    const [tipsEnabled, setTipsEnabled] = useState(delivery_tip_settings?.enabled ?? true);
    const [tipPresets, setTipPresets] = useState((delivery_tip_settings?.presets ?? [20, 50, 100]).join(','));
    const [tipMin, setTipMin] = useState(String(delivery_tip_settings?.min ?? 10));
    const [tipMax, setTipMax] = useState(String(delivery_tip_settings?.max ?? 500));
    const [savingTips, setSavingTips] = useState(false);
    const [addonBatchEnabled, setAddonBatchEnabled] = useState(
        delivery_dispatch_settings?.enable_addon_batch ?? true,
    );
    const [batchMaxDetourKm, setBatchMaxDetourKm] = useState(
        String(delivery_dispatch_settings?.batch_max_detour_km ?? 2),
    );
    const [batchMaxAddressKm, setBatchMaxAddressKm] = useState(
        String(delivery_dispatch_settings?.batch_max_address_distance_km ?? 3),
    );
    const [maxOrdersPerRider, setMaxOrdersPerRider] = useState(
        String(delivery_dispatch_settings?.max_orders_per_rider ?? 2),
    );
    const [cannotCompleteEnabled, setCannotCompleteEnabled] = useState(
        delivery_dispatch_settings?.enable_cannot_complete_delivery ?? true,
    );
    const [savingBatchSettings, setSavingBatchSettings] = useState(false);
    const [savingCannotCompleteSettings, setSavingCannotCompleteSettings] = useState(false);
    const [incentiveEnabled, setIncentiveEnabled] = useState(rider_weekly_incentive_settings?.enabled ?? false);
    const [ratingBonusEnabled, setRatingBonusEnabled] = useState(
        rider_weekly_incentive_settings?.rating_bonus_enabled ?? true,
    );
    const defaultTiers = rider_weekly_incentive_settings?.tiers ?? [
        { deliveries: 20, base_bonus: 100, rating_extra: 50 },
        { deliveries: 30, base_bonus: 200, rating_extra: 100 },
    ];
    const [incentiveTierRows, setIncentiveTierRows] = useState(
        defaultTiers.map((tier) => ({
            deliveries: String(tier.deliveries),
            base_bonus: String(tier.base_bonus ?? tier.bonus ?? 0),
            rating_extra: String(tier.rating_extra ?? 0),
        })),
    );
    const [incentiveMinRating, setIncentiveMinRating] = useState(
        String(rider_weekly_incentive_settings?.min_rating ?? 4.5),
    );
    const [incentiveMinRatings, setIncentiveMinRatings] = useState(
        String(rider_weekly_incentive_settings?.min_ratings ?? 10),
    );
    const [savingIncentive, setSavingIncentive] = useState(false);
    const [savingPerKm, setSavingPerKm] = useState(false);
    const [savingPartner, setSavingPartner] = useState(false);
    const [zoneMethod, setZoneMethod] = useState(rider_zone_method || 'radius');
    const [radiusKm, setRadiusKm] = useState(String(rider_zone_radius_km ?? 10));
    const [savingMethod, setSavingMethod] = useState(false);
    const [savingRadius, setSavingRadius] = useState(false);
    const [savingZones, setSavingZones] = useState(false);

    const [pincodeZones, setPincodeZones] = useState(serviceable_pincodes);
    const [stateZones, setStateZones] = useState(serviceable_states);
    const [weightZones, setWeightZones] = useState(weight_rates);
    const [overlayPincodes, setOverlayPincodes] = useState(rider_zone_pincodes);
    const [newPincode, setNewPincode] = useState('');
    const [newPinState, setNewPinState] = useState('');
    const [expandedState, setExpandedState] = useState<string | null>(null);
    const [partialPincodes, setPartialPincodes] = useState<RiderZonePincode[]>([]);
    const [partialPinInput, setPartialPinInput] = useState('');

    useEffect(() => { setCustomOn(custom_delivery_charge_mode); }, [custom_delivery_charge_mode]);
    useEffect(() => { setPincodeZones(serviceable_pincodes); }, [serviceable_pincodes]);
    useEffect(() => { setStateZones(serviceable_states); }, [serviceable_states]);
    useEffect(() => { setWeightZones(weight_rates); }, [weight_rates]);
    useEffect(() => { setOverlayPincodes(rider_zone_pincodes); }, [rider_zone_pincodes]);
    useEffect(() => { setZoneMethod(rider_zone_method || 'radius'); }, [rider_zone_method]);
    useEffect(() => {
        const settings = rider_weekly_incentive_settings;
        if (!settings) return;
        setIncentiveEnabled(settings.enabled ?? false);
        setRatingBonusEnabled(settings.rating_bonus_enabled ?? true);
        setIncentiveTierRows(
            (settings.tiers ?? []).map((tier) => ({
                deliveries: String(tier.deliveries),
                base_bonus: String(tier.base_bonus ?? tier.bonus ?? 0),
                rating_extra: String(tier.rating_extra ?? 0),
            })),
        );
        setIncentiveMinRating(String(settings.min_rating ?? 4.5));
        setIncentiveMinRatings(String(settings.min_ratings ?? 10));
    }, [rider_weekly_incentive_settings]);

    const loadPartialPincodes = async (stateName: string) => {
        try {
            const res = await axios.get(`/admin/rider-delivery/states/${encodeURIComponent(stateName)}/pincodes`);
            setPartialPincodes(res.data.data ?? []);
        } catch {
            setPartialPincodes([]);
        }
    };

    const handleToggleCustom = async () => {
        if (togglingCustom) return;
        setTogglingCustom(true);
        const next = !customOn;
        try {
            const res = await axios.post('/admin/rider-delivery/custom-charge-mode', { enabled: next });
            if (res.data.type === 'success') setCustomOn(next);
        } finally {
            setTogglingCustom(false);
        }
    };

    const handleSavePerKm = async () => {
        setSavingPerKm(true);
        try {
            await axios.post('/admin/rider-delivery/fee-per-km', { delivery_fee_per_km: parseFloat(perKm) || 0 });
        } finally {
            setSavingPerKm(false);
        }
    };

    const handleSavePartner = async () => {
        setSavingPartner(true);
        try {
            await axios.post('/admin/rider-delivery/partner-fee-percent', {
                delivery_partner_fee_percent: parseFloat(partnerPct) || 0,
            });
        } finally {
            setSavingPartner(false);
        }
    };

    const handleSaveTipSettings = async () => {
        setSavingTips(true);
        try {
            const res = await axios.post('/admin/rider-delivery/tip-settings', {
                enabled: tipsEnabled,
                presets: tipPresets,
                min: parseFloat(tipMin) || 0,
                max: parseFloat(tipMax) || 0,
            });
            if (res.data.type === 'success' && res.data.delivery_tip_settings) {
                setTipsEnabled(res.data.delivery_tip_settings.enabled);
                setTipPresets((res.data.delivery_tip_settings.presets ?? []).join(','));
                setTipMin(String(res.data.delivery_tip_settings.min ?? 10));
                setTipMax(String(res.data.delivery_tip_settings.max ?? 500));
            }
        } finally {
            setSavingTips(false);
        }
    };

    const applyDispatchSettings = (s: NonNullable<RiderDeliveryProps['delivery_dispatch_settings']>) => {
        setAddonBatchEnabled(!!s.enable_addon_batch);
        setBatchMaxDetourKm(String(s.batch_max_detour_km ?? 2));
        setBatchMaxAddressKm(String(s.batch_max_address_distance_km ?? 3));
        setMaxOrdersPerRider(String(s.max_orders_per_rider ?? 2));
        setCannotCompleteEnabled(!!s.enable_cannot_complete_delivery);
    };

    const handleSaveBatchSettings = async () => {
        setSavingBatchSettings(true);
        try {
            const res = await axios.post('/admin/rider-delivery/batch-dispatch-settings', {
                enable_addon_batch: addonBatchEnabled,
                batch_max_detour_km: parseFloat(batchMaxDetourKm) || 2,
                batch_max_address_distance_km: parseFloat(batchMaxAddressKm) || 3,
                max_orders_per_rider: parseInt(maxOrdersPerRider, 10) || 2,
            });
            if (res.data.type === 'success' && res.data.delivery_dispatch_settings) {
                applyDispatchSettings(res.data.delivery_dispatch_settings);
            }
        } finally {
            setSavingBatchSettings(false);
        }
    };

    const handleSaveCannotCompleteSettings = async () => {
        setSavingCannotCompleteSettings(true);
        try {
            const res = await axios.post('/admin/rider-delivery/cannot-complete-settings', {
                enable_cannot_complete_delivery: cannotCompleteEnabled,
            });
            if (res.data.type === 'success' && res.data.delivery_dispatch_settings) {
                applyDispatchSettings(res.data.delivery_dispatch_settings);
            }
        } finally {
            setSavingCannotCompleteSettings(false);
        }
    };

    const handleSaveIncentiveSettings = async () => {
        setSavingIncentive(true);
        try {
            const tiers = incentiveTierRows
                .map((row) => `${parseInt(row.deliveries, 10) || 0}:${parseFloat(row.base_bonus) || 0}:${parseFloat(row.rating_extra) || 0}`)
                .join(',');
            const res = await axios.post('/admin/rider-delivery/weekly-incentive-settings', {
                enabled: incentiveEnabled,
                rating_bonus_enabled: ratingBonusEnabled,
                tiers,
                min_rating: parseFloat(incentiveMinRating) || 4.5,
                min_ratings: parseInt(incentiveMinRatings, 10) || 0,
            });
            if (res.data.type === 'success' && res.data.rider_weekly_incentive_settings) {
                const settings = res.data.rider_weekly_incentive_settings;
                setIncentiveEnabled(settings.enabled);
                setRatingBonusEnabled(settings.rating_bonus_enabled ?? true);
                setIncentiveTierRows(
                    (settings.tiers ?? []).map((tier: { deliveries: number; base_bonus: number; rating_extra: number; bonus?: number }) => ({
                        deliveries: String(tier.deliveries),
                        base_bonus: String(tier.base_bonus ?? tier.bonus ?? 0),
                        rating_extra: String(tier.rating_extra ?? 0),
                    })),
                );
                setIncentiveMinRating(String(settings.min_rating ?? 4.5));
                setIncentiveMinRatings(String(settings.min_ratings ?? 10));
            } else if (res.data.type === 'error') {
                window.alert(res.data.message ?? 'Could not save weekly partner reward settings.');
            }
        } catch (error) {
            const message =
                axios.isAxiosError(error) && error.response?.data && typeof error.response.data === 'object'
                    ? String((error.response.data as { message?: string }).message ?? 'Save failed.')
                    : 'Could not save weekly partner reward settings.';
            window.alert(message);
        } finally {
            setSavingIncentive(false);
        }
    };

    const addIncentiveTierRow = () => {
        setIncentiveTierRows((rows) => [
            ...rows,
            { deliveries: '', base_bonus: '', rating_extra: '' },
        ]);
    };

    const removeIncentiveTierRow = (index: number) => {
        setIncentiveTierRows((rows) => rows.filter((_, i) => i !== index));
    };

    const updateIncentiveTierRow = (
        index: number,
        field: 'deliveries' | 'base_bonus' | 'rating_extra',
        value: string,
    ) => {
        setIncentiveTierRows((rows) =>
            rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)),
        );
    };

    const handleSaveMethod = async (method: string) => {
        setSavingMethod(true);
        try {
            const res = await axios.post('/admin/rider-delivery/rider-zone-method', { method });
            if (res.data.type === 'success') setZoneMethod(method);
        } finally {
            setSavingMethod(false);
        }
    };

    const handleSaveRadius = async () => {
        setSavingRadius(true);
        try {
            await axios.post('/admin/rider-delivery/rider-zone-radius', {
                rider_zone_radius_km: parseFloat(radiusKm) || 0,
            });
        } finally {
            setSavingRadius(false);
        }
    };

    const radiusControls = (
        <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
                Rider delivery applies when the customer address is within this distance from your store.
                Courier delivery is used outside the radius. Addresses still must meet Delivery Criteria serviceability.
            </p>
            <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-2">
                    <Label>Max rider distance (km)</Label>
                    <Input type="number" min="0" step="0.1" value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} className="w-40" />
                </div>
                <Button size="sm" disabled={savingRadius} onClick={handleSaveRadius}>Save radius</Button>
            </div>
        </div>
    );

    const savePincodeZones = async () => {
        setSavingZones(true);
        try {
            await axios.patch('/admin/rider-delivery/pincodes', {
                zones: pincodeZones.map((p) => ({ id: p.id, is_rider_zone: p.is_rider_zone })),
            });
        } finally {
            setSavingZones(false);
        }
    };

    const saveStateZones = async () => {
        setSavingZones(true);
        try {
            await axios.patch('/admin/rider-delivery/states', {
                zones: stateZones.map((s) => ({ id: s.id, rider_coverage: s.rider_coverage })),
            });
        } finally {
            setSavingZones(false);
        }
    };

    const saveWeightZones = async () => {
        setSavingZones(true);
        try {
            await axios.patch('/admin/rider-delivery/weight-rates', {
                zones: weightZones.map((w) => ({ id: w.id, is_rider_zone: w.is_rider_zone })),
            });
        } finally {
            setSavingZones(false);
        }
    };

    const addOverlayPincode = async () => {
        if (!newPincode.trim()) return;
        const res = await axios.post('/admin/rider-delivery/rider-zone-pincodes', {
            pincode: newPincode.trim(),
            state_name: newPinState.trim() || null,
        });
        if (res.data.data) {
            setOverlayPincodes((prev) => [...prev.filter((p) => p.pincode !== res.data.data.pincode), res.data.data]);
            setNewPincode('');
        }
    };

    const addPartialPincode = async (stateName: string) => {
        if (!partialPinInput.trim()) return;
        const res = await axios.post('/admin/rider-delivery/rider-zone-pincodes', {
            pincode: partialPinInput.trim(),
            state_name: stateName,
        });
        if (res.data.data) {
            setPartialPincodes((prev) => [...prev, res.data.data]);
            setPartialPinInput('');
        }
    };

    const removeOverlayPincode = async (id: number) => {
        await axios.delete(`/admin/rider-delivery/rider-zone-pincodes/${id}`);
        setOverlayPincodes((prev) => prev.filter((p) => p.id !== id));
        setPartialPincodes((prev) => prev.filter((p) => p.id !== id));
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Rider Delivery" />

            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Rider Delivery</h1>
                        <p className="text-muted-foreground mt-1">
                            Custom per-km pricing for your delivery partners. Outside rider zones, orders ship as courier
                            using Delivery Criteria charges.
                        </p>
                    </div>
                    <Button variant="outline" asChild>
                        <a href="/admin/rider-settlements">
                            <Banknote className="mr-2 h-4 w-4" />
                            Rider Settlements
                        </a>
                    </Button>
                </div>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                            <Truck className="h-4 w-4" />
                            Custom delivery charge
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            When enabled, addresses inside the rider zone use <strong>distance × per km</strong>.
                            All other serviceable addresses are <strong>courier</strong> and use flat or weight charges
                            from Delivery Criteria.
                        </p>
                        <Button variant={customOn ? 'default' : 'outline'} size="sm" disabled={togglingCustom} onClick={handleToggleCustom}>
                            {customOn ? (
                                <><ToggleRight className="mr-2 h-4 w-4" />Enabled — click to disable</>
                            ) : (
                                <><ToggleLeft className="mr-2 h-4 w-4" />Disabled — click to enable</>
                            )}
                        </Button>
                        {customOn && (
                            <div className="flex flex-wrap items-end gap-3 pt-2">
                                <div className="space-y-2">
                                    <Label>Per km fee (₹)</Label>
                                    <Input type="number" min="0" step="0.01" value={perKm} onChange={(e) => setPerKm(e.target.value)} className="w-40" />
                                </div>
                                <Button size="sm" disabled={savingPerKm} onClick={handleSavePerKm}>Save rate</Button>
                                <div className="space-y-2">
                                    <Label>Partner share (%)</Label>
                                    <Input type="number" min="0" max="100" step="0.01" value={partnerPct} onChange={(e) => setPartnerPct(e.target.value)} className="w-40" />
                                </div>
                                <Button size="sm" disabled={savingPartner} onClick={handleSavePartner}>Save %</Button>
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Delivery partner tips</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            Let customers add an optional tip at checkout for rider-delivered orders. 100% goes to the delivery partner.
                        </p>
                        <Button variant={tipsEnabled ? 'default' : 'outline'} size="sm" onClick={() => setTipsEnabled((prev) => !prev)}>
                            {tipsEnabled ? 'Tips enabled' : 'Tips disabled'}
                        </Button>
                        <div className="flex flex-wrap items-end gap-3">
                            <div className="space-y-2">
                                <Label>Preset amounts (₹, comma-separated)</Label>
                                <Input value={tipPresets} onChange={(e) => setTipPresets(e.target.value)} className="w-56" placeholder="20,50,100" />
                            </div>
                            <div className="space-y-2">
                                <Label>Min tip (₹)</Label>
                                <Input type="number" min="0" step="1" value={tipMin} onChange={(e) => setTipMin(e.target.value)} className="w-28" />
                            </div>
                            <div className="space-y-2">
                                <Label>Max tip (₹)</Label>
                                <Input type="number" min="0" step="1" value={tipMax} onChange={(e) => setTipMax(e.target.value)} className="w-28" />
                            </div>
                            <Button size="sm" disabled={savingTips} onClick={handleSaveTipSettings}>Save tip settings</Button>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Grouped / batched deliveries</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            Add a second order to a rider who accepted but has not picked up yet (still at the store).
                            Same address always groups. Otherwise we use the two distance rules below.
                        </p>
                        <div className="space-y-1">
                            <Button
                                variant={addonBatchEnabled ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setAddonBatchEnabled((prev) => !prev)}
                            >
                                {addonBatchEnabled ? 'Grouped orders enabled' : 'Grouped orders disabled'}
                            </Button>
                            <p className="text-xs text-muted-foreground">Turn add-on / grouped offers on or off.</p>
                        </div>
                        <div className="flex flex-wrap items-start gap-4">
                            <div className="space-y-1">
                                <Label>Max route detour (km)</Label>
                                <Input
                                    type="number"
                                    min="0.1"
                                    step="0.1"
                                    value={batchMaxDetourKm}
                                    onChange={(e) => setBatchMaxDetourKm(e.target.value)}
                                    className="w-36"
                                    disabled={!addonBatchEnabled}
                                />
                                <p className="text-xs text-muted-foreground max-w-[14rem]">
                                    First check: how many extra km the rider can travel compared to only the first order.
                                    Within this limit → batch.
                                </p>
                            </div>
                            <div className="space-y-1">
                                <Label>Max address distance (km)</Label>
                                <Input
                                    type="number"
                                    min="0.1"
                                    step="0.1"
                                    value={batchMaxAddressKm}
                                    onChange={(e) => setBatchMaxAddressKm(e.target.value)}
                                    className="w-40"
                                    disabled={!addonBatchEnabled}
                                />
                                <p className="text-xs text-muted-foreground max-w-[14rem]">
                                    Backup if the first check fails: if both drops are this close (straight line), still batch.
                                </p>
                            </div>
                            <div className="space-y-1">
                                <Label>Max active orders / rider</Label>
                                <Input
                                    type="number"
                                    min="1"
                                    max="5"
                                    step="1"
                                    value={maxOrdersPerRider}
                                    onChange={(e) => setMaxOrdersPerRider(e.target.value)}
                                    className="w-36"
                                />
                                <p className="text-xs text-muted-foreground max-w-[14rem]">
                                    Max deliveries one rider can hold at the same time.
                                </p>
                            </div>
                        </div>
                        <p className="text-xs text-muted-foreground rounded-md border bg-muted/40 px-3 py-2">
                            How it works: try <strong>route detour</strong> first. If that is too far, try{' '}
                            <strong>address distance</strong>. If both fail, no group — offer goes to other riders.
                        </p>
                        <Button size="sm" disabled={savingBatchSettings} onClick={handleSaveBatchSettings}>
                            Save grouped delivery settings
                        </Button>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Delivery issue reporting</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-1">
                            <Button
                                variant={cannotCompleteEnabled ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setCannotCompleteEnabled((prev) => !prev)}
                            >
                                {cannotCompleteEnabled
                                    ? 'Rider issue reports enabled'
                                    : 'Rider issue reports disabled'}
                            </Button>
                            <p className="text-xs text-muted-foreground">
                                Let riders report problems when they cannot finish a delivery (button on order details).
                            </p>
                        </div>
                        <Button
                            size="sm"
                            disabled={savingCannotCompleteSettings}
                            onClick={handleSaveCannotCompleteSettings}
                        >
                            Save delivery issue settings
                        </Button>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Weekly partner rewards</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <p className="text-sm text-muted-foreground">
                            Delivery checkpoints pay a base bonus when completed. Optional rating extra pays on top when
                            the partner meets your weekly rating target. Disable the whole feature or only the rating extra.
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button variant={incentiveEnabled ? 'default' : 'outline'} size="sm" onClick={() => setIncentiveEnabled((prev) => !prev)}>
                                {incentiveEnabled ? 'Weekly rewards enabled' : 'Weekly rewards disabled'}
                            </Button>
                            <Button
                                variant={ratingBonusEnabled ? 'default' : 'outline'}
                                size="sm"
                                disabled={!incentiveEnabled}
                                onClick={() => setRatingBonusEnabled((prev) => !prev)}
                            >
                                {ratingBonusEnabled ? 'Rating extra enabled' : 'Rating extra disabled'}
                            </Button>
                        </div>

                        <div className="space-y-2">
                            <Label>Delivery checkpoints</Label>
                            <div className="space-y-2">
                                {incentiveTierRows.map((row, index) => (
                                    <div key={index} className="flex flex-wrap items-end gap-2">
                                        <div className="space-y-1">
                                            <Label className="text-xs text-muted-foreground">Deliveries</Label>
                                            <Input
                                                type="number"
                                                min="1"
                                                value={row.deliveries}
                                                onChange={(e) => updateIncentiveTierRow(index, 'deliveries', e.target.value)}
                                                className="w-24"
                                                disabled={!incentiveEnabled}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs text-muted-foreground">Base bonus (₹)</Label>
                                            <Input
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={row.base_bonus}
                                                onChange={(e) => updateIncentiveTierRow(index, 'base_bonus', e.target.value)}
                                                className="w-28"
                                                disabled={!incentiveEnabled}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs text-muted-foreground">Rating extra (₹)</Label>
                                            <Input
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={row.rating_extra}
                                                onChange={(e) => updateIncentiveTierRow(index, 'rating_extra', e.target.value)}
                                                className="w-28"
                                                disabled={!incentiveEnabled || !ratingBonusEnabled}
                                            />
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={!incentiveEnabled || incentiveTierRows.length <= 1}
                                            onClick={() => removeIncentiveTierRow(index)}
                                        >
                                            Remove
                                        </Button>
                                    </div>
                                ))}
                            </div>
                            <Button type="button" variant="outline" size="sm" disabled={!incentiveEnabled} onClick={addIncentiveTierRow}>
                                Add checkpoint
                            </Button>
                        </div>

                        <div className="flex flex-wrap items-end gap-3">
                            <div className="space-y-2">
                                <Label>Min avg rating (for extra)</Label>
                                <Input
                                    type="number"
                                    min="1"
                                    max="5"
                                    step="0.1"
                                    value={incentiveMinRating}
                                    onChange={(e) => setIncentiveMinRating(e.target.value)}
                                    className="w-28"
                                    disabled={!incentiveEnabled || !ratingBonusEnabled}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Min ratings/week (for extra)</Label>
                                <Input
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={incentiveMinRatings}
                                    onChange={(e) => setIncentiveMinRatings(e.target.value)}
                                    className="w-28"
                                    disabled={!incentiveEnabled || !ratingBonusEnabled}
                                />
                            </div>
                            <Button size="sm" disabled={savingIncentive} onClick={handleSaveIncentiveSettings}>
                                Save reward settings
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {customOn && (
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base flex items-center gap-2">
                                <MapPin className="h-4 w-4" />
                                Rider zone
                                <Badge variant="secondary" className="ml-2 capitalize">{delivery_mode} serviceability</Badge>
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/40 border rounded-md p-3">
                                <Info className="h-4 w-4 mt-0.5 shrink-0" />
                                <span>
                                    Serviceability is configured under{' '}
                                    <a href="/admin/delivery-criteria" className="text-primary underline">Delivery Criteria</a>.
                                    Mark which serviceable areas get your riders. Unchecked = courier (Criteria charge).
                                </span>
                            </div>

                            {delivery_mode === 'pincode' && (
                                <>
                                    <p className="text-sm font-medium">Rider zone method</p>
                                    <div className="flex gap-2 flex-wrap">
                                        <Button
                                            size="sm"
                                            variant={zoneMethod === 'pincode' ? 'default' : 'outline'}
                                            disabled={savingMethod}
                                            onClick={() => handleSaveMethod('pincode')}
                                        >
                                            By pincode list
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant={zoneMethod === 'radius' ? 'default' : 'outline'}
                                            disabled={savingMethod}
                                            onClick={() => handleSaveMethod('radius')}
                                        >
                                            By radius
                                        </Button>
                                    </div>

                                    {zoneMethod === 'pincode' && (
                                        <>
                                    <div className="flex justify-between items-center">
                                        <p className="text-sm">Imported serviceable pincodes ({pincodeZones.length})</p>
                                        <Button size="sm" disabled={savingZones} onClick={savePincodeZones}>Save rider pincodes</Button>
                                    </div>
                                    <div className="border rounded-md max-h-96 overflow-auto">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead className="w-16">Rider</TableHead>
                                                    <TableHead>Pincode</TableHead>
                                                    <TableHead>Area</TableHead>
                                                    <TableHead>Criteria charge</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {pincodeZones.map((p) => (
                                                    <TableRow key={p.id}>
                                                        <TableCell>
                                                            <input
                                                                type="checkbox"
                                                                checked={p.is_rider_zone}
                                                                onChange={(e) =>
                                                                    setPincodeZones((prev) =>
                                                                        prev.map((x) =>
                                                                            x.id === p.id ? { ...x, is_rider_zone: e.target.checked } : x
                                                                        )
                                                                    )
                                                                }
                                                            />
                                                        </TableCell>
                                                        <TableCell>{p.pincode}</TableCell>
                                                        <TableCell>{p.area_name}</TableCell>
                                                        <TableCell>₹{p.delivery_charge.toFixed(2)}</TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                        </>
                                    )}

                                    {zoneMethod === 'radius' && radiusControls}
                                </>
                            )}

                            {delivery_mode === 'state' && (
                                <>
                                    <p className="text-sm font-medium">Rider zone method</p>
                                    <div className="flex gap-2 flex-wrap">
                                        <Button
                                            size="sm"
                                            variant={zoneMethod === 'state' ? 'default' : 'outline'}
                                            disabled={savingMethod}
                                            onClick={() => handleSaveMethod('state')}
                                        >
                                            By state coverage
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant={zoneMethod === 'radius' ? 'default' : 'outline'}
                                            disabled={savingMethod}
                                            onClick={() => handleSaveMethod('radius')}
                                        >
                                            By radius
                                        </Button>
                                    </div>

                                    {zoneMethod === 'state' && (
                                        <>
                                    <div className="flex justify-between items-center">
                                        <p className="text-sm">Imported serviceable states ({stateZones.length})</p>
                                        <Button size="sm" disabled={savingZones} onClick={saveStateZones}>Save rider states</Button>
                                    </div>
                                    <div className="space-y-3">
                                        {stateZones.map((s) => (
                                            <div key={s.id} className="border rounded-md p-3">
                                                <div className="flex flex-wrap items-center gap-3">
                                                    <span className="font-medium min-w-[140px]">{s.state_name}</span>
                                                    <Select
                                                        value={s.rider_coverage}
                                                        onValueChange={(v) =>
                                                            setStateZones((prev) =>
                                                                prev.map((x) =>
                                                                    x.id === s.id
                                                                        ? { ...x, rider_coverage: v as ServiceableState['rider_coverage'] }
                                                                        : x
                                                                )
                                                            )
                                                        }
                                                    >
                                                        <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="none">Courier only</SelectItem>
                                                            <SelectItem value="full">Full state — rider</SelectItem>
                                                            <SelectItem value="partial">Partial — select pincodes</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                    <span className="text-xs text-muted-foreground">Criteria: ₹{s.delivery_charge.toFixed(2)}</span>
                                                    {s.rider_coverage === 'partial' && (
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setExpandedState(expandedState === s.state_name ? null : s.state_name);
                                                                if (expandedState !== s.state_name) loadPartialPincodes(s.state_name);
                                                            }}
                                                        >
                                                            Manage pincodes
                                                        </Button>
                                                    )}
                                                </div>
                                                {s.rider_coverage === 'partial' && expandedState === s.state_name && (
                                                    <div className="mt-3 pl-2 border-l-2 space-y-2">
                                                        {partialPincodes.filter((p) => p.state_name === s.state_name).map((p) => (
                                                            <div key={p.id} className="flex items-center gap-2 text-sm">
                                                                <span>{p.pincode}</span>
                                                                <Button size="sm" variant="ghost" onClick={() => removeOverlayPincode(p.id)}>Remove</Button>
                                                            </div>
                                                        ))}
                                                        <div className="flex gap-2">
                                                            <Input
                                                                placeholder="Pincode"
                                                                value={partialPinInput}
                                                                onChange={(e) => setPartialPinInput(e.target.value)}
                                                                className="w-32"
                                                            />
                                                            <Button size="sm" onClick={() => addPartialPincode(s.state_name)}>Add</Button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                        </>
                                    )}

                                    {zoneMethod === 'radius' && radiusControls}
                                </>
                            )}

                            {delivery_mode === 'weight' && (
                                <>
                                    <p className="text-sm font-medium">Rider zone method (weight serviceability)</p>
                                    <div className="flex gap-2 flex-wrap">
                                        {(['state', 'pincode', 'radius'] as const).map((m) => (
                                            <Button
                                                key={m}
                                                size="sm"
                                                variant={zoneMethod === m ? 'default' : 'outline'}
                                                disabled={savingMethod}
                                                onClick={() => handleSaveMethod(m)}
                                            >
                                                {m === 'state' && 'By weight states'}
                                                {m === 'pincode' && 'By pincode list'}
                                                {m === 'radius' && 'By radius'}
                                            </Button>
                                        ))}
                                    </div>
                                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2">
                                        Orders using the &quot;All Other States&quot; fallback rate are always courier unless
                                        matched by pincode or radius rider zone.
                                    </p>

                                    {zoneMethod === 'state' && (
                                        <>
                                            <div className="flex justify-between items-center">
                                                <p className="text-sm flex items-center gap-1"><Scale className="h-4 w-4" /> Weight rate states</p>
                                                <Button size="sm" disabled={savingZones} onClick={saveWeightZones}>Save</Button>
                                            </div>
                                            <div className="border rounded-md max-h-64 overflow-auto">
                                                <Table>
                                                    <TableHeader>
                                                        <TableRow>
                                                            <TableHead>Rider</TableHead>
                                                            <TableHead>State</TableHead>
                                                            <TableHead>Rate/kg</TableHead>
                                                        </TableRow>
                                                    </TableHeader>
                                                    <TableBody>
                                                        {weightZones.map((w) => (
                                                            <TableRow key={w.id}>
                                                                <TableCell>
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={w.is_rider_zone}
                                                                        onChange={(e) =>
                                                                            setWeightZones((prev) =>
                                                                                prev.map((x) =>
                                                                                    x.id === w.id ? { ...x, is_rider_zone: e.target.checked } : x
                                                                                )
                                                                            )
                                                                        }
                                                                    />
                                                                </TableCell>
                                                                <TableCell>{w.state_name}</TableCell>
                                                                <TableCell>₹{w.rate_per_kg.toFixed(2)}</TableCell>
                                                            </TableRow>
                                                        ))}
                                                    </TableBody>
                                                </Table>
                                            </div>
                                        </>
                                    )}

                                    {zoneMethod === 'pincode' && (
                                        <>
                                            <p className="text-sm">Rider pincodes (overlay list)</p>
                                            <div className="flex gap-2 flex-wrap">
                                                <Input placeholder="Pincode" value={newPincode} onChange={(e) => setNewPincode(e.target.value)} className="w-32" />
                                                <Input placeholder="State (optional)" value={newPinState} onChange={(e) => setNewPinState(e.target.value)} className="w-48" />
                                                <Button size="sm" onClick={addOverlayPincode}>Add</Button>
                                            </div>
                                            <ul className="text-sm space-y-1">
                                                {overlayPincodes.map((p) => (
                                                    <li key={p.id} className="flex gap-2 items-center">
                                                        <span>{p.pincode}{p.state_name ? ` (${p.state_name})` : ''}</span>
                                                        <Button size="sm" variant="ghost" onClick={() => removeOverlayPincode(p.id)}>Remove</Button>
                                                    </li>
                                                ))}
                                            </ul>
                                        </>
                                    )}

                                    {zoneMethod === 'radius' && radiusControls}
                                </>
                            )}

                            <div className="text-xs text-muted-foreground pt-2 border-t">
                                Rider pincodes: {stats.rider_pincodes ?? 0} · Full rider states: {stats.rider_states_full ?? 0} ·
                                Partial states: {stats.rider_states_partial ?? 0} · Overlay pincodes: {stats.overlay_pincodes ?? 0}
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>
        </AppLayout>
    );
}
