import { lazy, Suspense } from 'react';
import { Head, usePage } from '@inertiajs/react';
import ShadowContent from '@/pages/layouts/general/components/ShadowContent';
import { Mail, Phone, MapPin } from 'lucide-react';

const layoutHeaders: Record<string, ReturnType<typeof lazy>> = {
    general: lazy(() => import('../layouts/general/components/Header')),
    ekomart: lazy(() => import('../layouts/general/components/Header')),
};

const layoutFooters: Record<string, ReturnType<typeof lazy>> = {
    general: lazy(() => import('../layouts/general/components/Footer')),
    ekomart: lazy(() => import('../layouts/general/components/Footer')),
};

interface Props {
    cartCount: number;
    content: string;
    title: string;
}

export default function ContactUs({ cartCount, content, title }: Props) {
    const { activeLayout, settings } = usePage().props as unknown as {
        activeLayout: string;
        settings: Record<string, string>;
    };

    const Header = layoutHeaders[activeLayout] ?? layoutHeaders['general'];
    const Footer = layoutFooters[activeLayout] ?? layoutFooters['general'];

    const fullAddress = [
        settings.app_address,
        settings.app_city,
        settings.app_state,
        settings.app_pincode,
    ].filter(Boolean).join(', ');

    return (
        <>
            <Head title={title} />
            <div className="min-h-screen flex flex-col bg-background">
                <Suspense fallback={null}>
                    <Header cartCount={cartCount} />
                </Suspense>

                <main className="flex-grow">
                    <div className="bg-card border-b shadow-sm">
                        <div className="container mx-auto px-4 py-6">
                            <h1 className="text-3xl font-bold text-foreground">{title}</h1>
                        </div>
                    </div>

                    <div className="container mx-auto px-4 py-8">
                        {/* Contact info cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                            {settings.app_email && (
                                <div className="bg-card rounded-lg shadow-sm p-6 flex items-start gap-4">
                                    <Mail className="text-primary mt-0.5 shrink-0" size={20} />
                                    <div>
                                        <p className="text-sm font-semibold text-foreground mb-1">Email</p>
                                        <a href={`mailto:${settings.app_email}`} className="text-sm text-muted-foreground hover:text-primary break-all">
                                            {settings.app_email}
                                        </a>
                                    </div>
                                </div>
                            )}
                            {settings.app_phone && (
                                <div className="bg-card rounded-lg shadow-sm p-6 flex items-start gap-4">
                                    <Phone className="text-primary mt-0.5 shrink-0" size={20} />
                                    <div>
                                        <p className="text-sm font-semibold text-foreground mb-1">Phone</p>
                                        <a href={`tel:${settings.app_phone}`} className="text-sm text-muted-foreground hover:text-primary">
                                            {settings.app_phone}
                                        </a>
                                    </div>
                                </div>
                            )}
                            {fullAddress && (
                                <div className="bg-card rounded-lg shadow-sm p-6 flex items-start gap-4">
                                    <MapPin className="text-primary mt-0.5 shrink-0" size={20} />
                                    <div>
                                        <p className="text-sm font-semibold text-foreground mb-1">Address</p>
                                        <p className="text-sm text-muted-foreground">{fullAddress}</p>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* CMS content */}
                        {content && content !== '<p>Content coming soon...</p>' && (
                            <div className="bg-card rounded-lg shadow-sm p-8">
                                <ShadowContent html={content} className="prose prose-lg max-w-none" />
                            </div>
                        )}
                    </div>
                </main>

                <Suspense fallback={null}>
                    <Footer />
                </Suspense>
            </div>
        </>
    );
}

