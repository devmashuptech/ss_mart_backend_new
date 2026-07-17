import { lazy, Suspense } from 'react';
import { Head, usePage } from '@inertiajs/react';
import ShadowContent from '@/pages/layouts/general/components/ShadowContent';

// Explicit static imports so Vite can build proper hashed chunks at compile time.
// A runtime template-literal like `import(\`../layouts/${v}/components/Header\`)`
// is opaque to Vite and results in 404s because the chunk URL is never rewritten.
const layoutHeaders: Record<string, ReturnType<typeof lazy>> = {
    general: lazy(() => import('../layouts/general/components/Header')),
    ekomart: lazy(() => import('../layouts/general/components/Header')), // fallback until ekomart ships its own
};

const layoutFooters: Record<string, ReturnType<typeof lazy>> = {
    general: lazy(() => import('../layouts/general/components/Footer')),
    ekomart: lazy(() => import('../layouts/general/components/Footer')),
};

interface ContentPageProps {
    cartCount: number;
    content: string;
    title: string;
}

export default function ContentPage({ cartCount, content, title }: ContentPageProps) {
    const { activeLayout } = usePage().props as unknown as { activeLayout: string };

    const Header = layoutHeaders[activeLayout] ?? layoutHeaders['general'];
    const Footer = layoutFooters[activeLayout] ?? layoutFooters['general'];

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
                        <div className="bg-card rounded-lg shadow-sm p-8">
                            <ShadowContent html={content} className="prose prose-lg max-w-none" />
                        </div>
                    </div>
                </main>

                <Suspense fallback={null}>
                    <Footer />
                </Suspense>
            </div>
        </>
    );
}
