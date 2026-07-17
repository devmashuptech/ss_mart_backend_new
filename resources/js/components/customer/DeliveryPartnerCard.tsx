import { Phone, Star, User } from 'lucide-react';

export type DeliveryPartnerInfo = {
    name: string;
    phone?: string | null;
    avatar_url?: string | null;
    average_rating?: number | null;
    ratings_count?: number;
};

function initials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'DP';
    if (parts.length === 1) return parts[0].substring(0, 1).toUpperCase();
    return `${parts[0].substring(0, 1)}${parts[parts.length - 1].substring(0, 1)}`.toUpperCase();
}

export default function DeliveryPartnerCard({ partner }: { partner: DeliveryPartnerInfo | null | undefined }) {
    if (!partner?.name?.trim()) {
        return null;
    }

    const phone = partner.phone?.replace(/[^\d+]/g, '') ?? '';

    return (
        <div className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-3">
                {partner.avatar_url ? (
                    <img
                        src={partner.avatar_url}
                        alt={partner.name}
                        className="h-12 w-12 rounded-full object-cover"
                    />
                ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary font-bold">
                        {initials(partner.name)}
                    </div>
                )}
                <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-muted-foreground">Delivery Partner</p>
                    <p className="truncate text-base font-bold text-foreground">{partner.name}</p>
                    {partner.average_rating != null && (partner.ratings_count ?? 0) > 0 ? (
                        <div className="mt-1 flex items-center gap-1 text-sm text-foreground">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            <span className="font-semibold">{partner.average_rating.toFixed(1)}</span>
                            <span className="text-muted-foreground">
                                ({partner.ratings_count}{' '}
                                {(partner.ratings_count ?? 0) === 1 ? 'rating' : 'ratings'})
                            </span>
                        </div>
                    ) : (
                        <p className="mt-1 text-xs text-muted-foreground">No ratings yet</p>
                    )}
                </div>
                {phone && (
                    <a
                        href={`tel:${phone}`}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
                        title="Call delivery partner"
                    >
                        <Phone className="h-4 w-4" />
                    </a>
                )}
            </div>
        </div>
    );
}

export function DeliveryPartnerPlaceholder() {
    return (
        <div className="rounded-xl border border-dashed bg-muted/30 p-4">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <User className="h-5 w-5" />
                <span>Delivery partner will be assigned when your order is confirmed.</span>
            </div>
        </div>
    );
}
