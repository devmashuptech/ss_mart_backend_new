import { Head, router, usePage } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import DeliveryPincodeTable from '@/components/admin/delivery-pincodes/DeliveryPincodeTable';
import DeliveryPincodeFormDialog from '@/components/admin/delivery-pincodes/DeliveryPincodeFormDialog';
import DeliveryStateTable from '@/components/admin/delivery-states/DeliveryStateTable';
import DeliveryStateFormDialog from '@/components/admin/delivery-states/DeliveryStateFormDialog';
import type { DeliveryState } from '@/components/admin/delivery-states/DeliveryStateFormDialog';
import WeightDeliveryRateTable from '@/components/admin/weight-delivery/WeightDeliveryRateTable';
import WeightDeliveryRateFormDialog from '@/components/admin/weight-delivery/WeightDeliveryRateFormDialog';
import type { WeightDeliveryRate } from '@/components/admin/weight-delivery/WeightDeliveryRateFormDialog';
import TimeSlotsTable from '@/components/admin/time-slots/TimeSlotsTable';
import {
    MapPin,
    Clock,
    Plus,
    CheckCircle,
    XCircle,
    ToggleLeft,
    ToggleRight,
    Truck,
    Scale,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useState, useEffect } from 'react';
import axios from 'axios';
import type { BreadcrumbItem, SharedData } from '@/types';

/* ---------- Types ---------- */
interface DeliveryPincode {
    id: number;
    pincode: string;
    area_name: string;
    delivery_charge: number;
    status: number;
}

interface TimeSlot {
    id: number;
    min_time: string;
    max_time: string;
    status: number;
}

interface PaginatedData<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface Stats {
    total: number;
    active: number;
    inactive: number;
}

interface DeliveryCriteriaProps {
    active_tab: string;
    delivery_mode: string;
    timeslot_required: boolean;
    pincodes: PaginatedData<DeliveryPincode>;
    pincode_stats: Stats;
    states: PaginatedData<DeliveryState>;
    state_stats: Stats;
    weight_rates: PaginatedData<WeightDeliveryRate>;
    weight_stats: Stats;
    slots: TimeSlot[];
    slot_stats: Stats;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Delivery Criteria', href: '/admin/delivery-criteria' },
];

type TabKey = 'pincodes' | 'states' | 'weight' | 'timeslots';

const TABS: { key: TabKey; label: string; icon: React.ComponentType<any> }[] = [
    { key: 'pincodes', label: 'Pincodes', icon: MapPin },
    { key: 'states', label: 'States', icon: MapPin },
    { key: 'weight', label: 'Weight Rates', icon: Scale },
    { key: 'timeslots', label: 'Time Slots', icon: Clock },
];

/* ---------- Component ---------- */
export default function DeliveryCriteriaIndex({
    active_tab,
    delivery_mode,
    timeslot_required,
    pincodes,
    pincode_stats,
    states,
    state_stats,
    weight_rates,
    weight_stats,
    slots,
    slot_stats,
}: DeliveryCriteriaProps) {
    const { deliveryPartnerEnabled } = usePage<SharedData>().props;
    const tab = (active_tab as TabKey) || 'pincodes';

    /* --- Pincode state --- */
    const [pincodeList, setPincodeList] = useState(pincodes.data);
    const [pStats, setPStats] = useState(pincode_stats);
    const [pincodeFormOpen, setPincodeFormOpen] = useState(false);
    const [editingPincode, setEditingPincode] = useState<DeliveryPincode | null>(null);

    /* --- State delivery state --- */
    const [stateList, setStateList] = useState(states.data);
    const [sStats, setSStats] = useState(state_stats);
    const [stateFormOpen, setStateFormOpen] = useState(false);
    const [editingState, setEditingState] = useState<DeliveryState | null>(null);

    /* --- Weight delivery rates state --- */
    const [weightList, setWeightList] = useState(weight_rates.data);
    const [wStats, setWStats] = useState(weight_stats);
    const [weightFormOpen, setWeightFormOpen] = useState(false);
    const [editingWeight, setEditingWeight] = useState<WeightDeliveryRate | null>(null);

    /* --- Slot state --- */
    const [slotList, setSlotList] = useState(slots);
    const [tStats, setTStats] = useState(slot_stats);

    /* --- Delivery mode --- */
    const [currentMode, setCurrentMode] = useState(delivery_mode);
    const [togglingMode, setTogglingMode] = useState(false);

    /* --- Timeslot required --- */
    const [timeslotReq, setTimeslotReq] = useState(timeslot_required);
    const [togglingTimeslotReq, setTogglingTimeslotReq] = useState(false);

    /* Sync when Inertia navigates (tab switch / pagination) */
    useEffect(() => {
        setPincodeList(pincodes.data);
        setPStats(pincode_stats);
    }, [pincodes.data, pincode_stats.total, pincode_stats.active, pincode_stats.inactive]);

    useEffect(() => {
        setStateList(states.data);
        setSStats(state_stats);
    }, [states.data, state_stats.total, state_stats.active, state_stats.inactive]);

    useEffect(() => {
        setWeightList(weight_rates.data);
        setWStats(weight_stats);
    }, [weight_rates.data, weight_stats.total, weight_stats.active, weight_stats.inactive]);

    useEffect(() => {
        setSlotList(slots);
        setTStats(slot_stats);
    }, [slots, slot_stats.total, slot_stats.active, slot_stats.inactive]);

    useEffect(() => { setCurrentMode(delivery_mode); }, [delivery_mode]);

    useEffect(() => { setTimeslotReq(timeslot_required); }, [timeslot_required]);

    /* --- Tab switch --- */
    const switchTab = (key: TabKey) => {
        router.visit(`/admin/delivery-criteria?tab=${key}`, { preserveScroll: false });
    };

    /* --- Delivery mode toggle --- */
    const handleToggleMode = async (newMode: string) => {
        if (togglingMode || newMode === currentMode) return;
        setTogglingMode(true);
        try {
            const res = await axios.post('/admin/delivery-mode', { mode: newMode });
            if (res.data.type === 'success') {
                setCurrentMode(newMode);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setTogglingMode(false);
        }
    };

    /* --- Timeslot required toggle --- */
    const handleToggleTimeslotReq = async () => {
        if (togglingTimeslotReq) return;
        setTogglingTimeslotReq(true);
        const newVal = !timeslotReq;
        try {
            const res = await axios.post('/admin/delivery-timeslot-required', { required: newVal });
            if (res.data.type === 'success') {
                setTimeslotReq(newVal);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setTogglingTimeslotReq(false);
        }
    };

    /* --- Pincode CRUD helpers --- */
    const handlePincodeSuccess = (pincode: DeliveryPincode, isNew: boolean) => {
        if (isNew) {
            setPincodeList((prev) => [pincode, ...prev]);
            setPStats((prev) => ({
                ...prev,
                total: prev.total + 1,
                active: pincode.status === 1 ? prev.active + 1 : prev.active,
                inactive: pincode.status === 0 ? prev.inactive + 1 : prev.inactive,
            }));
        } else {
            setPincodeList((prev) => {
                const old = prev.find((p) => p.id === pincode.id);
                if (old && old.status !== pincode.status) {
                    setPStats((s) => ({
                        ...s,
                        active: pincode.status === 1 ? s.active + 1 : s.active - 1,
                        inactive: pincode.status === 0 ? s.inactive + 1 : s.inactive - 1,
                    }));
                }
                return prev.map((p) => (p.id === pincode.id ? pincode : p));
            });
        }
        router.reload({ preserveScroll: true });
    };

    const handlePincodeDelete = (id: number) => {
        const p = pincodeList.find((x) => x.id === id);
        setPincodeList((prev) => prev.filter((x) => x.id !== id));
        setPStats((s) => ({
            total: s.total - 1,
            active: p?.status === 1 ? s.active - 1 : s.active,
            inactive: p?.status === 0 ? s.inactive - 1 : s.inactive,
        }));
        router.reload({ preserveScroll: true });
    };

    /* --- State delivery CRUD helpers --- */
    const handleStateSuccess = (state: DeliveryState, isNew: boolean) => {
        if (isNew) {
            setStateList((prev) => [state, ...prev]);
            setSStats((prev) => ({
                ...prev,
                total: prev.total + 1,
                active: state.status === 1 ? prev.active + 1 : prev.active,
                inactive: state.status === 0 ? prev.inactive + 1 : prev.inactive,
            }));
        } else {
            setStateList((prev) => {
                const old = prev.find((s) => s.id === state.id);
                if (old && old.status !== state.status) {
                    setSStats((s) => ({
                        ...s,
                        active: state.status === 1 ? s.active + 1 : s.active - 1,
                        inactive: state.status === 0 ? s.inactive + 1 : s.inactive - 1,
                    }));
                }
                return prev.map((s) => (s.id === state.id ? state : s));
            });
        }
        router.reload({ preserveScroll: true });
    };

    const handleStateDelete = (id: number) => {
        const s = stateList.find((x) => x.id === id);
        setStateList((prev) => prev.filter((x) => x.id !== id));
        setSStats((st) => ({
            total: st.total - 1,
            active: s?.status === 1 ? st.active - 1 : st.active,
            inactive: s?.status === 0 ? st.inactive - 1 : st.inactive,
        }));
        router.reload({ preserveScroll: true });
    };

    /* --- Weight delivery CRUD helpers --- */
    const handleWeightSuccess = (rate: WeightDeliveryRate, isNew: boolean) => {
        if (isNew) {
            setWeightList((prev) => [rate, ...prev]);
            setWStats((prev) => ({
                ...prev,
                total: prev.total + 1,
                active: rate.status === 1 ? prev.active + 1 : prev.active,
                inactive: rate.status === 0 ? prev.inactive + 1 : prev.inactive,
            }));
        } else {
            setWeightList((prev) => {
                const old = prev.find((r) => r.id === rate.id);
                if (old && old.status !== rate.status) {
                    setWStats((s) => ({
                        ...s,
                        active: rate.status === 1 ? s.active + 1 : s.active - 1,
                        inactive: rate.status === 0 ? s.inactive + 1 : s.inactive - 1,
                    }));
                }
                return prev.map((r) => (r.id === rate.id ? rate : r));
            });
        }
        router.reload({ preserveScroll: true });
    };

    const handleWeightDelete = (id: number) => {
        const r = weightList.find((x) => x.id === id);
        setWeightList((prev) => prev.filter((x) => x.id !== id));
        setWStats((s) => ({
            total: s.total - 1,
            active: r?.status === 1 ? s.active - 1 : s.active,
            inactive: r?.status === 0 ? s.inactive - 1 : s.inactive,
        }));
        router.reload({ preserveScroll: true });
    };

    /* --- Slot helpers --- */
    const handleSlotToggle = (slotId: number, newStatus: number) => {
        setSlotList((prev) => prev.map((s) => (s.id === slotId ? { ...s, status: newStatus } : s)));
        setTStats((s) => ({
            ...s,
            active: newStatus === 1 ? s.active + 1 : s.active - 1,
            inactive: newStatus === 0 ? s.inactive + 1 : s.inactive - 1,
        }));
        router.reload({ preserveScroll: true });
    };

    /* ---------- Helpers ---------- */
    const StatsRow = ({ stats, label }: { stats: Stats; label: string }) => (
        <div className="grid gap-4 md:grid-cols-3 mb-6">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total {label}</CardTitle>
                    <MapPin className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent><div className="text-2xl font-bold">{stats.total}</div></CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Active</CardTitle>
                    <CheckCircle className="h-4 w-4 text-green-600" />
                </CardHeader>
                <CardContent><div className="text-2xl font-bold">{stats.active}</div></CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Inactive</CardTitle>
                    <XCircle className="h-4 w-4 text-gray-600" />
                </CardHeader>
                <CardContent><div className="text-2xl font-bold">{stats.inactive}</div></CardContent>
            </Card>
        </div>
    );

    /* ---------- Render ---------- */
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Delivery Criteria" />

            <div className="space-y-6">
                {/* Page Title */}
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Delivery Criteria</h1>
                    <p className="text-muted-foreground mt-1">
                        Where you ship and base delivery charges (pincode, state, or weight).
                        {deliveryPartnerEnabled
                            ? ' Rider zones and per-km pricing are configured on Rider Delivery.'
                            : ''}
                    </p>
                </div>

                {/* Delivery Mode Toggle */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Delivery Restriction Mode</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground mb-4">
                            Choose whether customers must have a serviceable{' '}
                            <strong>pincode</strong> or <strong>state</strong> to place an order.
                            Only one mode is active at a time.
                        </p>
                        <div className="flex gap-3 flex-wrap">
                            <Button
                                variant={currentMode === 'pincode' ? 'default' : 'outline'}
                                size="sm"
                                disabled={togglingMode}
                                onClick={() => handleToggleMode('pincode')}
                            >
                                <ToggleLeft className="mr-2 h-4 w-4" />
                                Pincode Mode
                            </Button>
                            <Button
                                variant={currentMode === 'state' ? 'default' : 'outline'}
                                size="sm"
                                disabled={togglingMode}
                                onClick={() => handleToggleMode('state')}
                            >
                                <ToggleRight className="mr-2 h-4 w-4" />
                                State Mode
                            </Button>
                            <Button
                                variant={currentMode === 'weight' ? 'default' : 'outline'}
                                size="sm"
                                disabled={togglingMode}
                                onClick={() => handleToggleMode('weight')}
                            >
                                <Scale className="mr-2 h-4 w-4" />
                                Weight Mode
                            </Button>
                        </div>
                        <p className="text-xs mt-3">
                            {currentMode === 'pincode' && (
                                <span className="text-green-600">
                                    Active: <strong>Pincode Mode</strong> — delivery charge is a flat rate per pincode.
                                </span>
                            )}
                            {currentMode === 'state' && (
                                <span className="text-green-600">
                                    Active: <strong>State Mode</strong> — delivery charge is a flat rate per state.
                                </span>
                            )}
                            {currentMode === 'weight' && (
                                <span className="text-green-600">
                                    Active: <strong>Weight Mode</strong> — charge = ⌈order weight kg⌉ × rate/kg (per state).
                                </span>
                            )}
                        </p>
                    </CardContent>
                </Card>

                {deliveryPartnerEnabled && (
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                            <Truck className="h-4 w-4" />
                            Rider delivery &amp; per-km pricing
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground mb-3">
                            Configure custom per-km charges and rider zones on the dedicated Rider Delivery page.
                            Courier orders outside the rider zone always use the flat or weight charges defined here.
                        </p>
                        <Button size="sm" variant="outline" asChild>
                            <a href="/admin/rider-delivery">Open Rider Delivery</a>
                        </Button>
                    </CardContent>
                </Card>
                )}

                {/* Checkout Settings */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            Checkout Settings
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground mb-4">
                            When <strong>Require time slot</strong> is enabled, customers must select a delivery time slot before
                            placing an order. When disabled, the time slot field is optional.
                        </p>
                        <div className="flex items-center gap-4">
                            <Button
                                variant={timeslotReq ? 'default' : 'outline'}
                                size="sm"
                                disabled={togglingTimeslotReq}
                                onClick={handleToggleTimeslotReq}
                            >
                                {timeslotReq ? (
                                    <>
                                        <ToggleRight className="mr-2 h-4 w-4" />
                                        Required — Click to Make Optional
                                    </>
                                ) : (
                                    <>
                                        <ToggleLeft className="mr-2 h-4 w-4" />
                                        Optional — Click to Require
                                    </>
                                )}
                            </Button>
                        </div>
                        <p className="text-xs mt-3">
                            {timeslotReq ? (
                                <span className="text-amber-600">
                                    <strong>Required:</strong> Customers must pick a time slot to place an order.
                                </span>
                            ) : (
                                <span className="text-green-600">
                                    <strong>Optional:</strong> Customers can place an order without selecting a time slot.
                                </span>
                            )}
                        </p>
                    </CardContent>
                </Card>

                {/* Tab Navigation */}
                <div className="border-b border-border">
                    <nav className="-mb-px flex gap-1">
                        {TABS.map(({ key, label, icon: Icon }) => (
                            <button
                                key={key}
                                onClick={() => switchTab(key)}
                                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${tab === key
                                    ? 'border-primary text-primary'
                                    : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                                    }`}
                            >
                                <Icon className="h-4 w-4" />
                                {label}
                                {key === 'pincodes' && (
                                    <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${tab === key ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                        {pStats.total}
                                    </span>
                                )}
                                {key === 'states' && (
                                    <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${tab === key ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                        {sStats.total}
                                    </span>
                                )}
                                {key === 'weight' && (
                                    <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${tab === key ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                        {wStats.total}
                                    </span>
                                )}
                                {key === 'timeslots' && (
                                    <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${tab === key ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                        {tStats.total}
                                    </span>
                                )}
                            </button>
                        ))}
                    </nav>
                </div>

                {/* ── Pincodes Tab ── */}
                {tab === 'pincodes' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-semibold">Delivery Pincodes</h2>
                                <p className="text-sm text-muted-foreground">Manage serviceable pincodes and their delivery charges</p>
                            </div>
                            <Button onClick={() => { setEditingPincode(null); setPincodeFormOpen(true); }}>
                                <Plus className="mr-2 h-4 w-4" />
                                Add Pincode
                            </Button>
                        </div>

                        <StatsRow stats={pStats} label="Pincodes" />

                        <DeliveryPincodeTable
                            data={pincodeList}
                            pagination={pincodes}
                            onEdit={(p) => { setEditingPincode(p); setPincodeFormOpen(true); }}
                            onRefresh={() => router.reload()}
                            onDelete={handlePincodeDelete}
                            baseUrl="/admin/delivery-criteria"
                            extraParams={{ tab: 'pincodes' }}
                        />

                        <DeliveryPincodeFormDialog
                            open={pincodeFormOpen}
                            onOpenChange={setPincodeFormOpen}
                            pincode={editingPincode}
                            onSuccess={handlePincodeSuccess}
                        />
                    </div>
                )}

                {/* ── States Tab ── */}
                {tab === 'states' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-semibold">Delivery States</h2>
                                <p className="text-sm text-muted-foreground">Manage serviceable states and their delivery charges</p>
                            </div>
                            <Button onClick={() => { setEditingState(null); setStateFormOpen(true); }}>
                                <Plus className="mr-2 h-4 w-4" />
                                Add State
                            </Button>
                        </div>

                        <StatsRow stats={sStats} label="States" />

                        <DeliveryStateTable
                            data={stateList}
                            pagination={states}
                            onEdit={(s) => { setEditingState(s); setStateFormOpen(true); }}
                            onRefresh={() => router.reload()}
                            onDelete={handleStateDelete}
                            baseUrl="/admin/delivery-criteria"
                            extraParams={{ tab: 'states' }}
                        />

                        <DeliveryStateFormDialog
                            open={stateFormOpen}
                            onOpenChange={setStateFormOpen}
                            state={editingState}
                            onSuccess={handleStateSuccess}
                        />
                    </div>
                )}

                {/* ── Weight Rates Tab ── */}
                {tab === 'weight' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-xl font-semibold">Weight-based Delivery Rates</h2>
                                <p className="text-sm text-muted-foreground">
                                    Charge = ⌈order weight in kg⌉ × rate/kg — e.g. 1.1 kg at ₹40/kg = ₹80
                                </p>
                            </div>
                            <Button onClick={() => { setEditingWeight(null); setWeightFormOpen(true); }}>
                                <Plus className="mr-2 h-4 w-4" />
                                Add Rate
                            </Button>
                        </div>

                        <StatsRow stats={wStats} label="Rates" />

                        <WeightDeliveryRateTable
                            data={weightList}
                            pagination={weight_rates}
                            onEdit={(r) => { setEditingWeight(r); setWeightFormOpen(true); }}
                            onRefresh={() => router.reload()}
                            onDelete={handleWeightDelete}
                            baseUrl="/admin/delivery-criteria"
                            extraParams={{ tab: 'weight' }}
                        />

                        <WeightDeliveryRateFormDialog
                            open={weightFormOpen}
                            onOpenChange={setWeightFormOpen}
                            rate={editingWeight}
                            onSuccess={handleWeightSuccess}
                        />
                    </div>
                )}

                {/* ── Time Slots Tab ── */}
                {tab === 'timeslots' && (
                    <div className="space-y-4">
                        <div>
                            <h2 className="text-xl font-semibold">Time Slots</h2>
                            <p className="text-sm text-muted-foreground">Enable or disable delivery time window availability</p>
                        </div>

                        <div className="grid gap-4 md:grid-cols-3 mb-6">
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Total Slots</CardTitle>
                                    <Clock className="h-4 w-4 text-muted-foreground" />
                                </CardHeader>
                                <CardContent><div className="text-2xl font-bold">{tStats.total}</div></CardContent>
                            </Card>
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Active Slots</CardTitle>
                                    <CheckCircle className="h-4 w-4 text-green-600" />
                                </CardHeader>
                                <CardContent><div className="text-2xl font-bold">{tStats.active}</div></CardContent>
                            </Card>
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                    <CardTitle className="text-sm font-medium">Inactive Slots</CardTitle>
                                    <XCircle className="h-4 w-4 text-gray-600" />
                                </CardHeader>
                                <CardContent><div className="text-2xl font-bold">{tStats.inactive}</div></CardContent>
                            </Card>
                        </div>

                        <TimeSlotsTable
                            data={slotList}
                            onRefresh={() => router.reload()}
                            onToggle={handleSlotToggle}
                        />
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
