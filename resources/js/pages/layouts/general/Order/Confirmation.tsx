import React, { useEffect } from 'react';
import { Head, Link } from '@inertiajs/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Package, Clock, MapPin, ShoppingBag } from 'lucide-react';
import AppDownloadBanner from '../components/AppDownloadBanner';
import { gaPurchase } from '@/lib/ga';

interface OrderConfirmationProps {
    orderNo: string;
    cartCount: number;
    orderTotal?: number;
    deliveryCharge?: number;
    deliveryTip?: number;
}

export default function OrderConfirmation({ orderNo, cartCount, orderTotal = 0, deliveryCharge = 0, deliveryTip = 0 }: OrderConfirmationProps) {
    useEffect(() => {
        if (orderNo) {
            gaPurchase(orderNo, orderTotal, [], deliveryCharge);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [orderNo]);
    return (
        <>
            <Head title="Order Confirmed" />

            <div className="min-h-screen flex flex-col bg-background">
                <Header cartCount={cartCount} />

                <main className="flex-grow flex items-center justify-center py-12 px-4">
                    <div className="max-w-2xl w-full">
                        <div className="bg-card rounded-lg shadow-lg p-8 text-center">
                            {/* Success Icon */}
                            <div className="mb-6">
                                <div className="mx-auto w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center">
                                    <CheckCircle2 className="w-12 h-12 text-primary" />
                                </div>
                            </div>

                            {/* Success Message */}
                            <h1 className="text-3xl font-bold text-foreground mb-3">
                                Order Placed Successfully!
                            </h1>
                            <p className="text-lg text-muted-foreground mb-6">
                                Thank you for your order. Your order has been confirmed.
                            </p>

                            {/* Order Number */}
                            <div className="bg-primary/5 border-2 border-primary/30 rounded-lg p-4 mb-8">
                                <p className="text-sm text-muted-foreground mb-1">Order Number</p>
                                <p className="text-2xl font-bold text-primary">{orderNo}</p>
                            </div>

                            {(orderTotal > 0 || deliveryCharge > 0 || deliveryTip > 0) && (
                                <div className="bg-muted rounded-lg p-4 mb-8 text-left space-y-2">
                                    <p className="text-sm font-semibold text-foreground mb-2">Order summary</p>
                                    {deliveryCharge > 0 && (
                                        <div className="flex justify-between text-sm">
                                            <span className="text-muted-foreground">Delivery charge</span>
                                            <span className="font-medium">₹{deliveryCharge.toFixed(2)}</span>
                                        </div>
                                    )}
                                    {deliveryTip > 0 && (
                                        <div className="flex justify-between text-sm">
                                            <span className="text-muted-foreground">Delivery partner tip</span>
                                            <span className="font-medium">₹{deliveryTip.toFixed(2)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-sm border-t pt-2">
                                        <span className="font-semibold text-foreground">Total paid</span>
                                        <span className="font-bold text-primary">₹{orderTotal.toFixed(2)}</span>
                                    </div>
                                </div>
                            )}

                            {/* Order Details */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8 text-left">
                                <div className="flex items-start p-4 bg-muted rounded-lg">
                                    <Package className="w-6 h-6 text-primary mr-3 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-medium text-foreground">Processing</p>
                                        <p className="text-xs text-muted-foreground">We're preparing your order</p>
                                    </div>
                                </div>
                                <div className="flex items-start p-4 bg-muted rounded-lg">
                                    <Clock className="w-6 h-6 text-primary mr-3 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-medium text-foreground">Delivery Time</p>
                                        <p className="text-xs text-muted-foreground">As per selected slot</p>
                                    </div>
                                </div>
                                <div className="flex items-start p-4 bg-muted rounded-lg">
                                    <MapPin className="w-6 h-6 text-primary mr-3 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-medium text-foreground">Track Order</p>
                                        <p className="text-xs text-muted-foreground">Coming soon</p>
                                    </div>
                                </div>
                            </div>

                            {/* Info Box */}
                            <div className="bg-muted border border-border rounded-lg p-4 mb-8 text-left">
                                <p className="text-sm text-foreground">
                                    <strong>What's next?</strong>
                                </p>
                                <ul className="text-sm text-muted-foreground mt-2 space-y-1">
                                    <li>• We'll send you an SMS confirmation shortly</li>
                                    <li>• You can track your order status in your account</li>
                                    <li>• Our delivery partner will contact you before delivery</li>
                                </ul>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-col sm:flex-row gap-4 justify-center">
                                <Link href="/">
                                    <Button className="bg-primary hover:bg-primary/90 text-primary-foreground w-full sm:w-auto">
                                        <ShoppingBag className="mr-2 h-5 w-5" />
                                        Continue Shopping
                                    </Button>
                                </Link>
                                {/* TODO: Add orders page when implemented */}
                                {/* <Link href="/orders">
                                    <Button variant="outline" className="w-full sm:w-auto">
                                        View My Orders
                                    </Button>
                                </Link> */}
                            </div>

                            {/* Customer Support */}
                            <div className="mt-8 pt-6 border-t text-center">
                                <p className="text-sm text-muted-foreground">
                                    Need help? Contact our customer support
                                </p>
                            </div>

                            {/* App Download */}
                            <AppDownloadBanner variant="card" />
                        </div>
                    </div>
                </main>

                <Footer />
            </div>
        </>
    );
}
