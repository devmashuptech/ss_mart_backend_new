import { Head } from '@inertiajs/react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import RiderIdCardPreview, { type RiderIdCardData } from '@/components/admin/RiderIdCardPreview';
import { ShieldCheck, ShieldX } from 'lucide-react';

interface RiderIdVerifyProps {
    verification: RiderIdCardData & {
        valid?: boolean;
        message?: string;
        verified_at?: string | null;
    };
}

export default function RiderIdVerify({ verification }: RiderIdVerifyProps) {
    const isValid = verification.valid ?? verification.is_valid ?? false;

    return (
        <>
            <Head title="Verify Delivery Partner ID" />
            <div className="min-h-screen bg-gradient-to-b from-emerald-50 to-white px-4 py-10">
                <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
                    <div className="text-center">
                        <h1 className="text-2xl font-bold tracking-tight text-emerald-900">
                            Delivery Partner Verification
                        </h1>
                        <p className="mt-2 text-sm text-muted-foreground">
                            Scan result for the rider ID card QR code.
                        </p>
                    </div>

                    <Card>
                        <CardContent className="flex items-center gap-3 p-4">
                            {isValid ? (
                                <ShieldCheck className="h-8 w-8 text-emerald-600" />
                            ) : (
                                <ShieldX className="h-8 w-8 text-red-600" />
                            )}
                            <div>
                                <Badge
                                    variant="outline"
                                    className={isValid
                                        ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                        : 'bg-red-100 text-red-800 border-red-200'}
                                >
                                    {verification.status_label ?? (isValid ? 'Valid ID' : 'Invalid ID')}
                                </Badge>
                                <p className="mt-2 text-sm text-muted-foreground">
                                    {verification.message}
                                </p>
                            </div>
                        </CardContent>
                    </Card>

                    {verification.rider_name && (
                        <RiderIdCardPreview
                            card={{
                                ...verification,
                                is_valid: isValid,
                            }}
                        />
                    )}
                </div>
            </div>
        </>
    );
}
