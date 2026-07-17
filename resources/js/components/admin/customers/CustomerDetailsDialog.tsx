import { useEffect, useState } from 'react';
import axios from 'axios';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
    User,
    Mail,
    Phone,
    MapPin,
    ShoppingBag,
    Calendar,
    Loader2,
    IndianRupee
} from 'lucide-react';

interface Customer {
    id: number;
    name: string;
    email: string | null;
    phone: string;
    country_code: string;
    phone_verified_at: string | null;
    created_at: string;
}

interface Address {
    id: number;
    address_type: string;
    full_address: string;
    pincode: string;
    city: string;
    state: string;
    is_default: number;
}

interface Order {
    id: number;
    order_no: string;
    total_amount: number;
    status: string;
    created_at: string;
}

interface OrderStats {
    total_orders: number;
    total_spent: number;
    average_order_value: number;
}

interface CustomerDetails {
    customer: Customer;
    orders: Order[];
    addresses: Address[];
    stats: OrderStats;
}

interface CustomerDetailsDialogProps {
    customer: Customer;
    open: boolean;
    onClose: () => void;
}

const STATUS_COLORS: Record<string, string> = {
    NEW: 'bg-blue-500',
    PROCESSING: 'bg-yellow-500',
    COMPLETED: 'bg-green-500',
    CANCELLED: 'bg-red-500',
};

export default function CustomerDetailsDialog({
    customer,
    open,
    onClose,
}: CustomerDetailsDialogProps) {
    const [details, setDetails] = useState<CustomerDetails | null>(null);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open && customer) {
            fetchCustomerDetails();
        }
    }, [open, customer]);

    const fetchCustomerDetails = async () => {
        setLoading(true);
        try {
            const response = await axios.get(`/admin/customers/${customer.id}`);
            setDetails(response.data);
        } catch (error) {
            console.error('Failed to fetch customer details:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
        }).format(amount);
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    };

    const formatPhone = (countryCode: string, phone: string) => {
        return `${countryCode} ${phone}`;
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Customer Details</DialogTitle>
                    <DialogDescription>
                        View customer information, order history, and addresses
                    </DialogDescription>
                </DialogHeader>

                {loading ? (
                    <div className="flex items-center justify-center py-12">
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                ) : details ? (
                    <div className="space-y-6">
                        {/* Customer Info */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Customer Information</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                <div className="flex items-center gap-3">
                                    <User className="h-4 w-4 text-muted-foreground" />
                                    <div>
                                        <p className="text-sm font-medium">{details.customer.name}</p>
                                        {details.customer.phone_verified_at ? (
                                            <Badge className="bg-green-500 mt-1">Verified</Badge>
                                        ) : (
                                            <Badge variant="secondary" className="mt-1">Unverified</Badge>
                                        )}
                                    </div>
                                </div>

                                {details.customer.email && (
                                    <div className="flex items-center gap-3">
                                        <Mail className="h-4 w-4 text-muted-foreground" />
                                        <p className="text-sm">{details.customer.email}</p>
                                    </div>
                                )}

                                <div className="flex items-center gap-3">
                                    <Phone className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm">
                                        {formatPhone(details.customer.country_code, details.customer.phone)}
                                    </p>
                                </div>

                                <div className="flex items-center gap-3">
                                    <Calendar className="h-4 w-4 text-muted-foreground" />
                                    <p className="text-sm">
                                        Joined {formatDate(details.customer.created_at)}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Order Statistics */}
                        <div className="grid gap-4 md:grid-cols-3">
                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">
                                        Total Orders
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="flex items-center gap-2">
                                        <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                                        <span className="text-2xl font-bold">{details.stats?.total_orders || 0}</span>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">
                                        Total Spent
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="flex items-center gap-2">
                                        <IndianRupee className="h-4 w-4 text-muted-foreground" />
                                        <span className="text-2xl font-bold">
                                            {formatCurrency(details.stats?.total_spent || 0)}
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="pb-3">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">
                                        Avg Order Value
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-2xl font-bold">
                                        {formatCurrency(details.stats?.average_order_value || 0)}
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Addresses */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Saved Addresses</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {details.addresses.length === 0 ? (
                                    <p className="text-sm text-muted-foreground text-center py-4">
                                        No saved addresses
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {details.addresses.map((address) => (
                                            <div key={address.id} className="flex items-start gap-3 p-3 border rounded-lg">
                                                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <Badge variant="outline">{address.address_type}</Badge>
                                                        {address.is_default === 1 && (
                                                            <Badge className="bg-blue-500">Default</Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-sm">{address.full_address}</p>
                                                    <p className="text-xs text-muted-foreground mt-1">
                                                        {address.city}, {address.state} - {address.pincode}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Recent Orders */}
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Recent Orders</CardTitle>
                            </CardHeader>
                            <CardContent>
                                {details.orders.length === 0 ? (
                                    <p className="text-sm text-muted-foreground text-center py-4">
                                        No orders yet
                                    </p>
                                ) : (
                                    <div className="space-y-3">
                                        {details.orders.map((order) => (
                                            <div key={order.id} className="flex items-center justify-between p-3 border rounded-lg">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <p className="font-medium text-sm">{order.order_no}</p>
                                                        <Badge className={STATUS_COLORS[order.status]}>
                                                            {order.status}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        {formatDate(order.created_at)}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-semibold">{formatCurrency(order.total_amount)}</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}
