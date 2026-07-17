import { useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { CheckCircle2, Clock, XCircle, RefreshCw, PlusCircle, Trash2, AlertCircle, Plus, X, Eye, EyeOff, KeyRound, Settings2, ShieldCheck, ServerOff, Link2, Sparkles, Tag, Unlink } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

interface BreadcrumbItem { title: string; href: string; }

interface MSG91Credentials {
    using_custom: boolean;
    auth_key_masked: string;
    integrated_number: string;
    otp_template_name: string;
    namespace: string;
    env_integrated_number: string;
    env_otp_template_name: string;
    env_namespace: string;
}

interface TemplateButton {
    type: 'QUICK_REPLY' | 'URL' | 'PHONE_NUMBER';
    text: string;
    url?: string;
    phone_number?: string;
    example?: string[];
}

interface TemplateComponent {
    type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS';
    format?: string;
    text?: string;
    buttons?: TemplateButton[];
    example?: Record<string, unknown>;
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

interface TriggerMapping {
    template_name: string;
    language: string;
    variable_mappings: { position: number; variable_key: string }[];
}

interface Props {
    isSuperAdmin: boolean;
    integratedNumber: string;
    configured: boolean;
    credentials: MSG91Credentials;
    triggers: Record<string, string>;
    triggerMappings: Record<string, TriggerMapping>;
}

const LANGUAGES = [
    { value: 'en', label: 'English' },
    { value: 'en_US', label: 'English (US)' },
    { value: 'en_GB', label: 'English (UK)' },
    { value: 'hi', label: 'Hindi' },
    { value: 'mr', label: 'Marathi' },
    { value: 'gu', label: 'Gujarati' },
    { value: 'ta', label: 'Tamil' },
    { value: 'te', label: 'Telugu' },
    { value: 'kn', label: 'Kannada' },
    { value: 'bn', label: 'Bengali' },
    { value: 'pa', label: 'Punjabi' },
    { value: 'ml', label: 'Malayalam' },
];

const STATUS_FILTERS = ['ALL', 'APPROVED', 'PENDING', 'REJECTED'];

/* ── Variable catalogue ── */
const AVAILABLE_VARIABLES = [
    { key: 'customer_name', label: 'Customer Name', group: 'Customer', example: 'John Doe' },
    { key: 'customer_phone', label: 'Customer Phone', group: 'Customer', example: '+91 98765 43210' },
    { key: 'order_id', label: 'Order ID', group: 'Order', example: 'ORD-1001' },
    { key: 'order_number', label: 'Order Number', group: 'Order', example: '#1001' },
    { key: 'order_total', label: 'Order Total', group: 'Order', example: '\u20b91,250.00' },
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

/* ── Per-trigger starter templates ── */
const TRIGGER_STARTERS: Record<string, { body: string; varKeys: string[]; category: 'UTILITY' | 'MARKETING' }> = {
    order_placed: {
        body: "Hi {{1}}, your order {{2}} has been placed successfully! Total: {{3}}. We'll notify you once it's shipped.",
        varKeys: ['customer_name', 'order_number', 'order_total'],
        category: 'UTILITY',
    },
    order_assigned: {
        body: 'Hi {{1}}, your order {{2}} has been assigned to {{3}} for delivery. Expected delivery: {{4}}.',
        varKeys: ['customer_name', 'order_number', 'delivery_partner', 'delivery_date'],
        category: 'UTILITY',
    },
    picked_up: {
        body: 'Hi {{1}}, your order {{2}} has been picked up by {{3}} and is now on its way!',
        varKeys: ['customer_name', 'order_number', 'delivery_partner'],
        category: 'UTILITY',
    },
    out_for_delivery: {
        body: 'Hi {{1}}, your order {{2}} is out for delivery today! Track your shipment: {{3}}',
        varKeys: ['customer_name', 'order_number', 'tracking_link'],
        category: 'UTILITY',
    },
    arriving_early: {
        body: 'Hi {{1}}, great news! Your order {{2}} is arriving earlier than expected today.',
        varKeys: ['customer_name', 'order_number'],
        category: 'UTILITY',
    },
    delivery_delayed: {
        body: "Hi {{1}}, we regret that your order {{2}} has been delayed. New estimated delivery: {{3}}. We apologize for the inconvenience.",
        varKeys: ['customer_name', 'order_number', 'delivery_date'],
        category: 'UTILITY',
    },
    delivered: {
        body: 'Hi {{1}}, your order {{2}} has been delivered! Thank you for shopping with {{3}}.',
        varKeys: ['customer_name', 'order_number', 'store_name'],
        category: 'UTILITY',
    },
    return_scheduled: {
        body: 'Hi {{1}}, your return for order {{2}} has been scheduled. Our agent will pick it up from {{3}}.',
        varKeys: ['customer_name', 'order_number', 'delivery_address'],
        category: 'UTILITY',
    },
    return_picked_up: {
        body: 'Hi {{1}}, we have picked up your return for order {{2}}. Your refund will be processed shortly.',
        varKeys: ['customer_name', 'order_number'],
        category: 'UTILITY',
    },
    cod_to_prepaid: {
        body: 'Hi {{1}}, convert your COD order {{2}} to prepaid and enjoy faster processing! Pay here: {{3}}',
        varKeys: ['customer_name', 'order_number', 'payment_link'],
        category: 'MARKETING',
    },
    order_confirmed: {
        body: 'Hi {{1}}, your order {{2}} has been confirmed! We are preparing it for dispatch. Total: {{3}}.',
        varKeys: ['customer_name', 'order_number', 'order_total'],
        category: 'UTILITY',
    },
    order_cancelled: {
        body: 'Hi {{1}}, we regret to inform you that your order {{2}} has been cancelled. If you have any questions, please contact us at {{3}}.',
        varKeys: ['customer_name', 'order_number', 'store_phone'],
        category: 'UTILITY',
    },
    order_completed: {
        body: 'Hi {{1}}, your order {{2}} is now complete. Thank you for shopping with {{3}}! We hope to see you again.',
        varKeys: ['customer_name', 'order_number', 'store_name'],
        category: 'UTILITY',
    },
    admin_order_notification: {
        body: 'New Order Alert!\nOrder No: {{1}}\nAmount: {{2}}\nPayment: {{3}}\nAddress: {{4}}\nSlot: {{5}}\nCustomer: {{6}}',
        varKeys: ['order_number', 'order_total', 'payment_mode', 'delivery_address', 'delivery_date', 'customer_phone'],
        category: 'UTILITY',
    },
    return_rejected: {
        body: 'Hi {{1}}, unfortunately your return request for order {{2}} has been rejected. Reason: {{3}}. Please contact us at {{4}} for assistance.',
        varKeys: ['customer_name', 'order_number', 'rejection_reason', 'store_phone'],
        category: 'UTILITY',
    },
};

const defaultForm = {
    template_name: '',
    language: 'en',
    category: 'UTILITY' as 'MARKETING' | 'UTILITY' | 'AUTHENTICATION',
    headerType: 'NONE' as 'NONE' | 'TEXT' | 'IMAGE' | 'VIDEO' | 'DOCUMENT' | 'LOCATION',
    headerText: '',
    headerTextExample: '',
    bodyText: '',
    bodyExamples: ['', '', '', '', ''] as string[],
    footerText: '',
    buttons: [] as TemplateButton[],
    trigger: '',
    varMappings: {} as Record<number, string>,
};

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

function getBodyText(template: MSG91Template): string {
    const bodyComp = template.code?.find((c) => c.type === 'BODY');
    return bodyComp?.text ?? '';
}

function countVars(text: string): number {
    const matches = text.match(/\{\{\d+\}\}/g);
    return matches ? new Set(matches.map((m) => m.replace(/[{}]/g, ''))).size : 0;
}

export default function WhatsAppTemplatesIndex({ isSuperAdmin, integratedNumber, configured, credentials, triggers, triggerMappings }: Props) {
    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'WhatsApp Templates', href: '/admin/whatsapp-templates' },
    ];

    const [templates, setTemplates] = useState<MSG91Template[]>([]);
    const [loading, setLoading] = useState(false);
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [search, setSearch] = useState('');
    const [sheetOpen, setSheetOpen] = useState(false);
    const [form, setForm] = useState({ ...defaultForm });
    const [saving, setSaving] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<MSG91Template | null>(null);
    const [deleting, setDeleting] = useState(false);

    // ── Apply-to-trigger state
    const [applyOpen, setApplyOpen] = useState(false);
    const [applyTarget, setApplyTarget] = useState<MSG91Template | null>(null);
    const [applyForm, setApplyForm] = useState<{ trigger: string; varMappings: Record<number, string> }>({ trigger: '', varMappings: {} });
    const [applying, setApplying] = useState(false);
    const [deleteMappingKey, setDeleteMappingKey] = useState<string | null>(null);
    const [deletingMapping, setDeletingMapping] = useState(false);
    const [localMappings, setLocalMappings] = useState<Record<string, TriggerMapping>>({ ...triggerMappings });

    // ── Credentials state
    const [credOpen, setCredOpen] = useState(!credentials.using_custom && !configured);
    const [credForm, setCredForm] = useState({
        auth_key: '',
        integrated_number: credentials.using_custom ? credentials.integrated_number : '',
        otp_template_name: credentials.using_custom ? credentials.otp_template_name : '',
        namespace: credentials.using_custom ? credentials.namespace : '',
    });
    const [showKey, setShowKey] = useState(false);
    const [savingCreds, setSavingCreds] = useState(false);
    const [clearingCreds, setClearingCreds] = useState(false);


    const handleSaveCredentials = async () => {
        if (!credForm.auth_key.trim()) return toast.error('Auth key is required.');
        if (!credForm.integrated_number.trim()) return toast.error('Integrated number is required.');
        setSavingCreds(true);
        try {
            await axios.post('/admin/whatsapp-credentials', credForm);
            toast.success('Custom credentials saved. Reloading…');
            setTimeout(() => window.location.reload(), 800);
        } catch (e: unknown) {
            const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to save credentials.';
            toast.error(msg);
        } finally {
            setSavingCreds(false);
        }
    };

    const handleClearCredentials = async () => {
        setClearingCreds(true);
        try {
            await axios.delete('/admin/whatsapp-credentials');
            toast.success('Reverted to ENV defaults. Reloading…');
            setTimeout(() => window.location.reload(), 800);
        } catch {
            toast.error('Failed to clear credentials.');
        } finally {
            setClearingCreds(false);
        }
    };

    /* ── Trigger helpers ── */
    const handleTriggerSelect = (triggerKey: string) => {
        const key = triggerKey === '__none__' ? '' : triggerKey;
        const starter = key ? TRIGGER_STARTERS[key] : undefined;
        if (!starter) {
            setForm((f) => ({ ...f, trigger: key }));
            return;
        }
        const newMappings: Record<number, string> = {};
        const newExamples = [...defaultForm.bodyExamples];
        starter.varKeys.forEach((vk, idx) => {
            newMappings[idx + 1] = vk;
            const varDef = getVarByKey(vk);
            if (varDef) newExamples[idx] = varDef.example;
        });
        setForm((f) => ({
            ...f,
            trigger: key,
            bodyText: starter.body,
            category: starter.category,
            template_name: f.template_name || key,
            varMappings: newMappings,
            bodyExamples: newExamples,
        }));
    };

    const handleVarMappingChange = (position: number, varKey: string) => {
        const varDef = varKey ? getVarByKey(varKey) : undefined;
        setForm((f) => {
            const ex = [...f.bodyExamples];
            if (varDef) ex[position - 1] = varDef.example;
            return { ...f, varMappings: { ...f.varMappings, [position]: varKey }, bodyExamples: ex };
        });
    };

    const openApply = (t: MSG91Template) => {
        const existing = Object.entries(localMappings).find(([, v]) => v.template_name === t.name);
        let initTrigger = '';
        const initMappings: Record<number, string> = {};
        if (existing) {
            initTrigger = existing[0];
            existing[1].variable_mappings.forEach((vm) => { initMappings[vm.position] = vm.variable_key; });
        }
        setApplyTarget(t);
        setApplyForm({ trigger: initTrigger, varMappings: initMappings });
        setApplyOpen(true);
    };

    const handleApplyTrigger = async () => {
        if (!applyTarget || !applyForm.trigger) return toast.error('Please select a trigger.');
        setApplying(true);
        try {
            const variable_mappings = Object.entries(applyForm.varMappings)
                .filter(([, vk]) => vk)
                .map(([pos, vk]) => ({ position: Number(pos), variable_key: vk }));
            await axios.post('/admin/whatsapp-trigger-mappings', {
                trigger_key: applyForm.trigger,
                template_name: applyTarget.name,
                language: applyTarget.language,
                variable_mappings,
            });
            toast.success(`"${applyTarget.name}" linked to ${triggers[applyForm.trigger]} trigger.`);
            setLocalMappings((m) => ({
                ...m,
                [applyForm.trigger]: { template_name: applyTarget.name, language: applyTarget.language, variable_mappings },
            }));
            setApplyOpen(false);
            setApplyTarget(null);
        } catch (e: unknown) {
            const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to save mapping.';
            toast.error(msg);
        } finally {
            setApplying(false);
        }
    };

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

    const fetchTemplates = useCallback(async () => {
        if (!configured) return;
        setLoading(true);
        try {
            const params: Record<string, string> = {};
            if (statusFilter !== 'ALL') params.template_status = statusFilter.toLowerCase();
            if (search.trim()) params.template_name = search.trim();
            const res = await axios.get('/admin/whatsapp-templates/list', { params });
            const raw = res.data;
            // Real MSG91 shape: { status, data: [ { category, name, namespace, languages: [...] } ] }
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
        } catch (e: unknown) {
            const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to fetch templates.';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    }, [configured, statusFilter, search]);

    useEffect(() => {
        fetchTemplates();
    }, [fetchTemplates]);

    /* ---- form helpers ---- */
    const setField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
        setForm((f) => ({ ...f, [key]: value }));

    const addButton = () => {
        if (form.buttons.length >= 3) return;
        setField('buttons', [...form.buttons, { type: 'QUICK_REPLY', text: '' }]);
    };

    const removeButton = (i: number) =>
        setField(
            'buttons',
            form.buttons.filter((_, idx) => idx !== i),
        );

    const updateButton = (i: number, updates: Partial<TemplateButton>) =>
        setField(
            'buttons',
            form.buttons.map((b, idx) => (idx === i ? { ...b, ...updates } : b)),
        );

    /* ---- build components payload ---- */
    const buildComponents = (): TemplateComponent[] => {
        const comps: TemplateComponent[] = [];

        if (form.headerType !== 'NONE') {
            const header: TemplateComponent = { type: 'HEADER', format: form.headerType };
            if (form.headerType === 'TEXT' && form.headerText) {
                header.text = form.headerText;
                if (form.headerTextExample)
                    header.example = { header_text: [form.headerTextExample] };
            }
            comps.push(header);
        }

        if (form.bodyText) {
            const body: TemplateComponent = { type: 'BODY', text: form.bodyText };
            const varCount = countVars(form.bodyText);
            if (varCount > 0) {
                const examples = form.bodyExamples.slice(0, varCount).filter(Boolean);
                if (examples.length > 0) body.example = { body_text: [examples] };
            }
            comps.push(body);
        }

        if (form.footerText) comps.push({ type: 'FOOTER', text: form.footerText });

        if (form.buttons.length > 0) {
            const validButtons = form.buttons.filter((b) => b.text.trim());
            if (validButtons.length > 0) {
                comps.push({
                    type: 'BUTTONS',
                    buttons: validButtons.map((b) => {
                        const btn: TemplateButton = { type: b.type, text: b.text };
                        if (b.type === 'URL' && b.url) {
                            btn.url = b.url;
                            if (b.url.includes('{{')) btn.example = [b.url.replace(/\{\{\d+\}\}/g, 'https://example.com')];
                        }
                        if (b.type === 'PHONE_NUMBER' && b.phone_number) btn.phone_number = b.phone_number;
                        return btn;
                    }),
                });
            }
        }

        return comps;
    };

    const handleCreate = async () => {
        if (!form.template_name) return toast.error('Template name is required.');
        if (!/^[a-z0-9_]+$/.test(form.template_name))
            return toast.error('Template name must be lowercase letters, numbers, and underscores only.');
        if (!form.bodyText) return toast.error('Body text is required.');

        setSaving(true);
        try {
            const res = await axios.post('/admin/whatsapp-templates', {
                template_name: form.template_name,
                language: form.language,
                category: form.category,
                components: buildComponents(),
            });
            const data = res.data;
            if (data?.hasError === false || data?.status === 'success') {
                toast.success('Template submitted for Meta approval. It will appear in the list once processed.');
                if (form.trigger) {
                    try {
                        const variable_mappings = Object.entries(form.varMappings)
                            .filter(([, vk]) => vk)
                            .map(([pos, vk]) => ({ position: Number(pos), variable_key: vk }));
                        await axios.post('/admin/whatsapp-trigger-mappings', {
                            trigger_key: form.trigger,
                            template_name: form.template_name,
                            language: form.language,
                            variable_mappings,
                        });
                        setLocalMappings((m) => ({
                            ...m,
                            [form.trigger]: { template_name: form.template_name, language: form.language, variable_mappings },
                        }));
                        toast.success(`Also linked to "${triggers[form.trigger]}" trigger.`);
                    } catch {
                        toast.error('Template created but trigger mapping failed. You can link it manually.');
                    }
                }
                setSheetOpen(false);
                setForm({ ...defaultForm });
                setTimeout(() => fetchTemplates(), 1500);
            } else {
                toast.error(data?.data?.message ?? data?.message ?? 'Failed to create template.');
            }
        } catch (e: unknown) {
            const msg = (e as { response?: { data?: { message?: string; data?: { message?: string } } } })?.response?.data?.data?.message
                ?? (e as { response?: { data?: { message?: string } } })?.response?.data?.message
                ?? 'Failed to create template.';
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            await axios.delete(`/admin/whatsapp-templates/${deleteTarget.id}`);
            toast.success(`Template "${deleteTarget.name}" deleted.`);
            setTemplates((t) => t.filter((x) => x.id !== deleteTarget.id));
            setDeleteTarget(null);
        } catch {
            toast.error('Failed to delete template.');
        } finally {
            setDeleting(false);
        }
    };

    const varCount = countVars(form.bodyText);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="WhatsApp Templates" />

            <div className="flex flex-col gap-6 p-6">

                {/* ── MSG91 Credentials Card ── */}
                <Card className={credentials.using_custom ? 'border-green-500/40 bg-green-50/30 dark:bg-green-950/10' : 'border-amber-400/40 bg-amber-50/30 dark:bg-amber-950/10'}>
                    <CardHeader className="pb-2">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <KeyRound className="w-4 h-4" />
                                MSG91 Credentials
                                {credentials.using_custom ? (
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 dark:text-green-400 bg-green-100 dark:bg-green-900/40 rounded-full px-2 py-0.5">
                                        <ShieldCheck className="w-3 h-3" /> {isSuperAdmin ? 'Custom (DB)' : 'Configured'}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/40 rounded-full px-2 py-0.5">
                                        <Settings2 className="w-3 h-3" /> {isSuperAdmin ? 'ENV Defaults' : 'Not Configured'}
                                    </span>
                                )}
                            </CardTitle>
                            <div className="flex items-center gap-2">
                                {/* Super admin can revert to ENV; regular admin just clears their own creds */}
                                {credentials.using_custom && isSuperAdmin && (
                                    <Button variant="outline" size="sm" onClick={handleClearCredentials} disabled={clearingCreds}
                                        className="text-xs border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20">
                                        <ServerOff className="w-3 h-3 mr-1" />
                                        {clearingCreds ? 'Reverting…' : 'Revert to ENV'}
                                    </Button>
                                )}
                                {credentials.using_custom && !isSuperAdmin && (
                                    <Button variant="outline" size="sm" onClick={handleClearCredentials} disabled={clearingCreds}
                                        className="text-xs border-red-300 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20">
                                        <ServerOff className="w-3 h-3 mr-1" />
                                        {clearingCreds ? 'Clearing…' : 'Clear Credentials'}
                                    </Button>
                                )}
                                <Button variant="ghost" size="sm" onClick={() => setCredOpen((o) => !o)} className="text-xs">
                                    {credOpen ? 'Hide' : credentials.using_custom ? 'Edit' : 'Configure'}
                                </Button>
                            </div>
                        </div>
                        {/* Summary row when collapsed */}
                        {!credOpen && (
                            <div className="flex flex-wrap gap-4 mt-1 text-xs text-muted-foreground">
                                <span>Auth Key: <span className="font-mono">{credentials.auth_key_masked || '(not set)'}</span></span>
                                <span>Number: <span className="font-mono">{credentials.integrated_number || '(not set)'}</span></span>
                                {credentials.otp_template_name && <span>OTP Template: <span className="font-mono">{credentials.otp_template_name}</span></span>}
                            </div>
                        )}
                    </CardHeader>

                    {credOpen && (
                        <CardContent className="pt-0">
                            <Separator className="mb-4" />
                            {isSuperAdmin ? (
                                credentials.using_custom ? (
                                    <p className="text-xs text-muted-foreground mb-4">
                                        Custom credentials are active. Enter a new auth key below to update, or leave it blank to keep the current key and only update other fields.
                                    </p>
                                ) : (
                                    <p className="text-xs text-muted-foreground mb-4">
                                        Currently using <strong>ENV defaults</strong>. Enter your own MSG91 credentials below to override them store-wide.
                                    </p>
                                )
                            ) : (
                                credentials.using_custom ? (
                                    <p className="text-xs text-muted-foreground mb-4">
                                        Your MSG91 credentials are saved. Enter a new auth key below to update, or leave it blank to keep the existing key.
                                    </p>
                                ) : (
                                    <p className="text-xs text-muted-foreground mb-4">
                                        Enter your own MSG91 auth key and integrated WhatsApp number to enable WhatsApp notifications for your store.
                                    </p>
                                )
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Auth Key */}
                                <div className="sm:col-span-2 space-y-1.5">
                                    <Label className="text-sm">Auth Key {credentials.using_custom && <span className="text-muted-foreground text-xs">(leave blank to keep existing)</span>}</Label>
                                    <div className="flex gap-2">
                                        <div className="relative flex-1">
                                            <Input
                                                type={showKey ? 'text' : 'password'}
                                                placeholder={credentials.using_custom ? '••••••••••••• (unchanged)' : 'Paste your MSG91 auth key'}
                                                value={credForm.auth_key}
                                                onChange={(e) => setCredForm((f) => ({ ...f, auth_key: e.target.value }))}
                                                className="pr-9 font-mono text-sm"
                                            />
                                            <button type="button" onClick={() => setShowKey((v) => !v)}
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                                                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                    </div>
                                    {credentials.using_custom && (
                                        <p className="text-xs text-muted-foreground">Current: <span className="font-mono">{credentials.auth_key_masked}</span></p>
                                    )}
                                </div>

                                {/* Integrated Number */}
                                <div className="space-y-1.5">
                                    <Label className="text-sm">Integrated WhatsApp Number</Label>
                                    <Input
                                        placeholder={(!isSuperAdmin || !credentials.env_integrated_number) ? 'e.g. 918111950463' : credentials.env_integrated_number}
                                        value={credForm.integrated_number}
                                        onChange={(e) => setCredForm((f) => ({ ...f, integrated_number: e.target.value }))}
                                        className="font-mono text-sm"
                                    />
                                    {isSuperAdmin && !credentials.using_custom && credentials.env_integrated_number && (
                                        <p className="text-xs text-muted-foreground">ENV default: <span className="font-mono">{credentials.env_integrated_number}</span></p>
                                    )}
                                </div>

                                {/* OTP Template Name */}
                                <div className="space-y-1.5">
                                    <Label className="text-sm">OTP Template Name</Label>
                                    <Input
                                        placeholder={isSuperAdmin ? (credentials.env_otp_template_name || 'raintech_otp') : 'raintech_otp'}
                                        value={credForm.otp_template_name}
                                        onChange={(e) => setCredForm((f) => ({ ...f, otp_template_name: e.target.value }))}
                                        className="font-mono text-sm"
                                    />
                                    {isSuperAdmin && !credentials.using_custom && (
                                        <p className="text-xs text-muted-foreground">ENV default: <span className="font-mono">{credentials.env_otp_template_name}</span></p>
                                    )}
                                </div>

                                {/* Namespace */}
                                <div className="sm:col-span-2 space-y-1.5">
                                    <Label className="text-sm">Namespace</Label>
                                    <Input
                                        placeholder={isSuperAdmin ? (credentials.env_namespace || 'e.g. 916ca05b_dcf4_...') : 'e.g. 916ca05b_dcf4_...'}
                                        value={credForm.namespace}
                                        onChange={(e) => setCredForm((f) => ({ ...f, namespace: e.target.value }))}
                                        className="font-mono text-sm"
                                    />
                                    {isSuperAdmin && !credentials.using_custom && credentials.env_namespace && (
                                        <p className="text-xs text-muted-foreground">ENV default: <span className="font-mono">{credentials.env_namespace}</span></p>
                                    )}
                                </div>
                            </div>

                            <div className="flex justify-end mt-4">
                                <Button onClick={handleSaveCredentials} disabled={savingCreds}>
                                    <ShieldCheck className="w-4 h-4 mr-2" />
                                    {savingCreds ? 'Saving…' : isSuperAdmin ? 'Save Custom Credentials' : 'Save Credentials'}
                                </Button>
                            </div>
                        </CardContent>
                    )}
                </Card>
                {/* Page header */}
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold">WhatsApp Templates</h1>
                        <p className="text-muted-foreground text-sm">
                            Manage MSG91 WhatsApp templates. New templates are submitted to Meta for approval before use.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={fetchTemplates} disabled={loading}>
                            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                        <Button size="sm" onClick={() => setSheetOpen(true)} disabled={!configured}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Create Template
                        </Button>
                    </div>
                </div>

                {!configured && (
                    <div className="flex items-center gap-3 rounded-md border border-yellow-300 bg-yellow-50 p-4 text-sm text-yellow-800 dark:border-yellow-700 dark:bg-yellow-950/30 dark:text-yellow-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {isSuperAdmin
                            ? 'MSG91 authkey or integrated WhatsApp number is not configured. Please update your services config to use this feature.'
                            : 'You need to configure your own MSG91 credentials to use WhatsApp templates. Click the credentials icon above to set up your personal MSG91 auth key and integrated number.'}
                    </div>
                )}

                {/* Filters */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Input
                        placeholder="Search by template name..."
                        className="max-w-xs"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && fetchTemplates()}
                    />
                    <div className="flex gap-1">
                        {STATUS_FILTERS.map((s) => (
                            <Button
                                key={s}
                                variant={statusFilter === s ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => setStatusFilter(s)}
                            >
                                {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
                            </Button>
                        ))}
                    </div>
                </div>

                {/* Templates table */}
                <Card>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Category</TableHead>
                                    <TableHead>Language</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Trigger</TableHead>
                                    <TableHead className="max-w-xs">Body Preview</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-muted-foreground py-12 text-center text-sm">
                                            <RefreshCw className="mx-auto mb-2 h-6 w-6 animate-spin opacity-50" />
                                            Loading templates…
                                        </TableCell>
                                    </TableRow>
                                ) : templates.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-muted-foreground py-12 text-center text-sm">
                                            No templates found. Create one to get started.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    templates.map((t) => {
                                        const mappedTriggerEntries = Object.entries(localMappings).filter(([, v]) => v.template_name === t.name);
                                        return (
                                            <TableRow key={t.id}>
                                                <TableCell className="font-mono text-sm font-medium">{t.name}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className="text-xs">
                                                        {t.category}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-sm">
                                                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{t.language}</span>
                                                </TableCell>
                                                <TableCell>
                                                    <StatusBadge status={t.status} />
                                                    {t.rejection_reason && t.rejection_reason !== 'NONE' && (
                                                        <p className="text-destructive mt-0.5 text-xs">{t.rejection_reason}</p>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    {mappedTriggerEntries.length > 0 ? (
                                                        <div className="flex flex-col gap-1">
                                                            {mappedTriggerEntries.map(([key]) => (
                                                                <div key={key} className="flex items-center gap-1">
                                                                    <Badge className="gap-1 text-xs bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300">
                                                                        <Tag className="h-2.5 w-2.5" />
                                                                        {triggers[key] ?? key}
                                                                    </Badge>
                                                                    <button
                                                                        type="button"
                                                                        title="Remove mapping"
                                                                        className="text-muted-foreground hover:text-destructive transition-colors"
                                                                        onClick={() => setDeleteMappingKey(key)}
                                                                    >
                                                                        <Unlink className="h-3 w-3" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground text-xs">—</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className="max-w-sm">
                                                    <p className="text-muted-foreground truncate text-xs leading-relaxed whitespace-pre-line" title={getBodyText(t)}>
                                                        {getBodyText(t).slice(0, 100)}{getBodyText(t).length > 100 ? '…' : ''}
                                                    </p>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            title="Link to trigger"
                                                            onClick={() => openApply(t)}
                                                        >
                                                            <Link2 className="h-4 w-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="text-destructive hover:text-destructive/80"
                                                            onClick={() => setDeleteTarget(t)}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>

            {/* ── Create Template Modal ── */}
            <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
                <DialogContent className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden p-0">
                    <DialogHeader className="shrink-0 border-b px-6 py-4">
                        <DialogTitle>Create WhatsApp Template</DialogTitle>
                        <DialogDescription>
                            Templates are submitted to Meta via MSG91 and must be approved before sending.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex flex-col gap-5 overflow-y-auto px-6 py-4">
                        {/* Trigger association */}
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-base font-semibold flex items-center gap-1.5">
                                    <Tag className="w-4 h-4" /> Trigger Event
                                </Label>
                                <span className="text-muted-foreground text-xs">Optional · auto-fills body</span>
                            </div>
                            <Select value={form.trigger || '__none__'} onValueChange={handleTriggerSelect}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a trigger to pre-fill a starter template…" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="__none__">— No trigger (blank template) —</SelectItem>
                                    {Object.entries(triggers).map(([key, label]) => (
                                        <SelectItem key={key} value={key}>
                                            <span className="flex items-center gap-2">
                                                <Sparkles className="w-3 h-3 text-indigo-500" />
                                                {label}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {form.trigger && (
                                <p className="text-xs text-indigo-600 dark:text-indigo-400 rounded bg-indigo-50 dark:bg-indigo-950/30 px-2 py-1.5">
                                    Starter applied — edit freely below. On submit, this template will be linked to the{' '}
                                    <strong>{triggers[form.trigger]}</strong> trigger automatically.
                                </p>
                            )}
                        </div>

                        <Separator />

                        {/* Basic info */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2 flex flex-col gap-1.5">
                                <Label>
                                    Template Name <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    placeholder="e.g. order_confirmation"
                                    value={form.template_name}
                                    onChange={(e) => setField('template_name', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                                />
                                <p className="text-muted-foreground text-xs">Lowercase letters, numbers, underscores only.</p>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <Label>
                                    Category <span className="text-destructive">*</span>
                                </Label>
                                <Select value={form.category} onValueChange={(v) => setField('category', v as typeof form.category)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="UTILITY">Utility</SelectItem>
                                        <SelectItem value="MARKETING">Marketing</SelectItem>
                                        <SelectItem value="AUTHENTICATION">Authentication</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <Label>
                                    Language <span className="text-destructive">*</span>
                                </Label>
                                <Select value={form.language} onValueChange={(v) => setField('language', v)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {LANGUAGES.map((l) => (
                                            <SelectItem key={l.value} value={l.value}>
                                                {l.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <Separator />

                        {/* Header */}
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-base font-semibold">Header</Label>
                                <span className="text-muted-foreground text-xs">Optional</span>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <Label>Header Type</Label>
                                <Select value={form.headerType} onValueChange={(v) => setField('headerType', v as typeof form.headerType)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="NONE">None</SelectItem>
                                        <SelectItem value="TEXT">Text</SelectItem>
                                        <SelectItem value="IMAGE">Image</SelectItem>
                                        <SelectItem value="VIDEO">Video</SelectItem>
                                        <SelectItem value="DOCUMENT">Document</SelectItem>
                                        <SelectItem value="LOCATION">Location</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {form.headerType === 'TEXT' && (
                                <div className="grid gap-3">
                                    <div className="flex flex-col gap-1.5">
                                        <Label>Header Text</Label>
                                        <Input
                                            placeholder="Header text content"
                                            value={form.headerText}
                                            onChange={(e) => setField('headerText', e.target.value)}
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1.5">
                                        <Label>Header Example</Label>
                                        <Input
                                            placeholder="Sample header value (for Meta review)"
                                            value={form.headerTextExample}
                                            onChange={(e) => setField('headerTextExample', e.target.value)}
                                        />
                                    </div>
                                </div>
                            )}

                            {(form.headerType === 'IMAGE' || form.headerType === 'VIDEO' || form.headerType === 'DOCUMENT') && (
                                <p className="rounded-md bg-blue-50 p-3 text-xs text-blue-700 dark:bg-blue-950/30 dark:text-blue-300">
                                    Media header: A media handle URL will be required when sending. The template will be created with the media type; actual media is provided at send time.
                                </p>
                            )}
                        </div>

                        <Separator />

                        {/* Body */}
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-base font-semibold">
                                    Body <span className="text-destructive">*</span>
                                </Label>
                                <span className="text-muted-foreground text-xs">Use {'{{1}}'}, {'{{2}}'} for variables</span>
                            </div>

                            <Textarea
                                placeholder="Hello {{1}}, your order {{2}} has been placed successfully!"
                                rows={5}
                                value={form.bodyText}
                                onChange={(e) => setField('bodyText', e.target.value)}
                            />

                            {varCount > 0 && (
                                <div className="flex flex-col gap-3">
                                    <div>
                                        <Label className="text-sm font-medium">Variable Mappings</Label>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            Map each <code className="bg-muted px-1 rounded">{'{\{n\}}'}</code> to the order/customer data,
                                            and provide a sample value for Meta's review.
                                        </p>
                                    </div>
                                    {Array.from({ length: varCount }, (_, i) => {
                                        const pos = i + 1;
                                        const mappedKey = form.varMappings[pos] ?? '';
                                        return (
                                            <div key={i} className="grid grid-cols-[auto_1fr_1fr] items-center gap-2">
                                                <span className="rounded bg-muted px-2 py-1 font-mono text-xs font-semibold shrink-0">
                                                    {`{{${pos}}}`}
                                                </span>
                                                <Select
                                                    value={mappedKey || '__none__'}
                                                    onValueChange={(v) => handleVarMappingChange(pos, v === '__none__' ? '' : v)}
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
                                                <Input
                                                    placeholder={`Sample for {{${pos}}}`}
                                                    className="h-9 text-xs"
                                                    value={form.bodyExamples[i] ?? ''}
                                                    onChange={(e) => {
                                                        const ex = [...form.bodyExamples];
                                                        ex[i] = e.target.value;
                                                        setField('bodyExamples', ex);
                                                    }}
                                                />
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <Separator />

                        {/* Footer */}
                        <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-base font-semibold">Footer</Label>
                                <span className="text-muted-foreground text-xs">Optional</span>
                            </div>
                            <Input
                                placeholder="e.g. Reply STOP to unsubscribe"
                                value={form.footerText}
                                onChange={(e) => setField('footerText', e.target.value)}
                            />
                        </div>

                        <Separator />

                        {/* Buttons */}
                        <div className="flex flex-col gap-3">
                            <div className="flex items-center justify-between">
                                <Label className="text-base font-semibold">Buttons</Label>
                                <span className="text-muted-foreground text-xs">Optional · max 3</span>
                            </div>

                            {form.buttons.map((btn, i) => (
                                <Card key={i} className="bg-muted/30">
                                    <CardHeader className="flex flex-row items-center justify-between py-2 pb-0">
                                        <CardTitle className="text-sm font-medium">Button {i + 1}</CardTitle>
                                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeButton(i)}>
                                            <X className="h-3 w-3" />
                                        </Button>
                                    </CardHeader>
                                    <CardContent className="flex flex-col gap-2 pb-3 pt-2">
                                        <div className="flex gap-2">
                                            <Select
                                                value={btn.type}
                                                onValueChange={(v) => updateButton(i, { type: v as TemplateButton['type'], url: '', phone_number: '' })}
                                            >
                                                <SelectTrigger className="w-36">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="QUICK_REPLY">Quick Reply</SelectItem>
                                                    <SelectItem value="URL">URL</SelectItem>
                                                    <SelectItem value="PHONE_NUMBER">Phone Number</SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <Input
                                                placeholder="Button label"
                                                value={btn.text}
                                                onChange={(e) => updateButton(i, { text: e.target.value })}
                                            />
                                        </div>
                                        {btn.type === 'URL' && (
                                            <Input
                                                placeholder="https://example.com/{{1}}"
                                                value={btn.url ?? ''}
                                                onChange={(e) => updateButton(i, { url: e.target.value })}
                                            />
                                        )}
                                        {btn.type === 'PHONE_NUMBER' && (
                                            <Input
                                                placeholder="+91XXXXXXXXXX"
                                                value={btn.phone_number ?? ''}
                                                onChange={(e) => updateButton(i, { phone_number: e.target.value })}
                                            />
                                        )}
                                    </CardContent>
                                </Card>
                            ))}

                            {form.buttons.length < 3 && (
                                <Button variant="outline" size="sm" className="w-full" onClick={addButton}>
                                    <Plus className="mr-2 h-4 w-4" /> Add Button
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="shrink-0 flex justify-end gap-2 border-t px-6 py-4">
                        <Button variant="outline" onClick={() => setSheetOpen(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleCreate} disabled={saving}>
                            {saving ? 'Submitting…' : 'Submit for Approval'}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Delete Template Confirm Dialog */}
            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Template?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will permanently delete "{deleteTarget?.name}" from MSG91. This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/80"
                            onClick={handleDelete}
                            disabled={deleting}
                        >
                            {deleting ? 'Deleting…' : 'Delete'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Apply to Trigger Dialog */}
            <Dialog open={applyOpen} onOpenChange={(o) => { setApplyOpen(o); if (!o) setApplyTarget(null); }}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Link2 className="w-4 h-4" /> Link Template to Trigger
                        </DialogTitle>
                        <DialogDescription>
                            Select which event should send{' '}
                            <span className="font-mono font-medium">{applyTarget?.name}</span>, then map each{' '}
                            <code className="bg-muted px-1 rounded">{'{\{n\}}'}</code> variable to a data field.
                        </DialogDescription>
                    </DialogHeader>

                    {applyTarget && (() => {
                        const body = getBodyText(applyTarget);
                        const vc = countVars(body);
                        return (
                            <div className="flex flex-col gap-4 py-2">
                                <div className="flex flex-col gap-1.5">
                                    <Label>Trigger Event <span className="text-destructive">*</span></Label>
                                    <Select
                                        value={applyForm.trigger || '__none__'}
                                        onValueChange={(v) => setApplyForm((f) => ({ ...f, trigger: v === '__none__' ? '' : v }))}
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select trigger…" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="__none__">— Select trigger —</SelectItem>
                                            {Object.entries(triggers).map(([key, label]) => (
                                                <SelectItem key={key} value={key}>{label}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {body && (
                                    <div className="rounded-md bg-muted/50 border px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap font-mono">
                                        {body}
                                    </div>
                                )}

                                {vc > 0 && (
                                    <div className="flex flex-col gap-2.5">
                                        <div>
                                            <Label className="text-sm font-medium">Variable Mappings</Label>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Map each placeholder to the data injected at send time.
                                            </p>
                                        </div>
                                        {Array.from({ length: vc }, (_, i) => {
                                            const pos = i + 1;
                                            const mapped = applyForm.varMappings[pos] ?? '';
                                            return (
                                                <div key={i} className="grid grid-cols-[auto_1fr] items-center gap-3">
                                                    <span className="rounded bg-muted px-2 py-1 font-mono text-xs font-semibold">
                                                        {`{{${pos}}}`}
                                                    </span>
                                                    <Select
                                                        value={mapped || '__none__'}
                                                        onValueChange={(v) => setApplyForm((f) => ({
                                                            ...f,
                                                            varMappings: { ...f.varMappings, [pos]: v === '__none__' ? '' : v },
                                                        }))}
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
                                )}
                            </div>
                        );
                    })()}

                    <div className="flex justify-end gap-2 pt-2 border-t">
                        <Button variant="outline" onClick={() => { setApplyOpen(false); setApplyTarget(null); }}>Cancel</Button>
                        <Button onClick={handleApplyTrigger} disabled={applying || !applyForm.trigger}>
                            <Link2 className="w-4 h-4 mr-2" />
                            {applying ? 'Saving…' : 'Link to Trigger'}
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
