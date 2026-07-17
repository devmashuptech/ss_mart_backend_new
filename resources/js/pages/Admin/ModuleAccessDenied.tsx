import { Head, Link } from '@inertiajs/react';
import { Lock, ShieldAlert, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
    module: string;
    label: string;
}

export default function ModuleAccessDenied({ module: _module, label }: Props) {
    return (
        <>
            <Head title="Feature Not Available" />

            <div className="min-h-screen bg-linear-to-br from-amber-50 to-orange-50 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">

                    <div className="mb-6">
                        <div className="mx-auto w-24 h-24 bg-amber-100 rounded-full flex items-center justify-center">
                            <Lock className="w-12 h-12 text-amber-600" />
                        </div>
                    </div>

                    <div className="mb-2 flex items-center justify-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-amber-500" />
                        <span className="text-sm font-semibold uppercase tracking-wide text-amber-600">
                            Module Locked
                        </span>
                    </div>

                    <h1 className="text-2xl font-bold text-gray-900 mb-3">
                        {label}
                    </h1>

                    <p className="text-gray-600 mb-2">
                        This feature is not included in your current subscription plan.
                    </p>

                    <p className="text-gray-500 text-sm mb-8">
                        Please contact your system administrator to upgrade the plan and unlock this module.
                    </p>

                    <div className="space-y-3">
                        <a
                            href="https://mashuptech.in/contact"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex w-full"
                        >
                            <Button className="w-full bg-amber-600 hover:bg-amber-700 text-white h-12">
                                <MessageCircle className="mr-2 h-5 w-5" />
                                Contact System Admin
                            </Button>
                        </a>

                        <Link href="/admin/dashboard">
                            <Button variant="outline" className="w-full h-12">
                                Back to Dashboard
                            </Button>
                        </Link>
                    </div>

                    <div className="mt-8 pt-6 border-t border-gray-200">
                        <p className="text-xs text-gray-400">
                            Module: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600">{label}</code>
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
