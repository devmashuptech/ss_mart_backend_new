import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Banknote, Info, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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

interface SettlementSettings {
    pay_cycle: 'daily' | 'weekly' | 'monthly';
    pay_cycle_active?: 'daily' | 'weekly' | 'monthly';
    pay_cycle_pending?: 'daily' | 'weekly' | 'monthly' | null;
    pay_cycle_anchor: string;
    cod_return_frequency: string;
    incentive_pay_with_earnings: boolean;
    pay_cycle_scheduled?: string | null;
    pay_cycle_effective_from?: string | null;
    pay_cycle_transition_close?: string | null;
    pay_cycle_first_payout_date?: string | null;
    transition_in_progress?: boolean;
    pay_cycle_change_notice?: string | null;
    has_pending_pay_cycle_change?: boolean;
}

interface PayCycleSaveResult {
    status: 'unchanged' | 'immediate' | 'transition';
    applies_immediately: boolean;
    active_cycle: string;
    requested_cycle: string;
    effective_from: string | null;
    first_payout_date?: string | null;
    message: string;
}

interface CodOrder {
    assignment_id: number;
    order_id: number;
    order_no?: string | null;
    amount: number;
    status: string;
    delivered_at?: string | null;
    can_admin_receive?: boolean;
}

interface CodSummary {
    id: number;
    summary_date: string;
    order_count: number;
    cod_due: number;
    cod_pending?: number;
    cod_submitted?: number;
    cod_received: number | null;
    status: string;
    rider_submitted_amount: number | null;
    pending_count?: number;
    paid_count?: number;
    can_admin_receive?: boolean;
    can_admin_receive_all?: boolean;
    orders?: CodOrder[];
    rider: { id: number; name: string; phone: string };
}

interface PayoutMeta {
    pay_cycle: string;
    active_pay_cycle?: string;
    transition_in_progress?: boolean;
    period_start: string;
    period_end: string;
}

interface PaySettlement {
    id: number;
    pay_cycle: string;
    payout_type?: string;
    period_start: string;
    period_end: string;
    order_count: number;
    delivery_earnings: number;
    tips: number;
    incentive_bonus: number;
    total_amount: number;
    status: string;
    marked_paid_at: string | null;
    payment_reference: string | null;
    cod_period_cleared?: boolean;
    cod_total_days?: number;
    cod_cleared_days?: number;
    cod_pending_days?: number;
    can_mark_paid?: boolean;
    block_reason?: string | null;
    rider: { id: number; name: string; phone: string; is_online?: boolean };
}

interface Props {
    settings: SettlementSettings;
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Rider Settlements', href: '/admin/rider-settlements' },
];

const codStatusLabel = (status: string) => {
    const map: Record<string, string> = {
        pending: 'Pending',
        rider_submitted: 'Awaiting receipt',
        received: 'Received',
        partial: 'Partial',
    };

    return map[status] ?? status;
};

const payoutStatusLabel = (status: string) => {
    const map: Record<string, string> = {
        closed: 'Closed',
        paid_pending_rider: 'Paid — awaiting rider',
        acknowledged: 'Received by rider',
        disputed: 'Disputed',
    };

    return map[status] ?? status;
};

const statusBadge = (status: string) => {
    const map: Record<string, string> = {
        pending: 'secondary',
        rider_submitted: 'default',
        received: 'default',
        partial: 'destructive',
        closed: 'secondary',
        paid_pending_rider: 'default',
        acknowledged: 'default',
        disputed: 'destructive',
    };

    return map[status] ?? 'secondary';
};

const formatIsoDate = (date: Date) => date.toISOString().slice(0, 10);

const startOfWeekMonday = (dateStr: string) => {
    const date = new Date(`${dateStr}T12:00:00`);
    const day = date.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    date.setDate(date.getDate() + diff);

    return formatIsoDate(date);
};

const shiftDate = (dateStr: string, days: number) => {
    const date = new Date(`${dateStr}T12:00:00`);
    date.setDate(date.getDate() + days);

    return formatIsoDate(date);
};

const shiftMonth = (monthStr: string, delta: number) => {
    const [year, month] = monthStr.split('-').map(Number);
    const date = new Date(year, month - 1 + delta, 1);

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

const formatWeekRange = (anchorDate: string) => {
    const start = new Date(`${startOfWeekMonday(anchorDate)}T12:00:00`);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };

    return `${start.toLocaleDateString('en-IN', options)} – ${end.toLocaleDateString('en-IN', options)}`;
};

const formatMonthLabel = (monthStr: string) => {
    const [year, month] = monthStr.split('-').map(Number);

    return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
        month: 'long',
        year: 'numeric',
    });
};

const formatPayoutPeriod = (
    row: PaySettlement,
    payCycle: SettlementSettings['pay_cycle'],
) => {
    if (row.pay_cycle === 'weekly_bonus') {
        return `${row.period_start} → ${row.period_end}`;
    }

    if (payCycle === 'daily' || row.pay_cycle === 'daily') {
        return row.period_start;
    }

    if (payCycle === 'monthly' || row.pay_cycle === 'monthly') {
        return formatMonthLabel(row.period_start.slice(0, 7));
    }

    return `${row.period_start} → ${row.period_end}`;
};

const payCycleLabel = (cycle: string) => {
    const map: Record<string, string> = {
        daily: 'Daily',
        weekly: 'Weekly',
        monthly: 'Monthly',
    };

    return map[cycle] ?? cycle;
};

const formatEffectiveDate = (date: string) => {
    const parsed = new Date(`${date}T12:00:00`);

    return parsed.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
};

const activePayCycle = (settings: SettlementSettings) =>
    settings.pay_cycle_active ?? settings.pay_cycle;

const accrualPayCycle = (settings: SettlementSettings): SettlementSettings['pay_cycle'] => {
    if (settings.transition_in_progress && settings.pay_cycle_scheduled) {
        return settings.pay_cycle_scheduled;
    }

    return activePayCycle(settings);
};

const payoutFilterDefaults = (settings: SettlementSettings) => {
    const today = new Date().toISOString().slice(0, 10);
    const cycle = accrualPayCycle(settings);

    if (cycle === 'monthly') {
        return {
            month: settings.pay_cycle_first_payout_date?.slice(0, 7) ?? today.slice(0, 7),
        };
    }

    if (cycle === 'weekly') {
        return {
            weekAnchor: settings.pay_cycle_effective_from ?? today,
        };
    }

    return { date: today };
};

const firstPayoutDateForCycle = (cycle: 'weekly' | 'monthly', anchor = new Date()) => {
    if (cycle === 'monthly') {
        return new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 12, 0, 0, 0);
    }

    const date = new Date(anchor);
    const day = date.getDay();
    const daysUntilSunday = day === 0 ? 0 : 7 - day;
    date.setDate(date.getDate() + daysUntilSunday);
    date.setHours(12, 0, 0, 0);

    return date;
};

const buildPayCycleSelectionNotice = (
    active: SettlementSettings['pay_cycle'],
    selected: SettlementSettings['pay_cycle'],
) => {
    if (selected === active) {
        return null;
    }

    if (selected === 'daily') {
        return {
            tone: 'info' as const,
            title: 'Applies immediately',
            message: `Pay cycle will switch from ${payCycleLabel(active)} to Daily as soon as you save.`,
        };
    }

    const payoutDate = firstPayoutDateForCycle(selected);
    const payoutDateStr = payoutDate.toISOString().slice(0, 10);

    return {
        tone: 'info' as const,
        title: 'Mid-cycle transition',
        message: `Switching to ${payCycleLabel(selected)} now. Earnings from today until ${formatEffectiveDate(payoutDateStr)} will be paid as one ${payCycleLabel(selected).toLowerCase()} payout. ${payCycleLabel(active)} payouts stop immediately.`,
    };
};

const incentiveSettingApplies = (settings: SettlementSettings) =>
    accrualPayCycle(settings) === 'daily' && !settings.transition_in_progress;

export default function RiderSettlementsIndex({ settings: initialSettings }: Props) {
    const [settings, setSettings] = useState(initialSettings);
    const [payCycleSelection, setPayCycleSelection] = useState<
        SettlementSettings['pay_cycle']
    >(initialSettings.pay_cycle_scheduled ?? initialSettings.pay_cycle);
    const [settingsMessage, setSettingsMessage] = useState<string | null>(null);
    const [settingsMessageTone, setSettingsMessageTone] = useState<
        'success' | 'transition' | 'info'
    >('info');
    const [savingSettings, setSavingSettings] = useState(false);
    const [codDate, setCodDate] = useState(new Date().toISOString().slice(0, 10));
    const [payoutDate, setPayoutDate] = useState(new Date().toISOString().slice(0, 10));
    const [payoutWeekAnchor, setPayoutWeekAnchor] = useState(new Date().toISOString().slice(0, 10));
    const [payoutMonth, setPayoutMonth] = useState(new Date().toISOString().slice(0, 7));
    const [codRows, setCodRows] = useState<CodSummary[]>([]);
    const [payoutRows, setPayoutRows] = useState<PaySettlement[]>([]);
    const [payoutMeta, setPayoutMeta] = useState<PayoutMeta | null>(null);
    const [loadingCod, setLoadingCod] = useState(false);
    const [loadingPayouts, setLoadingPayouts] = useState(false);
    const [receiveAmounts, setReceiveAmounts] = useState<Record<number, string>>({});
    const [receiveOrderAmounts, setReceiveOrderAmounts] = useState<Record<number, string>>({});
    const [expandedCodRiders, setExpandedCodRiders] = useState<Record<number, boolean>>({});
    const [payRefs, setPayRefs] = useState<Record<number, string>>({});

    const loadCod = async () => {
        setLoadingCod(true);
        try {
            const { data } = await axios.get('/admin/rider-settlements/cod', {
                params: { date: codDate },
            });
            setCodRows(data.data ?? []);
        } finally {
            setLoadingCod(false);
        }
    };

    const loadPayouts = async (
        settingsSnapshot?: SettlementSettings,
        overrides?: { date?: string; month?: string; weekAnchor?: string },
    ) => {
        setLoadingPayouts(true);
        const snapshot = settingsSnapshot ?? settings;
        const cycle = accrualPayCycle(snapshot);
        try {
            const params =
                cycle === 'monthly'
                    ? { month: overrides?.month ?? payoutMonth }
                    : {
                          date:
                              cycle === 'weekly'
                                  ? startOfWeekMonday(overrides?.weekAnchor ?? payoutWeekAnchor)
                                  : (overrides?.date ?? payoutDate),
                      };
            const { data } = await axios.get('/admin/rider-settlements/payouts', { params });
            setPayoutRows(data.data ?? []);
            setPayoutMeta(data.meta ?? null);
        } finally {
            setLoadingPayouts(false);
        }
    };

    const refreshPayoutsForSettings = async (snapshot: SettlementSettings) => {
        const defaults = payoutFilterDefaults(snapshot);
        const cycle = accrualPayCycle(snapshot);

        if (cycle === 'monthly' && defaults.month) {
            setPayoutMonth(defaults.month);
        } else if (cycle === 'weekly' && defaults.weekAnchor) {
            setPayoutWeekAnchor(defaults.weekAnchor);
        } else if (defaults.date) {
            setPayoutDate(defaults.date);
        }

        await loadPayouts(snapshot, defaults);
    };

    useEffect(() => {
        loadCod();
        loadPayouts();
    }, []);

    const saveSettings = async () => {
        setSavingSettings(true);
        setSettingsMessage(null);
        try {
            const { data } = await axios.post<{
                message?: string;
                data: SettlementSettings;
                pay_cycle_save?: PayCycleSaveResult;
            }>('/admin/rider-settlements/settings', {
                pay_cycle: payCycleSelection,
                pay_cycle_anchor: settings.pay_cycle_anchor,
                cod_return_frequency: settings.cod_return_frequency,
                ...(incentiveSettingApplies(settings)
                    ? { incentive_pay_with_earnings: settings.incentive_pay_with_earnings }
                    : { incentive_pay_with_earnings: true }),
            });
            setSettings(data.data);
            setPayCycleSelection(data.data.pay_cycle_scheduled ?? data.data.pay_cycle);
            setSettingsMessage(
                data.message?.toString() ?? 'Rider settlement settings updated.',
            );
            setSettingsMessageTone(
                data.pay_cycle_save?.status === 'transition'
                    ? 'transition'
                    : data.pay_cycle_save?.status === 'immediate'
                      ? 'success'
                      : 'info',
            );

            if (data.pay_cycle_save?.status && data.pay_cycle_save.status !== 'unchanged') {
                await refreshPayoutsForSettings(data.data);
            } else {
                await loadPayouts(data.data);
            }
        } finally {
            setSavingSettings(false);
        }
    };

    const cancelScheduledPayCycle = async () => {
        setPayCycleSelection(activePayCycle(settings));
        setSavingSettings(true);
        setSettingsMessage(null);
        try {
            const { data } = await axios.post('/admin/rider-settlements/settings', {
                pay_cycle: activePayCycle(settings),
                pay_cycle_anchor: settings.pay_cycle_anchor,
                cod_return_frequency: settings.cod_return_frequency,
                incentive_pay_with_earnings: settings.incentive_pay_with_earnings,
            });
            setSettings(data.data);
            setPayCycleSelection(data.data.pay_cycle);
            setSettingsMessage('Scheduled pay cycle change cancelled.');
            setSettingsMessageTone('info');
            await refreshPayoutsForSettings(data.data);
        } finally {
            setSavingSettings(false);
        }
    };

    const hasPendingPayCycleChange =
        settings.has_pending_pay_cycle_change === true ||
        (settings.pay_cycle_scheduled != null &&
            settings.pay_cycle_scheduled !== activePayCycle(settings));

    const payoutPayCycle = accrualPayCycle(settings);
    const payCycleSelectionNotice = buildPayCycleSelectionNotice(
        activePayCycle(settings),
        payCycleSelection,
    );
    const showIncentiveSetting = incentiveSettingApplies(settings);
    const inPayCycleTransition =
        settings.transition_in_progress === true && settings.pay_cycle_scheduled != null;

    const markCodReceived = async (row: CodSummary) => {
        try {
            const amount = receiveAmounts[row.id] ?? String(row.cod_due);
            await axios.post(`/admin/rider-settlements/cod/${row.id}/receive`, { amount });
            await loadCod();
        } catch (error: unknown) {
            const message =
                axios.isAxiosError(error) && error.response?.data?.message
                    ? String(error.response.data.message)
                    : axios.isAxiosError(error) && error.response?.data?.errors?.amount?.[0]
                      ? String(error.response.data.errors.amount[0])
                      : 'Could not record COD receipt.';
            alert(message);
        }
    };

    const markCodReceivedAll = async (row: CodSummary) => {
        try {
            await axios.post(`/admin/rider-settlements/cod/${row.id}/receive-all`);
            await loadCod();
        } catch (error: unknown) {
            const message =
                axios.isAxiosError(error) && error.response?.data?.message
                    ? String(error.response.data.message)
                    : 'Could not receive all COD orders.';
            alert(message);
        }
    };

    const markCodOrderReceived = async (row: CodSummary, order: CodOrder) => {
        try {
            const amount = receiveOrderAmounts[order.assignment_id] ?? String(order.amount);
            await axios.post(
                `/admin/rider-settlements/cod/order/${order.assignment_id}/receive`,
                { amount },
            );
            await loadCod();
        } catch (error: unknown) {
            const message =
                axios.isAxiosError(error) && error.response?.data?.message
                    ? String(error.response.data.message)
                    : axios.isAxiosError(error) && error.response?.data?.errors?.amount?.[0]
                      ? String(error.response.data.errors.amount[0])
                      : 'Could not record COD order receipt.';
            alert(message);
        }
    };

    const markPaid = async (row: PaySettlement) => {
        try {
            await axios.post(`/admin/rider-settlements/payouts/${row.id}/mark-paid`, {
                payment_reference: payRefs[row.id] ?? '',
            });
            await loadPayouts();
        } catch (error: unknown) {
            const message =
                axios.isAxiosError(error) && error.response?.data?.message
                    ? String(error.response.data.message)
                    : 'Could not mark payout as paid.';
            alert(message);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Rider Settlements" />

            <div className="flex flex-col gap-6 p-4">
                <div className="flex items-center gap-2">
                    <Banknote className="h-6 w-6" />
                    <h1 className="text-2xl font-semibold">Rider Settlements</h1>
                </div>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg">
                            <Settings2 className="h-5 w-5" />
                            Settlement settings
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-4 md:grid-cols-2">
                        {inPayCycleTransition ? (
                            <div className="md:col-span-2 rounded-lg border border-blue-200 bg-blue-50/80 p-4">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium text-blue-950">
                                        Earnings accruing as
                                    </span>
                                    <Badge>{payCycleLabel(settings.pay_cycle_scheduled!)}</Badge>
                                    {settings.pay_cycle_first_payout_date ? (
                                        <span className="text-sm text-blue-800">
                                            until {formatEffectiveDate(settings.pay_cycle_first_payout_date)}
                                            {' · '}first payout then
                                        </span>
                                    ) : null}
                                </div>
                                <p className="mt-2 text-sm text-blue-900">
                                    {payCycleLabel(activePayCycle(settings))} payouts have stopped.
                                    Riders&apos; deliveries from{' '}
                                    {settings.pay_cycle_effective_from
                                        ? formatEffectiveDate(settings.pay_cycle_effective_from)
                                        : 'today'}{' '}
                                    count toward one {payCycleLabel(settings.pay_cycle_scheduled!).toLowerCase()}{' '}
                                    payout
                                    {settings.pay_cycle_first_payout_date
                                        ? ` on ${formatEffectiveDate(settings.pay_cycle_first_payout_date)}`
                                        : ''}
                                    .
                                </p>
                            </div>
                        ) : (
                            <div className="md:col-span-2 flex flex-wrap items-center gap-2">
                                <span className="text-sm text-muted-foreground">Pay cycle</span>
                                <Badge variant="secondary">
                                    {payCycleLabel(activePayCycle(settings))}
                                </Badge>
                            </div>
                        )}

                        {settingsMessage ? (
                            <Alert
                                className={
                                    settingsMessageTone === 'transition'
                                        ? 'md:col-span-2 border-blue-200 bg-blue-50'
                                        : settingsMessageTone === 'success'
                                          ? 'md:col-span-2 border-green-200 bg-green-50'
                                          : 'md:col-span-2 border-slate-200 bg-slate-50'
                                }
                            >
                                <AlertDescription
                                    className={
                                        settingsMessageTone === 'transition'
                                            ? 'text-blue-800'
                                            : settingsMessageTone === 'success'
                                              ? 'text-green-800'
                                              : 'text-slate-700'
                                    }
                                >
                                    {settingsMessage}
                                </AlertDescription>
                            </Alert>
                        ) : null}

                        <div className="space-y-2">
                            <Label>New pay cycle</Label>
                            <p className="text-xs text-muted-foreground">
                                Daily applies immediately. Weekly and monthly switch now;
                                the first payout covers earnings until the end of the current
                                week or month.
                            </p>
                            <Select
                                value={payCycleSelection}
                                onValueChange={(value) => {
                                    setPayCycleSelection(value as SettlementSettings['pay_cycle']);
                                    setSettingsMessage(null);
                                }}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="daily">Daily</SelectItem>
                                    <SelectItem value="weekly">Weekly</SelectItem>
                                    <SelectItem value="monthly">Monthly</SelectItem>
                                </SelectContent>
                            </Select>
                            {payCycleSelectionNotice ? (
                                <Alert
                                    className={
                                        payCycleSelectionNotice.tone === 'warning'
                                            ? 'border-amber-200 bg-amber-50'
                                            : 'border-blue-200 bg-blue-50'
                                    }
                                >
                                    <Info
                                        className={
                                            payCycleSelectionNotice.tone === 'warning'
                                                ? 'h-4 w-4 text-amber-700'
                                                : 'h-4 w-4 text-blue-700'
                                        }
                                    />
                                    <AlertTitle
                                        className={
                                            payCycleSelectionNotice.tone === 'warning'
                                                ? 'text-amber-900'
                                                : 'text-blue-900'
                                        }
                                    >
                                        {payCycleSelectionNotice.title}
                                    </AlertTitle>
                                    <AlertDescription
                                        className={
                                            payCycleSelectionNotice.tone === 'warning'
                                                ? 'text-amber-800'
                                                : 'text-blue-800'
                                        }
                                    >
                                        {payCycleSelectionNotice.message}
                                    </AlertDescription>
                                </Alert>
                            ) : null}
                        </div>
                        {showIncentiveSetting ? (
                            <div className="space-y-2">
                                <Label>Incentive paid with earnings</Label>
                                <p className="text-xs text-muted-foreground">
                                    Only applies on Daily pay cycle. Separate bonus track pays
                                    incentive every Monday as its own payout.
                                </p>
                                <Select
                                    value={settings.incentive_pay_with_earnings ? '1' : '0'}
                                    onValueChange={(value) =>
                                        setSettings((s) => ({
                                            ...s,
                                            incentive_pay_with_earnings: value === '1',
                                        }))
                                    }
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="1">Yes — attach to pay run</SelectItem>
                                        <SelectItem value="0">No — separate bonus track</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <Label>Weekly incentive</Label>
                                <p className="rounded-md border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
                                    Included in each {payCycleLabel(payoutPayCycle).toLowerCase()} payout
                                    with earnings and tips.
                                </p>
                            </div>
                        )}
                        <div className="md:col-span-2 flex flex-wrap items-center gap-3">
                            <Button onClick={saveSettings} disabled={savingSettings}>
                                {savingSettings ? 'Saving…' : 'Save settings'}
                            </Button>
                            {hasPendingPayCycleChange ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={cancelScheduledPayCycle}
                                    disabled={savingSettings}
                                >
                                    Cancel scheduled change
                                </Button>
                            ) : null}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>COD handovers</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex flex-wrap items-end gap-3">
                            <div className="space-y-2">
                                <Label>Date</Label>
                                <Input
                                    type="date"
                                    value={codDate}
                                    onChange={(e) => setCodDate(e.target.value)}
                                />
                            </div>
                            <Button variant="outline" onClick={loadCod} disabled={loadingCod}>
                                {loadingCod ? 'Loading…' : 'Refresh'}
                            </Button>
                        </div>
                        <div className="space-y-3">
                            {codRows.length === 0 ? (
                                <p className="text-sm text-muted-foreground">No COD due for this date.</p>
                            ) : (
                                codRows.map((row) => {
                                    const expanded = expandedCodRiders[row.id] ?? false;
                                    const orders = row.orders ?? [];

                                    return (
                                        <div
                                            key={row.id}
                                            className="rounded-lg border bg-card text-card-foreground"
                                        >
                                            <button
                                                type="button"
                                                className="flex w-full items-center justify-between gap-3 p-4 text-left"
                                                onClick={() =>
                                                    setExpandedCodRiders((current) => ({
                                                        ...current,
                                                        [row.id]: !expanded,
                                                    }))
                                                }
                                            >
                                                <div>
                                                    <div className="font-medium">{row.rider?.name}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {row.rider?.phone} · {row.order_count} order
                                                        {row.order_count === 1 ? '' : 's'}
                                                        {row.pending_count
                                                            ? ` · ${row.pending_count} pending rider payment`
                                                            : ''}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <div className="text-right">
                                                        <div className="font-semibold">
                                                            ₹{row.cod_due.toFixed(2)}
                                                        </div>
                                                        {(row.cod_pending ?? 0) > 0 ? (
                                                            <div className="text-xs text-muted-foreground">
                                                                ₹{row.cod_pending?.toFixed(2)} pending
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                    <Badge variant={statusBadge(row.status) as 'default'}>
                                                        {codStatusLabel(row.status)}
                                                    </Badge>
                                                </div>
                                            </button>

                                            {expanded ? (
                                                <div className="space-y-3 border-t px-4 py-4">
                                                    {orders.length === 0 ? (
                                                        <p className="text-sm text-muted-foreground">
                                                            No COD orders for this rider.
                                                        </p>
                                                    ) : (
                                                        orders.map((order) => (
                                                            <div
                                                                key={order.assignment_id}
                                                                className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2"
                                                            >
                                                                <div>
                                                                    <div className="font-medium">
                                                                        {order.order_no
                                                                            ? `#${order.order_no}`
                                                                            : `Order ${order.order_id}`}
                                                                    </div>
                                                                    <div className="text-xs text-muted-foreground">
                                                                        ₹{order.amount.toFixed(2)} ·{' '}
                                                                        {codStatusLabel(order.status)}
                                                                    </div>
                                                                </div>
                                                                {order.can_admin_receive ? (
                                                                    <div className="flex items-center gap-2">
                                                                        <Input
                                                                            className="w-28"
                                                                            placeholder="Amount"
                                                                            value={
                                                                                receiveOrderAmounts[
                                                                                    order.assignment_id
                                                                                ] ?? ''
                                                                            }
                                                                            onChange={(e) =>
                                                                                setReceiveOrderAmounts(
                                                                                    (m) => ({
                                                                                        ...m,
                                                                                        [order.assignment_id]:
                                                                                            e.target.value,
                                                                                    }),
                                                                                )
                                                                            }
                                                                        />
                                                                        <Button
                                                                            size="sm"
                                                                            onClick={() =>
                                                                                markCodOrderReceived(
                                                                                    row,
                                                                                    order,
                                                                                )
                                                                            }
                                                                        >
                                                                            Receive
                                                                        </Button>
                                                                    </div>
                                                                ) : order.status === 'received' ||
                                                                  order.status === 'partial' ? (
                                                                    <span className="text-sm text-green-700">
                                                                        Received
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-sm text-muted-foreground">
                                                                        Waiting for rider
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ))
                                                    )}

                                                    {row.can_admin_receive_all ? (
                                                        <div className="flex justify-end">
                                                            <Button
                                                                size="sm"
                                                                onClick={() => markCodReceivedAll(row)}
                                                            >
                                                                Receive all paid orders
                                                            </Button>
                                                        </div>
                                                    ) : null}
                                                </div>
                                            ) : null}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Payouts</CardTitle>
                        {inPayCycleTransition ? (
                            <p className="text-sm text-muted-foreground">
                                Showing {payCycleLabel(payoutPayCycle).toLowerCase()} accrual
                                {settings.pay_cycle_first_payout_date
                                    ? ` · first payout ${formatEffectiveDate(settings.pay_cycle_first_payout_date)}`
                                    : ''}
                            </p>
                        ) : null}
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="flex flex-wrap items-end gap-3">
                            {payoutPayCycle === 'daily' ? (
                                <div className="space-y-2">
                                    <Label>Date</Label>
                                    <Input
                                        type="date"
                                        value={payoutDate}
                                        onChange={(e) => setPayoutDate(e.target.value)}
                                    />
                                </div>
                            ) : null}
                            {payoutPayCycle === 'weekly' ? (
                                <div className="space-y-2">
                                    <Label>Week</Label>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setPayoutWeekAnchor((current) =>
                                                    shiftDate(current, -7),
                                                )
                                            }
                                        >
                                            Previous
                                        </Button>
                                        <span className="min-w-48 text-sm font-medium">
                                            {formatWeekRange(payoutWeekAnchor)}
                                        </span>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setPayoutWeekAnchor((current) =>
                                                    shiftDate(current, 7),
                                                )
                                            }
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            ) : null}
                            {payoutPayCycle === 'monthly' ? (
                                <div className="space-y-2">
                                    <Label>Month</Label>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setPayoutMonth((current) => shiftMonth(current, -1))
                                            }
                                        >
                                            Previous
                                        </Button>
                                        <Input
                                            type="month"
                                            className="w-44"
                                            value={payoutMonth}
                                            onChange={(e) => setPayoutMonth(e.target.value)}
                                        />
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                                setPayoutMonth((current) => shiftMonth(current, 1))
                                            }
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            ) : null}
                            <Button variant="outline" onClick={loadPayouts} disabled={loadingPayouts}>
                                {loadingPayouts ? 'Loading…' : 'Refresh'}
                            </Button>
                        </div>
                        {payoutMeta ? (
                            <p className="text-sm text-muted-foreground">
                                {payoutPayCycle === 'daily'
                                    ? `Showing payouts for ${payoutMeta.period_start}`
                                    : payoutPayCycle === 'weekly'
                                      ? `Showing payouts for ${formatWeekRange(payoutMeta.period_start)}`
                                      : `Showing payouts for ${formatMonthLabel(payoutMeta.period_start.slice(0, 7))}`}
                            </p>
                        ) : null}
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Rider</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>
                                        {payoutPayCycle === 'daily'
                                            ? 'Date'
                                            : payoutPayCycle === 'monthly'
                                              ? 'Month'
                                              : 'Week'}
                                    </TableHead>
                                    <TableHead>Breakdown</TableHead>
                                    <TableHead>Amount to pay</TableHead>
                                    <TableHead>COD</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {payoutRows.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={8} className="text-muted-foreground">
                                            {payoutPayCycle === 'daily'
                                                ? 'No payouts for this date. Daily payouts appear after COD is rider-paid and admin-received.'
                                                : 'No payouts for this period.'}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    payoutRows.map((row) => (
                                        <TableRow key={row.id}>
                                            <TableCell>
                                                <div className="font-medium">{row.rider?.name}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {row.rider?.phone}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-medium">
                                                    {row.payout_type ?? row.pay_cycle}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {formatPayoutPeriod(row, payoutPayCycle)}
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                Earnings ₹{row.delivery_earnings.toFixed(0)}
                                                {row.tips > 0 ? ` · Tips ₹${row.tips.toFixed(0)}` : ''}
                                                {row.incentive_bonus > 0
                                                    ? ` · Bonus ₹${row.incentive_bonus.toFixed(0)}`
                                                    : ''}
                                            </TableCell>
                                            <TableCell>₹{row.total_amount.toFixed(2)}</TableCell>
                                            <TableCell>
                                                {row.cod_total_days ? (
                                                    <span
                                                        className={
                                                            row.cod_period_cleared
                                                                ? 'text-green-700 text-sm'
                                                                : 'text-amber-700 text-sm'
                                                        }
                                                    >
                                                        {row.cod_cleared_days}/{row.cod_total_days} days
                                                    </span>
                                                ) : (
                                                    <span className="text-sm text-muted-foreground">—</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={statusBadge(row.status) as 'default'}>
                                                    {payoutStatusLabel(row.status)}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                {row.status === 'closed' ? (
                                                    <div className="flex flex-col gap-2">
                                                        {row.block_reason && !row.can_mark_paid ? (
                                                            <span className="text-xs text-amber-600">
                                                                {row.block_reason}
                                                            </span>
                                                        ) : null}
                                                        <div className="flex items-center gap-2">
                                                            <Input
                                                                className="w-36"
                                                                placeholder="Reference"
                                                                value={payRefs[row.id] ?? ''}
                                                                onChange={(e) =>
                                                                    setPayRefs((m) => ({
                                                                        ...m,
                                                                        [row.id]: e.target.value,
                                                                    }))
                                                                }
                                                            />
                                                            <Button
                                                                size="sm"
                                                                onClick={() => markPaid(row)}
                                                                disabled={row.can_mark_paid !== true}
                                                            >
                                                                Mark paid
                                                            </Button>
                                                        </div>
                                                    </div>
                                                ) : row.status === 'paid_pending_rider' ? (
                                                    <div className="text-sm">
                                                        <span className="font-medium text-green-700">Paid</span>
                                                        {row.payment_reference ? (
                                                            <span className="block text-xs text-muted-foreground">
                                                                Ref: {row.payment_reference}
                                                            </span>
                                                        ) : null}
                                                        <span className="block text-xs text-muted-foreground">
                                                            Waiting for rider confirmation
                                                        </span>
                                                    </div>
                                                ) : row.status === 'acknowledged' ? (
                                                    <div className="text-sm">
                                                        <span className="font-medium text-green-700">Paid</span>
                                                        {row.payment_reference ? (
                                                            <span className="block text-xs text-muted-foreground">
                                                                Ref: {row.payment_reference}
                                                            </span>
                                                        ) : null}
                                                        <span className="block text-xs text-muted-foreground">
                                                            Rider confirmed receipt
                                                        </span>
                                                    </div>
                                                ) : row.status === 'disputed' ? (
                                                    <span className="text-sm text-destructive">Rider disputed</span>
                                                ) : (
                                                    '—'
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
