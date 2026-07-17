import { QRCodeSVG } from 'qrcode.react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ShieldCheck, Star } from 'lucide-react';

export interface RiderIdCardData {
    card_number?: string | null;
    rider_name?: string | null;
    masked_phone?: string | null;
    store_name?: string | null;
    store_logo?: string | null;
    profile_photo_url?: string | null;
    average_rating?: number | null;
    ratings_count?: number;
    issued_at?: string | null;
    expires_at?: string | null;
    verify_url?: string | null;
    is_valid?: boolean;
    status?: string;
    status_label?: string | null;
}

interface RiderIdCardPreviewProps {
    card: RiderIdCardData;
    className?: string;
    compact?: boolean;
}

function formatDate(value?: string | null): string {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

function statusClasses(status?: string, isValid?: boolean): string {
    if (isValid || status === 'active') {
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    }
    if (status === 'expired') {
        return 'bg-amber-100 text-amber-800 border-amber-200';
    }
    return 'bg-red-100 text-red-800 border-red-200';
}

export default function RiderIdCardPreview({ card, className, compact = false }: RiderIdCardPreviewProps) {
    return (
        <div
            className={cn(
                'overflow-hidden rounded-2xl border bg-white shadow-sm',
                className,
            )}
        >
            <div className="bg-gradient-to-r from-emerald-800 to-emerald-600 px-4 py-3 text-white">
                <div className="flex items-center gap-3">
                    {card.store_logo ? (
                        <img
                            src={card.store_logo}
                            alt={card.store_name ?? 'Store'}
                            className="h-10 w-10 rounded-full border border-white/30 bg-white object-contain p-1"
                        />
                    ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-sm font-bold">
                            {(card.store_name ?? 'S').slice(0, 1)}
                        </div>
                    )}
                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{card.store_name ?? 'Store'}</p>
                        <p className="text-xs text-emerald-50">Verified Delivery Partner</p>
                    </div>
                </div>
            </div>

            <div className={cn('grid gap-4 p-4', compact ? 'md:grid-cols-[1fr_120px]' : 'md:grid-cols-[1fr_140px]')}>
                <div className="flex gap-4">
                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border bg-muted/30">
                        {card.profile_photo_url ? (
                            <img
                                src={card.profile_photo_url}
                                alt={card.rider_name ?? 'Rider'}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center bg-emerald-50 text-2xl font-bold text-emerald-700">
                                {(card.rider_name ?? 'R').slice(0, 1)}
                            </div>
                        )}
                    </div>
                    <div className="min-w-0 space-y-2">
                        <div>
                            <p className="text-lg font-bold leading-tight">{card.rider_name ?? 'Rider'}</p>
                            <p className="text-sm text-muted-foreground">{card.card_number ?? '—'}</p>
                        </div>
                        {card.masked_phone && (
                            <p className="text-sm font-medium">{card.masked_phone}</p>
                        )}
                        {card.average_rating != null && (
                            <p className="flex items-center gap-1 text-sm text-amber-700">
                                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                                {card.average_rating.toFixed(1)}
                                {card.ratings_count ? ` (${card.ratings_count})` : ''}
                            </p>
                        )}
                        <Badge variant="outline" className={statusClasses(card.status, card.is_valid)}>
                            <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                            {card.status_label ?? 'Verified delivery partner'}
                        </Badge>
                    </div>
                </div>

                {card.verify_url && (
                    <div className="flex flex-col items-center justify-center rounded-xl border bg-muted/20 p-3">
                        <QRCodeSVG value={card.verify_url} size={compact ? 96 : 112} />
                        <p className="mt-2 text-center text-[10px] text-muted-foreground">Scan to verify</p>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 gap-3 border-t bg-muted/20 px-4 py-3 text-sm">
                <div>
                    <p className="text-xs text-muted-foreground">Issued</p>
                    <p className="font-medium">{formatDate(card.issued_at)}</p>
                </div>
                <div>
                    <p className="text-xs text-muted-foreground">Valid till</p>
                    <p className="font-medium">{formatDate(card.expires_at)}</p>
                </div>
            </div>
        </div>
    );
}
