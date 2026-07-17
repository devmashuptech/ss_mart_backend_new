import AppLayout from '@/layouts/app-layout';
import { Head } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
    AlertCircle,
    BellRing,
    CheckCircle2,
    Clock,
    FlaskConical,
    Link2,
    Mail,
    MessageSquare,
    RefreshCw,
    Save,
    Search,
    Send,
    Server,
    Tag,
    ToggleLeft,
    ToggleRight,
    Unlink,
    XCircle,
    Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { handleApiResponse, handleApiError } from '@/lib/toast';
import { toast } from 'sonner';
import type { BreadcrumbItem } from '@/types';

interface WaTrigger {
    enabled: boolean;
    template: string;
}

interface MailTrigger {
    enabled: boolean;
    subject: string;
    body: string;
}

interface SmtpConfig {
    host: string;
    port: string;
    username: string;
    password: string;
    from_name: string;
    from_email: string;
    encryption: string;
}

interface TemplateButton {
    type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';
    text: string;
    url?: string;
    phone_number?: string;
}

interface TemplateComponent {
    type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS';
    format?: string;
    text?: string;
    buttons?: TemplateButton[];
    example?: Record<string, unknown>;
}

interface MSG91Template {
    id: string;
    name: string;
    category: string;
    language: string;
    status: string;
    rejection_reason: string;
    code: TemplateComponent[];
    namespace?: string;
}

interface MSG91TemplateLanguage {
    id: string;
    name: string;
    language: string;
    status: string;
    rejection_reason: string;
    variables: string[];
    is_disabled: number;
    code: TemplateComponent[];
}

interface MSG91TemplateRaw {
    category: string;
    name: string;
    namespace: string;
    languages: MSG91TemplateLanguage[];
}

interface TriggerMapping {
    template_name: string;
    language: string;
    variable_mappings: { position: number; variable_key: string }[];
}

interface Props {
    whatsapp: Record<string, WaTrigger>;
    mail: Record<string, MailTrigger>;
    smtp: SmtpConfig;
    triggers: Record<string, string>;
    triggerMappings: Record<string, TriggerMapping>;
    isSuperAdmin: boolean;
    hasCustomCredentials: boolean;
}

/* ── Variable catalogue ── */
const AVAILABLE_VARIABLES = [
    { key: 'customer_name', label: 'Customer Name', group: 'Customer', example: 'John Doe' },
    { key: 'customer_phone', label: 'Customer Phone', group: 'Customer', example: '+91 98765 43210' },
    { key: 'order_id', label: 'Order ID', group: 'Order', example: 'ORD-1001' },
    { key: 'order_number', label: 'Order Number', group: 'Order', example: '#1001' },
    { key: 'order_total', label: 'Order Total', group: 'Order', example: '₹1,250.00' },
    { key: 'order_status', label: 'Order Status', group: 'Order', example: 'Confirmed' },
    { key: 'delivery_date', label: 'Delivery Date', group: 'Delivery', example: 'March 5, 2026' },
    { key: 'tracking_link', label: 'Tracking Link', group: 'Delivery', example: 'https://track.example.com/ORD-1001' },
    { key: 'delivery_partner', label: 'Delivery Partner', group: 'Delivery', example: 'Delhivery' },
    { key: 'delivery_status', label: 'Delivery Status', group: 'Delivery', example: 'Out for Delivery' },
    { key: 'delivery_address', label: 'Delivery Address', group: 'Address', example: '123, Main Street, Andheri' },
    { key: 'city', label: 'City', group: 'Address', example: 'Mumbai' },
    { key: 'pincode', label: 'Pincode', group: 'Address', example: '400001' },
    { key: 'payment_link', label: 'Payment Link', group: 'Payment', example: 'https://pay.example.com/xyz123' },
    { key: 'payment_mode', label: 'Payment Mode', group: 'Payment', example: 'COD' },
    { key: 'store_name', label: 'Store Name', group: 'Store', example: 'My Awesome Store' },
    { key: 'store_phone', label: 'Store Phone', group: 'Store', example: '+91 90000 00000' },
    { key: 'rejection_reason', label: 'Rejection Reason', group: 'Return', example: 'Item already used' },
    { key: 'return_reason', label: 'Return Reason', group: 'Return', example: 'Wrong item delivered' },
    { key: 'agent_name', label: 'Agent Name', group: 'Delivery', example: 'Ravi Kumar' },
    { key: 'eta', label: 'ETA / Expected Time', group: 'Delivery', example: '3:00 PM today' },
] as const;

function getVarByKey(key: string) {
    return AVAILABLE_VARIABLES.find((v) => v.key === key);
}

const VAR_GROUPS = ['Customer', 'Order', 'Delivery', 'Address', 'Payment', 'Store', 'Return'];

/* ── Per-trigger starter variable keys (for auto-mapping on template select) ── */
const TRIGGER_STARTERS: Record<string, { varKeys: string[] }> = {
    order_placed: { varKeys: ['customer_name', 'order_number', 'order_total'] },
    order_assigned: { varKeys: ['customer_name', 'order_number', 'delivery_partner', 'delivery_date'] },
    picked_up: { varKeys: ['customer_name', 'order_number', 'delivery_partner'] },
    out_for_delivery: { varKeys: ['customer_name', 'order_number', 'tracking_link'] },
    arriving_early: { varKeys: ['customer_name', 'order_number'] },
    delivery_delayed: { varKeys: ['customer_name', 'order_number', 'delivery_date'] },
    delivered: { varKeys: ['customer_name', 'order_number', 'store_name'] },
    return_scheduled: { varKeys: ['customer_name', 'order_number', 'delivery_address'] },
    return_picked_up: { varKeys: ['customer_name', 'order_number'] },
    cod_to_prepaid: { varKeys: ['customer_name', 'order_number', 'payment_link'] },
    order_confirmed: { varKeys: ['customer_name', 'order_number', 'order_total'] },
    order_cancelled: { varKeys: ['customer_name', 'order_number', 'store_phone'] },
    order_completed: { varKeys: ['customer_name', 'order_number', 'store_name'] },
    admin_order_notification: { varKeys: ['order_number', 'order_total', 'payment_mode', 'delivery_address', 'delivery_date', 'customer_phone'] },
    return_rejected: { varKeys: ['customer_name', 'order_number', 'rejection_reason', 'store_phone'] },
};

function getBodyText(template: MSG91Template): string {
    const bodyComp = template.code?.find((c) => c.type === 'BODY');
    return bodyComp?.text ?? '';
}

function countVars(text: string): number {
    const matches = text.match(/\{\{\d+\}\}/g);
    return matches ? new Set(matches.map((m) => m.replace(/[{}]/g, ''))).size : 0;
}

function StatusBadge({ status }: { status: string }) {
    const s = status?.toUpperCase();
    if (s === 'APPROVED')
        return (
            <Badge className="gap-1 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                <CheckCircle2 className="h-3 w-3" /> Approved
            </Badge>
        );
    if (s === 'PENDING' || s === 'IN_APPEAL' || s === 'PENDING_DELETION')
        return (
            <Badge className="gap-1 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
                <Clock className="h-3 w-3" /> Pending
            </Badge>
        );
    if (s === 'REJECTED' || s === 'DISABLED')
        return (
            <Badge className="gap-1 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                <XCircle className="h-3 w-3" /> Rejected
            </Badge>
        );
    return (
        <Badge variant="secondary" className="gap-1">
            <AlertCircle className="h-3 w-3" /> {status || 'Unknown'}
        </Badge>
    );
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Message Settings', href: '/admin/message-settings' },
];

// ─── Toggle Switch ─────────────────────────────────────────────────────────

function Toggle({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
    return (
        <button
            type="button"
            onClick={onToggle}
            className={`flex items-center gap-1.5 text-sm font-medium transition-colors ${enabled ? 'text-green-600' : 'text-muted-foreground'}`}
        >
            {enabled
                ? <ToggleRight className="w-8 h-8 text-green-600" />
                : <ToggleLeft className="w-8 h-8 text-muted-foreground" />
            }
            {enabled ? 'Enabled' : 'Disabled'}
        </button>
    );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function MessageSettingsIndex({ whatsapp, mail, smtp, triggers, triggerMappings, isSuperAdmin, hasCustomCredentials }: Props) {
    // Regular admins without personal MSG91 credentials use ENV defaults and cannot
    // edit mappings/fallback templates — those are managed by the super admin.
    const canEdit = isSuperAdmin || hasCustomCredentials;

    const [waForm, setWaForm] = useState<Record<string, WaTrigger>>(
        Object.fromEntries(
            Object.entries(whatsapp).map(([k, v]) => [k, { ...v }])
        )
    );

    const [mailForm, setMailForm] = useState<Record<string, MailTrigger>>(
        Object.fromEntries(
            Object.entries(mail).map(([k, v]) => [k, { ...v }])
        )
    );

    const [smtpForm, setSmtpForm] = useState<SmtpConfig>({ ...smtp });

    const [savingWa, setSavingWa] = useState(false);
    const [savingMail, setSavingMail] = useState(false);
    const [savingSmtp, setSavingSmtp] = useState(false);

    // ── Trigger mappings state
    const [localMappings, setLocalMappings] = useState<Record<string, TriggerMapping>>({ ...triggerMappings });
    const [templates, setTemplates] = useState<MSG91Template[]>([]);
    const [loadingTemplates, setLoadingTemplates] = useState(false);

    // Trigger-first dialog
    const [triggerDialogOpen, setTriggerDialogOpen] = useState(false);
    const [triggerDialogKey, setTriggerDialogKey] = useState('');
    const [triggerDialogSelectedTpl, setTriggerDialogSelectedTpl] = useState<MSG91Template | null>(null);
    const [triggerDialogVarMappings, setTriggerDialogVarMappings] = useState<Record<number, string>>({});
    const [triggerDialogSearch, setTriggerDialogSearch] = useState('');
    const [savingTriggerDialog, setSavingTriggerDialog] = useState(false);

    // Delete mapping
    const [deleteMappingKey, setDeleteMappingKey] = useState<string | null>(null);
    const [deletingMapping, setDeletingMapping] = useState(false);

    // Test message
    const [testDialogOpen, setTestDialogOpen] = useState(false);
    const [testTriggerKey, setTestTriggerKey] = useState('');
    const [testPhone, setTestPhone] = useState('');
    const [testSampleValues, setTestSampleValues] = useState<Record<number, string>>({});
    const [sendingTest, setSendingTest] = useState(false);

    // WhatsApp helpers
    const setWa = (key: string, field: keyof WaTrigger, value: string | boolean) =>
        setWaForm(prev => ({ ...prev, [key]: { ...prev[key], [field]: value } }));

    // Mail helpers
    const setMailField = (key: string, field: keyof MailTrigger, value: string | boolean) =>
        setMailForm(prev => ({ ...prev, [key]: { ...prev[key], [field]: value } }));

    // ── Fetch MSG91 templates for the assign dialog
    const fetchTemplates = useCallback(async () => {
        if (!canEdit) return;
        setLoadingTemplates(true);
        try {
            const res = await axios.get('/admin/whatsapp-templates/list');
            const raw = res.data;
            const rawList: MSG91TemplateRaw[] = Array.isArray(raw?.data) ? raw.data : [];
            const flat: MSG91Template[] = rawList.flatMap((tpl) =>
                (tpl.languages ?? []).map((lang) => ({
                    id: lang.id,
                    name: lang.name,
                    category: tpl.category,
                    language: lang.language,
                    status: lang.status,
                    rejection_reason: lang.rejection_reason,
                    code: lang.code,
                    namespace: tpl.namespace,
                })),
            );
            setTemplates(flat);
        } catch {
            toast.error('Failed to fetch WhatsApp templates from MSG91.');
        } finally {
            setLoadingTemplates(false);
        }
    }, [canEdit]);

    useEffect(() => {
        fetchTemplates();
    }, [fetchTemplates]);

    // ── Trigger-first dialog
    const openTriggerDialog = (key: string) => {
        const existing = localMappings[key];
        const initMappings: Record<number, string> = {};
        let initTpl: MSG91Template | null = null;
        if (existing) {
            initTpl = templates.find((t) => t.name === existing.template_name) ?? null;
            existing.variable_mappings.forEach((vm) => { initMappings[vm.position] = vm.variable_key; });
        }
        setTriggerDialogKey(key);
        setTriggerDialogSelectedTpl(initTpl);
        setTriggerDialogVarMappings(initMappings);
        setTriggerDialogSearch('');
        setTriggerDialogOpen(true);
    };

    const handleSaveTriggerDialog = async () => {
        if (!triggerDialogSelectedTpl) return toast.error('Please select a template.');
        setSavingTriggerDialog(true);
        try {
            const variable_mappings = Object.entries(triggerDialogVarMappings)
                .filter(([, vk]) => vk)
                .map(([pos, vk]) => ({ position: Number(pos), variable_key: vk }));
            await axios.post('/admin/whatsapp-trigger-mappings', {
                trigger_key: triggerDialogKey,
                template_name: triggerDialogSelectedTpl.name,
                language: triggerDialogSelectedTpl.language,
                variable_mappings,
            });
            toast.success(`"${triggerDialogSelectedTpl.name}" linked to ${triggers[triggerDialogKey]} trigger.`);
            setLocalMappings((m) => ({
                ...m,
                [triggerDialogKey]: {
                    template_name: triggerDialogSelectedTpl.name,
                    language: triggerDialogSelectedTpl.language,
                    variable_mappings,
                },
            }));
            setTriggerDialogOpen(false);
        } catch (e: unknown) {
            const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to save mapping.';
            toast.error(msg);
        } finally {
            setSavingTriggerDialog(false);
        }
    };

    // ── Delete mapping
    const handleDeleteMapping = async () => {
        if (!deleteMappingKey) return;
        setDeletingMapping(true);
        try {
            await axios.delete(`/admin/whatsapp-trigger-mappings/${deleteMappingKey}`);
            toast.success('Trigger mapping removed.');
            setLocalMappings((m) => { const c = { ...m }; delete c[deleteMappingKey]; return c; });
            setDeleteMappingKey(null);
        } catch {
            toast.error('Failed to remove mapping.');
        } finally {
            setDeletingMapping(false);
        }
    };

    // ── Test message
    const openTestDialog = (key: string) => {
        const mapping = localMappings[key];
        if (!mapping) return;
        const prefilled: Record<number, string> = {};
        mapping.variable_mappings.forEach(({ position, variable_key }) => {
            const varDef = getVarByKey(variable_key);
            prefilled[position] = varDef?.example ?? '';
        });
        setTestTriggerKey(key);
        setTestSampleValues(prefilled);
        setTestPhone('');
        setTestDialogOpen(true);
    };

    const handleSendTest = async () => {
        if (!testPhone.trim()) return toast.error('Enter a phone number to send the test to.');
        setSendingTest(true);
        try {
            const res = await axios.post('/admin/whatsapp-test-message', {
                trigger_key: testTriggerKey,
                phone: testPhone.trim(),
                sample_values: testSampleValues,
            });
            toast.success(res.data?.message ?? 'Test message sent!');
            setTestDialogOpen(false);
        } catch (e: unknown) {
            const err = e as { response?: { data?: { message?: string } } };
            toast.error(err?.response?.data?.message ?? 'Failed to send test message.');
        } finally {
            setSendingTest(false);
        }
    };

    const handleSaveWa = async () => {
        setSavingWa(true);
        try {
            const response = await axios.post('/admin/message-settings/whatsapp', { triggers: waForm });
            handleApiResponse(response);
        } catch (err) {
            handleApiError(err);
        } finally {
            setSavingWa(false);
        }
    };

    const handleSaveMail = async () => {
        setSavingMail(true);
        try {
            const response = await axios.post('/admin/message-settings/mail', { triggers: mailForm });
            handleApiResponse(response);
        } catch (err) {
            handleApiError(err);
        } finally {
            setSavingMail(false);
        }
    };

    const handleSaveSmtp = async () => {
        setSavingSmtp(true);
        try {
            const response = await axios.post('/admin/message-settings/smtp', smtpForm);
            handleApiResponse(response);
        } catch (err) {
            handleApiError(err);
        } finally {
            setSavingSmtp(false);
        }
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Message Settings" />

            <div className="space-y-6 p-6">
                {/* Page header */}
                <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10">
                            <BellRing className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold tracking-tight">Message Settings</h1>
                            <p className="text-sm text-muted-foreground">
                                Configure WhatsApp (MSG91) and email triggers for order lifecycle events.
                            </p>
                        </div>
                    </div>
                    <a href="/admin/whatsapp-templates">
                        <Button variant="outline" size="sm" className="gap-1.5">
                            <MessageSquare className="w-4 h-4" />
                            WhatsApp Templates
                        </Button>
                    </a>
                </div>

                <Tabs defaultValue="whatsapp">
                    <TabsList className="mb-2">
                        <TabsTrigger value="whatsapp" className="flex items-center gap-1.5">
                            <MessageSquare className="w-4 h-4" /> WhatsApp (MSG91)
                        </TabsTrigger>
                        <TabsTrigger value="email" className="flex items-center gap-1.5">
                            <Mail className="w-4 h-4" /> Email
                        </TabsTrigger>
                    </TabsList>

                    {/* ── WhatsApp Tab ── */}
                    <TabsContent value="whatsapp" className="space-y-4">
                        <Card>
                            <CardHeader className="pb-3 flex flex-row items-start justify-between flex-wrap gap-2">
                                <div>
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <MessageSquare className="w-4 h-4 text-muted-foreground" />
                                        MSG91 WhatsApp Triggers
                                        <span className="text-xs font-normal text-muted-foreground">
                                            ({Object.keys(localMappings).length}/{Object.keys(triggers).length} mapped)
                                        </span>
                                    </CardTitle>
                                    <CardDescription className="mt-1">
                                        Enable each trigger, set a fallback template name, and link an approved MSG91 template with variable bindings.
                                    </CardDescription>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Button variant="outline" size="sm" onClick={fetchTemplates} disabled={loadingTemplates} className="text-xs">
                                        <RefreshCw className={`w-3 h-3 mr-1 ${loadingTemplates ? 'animate-spin' : ''}`} />
                                        {loadingTemplates ? 'Loading…' : 'Refresh Templates'}
                                    </Button>
                                    <Button size="sm" onClick={handleSaveWa} disabled={savingWa}>
                                        <Save className="w-4 h-4 mr-2" />
                                        {savingWa ? 'Saving…' : 'Save'}
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="pl-4">Trigger</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Fallback Template</TableHead>
                                            <TableHead>Mapped Template</TableHead>
                                            <TableHead className="text-right pr-4">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {Object.entries(triggers).map(([key, label]) => {
                                            const mapping = localMappings[key];
                                            const linkedTpl = mapping ? templates.find((t) => t.name === mapping.template_name) : undefined;
                                            return (
                                                <TableRow key={key}>
                                                    {/* Trigger name */}
                                                    <TableCell className="pl-4">
                                                        <div className="flex flex-col gap-0.5">
                                                            <span className="text-sm font-medium">{label}</span>
                                                            <span className="font-mono text-[10px] text-muted-foreground">{key}</span>
                                                        </div>
                                                    </TableCell>

                                                    {/* Enable toggle */}
                                                    <TableCell>
                                                        <Toggle
                                                            enabled={waForm[key]?.enabled ?? false}
                                                            onToggle={() => setWa(key, 'enabled', !(waForm[key]?.enabled))}
                                                        />
                                                    </TableCell>

                                                    {/* Fallback template name input */}
                                                    <TableCell className="min-w-[180px]">
                                                        <Input
                                                            value={waForm[key]?.template ?? ''}
                                                            onChange={e => setWa(key, 'template', e.target.value)}
                                                            placeholder="e.g. order_placed_notify"
                                                            className="h-8 text-xs font-mono"
                                                            disabled={!canEdit || !waForm[key]?.enabled}
                                                            title={!canEdit ? 'Add your MSG91 credentials to unlock' : undefined}
                                                        />
                                                    </TableCell>

                                                    {/* Mapped template + status */}
                                                    <TableCell>
                                                        {mapping ? (
                                                            <div className="flex flex-col gap-1">
                                                                <span className="font-mono text-xs font-medium">{mapping.template_name}</span>
                                                                <div className="flex items-center gap-1.5">
                                                                    {linkedTpl ? (
                                                                        <StatusBadge status={linkedTpl.status} />
                                                                    ) : (
                                                                        <span className="text-[10px] text-muted-foreground italic">Not in loaded list</span>
                                                                    )}
                                                                    {mapping.variable_mappings.length > 0 && (
                                                                        <span className="text-[10px] text-muted-foreground">
                                                                            · {mapping.variable_mappings.length} var(s)
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded px-2 py-0.5">
                                                                <AlertCircle className="w-3 h-3" /> Not mapped
                                                            </span>
                                                        )}
                                                    </TableCell>

                                                    {/* Actions */}
                                                    <TableCell className="text-right pr-4">
                                                        <div className="flex items-center justify-end gap-1">
                                                            {canEdit && (
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="text-xs h-7"
                                                                    onClick={() => openTriggerDialog(key)}
                                                                >
                                                                    <Link2 className="w-3 h-3 mr-1" />
                                                                    {mapping ? 'Change' : 'Assign'}
                                                                </Button>
                                                            )}
                                                            {mapping && (
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="text-xs h-7 border-indigo-300 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/20"
                                                                    title="Send test message"
                                                                    onClick={() => openTestDialog(key)}
                                                                >
                                                                    <FlaskConical className="w-3 h-3 mr-1" />
                                                                    Test
                                                                </Button>
                                                            )}
                                                            {canEdit && mapping && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-7 w-7 text-destructive hover:text-destructive/80"
                                                                    title="Remove mapping"
                                                                    onClick={() => setDeleteMappingKey(key)}
                                                                >
                                                                    <Unlink className="w-3.5 h-3.5" />
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* ── Email Tab ── */}
                    <TabsContent value="email" className="space-y-4">

                        {/* SMTP Config */}
                        <Card>
                            <CardHeader className="pb-3 flex flex-row items-start justify-between">
                                <div>
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <Server className="w-4 h-4 text-muted-foreground" />
                                        SMTP Configuration
                                    </CardTitle>
                                    <CardDescription className="mt-1">
                                        Outgoing mail server settings stored in the database — no .env change required.
                                    </CardDescription>
                                </div>
                                <Button size="sm" onClick={handleSaveSmtp} disabled={savingSmtp}>
                                    <Save className="w-4 h-4 mr-2" />
                                    {savingSmtp ? 'Saving…' : 'Save SMTP'}
                                </Button>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                    <div className="space-y-1.5">
                                        <Label>SMTP Host</Label>
                                        <Input
                                            value={smtpForm.host}
                                            onChange={e => setSmtpForm(p => ({ ...p, host: e.target.value }))}
                                            placeholder="smtp.gmail.com"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Port</Label>
                                        <Input
                                            type="number"
                                            value={smtpForm.port}
                                            onChange={e => setSmtpForm(p => ({ ...p, port: e.target.value }))}
                                            placeholder="587"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Encryption</Label>
                                        <Select
                                            value={smtpForm.encryption}
                                            onValueChange={v => setSmtpForm(p => ({ ...p, encryption: v }))}
                                        >
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="tls">TLS</SelectItem>
                                                <SelectItem value="ssl">SSL</SelectItem>
                                                <SelectItem value="none">None</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Username / Email</Label>
                                        <Input
                                            value={smtpForm.username}
                                            onChange={e => setSmtpForm(p => ({ ...p, username: e.target.value }))}
                                            placeholder="you@gmail.com"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>Password / App Password</Label>
                                        <Input
                                            type="password"
                                            value={smtpForm.password}
                                            onChange={e => setSmtpForm(p => ({ ...p, password: e.target.value }))}
                                            placeholder="••••••••"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label>From Name</Label>
                                        <Input
                                            value={smtpForm.from_name}
                                            onChange={e => setSmtpForm(p => ({ ...p, from_name: e.target.value }))}
                                            placeholder="My Store"
                                        />
                                    </div>
                                    <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                                        <Label>From Email</Label>
                                        <Input
                                            type="email"
                                            value={smtpForm.from_email}
                                            onChange={e => setSmtpForm(p => ({ ...p, from_email: e.target.value }))}
                                            placeholder="noreply@mystore.com"
                                            className="max-w-sm"
                                        />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Email Triggers */}
                        <Card>
                            <CardHeader className="pb-3 flex flex-row items-start justify-between">
                                <div>
                                    <CardTitle className="text-base flex items-center gap-2">
                                        <Mail className="w-4 h-4 text-muted-foreground" />
                                        Email Triggers
                                    </CardTitle>
                                    <CardDescription className="mt-1">
                                        Configure subject and body for each trigger. Use {'{order_no}'}, {'{customer_name}'}, {'{amount}'}, {'{status}'} as placeholders.
                                    </CardDescription>
                                </div>
                                <Button size="sm" onClick={handleSaveMail} disabled={savingMail}>
                                    <Save className="w-4 h-4 mr-2" />
                                    {savingMail ? 'Saving…' : 'Save'}
                                </Button>
                            </CardHeader>
                            <CardContent className="space-y-0 divide-y divide-border">
                                {Object.entries(triggers).map(([key, label]) => (
                                    <div key={key} className="py-5 space-y-3">
                                        {/* Row header */}
                                        <div className="flex items-center justify-between gap-4">
                                            <div>
                                                <p className="font-medium text-sm">{label}</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    Event: <code className="bg-muted px-1 rounded">{key}</code>
                                                </p>
                                            </div>
                                            <Toggle
                                                enabled={mailForm[key]?.enabled ?? false}
                                                onToggle={() => setMailField(key, 'enabled', !(mailForm[key]?.enabled))}
                                            />
                                        </div>

                                        {/* Subject + Body */}
                                        {mailForm[key]?.enabled && (
                                            <div className="grid grid-cols-1 gap-3 pl-0">
                                                <div className="space-y-1.5">
                                                    <Label className="text-xs">Subject</Label>
                                                    <Input
                                                        value={mailForm[key]?.subject ?? ''}
                                                        onChange={e => setMailField(key, 'subject', e.target.value)}
                                                        placeholder={`Your order {order_no} — ${label}`}
                                                    />
                                                </div>
                                                <div className="space-y-1.5">
                                                    <Label className="text-xs">Body (HTML or plain text)</Label>
                                                    <Textarea
                                                        rows={4}
                                                        value={mailForm[key]?.body ?? ''}
                                                        onChange={e => setMailField(key, 'body', e.target.value)}
                                                        placeholder={`Hi {customer_name},\n\nYour order {order_no} is now ${label.toLowerCase()}.\n\nThank you for shopping with us!`}
                                                        className="font-mono text-sm resize-y"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            {/* ── Assign Template to Trigger Dialog ── */}
            <Dialog open={triggerDialogOpen} onOpenChange={(o) => { setTriggerDialogOpen(o); if (!o) { setTriggerDialogKey(''); setTriggerDialogSelectedTpl(null); } }}>
                <DialogContent className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden p-0">
                    <DialogHeader className="shrink-0 border-b px-6 py-4">
                        <DialogTitle className="flex items-center gap-2">
                            <Zap className="w-4 h-4 text-indigo-500" />
                            Assign Template — {triggers[triggerDialogKey] ?? triggerDialogKey}
                        </DialogTitle>
                        <DialogDescription>
                            Pick an existing approved template and map its variables to order/customer data fields.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-4 overflow-y-auto px-6 py-4">
                        {/* Template picker */}
                        <div className="flex flex-col gap-2">
                            <Label className="text-sm font-medium flex items-center gap-1.5">
                                <Search className="w-3.5 h-3.5" /> Select Template
                            </Label>
                            <Input
                                placeholder="Filter by template name…"
                                value={triggerDialogSearch}
                                onChange={(e) => setTriggerDialogSearch(e.target.value)}
                                className="text-sm"
                            />
                            {templates.length === 0 ? (
                                <div className="flex items-center gap-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    No templates loaded. Click <strong>Refresh Templates</strong> above to fetch them from MSG91.
                                </div>
                            ) : (
                                <div className="rounded-md border divide-y max-h-52 overflow-y-auto">
                                    {templates
                                        .filter((t) => !triggerDialogSearch || t.name.toLowerCase().includes(triggerDialogSearch.toLowerCase()))
                                        .map((t) => {
                                            const selected = triggerDialogSelectedTpl?.id === t.id;
                                            return (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => {
                                                        setTriggerDialogSelectedTpl(t);
                                                        const starter = (TRIGGER_STARTERS as Record<string, { varKeys: string[] }>)[triggerDialogKey];
                                                        if (starter) {
                                                            const pre: Record<number, string> = {};
                                                            starter.varKeys.forEach((vk: string, idx: number) => { pre[idx + 1] = vk; });
                                                            setTriggerDialogVarMappings(pre);
                                                        } else {
                                                            setTriggerDialogVarMappings({});
                                                        }
                                                    }}
                                                    className={`w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors ${selected ? 'bg-indigo-50 dark:bg-indigo-950/30' : 'hover:bg-muted/50'}`}
                                                >
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="font-mono text-sm font-medium">{t.name}</span>
                                                        <span className="text-xs text-muted-foreground">{t.category} · {t.language}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0 ml-3">
                                                        <StatusBadge status={t.status} />
                                                        {selected && <CheckCircle2 className="w-4 h-4 text-indigo-500 shrink-0" />}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                </div>
                            )}
                        </div>

                        {triggerDialogSelectedTpl && (() => {
                            const body = getBodyText(triggerDialogSelectedTpl);
                            const vc = countVars(body);
                            return (
                                <>
                                    <Separator />
                                    {body && (
                                        <div className="flex flex-col gap-1.5">
                                            <Label className="text-sm font-medium">Template Body Preview</Label>
                                            <div className="rounded-md bg-muted/50 border px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap font-mono">
                                                {body}
                                            </div>
                                        </div>
                                    )}
                                    {vc > 0 ? (
                                        <div className="flex flex-col gap-2.5">
                                            <div>
                                                <Label className="text-sm font-medium">Variable Mappings</Label>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    Map each <code className="bg-muted px-1 rounded">{'{{n}}'}</code> placeholder to the data injected at send time.
                                                </p>
                                            </div>
                                            {Array.from({ length: vc }, (_, i) => {
                                                const pos = i + 1;
                                                const mapped = triggerDialogVarMappings[pos] ?? '';
                                                return (
                                                    <div key={i} className="grid grid-cols-[auto_1fr] items-center gap-3">
                                                        <span className="rounded bg-muted px-2 py-1 font-mono text-xs font-semibold shrink-0">
                                                            {`{{${pos}}}`}
                                                        </span>
                                                        <Select
                                                            value={mapped || '__none__'}
                                                            onValueChange={(v) =>
                                                                setTriggerDialogVarMappings((m) => ({
                                                                    ...m,
                                                                    [pos]: v === '__none__' ? '' : v,
                                                                }))
                                                            }
                                                        >
                                                            <SelectTrigger className="h-9 text-xs">
                                                                <SelectValue placeholder="Maps to…" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="__none__">— Not mapped —</SelectItem>
                                                                {VAR_GROUPS.map((group) => (
                                                                    <div key={group}>
                                                                        <div className="px-2 py-1 text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">{group}</div>
                                                                        {AVAILABLE_VARIABLES.filter((v) => v.group === group).map((v) => (
                                                                            <SelectItem key={v.key} value={v.key}>{v.label}</SelectItem>
                                                                        ))}
                                                                    </div>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-muted-foreground rounded-md border border-dashed px-3 py-2">
                                            This template has no variables — it will be sent as-is.
                                        </p>
                                    )}
                                </>
                            );
                        })()}
                    </div>

                    <div className="shrink-0 flex justify-end gap-2 border-t px-6 py-4">
                        <Button variant="outline" onClick={() => setTriggerDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSaveTriggerDialog} disabled={savingTriggerDialog || !triggerDialogSelectedTpl}>
                            <Link2 className="w-4 h-4 mr-2" />
                            {savingTriggerDialog ? 'Saving…' : 'Save Mapping'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* ── Send Test Message Dialog ── */}
            <Dialog open={testDialogOpen} onOpenChange={(o) => { setTestDialogOpen(o); if (!o) setTestTriggerKey(''); }}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <FlaskConical className="w-4 h-4 text-indigo-500" />
                            Send Test Message — {triggers[testTriggerKey] ?? testTriggerKey}
                        </DialogTitle>
                        <DialogDescription>
                            Enter a phone number and confirm sample values. We'll send the mapped template so you can verify it looks correct.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-4 py-1">
                        {localMappings[testTriggerKey] && (
                            <div className="flex items-center gap-2 rounded-md bg-muted/60 border px-3 py-2 text-xs">
                                <Tag className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                <span>Template: <span className="font-mono font-medium">{localMappings[testTriggerKey].template_name}</span></span>
                                <span className="ml-auto rounded bg-muted px-1.5 py-0.5 font-mono">{localMappings[testTriggerKey].language}</span>
                            </div>
                        )}

                        <div className="flex flex-col gap-1.5">
                            <Label className="text-sm">
                                Recipient Phone <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                placeholder="e.g. 919876543210 (with country code, no +)"
                                value={testPhone}
                                onChange={(e) => setTestPhone(e.target.value.replace(/\D/g, ''))}
                                className="font-mono text-sm"
                            />
                            <p className="text-xs text-muted-foreground">Digits only, including country code (e.g. 91 for India).</p>
                        </div>

                        {localMappings[testTriggerKey]?.variable_mappings?.length > 0 && (
                            <div className="flex flex-col gap-2.5">
                                <div>
                                    <Label className="text-sm font-medium">Sample Values</Label>
                                    <p className="text-xs text-muted-foreground mt-0.5">Pre-filled with example data. Edit before sending if needed.</p>
                                </div>
                                {localMappings[testTriggerKey].variable_mappings
                                    .sort((a, b) => a.position - b.position)
                                    .map(({ position, variable_key }) => {
                                        const varDef = getVarByKey(variable_key);
                                        return (
                                            <div key={position} className="grid grid-cols-[auto_1fr] items-center gap-3">
                                                <div className="flex flex-col items-center shrink-0 gap-0.5">
                                                    <span className="rounded bg-muted px-2 py-1 font-mono text-xs font-semibold">
                                                        {`{{${position}}}`}
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground text-center">{varDef?.label ?? variable_key}</span>
                                                </div>
                                                <Input
                                                    value={testSampleValues[position] ?? ''}
                                                    onChange={(e) => setTestSampleValues((v) => ({ ...v, [position]: e.target.value }))}
                                                    placeholder={varDef?.example ?? `Value for {{${position}}}`}
                                                    className="text-sm"
                                                />
                                            </div>
                                        );
                                    })}
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t">
                        <Button variant="outline" onClick={() => setTestDialogOpen(false)}>Cancel</Button>
                        <Button
                            onClick={handleSendTest}
                            disabled={sendingTest || !testPhone.trim()}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white"
                        >
                            <Send className="w-4 h-4 mr-2" />
                            {sendingTest ? 'Sending…' : 'Send Test'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* ── Remove Mapping Confirm Dialog ── */}
            <AlertDialog open={!!deleteMappingKey} onOpenChange={(open) => !open && setDeleteMappingKey(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Unlink className="w-4 h-4" /> Remove Trigger Mapping?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            This will unlink the{' '}
                            <strong>{deleteMappingKey ? (triggers[deleteMappingKey] ?? deleteMappingKey) : ''}</strong>{' '}
                            trigger from its template. The trigger will stop sending WhatsApp messages until a new template is linked.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/80"
                            onClick={handleDeleteMapping}
                            disabled={deletingMapping}
                        >
                            {deletingMapping ? 'Removing…' : 'Remove Mapping'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </AppLayout >
    );
}

