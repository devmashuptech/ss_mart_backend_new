import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Plus, LayoutTemplate, Star, Trash2, Edit } from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { TemplatePreview } from '@/components/invoice-builder/TemplatePreview';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

interface DBTemplate {
    id: number;
    name: string;
    description: string | null;
    default_for: string | null;
    page: any;
    elements: any;
}

interface Props {
    templates: DBTemplate[];
}

export default function BillTemplateIndex({ templates }: Props) {
    const handleSetDefault = async (id: number, type: string) => {
        try {
            await axios.post(`/admin/bill-templates-api/${id}/set-default`, { type });
            router.reload();
            toast.success(`Template set as default for ${type}`);
        } catch (error) {
            toast.error('Failed to set default template');
        }
    };

    const handleDelete = async (id: number) => {
        try {
            await axios.delete(`/admin/bill-templates-api/${id}`);
            router.reload();
            toast.success('Template deleted successfully');
        } catch (error) {
            toast.error('Failed to delete template');
        }
    };

    const parseJSON = (val: any) => {
        if (!val) return val;
        if (typeof val === 'string') {
            try { return JSON.parse(val); } catch { return val; }
        }
        return val;
    };

    return (
        <AppLayout>
            <Head title="Bill Templates" />

            <div className="space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">Bill Templates</h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Manage and design custom receipt layouts for your POS system.
                        </p>
                    </div>

                    <Button asChild onClick={() => localStorage.removeItem('invoice-builder-template')}>
                        <Link href="/admin/bill-templates/builder">
                            <Plus className="mr-2 h-4 w-4" />
                            Create New Template
                        </Link>
                    </Button>
                </div>

                {templates.length === 0 ? (
                    <div className="bg-card w-full flex flex-col items-center justify-center py-24 rounded-lg border border-dashed border-border text-center">
                        <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mb-4 text-muted-foreground">
                            <LayoutTemplate size={28} />
                        </div>
                        <h3 className="text-lg font-semibold mb-1">No Templates Found</h3>
                        <p className="text-muted-foreground text-sm max-w-[400px] mb-6">
                            You haven't designed any custom receipt templates yet. Create your first layout to bind it to your Point of Sale hardware!
                        </p>
                        <Button asChild variant="outline" onClick={() => localStorage.removeItem('invoice-builder-template')}>
                            <Link href="/admin/bill-templates/builder">
                                <Plus className="w-4 h-4 mr-2" /> Start Designing
                            </Link>
                        </Button>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {templates.map(template => {
                            const page = parseJSON(template.page);
                            const elements = parseJSON(template.elements);
                            return (
                                <div key={template.id} className={`group relative bg-card flex flex-col rounded-xl border transition-all hover:shadow-lg ${template.default_for ? 'border-slate-300 shadow-md ring-1 ring-slate-200' : 'border-border'}`}>

                                    {/* Format Badge moved reliably to the Card Header level (Issue 7) */}
                                    {template.default_for && (
                                        <div className="absolute top-3 right-3 z-20">
                                            <Badge variant="default" className="shadow-md capitalize bg-primary/90 hover:bg-primary">
                                                <Star className="w-3 h-3 mr-1" fill="currentColor" /> {template.default_for}
                                            </Badge>
                                        </div>
                                    )}

                                    {/* Live template preview */}
                                    <div className="w-full bg-slate-50 rounded-t-xl overflow-hidden border-b relative">
                                        <TemplatePreview
                                            page={page || { width: 210, height: 297 }}
                                            elements={Array.isArray(elements) ? elements : []}
                                            height={220} // Increased preview height for better dominance (Issue 3)
                                        />
                                    </div>

                                    {/* Info Box */}
                                    <div className="p-4 flex-1 flex flex-col">
                                        <div className="flex justify-between items-start gap-2">
                                            <h3 className="font-semibold text-base truncate">{template.name || 'Untitled Document'}</h3>
                                            <div className="flex items-center text-[10px] text-muted-foreground bg-muted/80 px-1.5 py-0.5 rounded font-medium whitespace-nowrap border border-border/50">
                                                {page?.width || 210} × {page?.height || 297}mm
                                            </div>
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">
                                            {template.description || 'Custom POS printing receipt template.'}
                                        </p>

                                        <div className="mt-auto pt-4 flex items-center justify-between border-t mt-4 border-border/50">
                                            <div className="flex gap-2">
                                                <Button size="sm" variant="secondary" asChild className="h-8">
                                                    <Link href={`/admin/bill-templates/builder?id=${template.id}`}>
                                                        <Edit className="w-3 h-3 mr-1" /> Edit
                                                    </Link>
                                                </Button>
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            className="h-8 w-8 p-0 focus:ring-offset-0"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                                                        </Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>Delete Template</AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                Are you sure you want to delete this template layout? This action is permanent and cannot be undone.
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                            <AlertDialogAction
                                                                onClick={() => handleDelete(template.id)}
                                                                className="bg-destructive hover:bg-destructive/90 text-destructive-foreground focus:ring-destructive"
                                                            >
                                                                Delete
                                                            </AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            </div>

                                            <div className="flex gap-2 items-center">
                                                {/* Custom Radix UI Select Design */}
                                                <Select
                                                    value={template.default_for || 'unassigned'}
                                                    onValueChange={(value) => {
                                                        if (value && value !== 'unassigned') handleSetDefault(template.id, value);
                                                    }}
                                                >
                                                    <SelectTrigger
                                                        className={`h-8 text-[11px] font-medium border-border w-36 hover:bg-muted transition-colors focus:ring-0 focus:ring-offset-0 ${!template.default_for ? 'text-muted-foreground' : ''}`}
                                                    >
                                                        <SelectValue placeholder="No Layout..." />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="unassigned" disabled className="text-[11px] hidden">No Layout...</SelectItem>
                                                        <SelectItem value="A4" className="text-[11px] cursor-pointer">A4 Output</SelectItem>
                                                        <SelectItem value="80mm" className="text-[11px] cursor-pointer">80mm Receipt</SelectItem>
                                                        <SelectItem value="58mm" className="text-[11px] cursor-pointer">58mm Receipt</SelectItem>
                                                        {template.default_for && (
                                                            <SelectItem value="none" className="text-[11px] cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive border-t mt-1">
                                                                Remove Assignment
                                                            </SelectItem>
                                                        )}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
