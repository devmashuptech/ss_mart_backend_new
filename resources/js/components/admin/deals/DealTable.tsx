import { useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import {
    Pencil, Trash2, MoreVertical, ToggleLeft, ToggleRight,
    Tag, Calendar, Layers,
} from 'lucide-react';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

interface Deal {
    id: number;
    title: string;
    description: string | null;
    badge_label: string | null;
    bg_color: string;
    type: 'percentage' | 'fixed' | 'flat_price' | 'buy_x_get_y';
    value: number;
    buy_qty: number;
    get_qty: number;
    scope: 'product' | 'category' | 'bundle';
    priority: number;
    is_active: boolean;
    starts_at: string | null;
    ends_at: string | null;
    image: string | null;
    image_url: string | null;
    product_ids: number[];
    category_ids: number[];
    product_count: number;
    category_count: number;
    created_at: string;
}

interface DealTableProps {
    deals: Deal[];
    onEdit: (deal: Deal) => void;
    onDelete: (id: number) => void;
    onToggle: (id: number, isActive: boolean) => void;
}

const TYPE_LABELS: Record<string, string> = {
    percentage: '% Off',
    fixed: '₹ Off',
    flat_price: 'Flat Price',
    buy_x_get_y: 'Buy X Get Y',
};

const SCOPE_COLORS: Record<string, string> = {
    product: 'bg-blue-100 text-blue-800',
    category: 'bg-purple-100 text-purple-800',
    bundle: 'bg-orange-100 text-orange-800',
};

function formatValue(type: string, value: number, buyQty: number, getQty: number): string {
    if (type === 'percentage') return `${value}%`;
    if (type === 'fixed') return `₹${value}`;
    if (type === 'flat_price') return `₹${value}`;
    if (type === 'buy_x_get_y') return `Buy ${buyQty} Get ${getQty}`;
    return String(value);
}

function dealStatus(deal: Deal): { label: string; color: string } {
    const now = new Date();
    if (!deal.is_active) return { label: 'Inactive', color: 'bg-gray-100 text-gray-700' };
    if (deal.ends_at && new Date(deal.ends_at) <= now) return { label: 'Expired', color: 'bg-red-100 text-red-700' };
    if (deal.starts_at && new Date(deal.starts_at) > now) return { label: 'Scheduled', color: 'bg-yellow-100 text-yellow-800' };
    return { label: 'Active', color: 'bg-green-100 text-green-800' };
}

export default function DealTable({ deals, onEdit, onDelete, onToggle }: DealTableProps) {
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [togglingId, setTogglingId] = useState<number | null>(null);

    const handleDelete = async () => {
        if (!deletingId) return;
        try {
            await axios.delete(`/admin/deals/${deletingId}`);
            toast.success('Deal deleted');
            onDelete(deletingId);
        } catch {
            toast.error('Failed to delete deal');
        } finally {
            setDeletingId(null);
        }
    };

    const handleToggle = async (deal: Deal) => {
        setTogglingId(deal.id);
        try {
            const res = await axios.patch(`/admin/deals/${deal.id}/toggle-status`);
            toast.success(res.data.message);
            onToggle(deal.id, res.data.is_active);
        } catch {
            toast.error('Failed to toggle deal status');
        } finally {
            setTogglingId(null);
        }
    };

    if (deals.length === 0) {
        return (
            <Card>
                <CardContent className="py-16 text-center">
                    <Tag className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No deals yet. Create your first deal to get started.</p>
                </CardContent>
            </Card>
        );
    }

    return (
        <>
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">All Deals ({deals.length})</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Deal</TableHead>
                                <TableHead>Type / Value</TableHead>
                                <TableHead>Scope</TableHead>
                                <TableHead>Schedule</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {deals.map(deal => {
                                const status = dealStatus(deal);
                                return (
                                    <TableRow key={deal.id}>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                {deal.image_url ? (
                                                    <img
                                                        src={deal.image_url}
                                                        alt={deal.title}
                                                        className="h-10 w-16 object-cover rounded"
                                                    />
                                                ) : (
                                                    <div
                                                        className="h-10 w-16 rounded flex items-center justify-center shrink-0"
                                                        style={{ backgroundColor: deal.bg_color }}
                                                    >
                                                        <Tag className="h-4 w-4 text-white" />
                                                    </div>
                                                )}
                                                <div className="min-w-0">
                                                    <p className="font-medium truncate max-w-[180px]">{deal.title}</p>
                                                    {deal.badge_label && (
                                                        <span className="text-xs text-muted-foreground">{deal.badge_label}</span>
                                                    )}
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col gap-0.5">
                                                <span className="text-xs text-muted-foreground">{TYPE_LABELS[deal.type]}</span>
                                                <span className="font-semibold">
                                                    {formatValue(deal.type, deal.value, deal.buy_qty, deal.get_qty)}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col gap-1">
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium w-fit ${SCOPE_COLORS[deal.scope]}`}>
                                                    {deal.scope}
                                                </span>
                                                <span className="text-xs text-muted-foreground flex items-center gap-1">
                                                    <Layers className="h-3 w-3" />
                                                    {deal.scope === 'category'
                                                        ? `${deal.category_count} cat.`
                                                        : `${deal.product_count} prod.`}
                                                </span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-xs text-muted-foreground space-y-0.5">
                                                {deal.starts_at ? (
                                                    <div className="flex items-center gap-1">
                                                        <Calendar className="h-3 w-3" />
                                                        {new Date(deal.starts_at).toLocaleDateString()}
                                                    </div>
                                                ) : <span>—</span>}
                                                {deal.ends_at && (
                                                    <div className="flex items-center gap-1 text-red-500">
                                                        Ends {new Date(deal.ends_at).toLocaleDateString()}
                                                    </div>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                                                {status.label}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                                        <MoreVertical className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem onClick={() => onEdit(deal)}>
                                                        <Pencil className="h-4 w-4 mr-2" /> Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        onClick={() => handleToggle(deal)}
                                                        disabled={togglingId === deal.id}
                                                    >
                                                        {deal.is_active
                                                            ? <><ToggleLeft className="h-4 w-4 mr-2" /> Deactivate</>
                                                            : <><ToggleRight className="h-4 w-4 mr-2" /> Activate</>}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem
                                                        className="text-red-600 focus:text-red-600"
                                                        onClick={() => setDeletingId(deal.id)}
                                                    >
                                                        <Trash2 className="h-4 w-4 mr-2" /> Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <AlertDialog open={!!deletingId} onOpenChange={open => !open && setDeletingId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Deal?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This will permanently remove the deal. Products won't be affected.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}
