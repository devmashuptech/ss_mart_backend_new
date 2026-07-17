import { Head, Link } from '@inertiajs/react';
import { AlertCircle, RefreshCw, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function Expired() {
    return (
        <>
            <Head title="Subscription Expired" />

            <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white rounded-lg shadow-xl p-8 text-center">
                    <div className="mb-6">
                        <div className="mx-auto w-20 h-20 bg-red-100 rounded-full flex items-center justify-center">
                            <AlertCircle className="w-12 h-12 text-red-600" />
                        </div>
                    </div>

                    <h1 className="text-3xl font-bold text-gray-900 mb-4">
                        Subscription Expired
                    </h1>

                    <p className="text-gray-600 mb-2">
                        Your subscription has expired and the grace period has ended.
                    </p>

                    <p className="text-gray-600 mb-8">
                        Please renew your subscription to continue using the admin panel.
                    </p>

                    <div className="space-y-4">
                        <Link href="/admin/subscribe">
                            <Button className="w-full bg-green-600 hover:bg-green-700 text-white h-12">
                                <CreditCard className="mr-2 h-5 w-5" />
                                Renew Subscription
                            </Button>
                        </Link>

                        <Link href="/">
                            <Button variant="outline" className="w-full h-12">
                                Go to Homepage
                            </Button>
                        </Link>
                    </div>

                    <div className="mt-8 pt-6 border-t border-gray-200">
                        <p className="text-sm text-gray-500">
                            Need help? <a href="/contact" className="text-green-600 hover:text-green-700 font-medium">Contact Support</a>
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
