import { Bike, Truck } from 'lucide-react';
import { getFulfillmentTypeColor, normalizeFulfillmentType } from '@/lib/orderStatus';

type Props = {
    type?: string | null;
    className?: string;
};

export default function FulfillmentTypeBadge({ type, className = '' }: Props) {
    const normalized = normalizeFulfillmentType(type);
    const isRider = normalized === 'rider';

    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${getFulfillmentTypeColor(type)} ${className}`}
        >
            {isRider ? <Bike className="h-3 w-3" /> : <Truck className="h-3 w-3" />}
            {isRider ? 'Delivery partner' : 'Courier'}
        </span>
    );
}

export function FulfillmentTypeLabel({ type }: { type?: string | null }) {
    const normalized = normalizeFulfillmentType(type);
    return (
        <span className="text-sm text-foreground">
            {normalized === 'rider' ? 'Delivered via delivery partner' : 'Delivered via courier'}
        </span>
    );
}
