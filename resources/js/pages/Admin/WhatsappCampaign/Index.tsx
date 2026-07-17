import { useEffect, useRef, useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
    Megaphone, Plus, Trash2, Rocket, RefreshCw, CheckCircle2, Clock,
    XCircle, AlertCircle, FileUp, LayoutTemplate, Loader2, ImageIcon, Download, Send,
} from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';

// â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface WacampaignTemplate {
    id: number;
    name: string;
    template_name: string;
    language: string;
    namespace: string | null;
    category: 'MARKETING' | 'UTILITY' | 'AUTHENTICATION';
    body_text: string;
    header_image_url: string | null;
    variable_samples: Record<string, string> | null;
    variable_count: number;
    approval_status: string | null;
    status_synced_at: string | null;
    rejection_reason: string | null;
    created_at: string;
}

interface Campaign {
    id: number;
    name: string;
    template_name: string;
    language: string;
    status: 'draft' | 'queued' | 'running' | 'completed' | 'failed';
    total_count: number;
    sent_count: number;
    failed_count: number;
    created_at: string;
}

interface PaginationLink { url: string | null; label: string; active: boolean; }

interface PaginatedCampaigns {
    data: Campaign[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    links: PaginationLink[];
}

interface Stats {
    total: number;
    drafts: number;
    running: number;
    completed: number;
    failed: number;
}

interface Props {
    campaigns: PaginatedCampaigns;
    stats: Stats;
    waTemplates: WacampaignTemplate[];
}

// â”€â”€ CSV helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function parseCSV(text: string): { headers: string[]; rows: string[][] } {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (!lines.length) return { headers: [], rows: [] };
    const delimiter = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
    function parseLine(line: string): string[] {
        const cols: string[] = [];
        let cur = '';
        let inQ = false;
        for (const ch of line) {
            if (ch === '"') { inQ = !inQ; continue; }
            if (ch === delimiter && !inQ) { cols.push(cur.trim()); cur = ''; continue; }
            cur += ch;
        }
        cols.push(cur.trim());
        return cols;
    }
    const headers = parseLine(lines[0]);
    const rows = lines.slice(1).map(parseLine);
    return { headers, rows };
}

function normalisePhone(raw: string): string {
    return raw.replace(/[^\d+]/g, '').replace(/^\+/, '');
}

function isValidPhone(p: string): boolean {
    return /^\d{10,15}$/.test(p.replace(/^\+/, ''));
}

// â”€â”€ Status badge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function StatusBadge({ status }: { status: Campaign['status'] }) {
    const map: Record<Campaign['status'], { label: string; cls: string; icon: React.ReactNode }> = {
        draft: { label: 'Draft', cls: 'bg-muted text-muted-foreground border', icon: <Clock className="w-3 h-3" /> },
        queued: { label: 'Queued', cls: 'bg-blue-100 text-blue-700 border-blue-200', icon: <Clock className="w-3 h-3" /> },
        running: { label: 'Running', cls: 'bg-amber-100 text-amber-700 border-amber-200', icon: <Loader2 className="w-3 h-3 animate-spin" /> },
        completed: { label: 'Completed', cls: 'bg-green-100 text-green-700 border-green-200', icon: <CheckCircle2 className="w-3 h-3" /> },
        failed: { label: 'Failed', cls: 'bg-red-100 text-red-700 border-red-200', icon: <XCircle className="w-3 h-3" /> },
    };
    const s = map[status];
    return (
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${s.cls}`}>
            {s.icon}{s.label}
        </span>
    );
}

// â”€â”€ Category badge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const CATEGORY_COLORS: Record<string, string> = {
    MARKETING: 'bg-purple-100 text-purple-700 border-purple-200',
    UTILITY: 'bg-blue-100 text-blue-700 border-blue-200',
    AUTHENTICATION: 'bg-amber-100 text-amber-700 border-amber-200',
};

// ── Approval status badge ───────────────────────────────────────────────────

function ApprovalBadge({ status, syncedAt }: { status: string | null; syncedAt: string | null }) {
    if (!status) {
        return (
            <span title={syncedAt ? `Last synced: ${new Date(syncedAt).toLocaleString()}` : 'Not yet synced'}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border bg-muted text-muted-foreground">
                <Clock className="w-3 h-3" />Not synced
            </span>
        );
    }
    const map: Record<string, { cls: string; icon: React.ReactNode }> = {
        APPROVED: { cls: 'bg-green-100 text-green-700 border-green-200', icon: <CheckCircle2 className="w-3 h-3" /> },
        PENDING: { cls: 'bg-amber-100 text-amber-700 border-amber-200', icon: <Clock className="w-3 h-3" /> },
        REJECTED: { cls: 'bg-red-100 text-red-700 border-red-200', icon: <XCircle className="w-3 h-3" /> },
        PAUSED: { cls: 'bg-slate-100 text-slate-600 border-slate-200', icon: <AlertCircle className="w-3 h-3" /> },
    };
    const s = map[status] ?? { cls: 'bg-muted text-muted-foreground border', icon: <AlertCircle className="w-3 h-3" /> };
    return (
        <span title={syncedAt ? `Last synced: ${new Date(syncedAt).toLocaleString()}` : undefined}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border ${s.cls}`}>
            {s.icon}{status}
        </span>
    );
}

// â”€â”€ Create Template Dialog â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface CreateTemplateDialogProps { open: boolean; onClose: () => void; }

function CreateTemplateDialog({ open, onClose }: CreateTemplateDialogProps) {
    const [name, setName] = useState('');
    const [templateName, setTemplateName] = useState('');
    const [language, setLanguage] = useState('en');
    const [customLang, setCustomLang] = useState('');
    const [namespace, setNamespace] = useState('');
    const [category, setCategory] = useState<'MARKETING' | 'UTILITY' | 'AUTHENTICATION'>('MARKETING');
    const [bodyText, setBodyText] = useState('');
    const [headerImageUrl, setHeaderImageUrl] = useState('');
    const [variableSamples, setVariableSamples] = useState<Record<string, string>>({});
    const [submitting, setSubmitting] = useState(false);

    const COMMON_LANGS = ['en', 'hi', 'kn', 'ta', 'te', 'mr', 'bn', 'gu', 'ml', 'pa', 'other'];

    // derive sorted unique variable numbers from body_text
    const detectedVars = [...new Set((bodyText.match(/\{\{(\d+)\}\}/g) ?? []).map((m) => m.replace(/\D/g, '')))]
        .sort((a, b) => Number(a) - Number(b));

    // Reset on close
    useEffect(() => {
        if (!open) {
            setName(''); setTemplateName(''); setLanguage('en'); setCustomLang('');
            setNamespace(''); setCategory('MARKETING'); setBodyText('');
            setHeaderImageUrl(''); setVariableSamples({});
        }
    }, [open]);

    async function handleSubmit() {
        if (!name.trim()) { toast.error('Display name is required.'); return; }
        if (!templateName.trim()) { toast.error('MSG91 template name is required.'); return; }
        if (!/^[a-z0-9_]+$/.test(templateName)) { toast.error('Template name must be lowercase letters, numbers and underscores only.'); return; }
        if (!bodyText.trim()) { toast.error('Body text is required.'); return; }
        const finalLang = language === 'other' ? customLang.trim() : language;
        if (!finalLang) { toast.error('Language is required.'); return; }
        if (headerImageUrl.trim() && !/^https?:\/\//i.test(headerImageUrl.trim())) {
            toast.error('Header image URL must start with http:// or https://'); return;
        }
        for (const v of detectedVars) {
            if (!variableSamples[v]?.trim()) {
                toast.error(`Sample value for {{${v}}} is required.`); return;
            }
        }

        setSubmitting(true);
        try {
            const res = await axios.post('/admin/whatsapp-campaign/templates', {
                name,
                template_name: templateName,
                language: finalLang,
                namespace: namespace || undefined,
                category,
                body_text: bodyText,
                header_image_url: headerImageUrl.trim() || undefined,
                variable_samples: detectedVars.length > 0 ? variableSamples : undefined,
            });
            if (res.data?.type === 'warning') {
                toast.warning(res.data.message);
            } else {
                toast.success(res.data?.message ?? 'Template saved and submitted to Meta for approval!');
            }
            onClose();
            router.reload({ only: ['waTemplates'] });
        } catch (err: unknown) {
            const msg = (err as { response?: { data?: { message?: string } } })
                ?.response?.data?.message ?? 'Failed to save template.';
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
            <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <LayoutTemplate className="w-5 h-5 text-primary" />
                        New Campaign Template
                    </DialogTitle>
                    <DialogDescription>
                        Save a WhatsApp template configuration. The MSG91 template name must match an approved template in your MSG91 account.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 pt-2">
                    {/* Display name */}
                    <div className="space-y-1.5">
                        <Label htmlFor="tpl-name">Display Name <span className="text-destructive">*</span></Label>
                        <Input id="tpl-name" placeholder="e.g. Monthly Offer Template"
                            value={name} onChange={(e) => setName(e.target.value)} />
                        <p className="text-xs text-muted-foreground">Friendly name for your reference only.</p>
                    </div>

                    {/* MSG91 template name */}
                    <div className="space-y-1.5">
                        <Label htmlFor="tpl-tname">MSG91 Template Name <span className="text-destructive">*</span></Label>
                        <Input id="tpl-tname" placeholder="e.g. monthly_offer_v2" className="font-mono"
                            value={templateName}
                            onChange={(e) => setTemplateName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))} />
                        <p className="text-xs text-muted-foreground">Lowercase letters, numbers and underscores. Must match the name in your MSG91 panel.</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        {/* Language */}
                        <div className="space-y-1.5">
                            <Label>Language <span className="text-destructive">*</span></Label>
                            <Select value={language} onValueChange={setLanguage}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {COMMON_LANGS.map((l) => (
                                        <SelectItem key={l} value={l}>{l === 'other' ? 'Otherâ€¦' : l}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {language === 'other' && (
                                <Input placeholder="e.g. fr" value={customLang}
                                    onChange={(e) => setCustomLang(e.target.value)} />
                            )}
                        </div>

                        {/* Category */}
                        <div className="space-y-1.5">
                            <Label>Category <span className="text-destructive">*</span></Label>
                            <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="MARKETING">MARKETING</SelectItem>
                                    <SelectItem value="UTILITY">UTILITY</SelectItem>
                                    <SelectItem value="AUTHENTICATION">AUTHENTICATION</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Namespace */}
                    <div className="space-y-1.5">
                        <Label htmlFor="tpl-ns">Namespace <span className="text-xs text-muted-foreground font-normal">(optional)</span></Label>
                        <Input id="tpl-ns" placeholder="MSG91 namespace (from WA Templates page)"
                            value={namespace} onChange={(e) => setNamespace(e.target.value)} />
                    </div>

                    {/* Header image URL */}
                    <div className="space-y-1.5">
                        <Label htmlFor="tpl-img" className="flex items-center gap-1.5">
                            <ImageIcon className="w-4 h-4 text-muted-foreground" />
                            Header Image URL
                            <span className="text-xs text-muted-foreground font-normal">(optional)</span>
                        </Label>
                        <Input
                            id="tpl-img"
                            type="url"
                            placeholder="https://example.com/banner.jpg"
                            value={headerImageUrl}
                            onChange={(e) => setHeaderImageUrl(e.target.value)}
                        />
                        {headerImageUrl.trim() && /^https?:\/\//i.test(headerImageUrl.trim()) && (
                            <div className="rounded-lg border overflow-hidden mt-1 bg-muted/40">
                                <img
                                    src={headerImageUrl.trim()}
                                    alt="Header preview"
                                    className="w-full h-32 object-cover"
                                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                />
                            </div>
                        )}
                        <p className="text-xs text-muted-foreground">
                            Public URL used as the media header in the WhatsApp template (jpg/png). Must be a direct image link.
                        </p>
                    </div>

                    {/* Body text */}
                    <div className="space-y-1.5">
                        <Label htmlFor="tpl-body">Body Text <span className="text-destructive">*</span></Label>
                        <Textarea id="tpl-body" rows={5}
                            placeholder={"Hi {{1}}, your order {{2}} has been placed successfully!"}
                            value={bodyText} onChange={(e) => setBodyText(e.target.value)}
                            className="font-mono text-sm resize-y"
                        />
                        <p className="text-xs text-muted-foreground">
                            Use <code className="font-mono bg-muted px-1 rounded">{'{{1}}'}</code>, <code className="font-mono bg-muted px-1 rounded">{'{{2}}'}</code> etc. for variables.
                            {detectedVars.length > 0 && (
                                <span className="text-green-600 ml-2 font-medium">
                                    {detectedVars.length} variable{detectedVars.length > 1 ? 's' : ''} detected ({detectedVars.map((v) => `{{${v}}}`).join(', ')})
                                </span>
                            )}
                        </p>
                    </div>

                    {/* Variable samples — required for MSG91 approval */}
                    {detectedVars.length > 0 && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 space-y-3">
                            <div>
                                <p className="text-sm font-semibold text-amber-800">Variable Samples for MSG91 Approval</p>
                                <p className="text-xs text-amber-700 mt-0.5">
                                    MSG91 requires a sample/example value for each variable when submitting templates for approval.
                                    Enter representative text — not real user data.
                                </p>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {detectedVars.map((v) => (
                                    <div key={v} className="space-y-1.5">
                                        <Label htmlFor={`sample-${v}`} className="text-amber-800">
                                            Sample for{' '}
                                            <code className="font-mono bg-amber-100 px-1 rounded">{`{{${v}}}`}</code>
                                            <span className="text-destructive ml-1">*</span>
                                        </Label>
                                        <Input
                                            id={`sample-${v}`}
                                            placeholder="e.g. John"
                                            value={variableSamples[v] ?? ''}
                                            onChange={(e) => setVariableSamples((prev) => ({ ...prev, [v]: e.target.value }))}
                                            className="bg-white"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <Separator />
                    <div className="flex justify-end gap-3">
                        <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
                        <Button onClick={handleSubmit} disabled={submitting}>
                            {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Save Template
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

// â”€â”€ Create Campaign Dialog â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface CreateCampaignDialogProps { open: boolean; onClose: () => void; waTemplates: WacampaignTemplate[]; }

function CreateCampaignDialog({ open, onClose, waTemplates }: CreateCampaignDialogProps) {
    const [name, setName] = useState('');
    const [selectedTplId, setSelectedTplId] = useState('');
    const [variableValues, setVariableValues] = useState<Record<string, string>>({});
    const [csvParsed, setCsvParsed] = useState<{ headers: string[]; rows: string[][] } | null>(null);
    const [phoneColIdx, setPhoneColIdx] = useState<number>(-1);
    const [csvFileName, setCsvFileName] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    // Reset on close
    useEffect(() => {
        if (!open) {
            setName(''); setSelectedTplId(''); setVariableValues({});
            setCsvParsed(null); setPhoneColIdx(-1); setCsvFileName('');
        }
    }, [open]);

    const selectedTpl = waTemplates.find((t) => String(t.id) === selectedTplId) ?? null;
    const variableCount = selectedTpl?.variable_count ?? 0;

    // Live preview
    const previewText = (selectedTpl?.body_text ?? '').replace(/\{\{(\d+)\}\}/g, (_, n) =>
        variableValues[n] ? `[${variableValues[n]}]` : `{{${n}}}`
    );

    function handleTplChange(val: string) {
        setSelectedTplId(val);
        setVariableValues({});
    }

    function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setCsvFileName(file.name);
        const reader = new FileReader();
        reader.onload = (ev) => {
            const text = ev.target?.result as string;
            const parsed = parseCSV(text);
            setCsvParsed(parsed);
            const autoIdx = parsed.headers.findIndex((h) => /phone|mobile|number|contact|tel/i.test(h));
            setPhoneColIdx(autoIdx >= 0 ? autoIdx : 0);
        };
        reader.readAsText(file);
        e.target.value = '';
    }

    const rawPhones = csvParsed && phoneColIdx >= 0
        ? csvParsed.rows.map((r) => normalisePhone(r[phoneColIdx] ?? ''))
        : [];
    const validPhones = rawPhones.filter(isValidPhone);
    const invalidCount = rawPhones.length - validPhones.length;

    async function handleSubmit() {
        if (!name.trim()) { toast.error('Campaign name is required.'); return; }
        if (!selectedTpl) { toast.error('Please select a template.'); return; }
        if (validPhones.length === 0) { toast.error('Upload a CSV with at least one valid phone number.'); return; }

        setSubmitting(true);
        try {
            await axios.post('/admin/whatsapp-campaign', {
                name,
                template_name: selectedTpl.template_name,
                language: selectedTpl.language,
                namespace: selectedTpl.namespace || undefined,
                variable_values: variableValues,
                phones: validPhones,
            });
            toast.success('Campaign saved as draft!');
            onClose();
            router.reload({ only: ['campaigns', 'stats'] });
        } catch (err: unknown) {
            const msg = (err as { response?: { data?: { message?: string } } })
                ?.response?.data?.message ?? 'Failed to save campaign.';
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Megaphone className="w-5 h-5 text-primary" />
                        New WhatsApp Campaign
                    </DialogTitle>
                    <DialogDescription>
                        Pick a saved template, fill in variable values, and upload recipients from a CSV.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-5 pt-2">
                    {/* Campaign name */}
                    <div className="space-y-1.5">
                        <Label htmlFor="camp-name">Campaign Name <span className="text-destructive">*</span></Label>
                        <Input id="camp-name" placeholder="e.g. March Offer Blast"
                            value={name} onChange={(e) => setName(e.target.value)} />
                    </div>

                    <Separator />

                    {/* Template picker */}
                    <div className="space-y-3">
                        <p className="text-sm font-semibold">Template</p>

                        {waTemplates.length === 0 ? (
                            <div className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">
                                <LayoutTemplate className="w-8 h-8 mx-auto mb-2 opacity-40" />
                                No templates saved yet. Create one from the <strong>Templates</strong> tab first.
                            </div>
                        ) : (
                            <Select value={selectedTplId} onValueChange={handleTplChange}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a saved template" />
                                </SelectTrigger>
                                <SelectContent>
                                    {waTemplates.map((t) => (
                                        <SelectItem key={t.id} value={String(t.id)}>
                                            <span className="font-medium">{t.name}</span>
                                            <span className="ml-2 text-xs text-muted-foreground font-mono">{t.template_name}</span>
                                            <span className="ml-2 text-xs text-muted-foreground">{t.language}</span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                        {/* Template detail card */}
                        {selectedTpl && (
                            <div className="rounded-lg border bg-muted/40 px-4 py-3 space-y-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${CATEGORY_COLORS[selectedTpl.category] ?? ''}`}>
                                        {selectedTpl.category}
                                    </span>
                                    <Badge variant="outline">{selectedTpl.language}</Badge>
                                    <span className="text-xs text-muted-foreground font-mono">{selectedTpl.template_name}</span>
                                </div>
                                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                                    Template body preview
                                </p>
                                <p className="text-sm whitespace-pre-wrap leading-relaxed">{previewText}</p>
                            </div>
                        )}
                    </div>

                    {/* Variable inputs */}
                    {variableCount > 0 && (
                        <>
                            <Separator />
                            <div className="space-y-3">
                                <div>
                                    <p className="text-sm font-semibold">Variable Values</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        These static values will be sent to every recipient.
                                    </p>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {Array.from({ length: variableCount }, (_, i) => i + 1).map((pos) => (
                                        <div key={pos} className="space-y-1.5">
                                            <Label htmlFor={`var-${pos}`}>
                                                Variable {pos}
                                                <span className="ml-1 text-xs text-muted-foreground font-mono">{`{{${pos}}}`}</span>
                                            </Label>
                                            <Input id={`var-${pos}`} placeholder={`Value for {{${pos}}}`}
                                                value={variableValues[String(pos)] ?? ''}
                                                onChange={(e) => setVariableValues((prev) => ({
                                                    ...prev, [String(pos)]: e.target.value,
                                                }))}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}

                    <Separator />

                    {/* CSV Upload */}
                    <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <p className="text-sm font-semibold">Recipients CSV <span className="text-destructive">*</span></p>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    Phone numbers must include country code (e.g. <code className="font-mono">919876543210</code>).
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    const csv = 'phone,name\n919876543210,John Doe\n918765432109,Jane Smith\n';
                                    const blob = new Blob([csv], { type: 'text/csv' });
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url; a.download = 'sample_recipients.csv'; a.click();
                                    URL.revokeObjectURL(url);
                                }}
                                className="flex items-center gap-1 text-xs text-primary hover:underline shrink-0 mt-0.5"
                            >
                                <Download className="w-3 h-3" /> Sample CSV
                            </button>
                        </div>

                        <div className="border-2 border-dashed rounded-lg p-5 text-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors"
                            onClick={() => fileRef.current?.click()}>
                            <FileUp className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                            {csvFileName
                                ? <p className="text-sm font-medium">{csvFileName}</p>
                                : <p className="text-sm text-muted-foreground">Click to upload CSV</p>
                            }
                            <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFile} />
                        </div>

                        {csvParsed && csvParsed.headers.length > 0 && (
                            <div className="space-y-3">
                                <div className="space-y-1.5">
                                    <Label>Phone Number Column</Label>
                                    <Select value={String(phoneColIdx)} onValueChange={(v) => setPhoneColIdx(Number(v))}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            {csvParsed.headers.map((h, i) => (
                                                <SelectItem key={i} value={String(i)}>
                                                    {h || `Column ${i + 1}`}
                                                    <span className="ml-2 text-xs text-muted-foreground">(e.g. {csvParsed.rows[0]?.[i] ?? 'â€”'})</span>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Preview table */}
                                <div className="rounded-lg border overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                {csvParsed.headers.map((h, i) => (
                                                    <TableHead key={i} className={i === phoneColIdx ? 'bg-primary/5 font-semibold text-primary' : ''}>
                                                        {h || `Col ${i + 1}`}
                                                    </TableHead>
                                                ))}
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {csvParsed.rows.slice(0, 5).map((row, ri) => (
                                                <TableRow key={ri}>
                                                    {csvParsed.headers.map((_, ci) => (
                                                        <TableCell key={ci} className={ci === phoneColIdx ? 'bg-primary/5 font-mono text-xs' : 'text-xs'}>
                                                            {row[ci] ?? ''}
                                                        </TableCell>
                                                    ))}
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>

                                <div className="flex items-center gap-4 text-sm">
                                    <span className="flex items-center gap-1.5 text-green-700 font-medium">
                                        <CheckCircle2 className="w-4 h-4" />{validPhones.length} valid numbers
                                    </span>
                                    {invalidCount > 0 && (
                                        <span className="flex items-center gap-1.5 text-amber-600">
                                            <AlertCircle className="w-4 h-4" />{invalidCount} skipped (invalid)
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <Separator />
                    <div className="flex justify-end gap-3">
                        <Button variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
                        <Button onClick={handleSubmit} disabled={submitting}>
                            {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Save as Draft
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

// â”€â”€ Main Page â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function WhatsappCampaignIndex({ campaigns, stats, waTemplates }: Props) {
    const [activeTab, setActiveTab] = useState('campaigns');
    const [createCampaignOpen, setCreateCampaignOpen] = useState(false);
    const [createTemplateOpen, setCreateTemplateOpen] = useState(false);
    const [launchId, setLaunchId] = useState<number | null>(null);
    const [resendId, setResendId] = useState<number | null>(null);
    const [deleteCampaignId, setDeleteCampaignId] = useState<number | null>(null);
    const [deleteTemplateId, setDeleteTemplateId] = useState<number | null>(null);
    const [actionLoading, setActionLoading] = useState<number | null>(null);
    const [syncingId, setSyncingId] = useState<number | null>(null);
    const [refreshingId, setRefreshingId] = useState<number | null>(null);
    const [testTemplateId, setTestTemplateId] = useState<number | null>(null);
    const [testPhone, setTestPhone] = useState('');
    const [testSending, setTestSending] = useState(false);

    const launchTarget = campaigns.data.find((c) => c.id === launchId);
    const resendTarget = campaigns.data.find((c) => c.id === resendId);
    const deleteCampaignTarget = campaigns.data.find((c) => c.id === deleteCampaignId);
    const deleteTemplateTarget = waTemplates.find((t) => t.id === deleteTemplateId);

    async function refreshCampaign(id: number) {
        setRefreshingId(id);
        router.reload({ only: ['campaigns', 'stats'], onFinish: () => setRefreshingId(null) });
    }

    async function confirmResend() {
        if (!resendId) return;
        setActionLoading(resendId);
        try {
            const res = await axios.post(`/admin/whatsapp-campaign/${resendId}/resend`);
            toast.success(res.data?.message ?? 'Campaign resend started!');
        } catch (err: unknown) {
            const msg = (err as { response?: { data?: { message?: string } } })
                ?.response?.data?.message ?? 'Failed to resend campaign.';
            toast.error(msg);
        } finally {
            setActionLoading(null);
            setResendId(null);
            router.reload({ only: ['campaigns', 'stats'] });
        }
    }

    async function confirmLaunch() {
        if (!launchId) return;
        setActionLoading(launchId);
        try {
            const res = await axios.post(`/admin/whatsapp-campaign/${launchId}/launch`);
            toast.success(res.data?.message ?? 'Campaign launched!');
        } catch (err: unknown) {
            const msg = (err as { response?: { data?: { message?: string } } })
                ?.response?.data?.message ?? 'Failed to launch campaign.';
            toast.error(msg);
        } finally {
            setActionLoading(null);
            setLaunchId(null);
            router.reload({ only: ['campaigns', 'stats'] });
        }
    }

    async function confirmDeleteCampaign() {
        if (!deleteCampaignId) return;
        setActionLoading(deleteCampaignId);
        try {
            await axios.delete(`/admin/whatsapp-campaign/${deleteCampaignId}`);
            toast.success('Campaign deleted.');
            router.reload({ only: ['campaigns', 'stats'] });
        } catch {
            toast.error('Failed to delete campaign.');
        } finally {
            setActionLoading(null);
            setDeleteCampaignId(null);
        }
    }

    async function confirmDeleteTemplate() {
        if (!deleteTemplateId) return;
        setActionLoading(deleteTemplateId);
        try {
            await axios.delete(`/admin/whatsapp-campaign/templates/${deleteTemplateId}`);
            toast.success('Template deleted.');
            router.reload({ only: ['waTemplates'] });
        } catch {
            toast.error('Failed to delete template.');
        } finally {
            setActionLoading(null);
            setDeleteTemplateId(null);
        }
    }

    async function sendTestMessage() {
        if (!testTemplateId) return;
        const phone = testPhone.replace(/\D/g, '');
        if (!/^\d{10,15}$/.test(phone)) { toast.error('Enter a valid phone number with country code (10–15 digits, no spaces or dashes).'); return; }
        setTestSending(true);
        try {
            const res = await axios.post(`/admin/whatsapp-campaign/templates/${testTemplateId}/test`, { phone });
            if (res.data?.type === 'success') toast.success(res.data.message);
            else toast.error(res.data?.message ?? 'Send failed.');
            setTestTemplateId(null); setTestPhone('');
        } catch (err: unknown) {
            const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Send failed.';
            toast.error(msg);
        } finally {
            setTestSending(false);
        }
    }

    async function syncStatus(id: number) {
        setSyncingId(id);
        try {
            const res = await axios.post(`/admin/whatsapp-campaign/templates/${id}/sync-status`);
            const type = res.data?.type;
            const msg = res.data?.message ?? 'Synced.';
            if (type === 'success') toast.success(msg);
            else if (type === 'warning') toast.warning(msg);
            else toast.info(msg);
            router.reload({ only: ['waTemplates'] });
        } catch (err: unknown) {
            const msg = (err as { response?: { data?: { message?: string } } })
                ?.response?.data?.message ?? 'Failed to sync status.';
            toast.error(msg);
        } finally {
            setSyncingId(null);
        }
    }

    return (
        <AppLayout>
            <Head title="WhatsApp Campaigns" />

            <div className="space-y-6 p-1">
                {/* Header */}
                <div className="flex items-start justify-between flex-wrap gap-4">
                    <div>
                        <h1 className="text-2xl font-bold flex items-center gap-2">
                            <Megaphone className="w-6 h-6 text-primary" />
                            WhatsApp Campaigns
                        </h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Send bulk WhatsApp messages to your recipients using approved MSG91 templates.
                        </p>
                    </div>
                    {activeTab === 'campaigns' ? (
                        <Button onClick={() => setCreateCampaignOpen(true)}>
                            <Plus className="w-4 h-4 mr-2" />New Campaign
                        </Button>
                    ) : (
                        <Button onClick={() => setCreateTemplateOpen(true)}>
                            <Plus className="w-4 h-4 mr-2" />New Template
                        </Button>
                    )}
                </div>

                {/* Stats â€” campaigns only */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    {([
                        { label: 'Total', value: stats.total, color: 'text-foreground' },
                        { label: 'Draft', value: stats.drafts, color: 'text-muted-foreground' },
                        { label: 'Running', value: stats.running, color: 'text-amber-600' },
                        { label: 'Completed', value: stats.completed, color: 'text-green-600' },
                        { label: 'Failed', value: stats.failed, color: 'text-red-600' },
                    ] as const).map((s) => (
                        <Card key={s.label}>
                            <CardHeader className="flex flex-row items-center justify-between pb-2">
                                <CardTitle className="text-sm font-medium">{s.label}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                {/* Tabs */}
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <TabsList>
                        <TabsTrigger value="campaigns" className="flex items-center gap-1.5">
                            <Megaphone className="w-4 h-4" />Campaigns
                            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{campaigns.total}</Badge>
                        </TabsTrigger>
                        <TabsTrigger value="templates" className="flex items-center gap-1.5">
                            <LayoutTemplate className="w-4 h-4" />Templates
                            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">{waTemplates.length}</Badge>
                        </TabsTrigger>
                    </TabsList>

                    {/* â”€â”€ Campaigns tab â”€â”€ */}
                    <TabsContent value="campaigns" className="mt-4">
                        <Card>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Name</TableHead>
                                            <TableHead>Template</TableHead>
                                            <TableHead>Language</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="text-right">Total</TableHead>
                                            <TableHead className="text-right">Sent</TableHead>
                                            <TableHead className="text-right">Failed</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {campaigns.data.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={9} className="text-center py-16 text-muted-foreground">
                                                    <Megaphone className="w-10 h-10 mx-auto mb-3 opacity-30" />
                                                    No campaigns yet. Create one to get started.
                                                </TableCell>
                                            </TableRow>
                                        ) : campaigns.data.map((c) => (
                                            <TableRow key={c.id}>
                                                <TableCell className="font-medium max-w-[150px] truncate">{c.name}</TableCell>
                                                <TableCell className="font-mono text-xs">{c.template_name}</TableCell>
                                                <TableCell><Badge variant="outline">{c.language}</Badge></TableCell>
                                                <TableCell><StatusBadge status={c.status} /></TableCell>
                                                <TableCell className="text-right">{c.total_count.toLocaleString()}</TableCell>
                                                <TableCell className="text-right text-green-600 font-medium">{c.sent_count.toLocaleString()}</TableCell>
                                                <TableCell className="text-right text-red-600 font-medium">{c.failed_count.toLocaleString()}</TableCell>
                                                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                                    {c.created_at ? new Date(c.created_at).toLocaleDateString() : 'â€”'}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-2">
                                                        {(c.status === 'draft' || c.status === 'failed') && (
                                                            <Button size="sm" className="h-7 px-2"
                                                                disabled={actionLoading === c.id}
                                                                onClick={() => setLaunchId(c.id)}>
                                                                {actionLoading === c.id
                                                                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                    : <Rocket className="w-3.5 h-3.5" />}
                                                                <span className="ml-1">{c.status === 'failed' ? 'Retry' : 'Launch'}</span>
                                                            </Button>
                                                        )}
                                                        {c.status === 'completed' && (
                                                            <Button size="sm" variant="outline" className="h-7 px-2"
                                                                title="Resend to all recipients"
                                                                disabled={actionLoading === c.id}
                                                                onClick={() => setResendId(c.id)}>
                                                                {actionLoading === c.id
                                                                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                    : <RefreshCw className="w-3.5 h-3.5" />}
                                                                <span className="ml-1">Resend</span>
                                                            </Button>
                                                        )}
                                                        {(c.status === 'queued' || c.status === 'running') && (
                                                            <Button size="sm" variant="outline" className="h-7 px-2"
                                                                title="Refresh status"
                                                                disabled={refreshingId === c.id}
                                                                onClick={() => refreshCampaign(c.id)}>
                                                                {refreshingId === c.id
                                                                    ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                    : <RefreshCw className="w-3.5 h-3.5" />}
                                                            </Button>
                                                        )}
                                                        {c.status !== 'queued' && c.status !== 'running' && (
                                                            <Button size="sm" variant="outline"
                                                                className="h-7 px-2 text-destructive hover:text-destructive"
                                                                disabled={actionLoading === c.id}
                                                                onClick={() => setDeleteCampaignId(c.id)}>
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>

                                {campaigns.last_page > 1 && (
                                    <div className="flex items-center justify-between px-4 py-3 border-t">
                                        <p className="text-sm text-muted-foreground">
                                            Page {campaigns.current_page} of {campaigns.last_page} Â· {campaigns.total} campaigns
                                        </p>
                                        <div className="flex items-center gap-1">
                                            {campaigns.links.map((link, i) => (
                                                <button key={i} disabled={!link.url || link.active}
                                                    onClick={() => link.url && router.get(link.url)}
                                                    className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${link.active ? 'bg-primary text-primary-foreground'
                                                        : link.url ? 'hover:bg-muted border border-border'
                                                            : 'text-muted-foreground cursor-not-allowed opacity-50'
                                                        }`}
                                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* â”€â”€ Templates tab â”€â”€ */}
                    <TabsContent value="templates" className="mt-4">
                        <Card>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-14">Image</TableHead>
                                            <TableHead>Display Name</TableHead>
                                            <TableHead>MSG91 Template Name</TableHead>
                                            <TableHead>Language</TableHead>
                                            <TableHead>Category</TableHead>
                                            <TableHead className="text-right">Variables</TableHead>
                                            <TableHead>Approval</TableHead>
                                            <TableHead>Body Preview</TableHead>
                                            <TableHead>Created</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {waTemplates.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={10} className="text-center py-16 text-muted-foreground">
                                                    <LayoutTemplate className="w-10 h-10 mx-auto mb-3 opacity-30" />
                                                    No templates yet. Click <strong>New Template</strong> to create one.
                                                </TableCell>
                                            </TableRow>
                                        ) : waTemplates.map((t) => (
                                            <TableRow key={t.id}>
                                                <TableCell className="w-14">
                                                    {t.header_image_url ? (
                                                        <img
                                                            src={t.header_image_url}
                                                            alt="header"
                                                            className="w-12 h-10 rounded object-cover border"
                                                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                                        />
                                                    ) : (
                                                        <div className="w-12 h-10 rounded border bg-muted flex items-center justify-center">
                                                            <ImageIcon className="w-4 h-4 text-muted-foreground/40" />
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell className="font-medium max-w-[120px] truncate">{t.name}</TableCell>
                                                <TableCell className="font-mono text-xs">{t.template_name}</TableCell>
                                                <TableCell><Badge variant="outline">{t.language}</Badge></TableCell>
                                                <TableCell>
                                                    <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${CATEGORY_COLORS[t.category] ?? ''}`}>
                                                        {t.category}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex flex-col items-end gap-0.5">
                                                        <span>{t.variable_count}</span>
                                                        {t.variable_samples && Object.keys(t.variable_samples).length > 0 && (
                                                            <span className="text-[10px] text-green-600 font-medium">samples</span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col gap-1">
                                                        <ApprovalBadge status={t.approval_status} syncedAt={t.status_synced_at} />
                                                        {t.approval_status === 'REJECTED' && t.rejection_reason && (
                                                            <p className="text-[10px] text-red-600 max-w-[140px] truncate" title={t.rejection_reason}>
                                                                {t.rejection_reason}
                                                            </p>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="max-w-[200px]">
                                                    <p className="text-xs text-muted-foreground truncate">{t.body_text}</p>
                                                </TableCell>
                                                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                                    {t.created_at ? new Date(t.created_at).toLocaleDateString() : '—'}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Button size="sm" variant="outline" className="h-7 px-2"
                                                            title="Send a test message"
                                                            disabled={syncingId === t.id || actionLoading === t.id}
                                                            onClick={() => { setTestTemplateId(t.id); setTestPhone(''); }}>
                                                            <Send className="w-3.5 h-3.5" />
                                                        </Button>
                                                        <Button size="sm" variant="outline" className="h-7 px-2"
                                                            title="Check approval status from MSG91"
                                                            disabled={syncingId === t.id || actionLoading === t.id}
                                                            onClick={() => syncStatus(t.id)}>
                                                            {syncingId === t.id
                                                                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                : <RefreshCw className="w-3.5 h-3.5" />}
                                                        </Button>
                                                        <Button size="sm" variant="outline"
                                                            className="h-7 px-2 text-destructive hover:text-destructive"
                                                            disabled={actionLoading === t.id || syncingId === t.id}
                                                            onClick={() => setDeleteTemplateId(t.id)}>
                                                            {actionLoading === t.id
                                                                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                : <Trash2 className="w-3.5 h-3.5" />}
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            {/* Dialogs */}
            <CreateCampaignDialog open={createCampaignOpen} onClose={() => setCreateCampaignOpen(false)} waTemplates={waTemplates} />
            <CreateTemplateDialog open={createTemplateOpen} onClose={() => setCreateTemplateOpen(false)} />

            {/* Launch confirm */}
            <AlertDialog open={!!launchId} onOpenChange={(v) => { if (!v) setLaunchId(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Rocket className="w-5 h-5 text-primary" />
                            {launchTarget?.status === 'failed' ? 'Retry Campaign?' : 'Launch Campaign?'}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            This will queue <strong>"{launchTarget?.name}"</strong> and send WhatsApp messages to{' '}
                            <strong>{launchTarget?.total_count.toLocaleString()}</strong> recipients.
                            {launchTarget?.status === 'failed' && ' All previously failed contacts will be retried.'}
                            {' '}This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmLaunch}>
                            <Rocket className="w-4 h-4 mr-2" />
                            {launchTarget?.status === 'failed' ? 'Retry' : 'Launch'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Resend confirm */}
            <AlertDialog open={!!resendId} onOpenChange={(v) => { if (!v) setResendId(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <RefreshCw className="w-5 h-5 text-primary" />Resend Campaign?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            This will resend <strong>"{resendTarget?.name}"</strong> to all{' '}
                            <strong>{resendTarget?.total_count.toLocaleString()}</strong> recipients again,
                            including those who already received it. This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmResend}>
                            <RefreshCw className="w-4 h-4 mr-2" />Resend
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Delete campaign confirm */}
            <AlertDialog open={!!deleteCampaignId} onOpenChange={(v) => { if (!v) setDeleteCampaignId(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Trash2 className="w-5 h-5 text-destructive" />Delete Campaign?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Permanently delete <strong>"{deleteCampaignTarget?.name}"</strong> and all its recipient data.
                            This cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDeleteCampaign} className="bg-destructive hover:bg-destructive/90">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Delete template confirm */}
            <AlertDialog open={!!deleteTemplateId} onOpenChange={(v) => { if (!v) setDeleteTemplateId(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                            <Trash2 className="w-5 h-5 text-destructive" />Delete Template?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Permanently delete the template <strong>"{deleteTemplateTarget?.name}"</strong>.
                            Existing campaigns using this template will not be affected.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDeleteTemplate} className="bg-destructive hover:bg-destructive/90">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Test template dialog */}
            <Dialog open={!!testTemplateId} onOpenChange={(v) => { if (!v) { setTestTemplateId(null); setTestPhone(''); } }}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Send className="w-4 h-4 text-primary" />Send Test Message
                        </DialogTitle>
                        <DialogDescription>
                            Sends the template <strong className="font-mono">{waTemplates.find(t => t.id === testTemplateId)?.template_name}</strong> to a single phone number using the saved variable samples.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="test-phone">Phone Number</Label>
                            <Input
                                id="test-phone"
                                placeholder="919876543210 (with country code, no +)"
                                value={testPhone}
                                onChange={(e) => setTestPhone(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && sendTestMessage()}
                            />
                            <p className="text-xs text-muted-foreground">Include country code, digits only (e.g. 919876543210).</p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => { setTestTemplateId(null); setTestPhone(''); }}>Cancel</Button>
                        <Button onClick={sendTestMessage} disabled={testSending}>
                            {testSending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                            Send Test
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
