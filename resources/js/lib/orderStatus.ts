export const ORDER_STATUS_OPTIONS = [
    'NEW',
    'CONFIRMED',
    'PROCESSING',
    'RIDER_ASSIGNED',
    'ORDER_PICKED_UP',
    'OUT_FOR_DELIVERY',
    'DELIVERED',
    'COMPLETED',
    'CANCELLED',
] as const;

export const ORDER_STATUS_COLORS: Record<string, string> = {
    NEW: 'bg-blue-100 text-blue-800',
    CONFIRMED: 'bg-indigo-100 text-indigo-800',
    PROCESSING: 'bg-yellow-100 text-yellow-800',
    RIDER_ASSIGNED: 'bg-cyan-100 text-cyan-800',
    ORDER_PICKED_UP: 'bg-amber-100 text-amber-800',
    OUT_FOR_DELIVERY: 'bg-orange-100 text-orange-800',
    DELIVERED: 'bg-teal-100 text-teal-800',
    COMPLETED: 'bg-green-100 text-green-800',
    CANCELLED: 'bg-red-100 text-red-800',
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
    NEW: 'New',
    CONFIRMED: 'Confirmed',
    PROCESSING: 'Processing',
    RIDER_ASSIGNED: 'Delivery Partner Assigned',
    ORDER_PICKED_UP: 'Order Picked Up',
    OUT_FOR_DELIVERY: 'Out for Delivery',
    DELIVERED: 'Delivered',
    COMPLETED: 'Completed',
    CANCELLED: 'Cancelled',
};

export function formatOrderStatus(status: string): string {
    return ORDER_STATUS_LABELS[status] ?? status.replaceAll('_', ' ');
}

export type FulfillmentType = 'rider' | 'courier';

export const FULFILLMENT_TYPE_COLORS: Record<FulfillmentType, string> = {
    rider: 'bg-cyan-100 text-cyan-800',
    courier: 'bg-purple-100 text-purple-800',
};

export const FULFILLMENT_TYPE_LABELS: Record<FulfillmentType, string> = {
    rider: 'Rider',
    courier: 'Courier',
};

export function normalizeFulfillmentType(type?: string | null): FulfillmentType {
    return type === 'rider' ? 'rider' : 'courier';
}

export function formatFulfillmentType(type?: string | null): string {
    return FULFILLMENT_TYPE_LABELS[normalizeFulfillmentType(type)];
}

export function getFulfillmentTypeColor(type?: string | null): string {
    return FULFILLMENT_TYPE_COLORS[normalizeFulfillmentType(type)];
}
